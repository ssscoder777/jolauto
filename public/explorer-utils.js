const keys=['query','sort','class','drive_type','engine_volume','transmission','fuel_type','seats','location_id','min','max','cp','saved']
const sorts=new Set(['asc','desc','new',''])
const normal=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').trim()
export function parseFilters(input){
 const source=input instanceof URLSearchParams?Object.fromEntries(input):input||{},out={}
 for(const k of keys){
  const v=source[k]
  if(v==null||v==='')continue
  if(['min','max','seats','engine_volume'].includes(k)){
   const n=Number(v)
   if(Number.isFinite(n)&&n>=0&&n<=1e8)out[k]=String(n)
  }else if(k==='sort'){if(sorts.has(v))out[k]=v}
  else if(['cp','saved'].includes(k)){if(v===true||v==='on'||v==='1')out[k]='1'}
  else if(typeof v==='string')out[k]=v.trim().slice(0,100)
 }
 return out
}
export function visibleFleet(rows,filter={},favorites=[]){
 const f=parseFilters(filter),saved=new Set(favorites)
 const result=rows.filter(v=>{
  const price=Number(v.price_per_day),hay=normal([v.brand,v.model,v.class,v.fuel_type].join(' '))
  if(f.query&&!normal(f.query).split(/\s+/).every(word=>hay.includes(word)))return false
  if(f.min&&price<Number(f.min)||f.max&&price>Number(f.max))return false
  if(f.seats&&Number(v.seats)<Number(f.seats))return false
  if(f.cp&&!Array.isArray(v.features_json))return false
  if(f.cp&&!v.features_json.some(x=>normal(x)==='carplay'))return false
  if(f.saved&&!saved.has(v.id))return false
  return ['class','drive_type','engine_volume','transmission','fuel_type','location_id'].every(k=>f[k]===undefined||String(v[k])===f[k])
 })
 if(f.sort==='asc'||f.sort==='desc')result.sort((a,b)=>(Number(a.price_per_day)-Number(b.price_per_day))*(f.sort==='desc'?-1:1))
 if(f.sort==='new')result.sort((a,b)=>Number(b.year)-Number(a.year))
 return result
}
export function activeFilters(f){return Object.keys(parseFilters(f)).filter(k=>k!=='sort').length}
export function cleanIds(value,limit){
 return Array.isArray(value)?[...new Set(value.filter(v=>typeof v==='string'&&v.length>0&&v.length<=100))].slice(0,limit):[]
}
export function toggleCompare(ids,id,limit=3){
 const list=cleanIds(ids,limit)
 if(list.includes(id))return {ids:list.filter(x=>x!==id),full:false}
 if(list.length>=limit)return {ids:list,full:true}
 return {ids:[...list,id],full:false}
}
export function rememberRecent(ids,id,limit=8){
 return cleanIds([id,...cleanIds(ids,limit).filter(x=>x!==id)],limit)
}
export function routeValid(start,end,now=Date.now()){
 const a=Date.parse(start),b=Date.parse(end)
 return Number.isFinite(a)&&Number.isFinite(b)&&a>=now-60000&&b>a&&b-a<=365*86400000
}
export function storageIds(key,max){
 try{return cleanIds(JSON.parse(localStorage.getItem(key)||'[]'),max)}catch{return []}
}
export function writeIds(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
