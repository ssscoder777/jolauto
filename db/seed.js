import {price,H} from '../lib/pricing.js'
export const demoPassword='Almaty!2027'
export const identities=['customer','customer2','manager','admin']
export const config={buffer:2,grace:2,night_start:22,night_end:8,night_fee:4000,km:80,litre:250,late_hour:2500,one_way:3000,delivery:5000,full_hours:48,partial_hours:24,partial_pct:50}
export function seed(day=Math.floor(Date.now()/86400000)*86400000){
const at=(d,h=5)=>new Date(day+(24*d+h)*H).toISOString(),created_at=at(-30)
const users=identities.map((id,i)=>({id,email:id+'@jolauto.test',full_name:['Айдана Сапар','Әли Нұр','Данияр Қасым','Алия Нұр'][i],phone:'+7000000000'+i,role:i<2?'customer':id,doc_status:i===0?'verified':i===1?'pending':'unverified',is_blocked:false,password_hash:'$2b$10$OyQI1iKXApGFZyVsh0YiB.h7Btk7wl.Qna/k1uWMU5ndA5v8m9V3C',version:1,created_at}))
const locations=[['Алматы-2','Алматы-2','Абылай хана, 1','Абылай хан, 1',43.274,76.94],['Аэропорт ALA','ALA әуежайы','Майлина, 2','Майлин, 2',43.352,77.04],['Центр','Орталық','Сатпаева, 22','Сәтбаев, 22',43.236,76.932],['Алматы-1','Алматы-1','Станционная, 1','Станция, 1',43.34,76.95]].map(([name_ru,name_kz,address_ru,address_kz,lat,lng],i)=>({id:String(i+1),name_ru,name_kz,address_ru,address_kz,lat,lng,pickup_fee:0,is_active:true}))
const vehicles=Array.from({length:14},(_,i)=>{let j=i%4;return {id:String(i+1),location_id:String((i%3)+1),brand:['Toyota','Hyundai','Kia','Toyota'][j],model:['Camry','Tucson','K5','RAV4'][j],year:2023+i%3,plate_masked:(218+i*17)+' J•• 02',transmission:'AT',fuel_type:'АИ-95',drive_type:j%2?'AWD':'FWD',engine_volume:[2.5,2,2,2.5][j],class:j%2?'SUV':'Sedan',seats:5,price_per_day:[24000,28000,22000,32000][j]+Math.floor(i/4)*1000,deposit_amount:50000,min_age:21,min_experience:2,allow_out_of_city:j!==2,mileage_limit_km:250,features_json:['CarPlay','camera','winter'],status:'available',image_url:'/assets/car'+j+'.webp'}})
const vehicle_tariffs=vehicles.flatMap(v=>[1,5,15].map((min_days,i)=>({id:v.id+'-'+i,vehicle_id:v.id,min_days,max_days:[4,14,null][i],daily_rate:v.price_per_day-i*2000})))
const catalog_options=[['basic','Базовый','Негізгі',0],['plus','Плюс','Плюс',2000],['full','Полный','Толық',4000],['driver','Второй водитель','Екінші жүргізуші',1000],['seat','Детское кресло','Балалар орындығы',1500],['rack','Багажник','Жүк салғыш',3000]].map(([code,title_ru,title_kz,price],i)=>({id:code,kind:i<3?'protection':'addon',code,title_ru,title_kz,price_mode:i===5?'flat':'per_day',price,is_active:true}))
const d={users,locations,vehicles,vehicle_tariffs,catalog_options,app_settings:Object.entries(config).map(([key,value_json])=>({key,value_json})),bookings:[],vehicle_blocks:[{id:'bl1',vehicle_id:'10',type:'wash',start_at:at(1),end_at:at(1,8),note:'Мойка',created_by:'manager',created_at},{id:'bl2',vehicle_id:'12',type:'maintenance',start_at:at(3),end_at:at(5),note:'ТО',created_by:'manager',created_at}],user_documents:[],inspections:[],inspection_damages:[],payments_ledger:[],notifications:[],favorites:[{user_id:'customer',vehicle_id:'1'}],reviews:[],audit_logs:[],files:[],purge_queue:[]}
for(const [i,status] of ['pending','awaiting_verification','confirmed','active','return_pending','completed','cancelled','rejected','no_show','disputed'].entries()){
const start=[7,5,1,-1,-3,-9,-8,-7,-5,-6][i],id='JA-'+(2040+i),user_id=i<2?'customer2':'customer'
const b={...price(d,{vehicle_id:String(i+2),start_at:at(start),end_at:at(start+3)}),id,user_id,status,pickup_code_4d:i===2?'4826':null,created_at:at(start-2)}
d.bookings.push(b)
const pay=(kind,amount,note=kind)=>d.payments_ledger.push({id:id+kind,booking_id:id,kind,amount,note,status:'posted',created_at:at(start)})
if(![6,7,8].includes(i))pay('prepayment',b.final_total)
if([3,4,5,9].includes(i)){
pay('deposit_hold',50000)
for(let j=0;j<([5,9].includes(i)?2:1);j++){
const inspection_id=id+'-'+j
d.inspections.push({id:inspection_id,booking_id:id,type:j?'return':'pickup',manager_id:'manager',odometer_km:48200+j*350,fuel_level:40,photos_json:Array.from({length:5},(_,k)=>'/assets/view'+k+'.jpg'),mileage_overage_fee:0,fuel_fee:0,late_fee:0,signature_data_url:'accepted',signed_at:at(start+3*j),notes:''})
if(i===9&&j)d.inspection_damages.push({id:'dg1',inspection_id,zone:'right',damage_type:'scratch',comment:'Сызат',photo_path:'/assets/view5.jpg'})
}}
if(i===9){b.disputed_comment_customer='Царапина была при выдаче';pay('fine',5000,'Сергек')}
if(i===5){pay('deposit_refund',-50000);d.reviews.push({id:'r1',booking_id:id,user_id,vehicle_id:b.vehicle_id,rating:5,comment:'Көлік таза, уақытында алдым.',is_hidden:false,created_at:at(-5)})}
d.audit_logs.push({id:'ev'+i,actor_id:'manager',action:'booking.created',entity_type:'bookings',entity_id:id,old_value_json:null,new_value_json:{status},created_at:b.created_at})
}
for(const user_id of identities.slice(0,2))for(const doc_type of ['license','id_card']){
let id=user_id+doc_type
d.user_documents.push({id,user_id,doc_type,file_path:'/api/files/'+id,expires_at:at(365),verified_by:user_id==='customer'?'manager':null,verified_at:user_id==='customer'?created_at:null,created_at})
d.files.push({id,user_id,path:'synthetic',created_at})
}
d.notifications.push({id:'n1',user_id:'customer',title_ru:'Бронь подтверждена',title_kz:'Бронь расталды',body_ru:'Код в карточке JA-2042',body_kz:'Код JA-2042 бөлімінде',link:'/account.html',is_read:false,created_at})
return d
}
