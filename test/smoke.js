import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {once} from 'node:events'
let root=process.env.BASE_URL,server
if(!root){let api=(await import('../api/index.js')).default;server=api.listen(0,'127.0.0.1');await once(server,'listening');root='http://127.0.0.1:'+server.address().port}
const jars={},run=Math.random().toString(36).slice(2,8)
let space=''
async function api(actor,method,path,body,expected=200){
const r=await fetch(root+'/api/'+path,{method,headers:{'Content-Type':'application/json',Cookie:[space,jars[actor]].filter(Boolean).join('; ')},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(25000)})
for(let header of r.headers.getSetCookie()){let val=header.split(';')[0];if(val.startsWith('ja_space='))space=val;if(val.startsWith('ja_auth='))jars[actor]=val}
let txt=await r.text(),data
try{data=JSON.parse(txt)}catch{data=txt}
console.log(actor,method,path.split('?')[0],r.status)
assert.equal(r.status,expected,JSON.stringify(data?.error||String(data).slice(0,100)))
return data}
const get=(a,p,s)=>api(a,'GET',p,null,s),post=(a,p,b,s)=>api(a,'POST',p,b,s)
const photo=i=>'data:image/jpeg;base64,'+readFileSync(new URL('../public/assets/view'+i+'.jpg',import.meta.url)).toString('base64')
const iso=h=>new Date(Date.now()+h*3600000).toISOString()
async function test(){
let health=await get('guest','health');assert.equal(health.ok,true)
if(process.env.BASE_URL)assert.equal(health.storage,'memory')
const me=await get('guest','auth/me')
for(let a of ['customer','customer2','manager','admin'])await post(a,'auth/login',me.accounts.find(r=>r.name===a)||{email:a+'@jolauto.test',password:'Almaty!2027'})
let c='customer',m='manager',a='admin',other='customer2'
await get(c,'admin/users',403);await get(c,'bookings/JA-2041',403)
await get(c,'files/customer2license',403);await get(c,'documents/customer2license',403)
let x={vehicle_id:'1',pickup_location_id:'1',return_location_id:'2',start_at:iso(.05),end_at:iso(24),final_total:1,protection_tier:'plus'}
let quote=await post('guest','bookings/quote',x);assert.equal(quote.days,1);assert.equal(quote.base_total,24000);assert(quote.final_total>=29000)
await post(c,'bookings/quote',{...x,delivery:true},400)
await post(c,'bookings',x,400)
x={...x,payment_method:'test_card',payment_confirmed:true,payment_amount:quote.final_total}
await post(c,'bookings',{...x,payment_method:'test_declined'},402)
await post(c,'bookings',{...x,payment_amount:1},409)
let b=await post(c,'bookings',x);assert.equal(b.final_total,quote.final_total)
await post(other,'bookings',x,409)
await post(m,'manager/blocks',{vehicle_id:'1',type:'wash',start_at:iso(25),end_at:iso(26)},409)
await post(m,'manager/blocks',{vehicle_id:'1',type:'maintenance',start_at:iso(54),end_at:iso(60)})
await post(c,'bookings/'+b.id+'/extend',{end_at:iso(53)},409)
await post(c,'bookings/'+b.id+'/extend',{end_at:iso(49)})
const photos_json=[0,1,2,3,4].map(photo)
let insp={booking_id:b.id,type:'pickup',odometer_km:1000,fuel_level:40,signed:true,photos_json,pickup_code_4d:b.pickup_code_4d}
await post(m,'inspections',{...insp,pickup_code_4d:'0000'},403)
await post(m,'inspections',{...insp,photos_json:photos_json.slice(1)},400)
let active=await post(m,'inspections',insp);assert.equal(active.status,'active')
await get(other,active.inspections[0].photos_json[0].slice(5),403)
await post(c,'bookings/'+b.id+'/return',{})
let end={...insp,type:'return',odometer_km:1550,fuel_level:37,damages:[{zone:'right',damage_type:'scratch',comment:'test',photo:photo(5)}]}
let fees=await post(m,'manager/return-quote',end);assert.equal(fees.mileage_overage_fee,4000);assert.equal(fees.fuel_fee,750)
let dispute=await post(m,'inspections',end);assert.equal(dispute.status,'disputed')
await post(c,'bookings/'+b.id+'/appeal',{comment:'Сверить фото'})
await post(a,'admin/fines',{booking_id:b.id,amount:5000,note:'Сергек'})
let done=await post(a,'admin/disputes/'+b.id+'/resolve',{amount:1300,note:'Акт'});assert.equal(done.status,'completed');assert(done.payments.some(r=>r.amount===-48700))
await post(c,'reviews',{booking_id:b.id,rating:5,comment:'Всё хорошо'})
let y={...x,vehicle_id:'14'};y.payment_amount=(await post(other,'bookings/quote',y)).final_total;let d=await post(other,'bookings',y);assert.equal(d.status,'awaiting_verification')
await post(m,'manager/verify/customer2',{approve:false},400);await post(m,'manager/verify/customer2',{approve:false,reject_reason:'Блик'})
let doc={doc_type:'license',expires_at:iso(2000),file:photo(1)}
await post(other,'documents',{...doc,file:'data:image/jpeg;base64,dGVzdA=='},415)
await post(other,'documents',doc)
await post(m,'manager/verify/customer2',{approve:true})
let ok=await get(other,'bookings/'+d.id);assert.match(ok.pickup_code_4d,/^\d{4}$/)
await post(m,'inspections',{...insp,booking_id:d.id,pickup_code_4d:ok.pickup_code_4d})
let clean=await post(m,'inspections',{...insp,booking_id:d.id,type:'return'});assert.equal(clean.status,'completed');assert(clean.payments.some(r=>r.kind==='deposit_refund'&&r.amount===-50000))
assert((await get(a,'admin/payments_ledger.csv')).includes(b.id));assert((await get(a,'admin/audit_logs?entity_id='+b.id)).some(r=>r.action==='booking.completed'))
await post('bad-phone','auth/register',{email:run+'-bad@example.test',password:'Temp-Test-345',phone:'+7 777 123-45-6',full_name:'Demo Test',consent:true},400)
let temp=await post('temp','auth/register',{email:run+'@example.test',password:'Temp-Test-345',phone:'8 (777) 123-45-67',full_name:'Demo Test',consent:true})
assert.equal(temp.phone,'+77771234567')
let lq={...x,start_at:iso(80),end_at:iso(110)};lq.payment_amount=(await post('temp','bookings/quote',lq)).final_total;let late=await post('temp','bookings',lq)
let cancelled=await post('temp','bookings/'+late.id+'/cancel',{reason:'test'});assert.equal(cancelled.payments.reduce((s,p)=>s+p.amount,0),0)
await api('temp','DELETE','profile');assert((await get(a,'admin/users')).find(t=>t.id===temp.id).is_blocked)
console.log('PASS',health.storage)}
try{await test()}finally{if(server){server.close();await (await import('../lib/store.js')).pool?.end()}}
