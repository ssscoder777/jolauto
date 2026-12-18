export const H=3600000
export function must(ok,status=400,message='invalid_input'){if(!ok)throw Object.assign(new Error(message),{status})}
export function instant(value){must(typeof value==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(value)&&Number.isFinite(Date.parse(value)),400,'invalid_date');return new Date(value).toISOString()}
export const duration=(hours,grace)=>Math.max(1,Math.ceil((hours-grace)/24))
export function price(db,x){
const v=db.vehicles.find(a=>a.id===String(x.vehicle_id)&&a.status==='available')
must(v,404,'vehicle_not_found')
const loc=id=>db.locations.find(l=>l.id===String(id)&&l.is_active)
const from=loc(x.pickup_location_id||v.location_id),to=loc(x.return_location_id||from?.id)
must(from&&to,400,'location')
const start_at=instant(x.start_at),end_at=instant(x.end_at),hours=(Date.parse(end_at)-Date.parse(start_at))/H
must(hours>0&&hours<=24*365,400,'date_range')
const s=Object.fromEntries(db.app_settings.map(r=>[r.key,r.value_json]))
const days=duration(hours,s.grace),tariff=db.vehicle_tariffs.find(a=>a.vehicle_id===v.id&&days>=a.min_days&&(!a.max_days||days<=a.max_days))
must(tariff,409,'tariff')
let extras=x.extra_options_json??x.options??[]
must(Array.isArray(extras)&&extras.length<=30&&extras.every(a=>typeof a==='string')&&new Set(extras).size===extras.length)
let delivery_address=String(x.delivery_address||'').trim(),extra_driver_name=String(x.extra_driver_name||'').trim()
must((!x.delivery&&!delivery_address)||(delivery_address.length>=5&&delivery_address.length<=240),400,'address_required')
must(!extras.includes('driver')||(/^\S+\s+\S+/.test(extra_driver_name)&&extra_driver_name.length<=120),400,'driver_name')
const protection_tier=x.protection_tier||'basic'
let options_total=0
for(const [i,code] of [protection_tier,...extras].entries()){
const o=db.catalog_options.find(a=>a.is_active&&a.code===code&&a.kind===(i?'addon':'protection'))
must(o,400,'option')
options_total+=o.price*(o.price_mode==='per_day'?days:1)
}
const night_fee=[start_at,end_at].reduce((fee,ts)=>{const h=(new Date(ts).getUTCHours()+5)%24;return fee+((h>=s.night_start||h<s.night_end)?s.night_fee:0)},0)
const base_total=tariff.daily_rate*days,delivery_fee=delivery_address?s.delivery:0,one_way_fee=from.id!==to.id?s.one_way:0
const final_total=base_total+delivery_fee+one_way_fee+options_total+night_fee+from.pickup_fee
must(Number.isSafeInteger(final_total)&&final_total<=2e9)
return {vehicle_id:v.id,pickup_location_id:from.id,return_location_id:to.id,start_at,end_at,delivery_address,extra_driver_name:extras.includes('driver')?extra_driver_name:'',protection_tier,extra_options_json:extras,base_total,delivery_fee,night_fee,one_way_fee,options_total,deposit_amount:v.deposit_amount,final_total,days,daily_rate:tariff.daily_rate,pickup_fee:from.pickup_fee,terms:{...s,mileage:v.mileage_limit_km}}
}
export function returnFees(b,pickup,reading,now=Date.now()){
must(pickup&&reading.odometer_km>=pickup.odometer_km,400,'odometer')
const s=b.terms,late=Math.max(0,Math.ceil((now-Date.parse(b.end_at))/H-s.grace))
const mileage_overage_fee=Math.max(0,reading.odometer_km-pickup.odometer_km-s.mileage*b.days)*s.km
const fuel_fee=Math.round(Math.max(0,pickup.fuel_level-reading.fuel_level)*s.litre)
const late_fee=Math.floor(late/24)*b.daily_rate+Math.min(b.daily_rate,(late%24)*s.late_hour)
return {mileage_overage_fee,fuel_fee,late_fee}
}
export function refund(b,now=Date.now()){const h=(Date.parse(b.start_at)-now)/H;return Math.round(b.final_total*(h>=b.terms.full_hours?1:h>=b.terms.partial_hours?b.terms.partial_pct/100:0))}

