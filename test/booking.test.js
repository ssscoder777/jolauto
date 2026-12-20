import test from 'node:test'
import assert from 'node:assert/strict'
import { H, duration, instant, price, refund, returnFees } from '../lib/pricing.js'
import { available, reserve } from '../lib/availability.js'

const at = h => new Date(Date.UTC(2030, 0, 1, 5) + h * H).toISOString()
const fixture = () => ({
  vehicles: [{ id: 'v', status: 'available', location_id: 'a', deposit_amount: 50000, mileage_limit_km: 250 }],
  locations: [{ id: 'a', is_active: true, pickup_fee: 1000 }, { id: 'b', is_active: true, pickup_fee: 0 }],
  vehicle_tariffs: [{ vehicle_id: 'v', min_days: 1, max_days: 2, daily_rate: 10000 }, { vehicle_id: 'v', min_days: 3, max_days: null, daily_rate: 8000 }],
  app_settings: Object.entries({ grace: 2, buffer: 2, delivery: 2000, one_way: 3000, night_start: 22, night_end: 8, night_fee: 500, km: 80, litre: 250, late_hour: 1000, full_hours: 48, partial_hours: 24, partial_pct: 50 }).map(([key, value_json]) => ({ key, value_json })),
  catalog_options: [{ code: 'basic', kind: 'protection', is_active: true, price: 0, price_mode: 'per_day' }, { code: 'driver', kind: 'addon', is_active: true, price: 1000, price_mode: 'per_day' }],
  bookings: [], vehicle_blocks: []
})
const quote = (start = 0, end = 24) => ({ vehicle_id: 'v', start_at: at(start), end_at: at(end) })
const booking = (status = 'confirmed') => ({ id: 'b1', status, ...quote() })

test('billing grace boundary is inclusive; crossing it adds a day', () => {
  assert.equal(duration(26, 2), 1)
  assert.equal(duration(26 + 1 / 60, 2), 2)
  assert.equal(duration(50, 2), 2)
  assert.equal(duration(51, 2), 3)
})

test('timestamps require explicit offset and normalize to UTC', () => {
  assert.equal(instant('2030-01-01T10:00:00+05:00'), at(0))
  assert.throws(() => instant('2030-01-01T10:00:00'), { status: 400 })
  assert.throws(() => instant('not-a-dateZ'), { status: 400 })
})

test('quote selects multi-day tariff and recomputes client-supplied total', () => {
  const result = price(fixture(), { ...quote(0, 72), final_total: 1 })
  assert.equal(result.days, 3)
  assert.equal(result.daily_rate, 8000)
  assert.equal(result.final_total, 25000)
  assert.equal(result.deposit_amount, 50000)
})

test('quote includes one-way, delivery and additional driver independently', () => {
  const result = price(fixture(), { ...quote(), return_location_id: 'b', delivery: true, delivery_address: 'Test address', extra_options_json: ['driver'], extra_driver_name: 'Test Driver' })
  assert.equal(result.one_way_fee, 3000)
  assert.equal(result.delivery_fee, 2000)
  assert.equal(result.options_total, 1000)
  assert.equal(result.final_total, 17000)
})

test('invalid delivery and driver information is rejected', () => {
  assert.throws(() => price(fixture(), { ...quote(), delivery: true }), { status: 400, message: 'address_required' })
  assert.throws(() => price(fixture(), { ...quote(), options: ['driver'], extra_driver_name: 'Test' }), { status: 400, message: 'driver_name' })
  assert.throws(() => price(fixture(), { ...quote(), options: ['driver', 'driver'] }), { status: 400 })
})

test('zero or negative duration is rejected', () => {
  assert.throws(() => price(fixture(), quote(24, 24)), { status: 400, message: 'date_range' })
  assert.throws(() => price(fixture(), quote(24, 0)), { status: 400, message: 'date_range' })
})

test('night pickup and return fees use local UTC+5 time', () => {
  const result = price(fixture(), quote(12, 36))
  assert.equal(result.night_fee, 1000)
  assert.equal(result.final_total, 12000)
})

test('availability enforces buffer and allows exact boundary', () => {
  const db = fixture()
  db.bookings.push(booking())
  assert.equal(available(db, quote(25, 30)), false)
  assert.throws(() => reserve(db, quote(25, 30)), { status: 409 })
  assert.equal(available(db, quote(26, 30)), true)
  assert.equal(available(db, quote(-5, -2)), true)
})

test('terminal bookings, other vehicles and excluded booking do not conflict', () => {
  const db = fixture()
  db.bookings.push(booking('completed'), { ...booking(), id: 'other', vehicle_id: 'other' })
  assert.equal(available(db, quote()), true)
  db.bookings.push(booking())
  assert.equal(available(db, quote(), 'b1'), true)
})

test('vehicle maintenance blocks use the same buffer', () => {
  const db = fixture()
  db.vehicle_blocks.push({ id: 'maintenance', ...quote(24, 30) })
  assert.equal(available(db, quote(0, 23)), false)
  assert.equal(available(db, quote(0, 22)), true)
})

test('refund changes exactly at cancellation boundaries', () => {
  const b = price(fixture(), quote())
  const start = Date.parse(b.start_at)
  assert.equal(refund(b, start - 48 * H), b.final_total)
  assert.equal(refund(b, start - 48 * H + 1), b.final_total / 2)
  assert.equal(refund(b, start - 24 * H), b.final_total / 2)
  assert.equal(refund(b, start - 24 * H + 1), 0)
})

test('return fees cover mileage, fuel, grace and invalid odometer', () => {
  const b = price(fixture(), quote())
  const pickup = { odometer_km: 1000, fuel_level: 40 }
  const reading = { odometer_km: 1280, fuel_level: 37 }
  const end = Date.parse(b.end_at)
  assert.deepEqual(returnFees(b, pickup, reading, end + 2 * H), { mileage_overage_fee: 2400, fuel_fee: 750, late_fee: 0 })
  assert.equal(returnFees(b, pickup, reading, end + 2 * H + 1).late_fee, 1000)
  assert.throws(() => returnFees(b, pickup, { ...reading, odometer_km: 999 }, end), { status: 400 })
})
