import {H,must} from './pricing.js'
export const occupied=['pending','awaiting_verification','confirmed','active','return_pending']
export function available(db,q,exclude){
const pad=db.app_settings.find(a=>a.key==='buffer').value_json*H
const hit=a=>a.id!==exclude&&a.vehicle_id===q.vehicle_id&&Date.parse(q.start_at)<Date.parse(a.end_at)+pad&&Date.parse(a.start_at)<Date.parse(q.end_at)+pad
return !(db.vehicle_blocks.some(hit)||db.bookings.some(a=>occupied.includes(a.status)&&hit(a)))
}
export function reserve(db,q,exclude){must(available(db,q,exclude),409,'unavailable')}

