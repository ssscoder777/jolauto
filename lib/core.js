const localFile=process.env.LOCAL_TEST==='1'&&!process.env.VERCEL&&process.env.DATABASE_URL&&['localhost','127.0.0.1'].includes(new URL(process.env.DATABASE_URL).hostname)
import {createCipheriv,createDecipheriv,hkdfSync,randomUUID,randomInt,randomBytes,createHash} from 'node:crypto'
import {must} from './pricing.js'
import {persistent} from './store.js'
import {put,del,get} from '@vercel/blob'
import sharp from 'sharp'
export const id=()=>randomUUID(),now=()=>new Date().toISOString(),code=()=>String(randomInt(1000,10000)),secret=()=>randomBytes(32).toString('hex'),digest=s=>createHash('sha256').update(s).digest('hex')
export const by=(rows,id)=>{const r=rows.find(a=>a.id===String(id));must(r,404,'not_found');return r}
export const own=(u,b)=>must(u.role!=='customer'||u.id===b.user_id,403,'forbidden')
export const clean=({password_hash,reset_hash,reset_until,version,...r})=>r
export const masked=u=>({...clean(u),email:u.email.slice(0,1)+'•••@•••',phone:'•••'+u.phone.slice(-2)})
export function audit(d,u,action,entity_type,row,old=null){
const scrub=o=>o?Object.fromEntries(Object.entries(o).filter(([k])=>!/(password|reset|email|phone|name|code_4d|address|comment|photo|path|notes?|signature|reason|body|token|title|plate|reply)/.test(k))):null
d.audit_logs.push({id:id(),actor_id:u.id,action,entity_type,entity_id:row.id||row.key||row.vehicle_id,old_value_json:scrub(old),new_value_json:action.endsWith('.delete')?null:scrub(row),created_at:now()})
}
export function change(d,u,t,r,patch,action=t+'.update'){let old={...r};Object.assign(r,patch);audit(d,u,action,t,r,old);return r}
export function add(d,u,t,r,action=t+'.create'){d[t].push(r);audit(d,u,action,t,r);return r}
export function notice(d,b){d.notifications.push({id:id(),user_id:b.user_id,title_ru:'Изменение брони',title_kz:'Бронь өзгерді',body_ru:b.id+' · '+b.status,body_kz:b.id+' · '+b.status,link:'/account.html',is_read:false,created_at:now()})}
export function move(d,u,b,status,patch={}){change(d,u,'bookings',b,{...patch,status},'booking.'+status);notice(d,b)}
export function pay(d,u,b,kind,amount,note=kind,attachment_path=null){must(Number.isSafeInteger(amount)&&Math.abs(amount)<2147483647);return add(d,u,'payments_ledger',{id:id(),booking_id:b.id,kind,amount,status:'posted',note,attachment_path,created_at:now()})}
export const history=(d,b)=>d.inspections.filter(i=>i.booking_id===b.id).map(i=>({...i,damages:d.inspection_damages.filter(a=>a.inspection_id===i.id)}))
export function detail(d,u,b){own(u,b);let {pickup_code_4d,...data}=b;const review=u.id===b.user_id&&d.reviews.find(r=>r.booking_id===b.id);return {...data,sample_media:d.users.some(a=>a.id===b.user_id&&a.email==='show.customer@jolauto.test'),...(review?{review:{rating:review.rating}}:{}),...(u.id===b.user_id&&b.status==='confirmed'?{pickup_code_4d}:{}),inspections:history(d,b),payments:d.payments_ledger.filter(a=>a.booking_id===b.id)}}
const docKey=(owner,key)=>hkdfSync('sha256',process.env.JWT_SECRET,key,'JolAuto/doc/v1/'+owner,32)
function sealDoc(owner,key,bytes){
const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',docKey(owner,key),iv)
const body=Buffer.concat([cipher.update(bytes),cipher.final()])
return 'doc1:'+Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64')
}
function openDoc(f){
const raw=Buffer.from(f.path.slice(5),'base64')
const cipher=createDecipheriv('aes-256-gcm',docKey(f.user_id,f.id),raw.subarray(0,12))
cipher.setAuthTag(raw.subarray(12,28))
return Buffer.concat([cipher.update(raw.subarray(28)),cipher.final()])
}
export async function file(d,u,owner,booking_id,data){
if(typeof data==='string'&&/^sample:(license|id_card|front|rear|left|right|panel|damage)$/.test(data)){
const doc=['sample:license','sample:id_card'].includes(data)
must(by(d.users,owner).email==='show.customer@jolauto.test'&&(doc?u.id===owner&&!booking_id:booking_id&&['manager','admin'].includes(u.role)),403,'forbidden')
const key=id();add(d,u,'files',{id:key,user_id:owner,booking_id,path:data,created_at:now()});return '/api/files/'+key
}
must(typeof data==='string'&&data.length<2900000,413,'file_size')
let m=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(data)
must(m,415,'image_only')
const raw=Buffer.from(m[2],'base64');must(raw.length<=2*1024*1024,413)
const img=sharp(raw,{limitInputPixels:18000000,failOn:'error'})
const meta=await img.metadata().catch(()=>null)
must(meta&&meta.format===m[1]&&meta.width>=32&&meta.height>=32,415,'mime')
const bytes=await img.rotate().resize({width:1400,height:1400,fit:'inside',withoutEnlargement:true}).jpeg({quality:80}).toBuffer().catch(()=>null)
must(bytes,415,'mime')
let key=id(),path
if(persistent&&!localFile&&!process.env.BLOB_READ_WRITE_TOKEN){
if(booking_id){const booking=by(d.bookings,booking_id);must(booking.user_id===owner&&['manager','admin'].includes(u.role),403,'forbidden')}
else must(u.role==='customer'&&u.id===owner,403,'forbidden')
const compact=await sharp(bytes).resize({width:booking_id?1200:800,height:booking_id?1200:800,fit:'inside',withoutEnlargement:true}).jpeg({quality:booking_id?72:65}).toBuffer()
must(compact.length<=400000,413,'file_size')
path=sealDoc(owner,key,compact)
}else if(persistent&&!localFile){must(process.env.BLOB_READ_WRITE_TOKEN,503,'storage_required');path=(await put('jolauto/'+key+'.jpg',bytes,{access:'private',contentType:'image/jpeg'})).pathname}
else path=bytes.toString('base64')
add(d,u,'files',{id:key,user_id:owner,booking_id,path,created_at:now()})
return '/api/files/'+key
}
export async function readFile(d,u,key){
const f=by(d.files,key);own(u,f)
if(f.path.startsWith('doc1:'))return openDoc(f)
if(/^sample:(license|id_card|front|rear|left|right|panel|damage)$/.test(f.path)){
const label=f.path.slice(7).replace('_',' ').toUpperCase()
return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#132a50"/><rect x="32" y="32" rx="18" width="576" height="296" fill="#edf4ff"/><g fill="#132a50" font-family="sans-serif"><text x="64" y="96" font-size="26">JolAuto</text><text x="64" y="194" font-size="44">${label}</text><text x="64" y="272" font-size="22">SAMPLE / NO VALID DOCUMENT</text></g></svg>`)).jpeg().toBuffer()}
if(f.path==='synthetic')return sharp(Buffer.from('<svg width="480" height="280" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#eaf2ff"/><text x="30" y="100" font-size="24">JolAuto / SAMPLE</text><text x="30" y="160" font-size="18">SYNTHETIC DOCUMENT</text></svg>')).jpeg().toBuffer()
if(!persistent||localFile)return Buffer.from(f.path,'base64')
let obj=await get(f.path,{access:'private'});must(obj?.stream,404)
return Buffer.from(await new Response(obj.stream).arrayBuffer())
}
export function removeFiles(d,u,predicate){
for(let f of d.files.filter(predicate)){if(persistent&&!localFile&&f.path!=='synthetic'&&!f.path.startsWith('sample:')&&!f.path.startsWith('doc1:'))d.purge_queue.push({id:f.id,path:f.path});audit(d,u,'file.delete','files',f,f)}
d.files=d.files.filter(f=>!predicate(f))
}
export async function purge(d){for(let item of [...d.purge_queue]){await del(item.path);d.purge_queue=d.purge_queue.filter(r=>r.id!==item.id)}}


