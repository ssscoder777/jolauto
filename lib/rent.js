import {z} from 'zod'
import {confirmTestPayment} from './payment.js'
import {must,price,refund,returnFees,instant,H} from './pricing.js'
import {available,occupied,reserve} from './availability.js'
import {id,by,own,add,code,move,pay,notice,detail,history,masked,now,change,file,removeFiles,readFile,audit} from './core.js'
const str=z.string().trim().min(1).max(650),reading=z.object({odometer_km:z.number().int().min(0).max(3000000),fuel_level:z.number().min(0).max(250)})
const damage=z.object({zone:z.enum(['left','right','front','rear','roof']),damage_type:z.enum(['chip','scratch','dent']),comment:str,photo:z.string()})
function create(d,u,x,client){
must(client.role==='customer'&&!client.is_blocked,403)
let q=price(d,x);must(Date.parse(q.start_at)>=Date.now()-5*60000,400,'past');reserve(d,q)
if(u.role==='customer')confirmTestPayment(x,q.final_total)
let status=client.doc_status==='verified'&&d.user_documents.filter(a=>a.user_id===client.id&&a.verified_at&&Date.parse(a.expires_at)>Date.parse(q.end_at)).length===2?'confirmed':client.doc_status==='pending'?'awaiting_verification':'pending'
let b=add(d,u,'bookings',{...q,id:'JA-'+id().slice(0,12),user_id:client.id,status,pickup_code_4d:status==='confirmed'?code():null,created_at:now()})
pay(d,u,b,'prepayment',q.final_total,'test_payment');notice(d,b);return detail(d,u,b)
}
export function rentals(route){
const pub='public',customer='customer',staff='manager admin'
route('get','/locations',pub,d=>d.locations.filter(a=>a.is_active))
route('get','/options',pub,d=>d.catalog_options.filter(a=>a.is_active))
route('get','/vehicles',pub,(d,u,q)=>d.vehicles.filter(v=>v.status==='available'&&(!q.start_at||!q.end_at||available(d,{...q,vehicle_id:v.id}))).map(v=>({...v,tariffs:d.vehicle_tariffs.filter(a=>a.vehicle_id===v.id)})))
route('get','/vehicles/:id',pub,(d,u,x,p)=>by(d.vehicles.filter(a=>a.status==='available'),p.id))
route('post','/bookings/quote',pub,(d,u,x)=>{let q=price(d,x);return {...q,available:available(d,q)}})
route('get','/bookings','user',(d,u)=>d.bookings.filter(b=>u.role!=='customer'||b.user_id===u.id).map(b=>detail(d,u,b)).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)))
route('get','/bookings/:id','user',(d,u,x,p)=>detail(d,u,by(d.bookings,p.id)))
route('post','/bookings',customer,(d,u,x)=>create(d,u,x,u))
route('post','/manager/bookings',staff,(d,u,x)=>create(d,u,x,by(d.users,x.user_id)))
for(let op of ['extend','cancel','return','appeal','submit'])route('post','/bookings/:id/'+op,'user',(d,u,x,p)=>{
let b=by(d.bookings,p.id);own(u,b)
if(op==='extend'){
must(['confirmed','active'].includes(b.status),409)
let end_at=instant(x.end_at||x.extended_to)
must(Date.parse(end_at)>Date.parse(b.end_at));let q=price(d,{...b,end_at})
reserve(d,q,b.id);let diff=q.final_total-b.final_total
change(d,u,'bookings',b,{...q,deposit_amount:b.deposit_amount,extended_to:end_at},'booking.extended');pay(d,u,b,'extension_fee',diff);notice(d,b)
}else if(op==='cancel'){
must(['pending','awaiting_verification','confirmed'].includes(b.status),409)
move(d,u,b,'cancelled',{cancel_reason:str.parse(x.reason||'Отмена'),pickup_code_4d:null});pay(d,u,b,'prepayment',-refund(b),'refund')
}else if(op==='return'){must(b.status==='active',409);move(d,u,b,'return_pending')}
else if(op==='appeal'){must(b.status==='disputed'&&u.id===b.user_id,403);move(d,u,b,'disputed',{disputed_comment_customer:str.parse(x.comment)})}
else{must(b.status==='pending'&&u.doc_status==='pending',409);move(d,u,b,'awaiting_verification')}
return detail(d,u,b)})
route('get','/favorites',customer,(d,u)=>d.favorites.filter(a=>a.user_id===u.id))
route('post','/favorites',customer,(d,u,x)=>{let v=by(d.vehicles,x.vehicle_id);let a=d.favorites.find(a=>a.user_id===u.id&&a.vehicle_id===v.id)
if(a){d.favorites=d.favorites.filter(r=>r!==a);audit(d,u,'favorite.delete','favorites',a,a)}else add(d,u,'favorites',{user_id:u.id,vehicle_id:v.id})
return {saved:!a}})
route('get','/notifications','user',(d,u)=>d.notifications.filter(a=>a.user_id===u.id))
route('post','/notifications/:id/read','user',(d,u,x,p)=>{let a=by(d.notifications,p.id);must(a.user_id===u.id,403);return change(d,u,'notifications',a,{is_read:true})})
route('get','/reviews',pub,(d,u,x)=>d.reviews.filter(a=>!a.is_hidden&&(!x.vehicle_id||a.vehicle_id===x.vehicle_id)).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)).map(({id,vehicle_id,rating,comment,admin_reply,created_at})=>({id,vehicle_id,rating,comment,admin_reply,created_at})))
route('post','/reviews',customer,(d,u,x)=>{let b=by(d.bookings,x.booking_id);own(u,b);must(b.status==='completed'&&!d.reviews.some(r=>r.booking_id===b.id),409);return add(d,u,'reviews',{id:id(),booking_id:b.id,user_id:u.id,vehicle_id:b.vehicle_id,rating:z.number().int().min(1).max(5).parse(x.rating),comment:str.parse(x.comment),is_hidden:false,created_at:now()})})
route('get','/files/:id','user',(d,u,x,p)=>readFile(d,u,p.id))
route('get','/documents','user',(d,u)=>d.user_documents.filter(a=>u.role!=='customer'||a.user_id===u.id))
route('get','/documents/:id','user',(d,u,x,p)=>{let a=by(d.user_documents,p.id);own(u,a);return a})
route('post','/documents',customer,async(d,u,x)=>{
let doc_type=z.enum(['license','id_card']).parse(x.doc_type),expires_at=instant(x.expires_at)
must(Date.parse(expires_at)>Date.now(),400,'expired')
let previous=d.user_documents.find(a=>a.user_id===u.id&&a.doc_type===doc_type)
let file_path=await file(d,u,u.id,null,x.file)
if(previous){removeFiles(d,u,f=>previous.file_path==='/api/files/'+f.id);d.user_documents=d.user_documents.filter(a=>a!==previous);audit(d,u,'document.delete','user_documents',previous,previous)}
let a=add(d,u,'user_documents',{id:id(),user_id:u.id,doc_type,expires_at,file_path,created_at:now()})
let docs=d.user_documents.filter(r=>r.user_id===u.id)
let ready=docs.length===2&&!docs.some(r=>r.reject_reason)
change(d,u,'users',u,{doc_status:ready?'pending':docs.some(r=>r.reject_reason)?'rejected':'unverified'})
if(ready)for(let b of d.bookings.filter(b=>b.user_id===u.id&&['pending','confirmed'].includes(b.status)))move(d,u,b,'awaiting_verification',{pickup_code_4d:null})
return a})
route('get','/manager/queue',staff,d=>d.users.filter(a=>a.role==='customer'&&!a.is_blocked).map(masked))
route('post','/manager/verify/:id',staff,(d,u,x,p)=>{
let client=by(d.users,p.id),docs=d.user_documents.filter(r=>r.user_id===p.id)
must(client.role==='customer'&&docs.length===2&&client.doc_status==='pending',409,'documents_required')
let approve=z.boolean().parse(x.approve)
let waiting=d.bookings.filter(b=>b.user_id===client.id&&b.status==='awaiting_verification')
if(approve){must(docs.every(a=>Date.parse(a.expires_at)>Math.max(Date.now(),...waiting.map(b=>Date.parse(b.end_at)))),400,'expired')
for(let a of docs)change(d,u,'user_documents',a,{verified_at:now(),verified_by:u.id,reject_reason:null})
for(let b of waiting)move(d,u,b,'confirmed',{pickup_code_4d:code()})}
else{let a=docs.find(a=>a.doc_type===(x.doc_type||'license'));must(a);change(d,u,'user_documents',a,{verified_by:u.id,verified_at:null,reject_reason:str.parse(x.reject_reason)})}
change(d,u,'users',client,{doc_status:approve?'verified':'rejected'})
d.notifications.push({id:id(),user_id:client.id,title_ru:'Документы',title_kz:'Құжаттар',body_ru:approve?'Одобрено':x.reject_reason,body_kz:approve?'Мақұлданды':x.reject_reason,link:'/account.html',is_read:false,created_at:now()})
return masked(client)})
route('get','/manager/calendar',staff,d=>({bookings:d.bookings.filter(b=>occupied.includes(b.status)).map(({id,vehicle_id,start_at,end_at,status})=>({id,vehicle_id,start_at,end_at,status})),blocks:d.vehicle_blocks,buffer:d.app_settings.find(a=>a.key==='buffer').value_json}))
route('post','/manager/blocks',staff,(d,u,x)=>{let r={id:id(),vehicle_id:by(d.vehicles,x.vehicle_id).id,type:z.enum(['maintenance','wash','other']).parse(x.type),start_at:instant(x.start_at),end_at:instant(x.end_at),note:str.parse(x.note||x.type),created_by:u.id,created_at:now()};must(r.start_at<r.end_at);reserve(d,r);return add(d,u,'vehicle_blocks',r)})
route('delete','/manager/blocks/:id',staff,(d,u,x,p)=>{let r=by(d.vehicle_blocks,p.id);d.vehicle_blocks=d.vehicle_blocks.filter(a=>a!==r);audit(d,u,'block.delete','vehicle_blocks',r,r);return {ok:true}})
route('post','/manager/bookings/:id/status',staff,(d,u,x,p)=>{let b=by(d.bookings,p.id);must(['pending','confirmed','awaiting_verification'].includes(b.status),409);let status=z.enum(['no_show','rejected']).parse(x.status);if(status==='no_show')must(b.status==='confirmed'&&Date.parse(b.start_at)<=Date.now(),409);move(d,u,b,status,{cancel_reason:str.parse(x.reason),pickup_code_4d:null});if(status==='rejected')pay(d,u,b,'prepayment',-b.final_total,'refund');return detail(d,u,b)})
route('get','/inspections','user',(d,u,q)=>{let b=by(d.bookings,q.booking_id);own(u,b);return history(d,b)})
route('post','/manager/return-quote',staff,(d,u,x)=>{let b=by(d.bookings,x.booking_id);return returnFees(b,history(d,b).find(i=>i.type==='pickup'),reading.parse(x))})
route('post','/inspections',staff,async(d,u,x)=>{
let b=by(d.bookings,x.booking_id),type=z.enum(['pickup','return']).parse(x.type),pickup=type==='pickup'
must(pickup?b.status==='confirmed':['active','return_pending'].includes(b.status),409,'status')
if(pickup){must(b.pickup_code_4d&&b.pickup_code_4d===x.pickup_code_4d,403,'code');let client=by(d.users,b.user_id);must(!client.is_blocked&&client.doc_status==='verified'&&d.user_documents.filter(a=>a.user_id===client.id&&a.verified_at&&Date.parse(a.expires_at)>Math.max(Date.now(),Date.parse(b.end_at))).length===2,409,'documents_required');must(!d.bookings.some(a=>a.vehicle_id===b.vehicle_id&&['active','return_pending'].includes(a.status)),409)}
const data=reading.parse(x),photos=z.array(z.string()).length(5).parse(x.photos_json),damages=z.array(damage).max(8).parse(x.damages||[])
must(x.signed===true||x.signature_data_url==='accepted',400,'signature')
let fees=pickup?{mileage_overage_fee:0,fuel_fee:0,late_fee:0}:returnFees(b,history(d,b).find(i=>i.type==='pickup'),data)
let save=s=>file(d,u,b.user_id,b.id,s),photos_json=[]
for(const a of photos)photos_json.push(await save(a))
let r=add(d,u,'inspections',{id:id(),booking_id:b.id,type,manager_id:u.id,...data,photos_json,...fees,signature_data_url:'accepted',signed_at:now(),notes:z.string().max(600).parse(x.notes||'')})
for(let {photo,...a} of damages)add(d,u,'inspection_damages',{id:id(),inspection_id:r.id,...a,photo_path:await save(photo)})
if(pickup){pay(d,u,b,'deposit_hold',b.deposit_amount);move(d,u,b,'active',{pickup_code_4d:null})}
else{let amount=Object.values(fees).reduce((a,b)=>a+b,0)
if(amount)pay(d,u,b,'rental',amount,'return')
if(amount||damages.length)move(d,u,b,'disputed')
else{pay(d,u,b,'deposit_refund',-b.deposit_amount);move(d,u,b,'completed')}}
return detail(d,u,b)
})
}

