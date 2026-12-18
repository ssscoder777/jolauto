import {z} from 'zod'
import {must} from './pricing.js'
import {by,add,change,move,pay,masked,audit,id,detail} from './core.js'
import {config} from '../db/seed.js'
const text=z.string().trim().min(1).max(160),cash=z.number().int().min(0).max(10000000),positive=cash.min(1),bool=z.boolean()
const schemas={
locations:z.object({name_ru:text,name_kz:text,address_ru:text,address_kz:text,pickup_fee:cash,is_active:bool,lat:z.number().min(-90).max(90),lng:z.number().min(-180).max(180)}),
catalog_options:z.object({kind:z.enum(['protection','addon']),code:z.string().regex(/^[a-z][a-z0-9_]{1,35}$/),title_ru:text,title_kz:text,price_mode:z.enum(['per_day','flat']),price:cash,is_active:bool}),
vehicles:z.object({location_id:text,brand:text,model:text,year:z.number().int().min(1990).max(2100),plate_masked:text,transmission:text,fuel_type:text,drive_type:z.enum(['FWD','RWD','AWD']),engine_volume:z.number().min(0).max(12),class:text,seats:positive.max(20),price_per_day:positive,deposit_amount:cash,min_age:positive.max(90),min_experience:cash.max(70),allow_out_of_city:bool,mileage_limit_km:positive,features_json:z.array(text).max(20),status:z.enum(['available','hidden']),image_url:z.string().regex(/^\/assets\/(?:fleet\/)?[a-zA-Z0-9_-]+\.(webp|jpg|png)$/)}),
vehicle_tariffs:z.object({vehicle_id:text,min_days:positive,max_days:positive.nullable(),daily_rate:positive}),
app_settings:z.object({key:z.enum(Object.keys(config)),value_json:cash})}
const names={vehicles:'vehicles',locations:'locations',options:'catalog_options',tariffs:'vehicle_tariffs',settings:'app_settings'}
function validate(d,t,data,prev){
if(t==='vehicles')by(d.locations,data.location_id)
if(t==='catalog_options')must(!d[t].some(r=>r!==prev&&r.code===data.code),409,'duplicate')
if(t==='vehicle_tariffs'){
by(d.vehicles,data.vehicle_id)
must([[1,4],[5,14],[15,null],[15,365]].some(([a,b])=>a===data.min_days&&b===data.max_days))
must(!d[t].some(r=>r!==prev&&r.vehicle_id===data.vehicle_id&&r.min_days===data.min_days),409,'duplicate')
}
if(t==='app_settings'){
let s=Object.fromEntries(d[t].map(a=>[a.key,a.value_json]));s[data.key]=data.value_json
must(s.full_hours>s.partial_hours&&s.partial_pct<=100&&s.night_start<24&&s.night_start>s.night_end&&s.grace<24&&s.buffer<=72)
}
}
function csv(rows){
const fields=['id','booking_id','kind','amount','status','note','created_at']
return '\uFEFF'+[fields,...rows.map(r=>fields.map(k=>r[k]))].map(a=>a.map(v=>{let s=String(v??'');if(typeof v==='string'&&/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(',')).join('\r\n')
}
export function admin(route){
let reg=(m,path,fn)=>route(m,'/admin/'+path,'admin',fn)
for(const [path,t] of Object.entries(names)){
const find=(d,p)=>{const r=d[t].find(a=>(a.id||a.key)===p.id);must(r,404);return r}
reg('get',path,d=>d[t])
reg('post',path,(d,u,x)=>{
let data=schemas[t].parse(x);validate(d,t,data)
if(t==='app_settings'){must(!d[t].some(a=>a.key===data.key),409);return add(d,u,t,data)}
let row=add(d,u,t,{id:id(),...data})
if(t==='vehicles')for(let [min_days,max_days] of [[1,4],[5,14],[15,null]])add(d,u,'vehicle_tariffs',{id:id(),vehicle_id:row.id,min_days,max_days,daily_rate:row.price_per_day})
return row})
reg('patch',path+'/:id',(d,u,x,p)=>{
let a=find(d,p),data=schemas[t].parse({...a,...x})
must((!a.key||a.key===data.key)&&(t!=='vehicle_tariffs'||a.vehicle_id===data.vehicle_id))
validate(d,t,data,a);change(d,u,t,a,data)
if(t==='vehicle_tariffs'&&a.min_days===1)change(d,u,'vehicles',by(d.vehicles,a.vehicle_id),{price_per_day:a.daily_rate})
if(t==='vehicles'){let tier=d.vehicle_tariffs.find(r=>r.vehicle_id===a.id&&r.min_days===1);if(tier)change(d,u,'vehicle_tariffs',tier,{daily_rate:a.price_per_day})}
return a})
reg('delete',path+'/:id',(d,u,x,p)=>{
let a=find(d,p)
if(t==='app_settings')return change(d,u,t,a,{value_json:config[a.key]},'settings.reset')
if(t==='vehicles')return change(d,u,t,a,{status:'hidden'})
if(['locations','catalog_options'].includes(t))return change(d,u,t,a,{is_active:false})
d[t]=d[t].filter(r=>a!==r);audit(d,u,t+'.delete',t,a,a);return {ok:true}})
}
reg('get','users',d=>d.users.map(masked))
reg('patch','users/:id',(d,u,x,p)=>{let a=by(d.users,p.id);must(a.id!==u.id&&a.password_hash!=='deleted',409)
let patch=z.object({role:z.enum(['customer','manager','admin']).optional(),is_blocked:bool.optional()}).strict().parse(x)
if(patch.role&&patch.role!==a.role)must(!d.bookings.some(b=>b.user_id===a.id&&['pending','awaiting_verification','active','confirmed','return_pending','disputed'].includes(b.status)),409)
return masked(change(d,u,'users',a,{...patch,version:a.version+1}))})
reg('get','disputes',(d,u)=>d.bookings.filter(b=>b.status==='disputed').map(b=>detail(d,u,b)))
reg('post','disputes/:id/resolve',(d,u,x,p)=>{
const b=by(d.bookings,p.id);must(b.status==='disputed',409)
let amount=cash.max(b.deposit_amount).parse(x.amount),note=text.parse(x.note)
if(amount)pay(d,u,b,'damage_fee',amount,note)
pay(d,u,b,'deposit_refund',amount-b.deposit_amount,note);move(d,u,b,'completed');return detail(d,u,b)})
reg('post','fines',(d,u,x)=>pay(d,u,by(d.bookings,x.booking_id),'fine',positive.parse(x.amount),text.parse(x.note||'Сергек')))
reg('get','payments_ledger',d=>d.payments_ledger)
reg('get','payments_ledger.csv',d=>csv(d.payments_ledger))
reg('get','reviews',d=>d.reviews)
reg('patch','reviews/:id',(d,u,x,p)=>change(d,u,'reviews',by(d.reviews,p.id),z.object({is_hidden:bool.optional(),admin_reply:text.optional()}).strict().parse(x)))
reg('get','audit_logs',(d,u,x)=>d.audit_logs.filter(a=>['action','entity_type','actor_id','entity_id'].every(k=>!x[k]||a[k]?.includes(x[k]))&&(!x.from||Date.parse(a.created_at)>=Date.parse(x.from))&&(!x.to||Date.parse(a.created_at)<Date.parse(x.to))).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)).slice(0,500))
reg('get','kpi',d=>{
const days=Array.from({length:7},(_,i)=>new Date(Date.now()+5*3600000-(6-i)*86400000).toISOString().slice(0,10))
const key=t=>new Date(Date.parse(t)+5*3600000).toISOString().slice(0,10)
const income=days.map(day=>d.payments_ledger.filter(p=>!p.kind.startsWith('deposit')&&key(p.created_at)===day).reduce((n,a)=>n+a.amount,0))
return {days,income,bookings:days.map(day=>d.bookings.filter(b=>key(b.created_at)===day).length),active:d.bookings.filter(b=>b.status==='active').length,disputes:d.bookings.filter(b=>b.status==='disputed').length,vehicles:d.vehicles.length}
})
}
