import express from 'express'
import helmet from 'helmet'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import {parseCookie} from 'cookie'
import {z} from 'zod'
import {transaction,persistent} from '../lib/store.js'
import {must} from '../lib/pricing.js'
import {by,change,clean,id,now,digest,secret,removeFiles,purge,audit} from '../lib/core.js'
import {demoPassword,identities} from '../db/seed.js'
import {admin} from '../lib/admin.js'
import {rentals} from '../lib/rent.js'
import {quizQuestions,gradeQuiz,chatReply} from '../lib/guide.js'
import {searchPublicPlaces} from '../lib/geocode.js'
import {normalizeKzPhone} from '../public/phone-utils.js'
const app=express(),key=process.env.JWT_SECRET||secret(),limits=new Map()
const opts={httpOnly:true,sameSite:'lax',secure:Boolean(process.env.VERCEL||process.env.COOKIE_SECURE==='1'),path:'/'}
const sign=(obj,seconds=28800)=>jwt.sign(obj,key,{algorithm:'HS256',expiresIn:seconds,issuer:'jolauto'})
function decode(s){try{return jwt.verify(s,key,{algorithms:['HS256'],issuer:'jolauto'})}catch{return null}}
function throttle(req,category,max){let k=category+':'+(process.env.VERCEL?req.headers['x-real-ip']||req.ip:req.ip);let t=Date.now();if(limits.size>5000)for(let [a,v] of limits)if(t>v.until)limits.delete(a)
let item=limits.get(k);if(!item||item.until<=t){item={until:t+60000,count:0};limits.set(k,item)}
must(++item.count<=max,429,'rate_limit')}
app.disable('x-powered-by')
app.use(helmet({contentSecurityPolicy:{directives:{'upgrade-insecure-requests':null,'frame-src':["'self'",'https://www.openstreetmap.org']}}}))
app.use((req,res,next)=>{
if(req.url.startsWith('/api/index?')&&typeof req.query.route==='string')req.url='/api/'+req.query.route+'?'+req.url.split('?')[1]
res.set('Cache-Control','private, no-store')
if(persistent&&(!process.env.JWT_SECRET||key.length<32))return res.status(503).json({error:'configuration_required'})
if(!['GET','HEAD'].includes(req.method)){
must(req.headers['sec-fetch-site']!=='cross-site',403,'origin')
if(req.headers.origin)must(new URL(req.headers.origin).host===req.headers.host,403,'origin')
if(req.method!=='DELETE')must(req.is('application/json'),415,'json_required')
}
if(req.path==='/api/auth/me'&&req.method==='GET')throttle(req,'session-read',240)
else if(req.path.startsWith('/api/auth/'))throttle(req,'auth',50)
if(req.path==='/api/inspections'&&req.method==='POST')throttle(req,'pickup',12)
if(req.path==='/api/documents'&&req.method==='POST')throttle(req,'docs',12)
const cookies=parseCookie(req.headers.cookie||'')
let space=decode(cookies.ja_space)?.spaceId
if(!persistent&&!space){space=id();res.cookie('ja_space',sign({spaceId:space},7200),{...opts,maxAge:7200000})}
req.space=persistent?'db':space
req.session=decode(cookies.ja_auth)
next()
})
app.use(express.json({limit:'4mb'}))
app.post('/api/geo/search',async(req,res)=>{
 throttle(req,'public-geo',12)
 const result=await searchPublicPlaces(req.body)
 res.status(result.status==='invalid'?400:200).json(result)
})

const reads={
'/admin/vehicles':['vehicles'],'/admin/locations':['locations'],'/admin/tariffs':['vehicle_tariffs'],
'/admin/options':['catalog_options'],'/admin/settings':['app_settings'],'/admin/users':['users'],
'/admin/payments_ledger':['payments_ledger'],'/admin/payments_ledger.csv':['payments_ledger'],
'/admin/reviews':['reviews'],'/admin/audit_logs':['audit_logs'],'/admin/kpi':['vehicles','bookings','payments_ledger'],
'/health':['vehicles'],'/auth/me':[],'/quiz':[],'/quiz/grade':[],'/chat':['vehicles'],
'/locations':['locations'],'/options':['catalog_options'],'/vehicles/:id':['vehicles'],
'/vehicles':['vehicles','vehicle_tariffs','vehicle_blocks','app_settings','bookings'],
'/bootstrap':['vehicles','vehicle_tariffs','locations','catalog_options','favorites'],
'/reviews':['reviews'],'/documents':['user_documents'],'/documents/:id':['user_documents'],
'/favorites':['favorites'],'/notifications':['notifications'],'/files/:id':['files'],
'/manager/calendar':['bookings','vehicle_blocks','app_settings'],'/manager/queue':['users'],
'/bookings/quote':['vehicles','vehicle_tariffs','locations','catalog_options','app_settings','vehicle_blocks','bookings'],
'/manager/return-quote':['bookings','inspections','inspection_damages'],
'/bookings':['bookings','inspections','inspection_damages','payments_ledger','reviews','users'],
'/inspections':['bookings','inspections','inspection_damages']
}
reads['/admin/disputes']=reads['/bookings/:id']=reads['/bookings']
function scopeFor(path,req){
if(!Object.hasOwn(reads,path))return null
const tables=[...reads[path]],userId=req.session?.space===req.space?req.session.sub:null
const sessionOnly=!tables.includes('users')
if(userId&&sessionOnly)tables.push('users')
if(path==='/bootstrap'&&!userId)tables.splice(tables.indexOf('favorites'),1)
if(path==='/vehicles'&&(!req.query.start_at||!req.query.end_at))tables.splice(2,3)
return {tables,userId,sessionOnly,fileId:req.params.id}
}
function route(method,path,access,handler){
app[method]('/api'+path,async(req,res)=>{
const write=!['get'].includes(method)&&path!=='/bookings/quote'&&path!=='/manager/return-quote'&&!['/quiz/grade','/chat'].includes(path)
const out=await transaction(req.space,write,async d=>{
let claims=req.session
let u=claims?.space===req.space?d.users.find(a=>a.id===claims.sub&&a.version===claims.version&&!a.is_blocked):null
if(access!=='public'){must(u,401,'login_required');must(access==='user'||access.split(' ').includes(u.role),403,'forbidden')}
const x=method==='get'?req.query:req.body||{}
return handler(d,u,x,req.params,req,res)
},path==='/admin/audit_logs'||path==='/profile'&&method==='delete',write?{path}:scopeFor(path,req))
if(write&&persistent&&['/profile','/documents'].includes(path))await transaction(req.space,true,purge).catch(()=>console.warn('purge_pending'))
if(Buffer.isBuffer(out))return res.type('jpeg').send(out)
if(path.endsWith('.csv'))return res.attachment('jolauto.csv').type('text/csv').send(out)
res.json(out)
})
}
const password=z.string().min(10).refine(s=>Buffer.byteLength(s)<=72),email=z.email().max(180)
const session=(req,res,u)=>{res.cookie('ja_auth',sign({sub:u.id,version:u.version,space:req.space}),{...opts,maxAge:28800000});return clean(u)}
route('get','/health','public',d=>({ok:true,storage:persistent?'postgresql':'memory',vehicles:d.vehicles.length,version:1}))
const identity=u=>({user:u?clean(u):null,demo:!persistent,accounts:persistent?[]:identities.map(a=>({name:a,email:a+'@jolauto.test',password:demoPassword}))})
route('get','/auth/me','public',(d,u)=>identity(u))
route('get','/bootstrap','public',(d,u)=>({
...identity(u),
cars:d.vehicles.filter(v=>v.status==='available').map(v=>({...v,tariffs:d.vehicle_tariffs.filter(t=>t.vehicle_id===v.id)})),
locations:d.locations.filter(a=>a.is_active),
options:d.catalog_options.filter(a=>a.is_active),
favorites:u?.role==='customer'?d.favorites.filter(a=>a.user_id===u.id).map(a=>a.vehicle_id):[]
}))
route('post','/auth/login','public',async(d,u,x,p,req,res)=>{
const a=d.users.find(a=>a.email===String(x.email).trim().toLowerCase())
must(typeof x.password==='string'&&Buffer.byteLength(x.password)<=72&&a&&await bcrypt.compare(x.password,a.password_hash),401,'credentials')
must(!a.is_blocked,403,'blocked');audit(d,a,'login','users',a);return session(req,res,a)})
route('post','/auth/logout','public',(d,u,x,p,req,res)=>{res.clearCookie('ja_auth',opts);return {ok:true}})
route('post','/auth/register','public',async(d,u,x,p,req,res)=>{
let a=z.object({full_name:z.string().trim().min(3).max(120),phone:z.string().transform(normalizeKzPhone).pipe(z.string().regex(/^\+7\d{10}$/)),email,password,consent:z.literal(true)}).parse(x)
a.email=a.email.toLowerCase();must(!d.users.some(r=>r.email===a.email),409,'email_taken')
let r={id:id(),full_name:a.full_name,phone:a.phone,email:a.email,password_hash:await bcrypt.hash(a.password,12),role:'customer',doc_status:'unverified',version:1,created_at:now(),is_blocked:false}
d.users.push(r);audit(d,r,'consent.accepted','users',r);return session(req,res,r)})
route('post','/auth/forgot','public',async(d,u,x)=>{
const address=email.parse(x.email).toLowerCase()
if(persistent)must(process.env.RESEND_API_KEY&&process.env.MAIL_FROM,503,'mail_required')
let a=d.users.find(a=>a.email===address&&!a.is_blocked)
if(a){let token=secret();change(d,a,'users',a,{reset_hash:digest(token),reset_until:new Date(Date.now()+900000).toISOString()},'password.request')
if(!persistent)return {ok:true,inbox:token}
let response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.MAIL_FROM,to:address,subject:'JolAuto · Кіру / Вход',text:'Код (15 мин) '+token}),signal:AbortSignal.timeout(6000)})
must(response.ok,503,'mail_required')}
return {ok:true}})
route('post','/auth/reset','public',async(d,u,x)=>{
let a=d.users.find(r=>r.reset_hash===digest(String(x.token))&&Date.parse(r.reset_until)>Date.now());must(a,400,'invalid_token');change(d,a,'users',a,{version:a.version+1,reset_hash:null,reset_until:null,password_hash:await bcrypt.hash(password.parse(x.password),12)},'password.reset');return {ok:true}})
route('patch','/profile','user',async(d,u,x,p,req,res)=>{
must(typeof x.current==='string'&&await bcrypt.compare(x.current,u.password_hash),403)
change(d,u,'users',u,{password_hash:await bcrypt.hash(password.parse(x.password),12),version:u.version+1,reset_hash:null,reset_until:null},'password.changed')
return session(req,res,u)})
route('delete','/profile','customer',(d,u,x,p,req,res)=>{
const bs=d.bookings.filter(b=>b.user_id===u.id)
must(!bs.some(b=>['active','return_pending','disputed','confirmed','pending','awaiting_verification'].includes(b.status)),409,'close_bookings')
let bids=new Set(bs.map(a=>a.id)),ins=new Set()
for(let a of bs)Object.assign(a,{extra_driver_name:null,delivery_address:null,disputed_comment_customer:null,cancel_reason:null,pickup_code_4d:null})
for(let a of d.inspections.filter(a=>bids.has(a.booking_id))){ins.add(a.id);Object.assign(a,{signature_data_url:null,photos_json:[],notes:null})}
for(let a of d.inspection_damages.filter(a=>ins.has(a.inspection_id)))Object.assign(a,{comment:null,photo_path:null})
for(let a of d.payments_ledger.filter(a=>bids.has(a.booking_id)))Object.assign(a,{note:a.kind,attachment_path:null})
for(let t of ['user_documents','notifications','favorites','reviews'])d[t]=d[t].filter(r=>r.user_id!==u.id)
removeFiles(d,u,r=>r.user_id===u.id)
for(let a of d.audit_logs)if(a.actor_id===u.id||a.entity_id===u.id||bids.has(a.entity_id))a.old_value_json=a.new_value_json=null
change(d,u,'users',u,{full_name:'—',email:id()+'@deleted.invalid',phone:'',is_blocked:true,version:u.version+1,doc_status:'unverified',password_hash:'deleted',reset_hash:null,reset_until:null},'consent.revoked')
res.clearCookie('ja_auth',opts);return {ok:true}})
route('get','/quiz','public',(d,u,x)=>quizQuestions(x.mode,x.lang))
route('post','/quiz/grade','public',(d,u,x)=>gradeQuiz(x))
route('post','/chat','public',(d,u,x)=>chatReply(d,x))
rentals(route);admin(route)
app.use((req,res)=>res.status(404).json({error:'not_found'}))
app.use((e,req,res,next)=>{let status=e instanceof z.ZodError?400:e.status||(['23505','23503'].includes(e.code)?409:500)
if(status>=500)console.error(e.name,e.code||status)
res.status(status).json({error:e instanceof z.ZodError?'invalid_input':e.status&&/^[a-z_]+$/.test(e.message)?e.message:status===500?'internal_error':'invalid_input'})})
export default app

