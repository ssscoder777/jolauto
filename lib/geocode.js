import {BOUNDS,CENTER,inArea,normal,localPlaces} from '../public/geodata.js'
const PUBLIC_KEYS=new Set(['highway','amenity','tourism','leisure','shop','public_transport','railway','historic','aeroway','office','place'])
const cache=new Map()
let nextRequest=0
const clip=(x,n=160)=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n):''
export function normalizedQuery(value){
 if(typeof value!=='string')return null
 const q=value.trim().replace(/\s+/g,' ')
 // Do not forward contact details or private unit/flat information.
 if(q.length<3||q.length>90||/[@<>]|\b\d{7,}\b|(?:\+?7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}|(?:квартир|подъезд|офис\s*\d|пәтер|apt\.?\s*\d)/iu.test(q))return null
 if(!/\p{L}/u.test(q))return null
 return q
}
export function photonResults(json){
 if(!Array.isArray(json?.features))return []
 const seen=new Set(),out=[]
 for(const f of json.features){
  if(f?.geometry?.type!=='Point'||!Array.isArray(f.geometry.coordinates))continue
  const [lng,lat]=f.geometry.coordinates,p=f.properties||{}
  if(!inArea(lat,lng)||String(p.countrycode||'').toUpperCase()!=='KZ'||!PUBLIC_KEYS.has(p.osm_key))continue
  const label=clip(p.name||p.street)
  if(!label)continue
  const address=[clip(p.street,90),clip(p.housenumber,20),clip(p.city||p.district||'Алматы',90)].filter(Boolean).join(', ').slice(0,200)
  const key=normal(label)+'|'+lat.toFixed(4)+'|'+lng.toFixed(4)
  if(seen.has(key))continue
  seen.add(key);out.push({id:'osm-'+clip(String(p.osm_type||''),4)+clip(String(p.osm_id||out.length),32),label,address,lat:+lat.toFixed(5),lng:+lng.toFixed(5),source:'photon'})
  if(out.length===6)break
 }
 return out
}
export async function searchPublicPlaces({query,lang='ru'}={},fetcher=fetch,{now=Date.now,throttle=true}={}){
 const q=normalizedQuery(query)
 if(!q)return {status:'invalid',results:[]}
 const key=normal(q)+'|'+lang,at=now(),hit=cache.get(key)
 const local=localPlaces(q,lang)
 if(hit&&hit.expires>at)return {status:'online',results:hit.results}
 // Single instance rate guard, low-volume demo only; no persistence or logging of queries.
 if(throttle&&at<nextRequest)return {status:'busy',results:local}
 if(throttle)nextRequest=at+1200
 try{
  const url=new URL('https://photon.komoot.io/api')
  url.search=new URLSearchParams({q,bbox:BOUNDS.join(','),lat:String(CENTER[0]),lon:String(CENTER[1]),limit:'8',countrycode:'KZ'})
  const response=await fetcher(url,{signal:AbortSignal.timeout(6500),redirect:'error',headers:{Accept:'application/json','Accept-Language':lang==='kz'?'kk,ru;q=0.9,en;q=0.5':'ru,kk;q=0.9,en;q=0.5'}})
  if(!response.ok)throw new Error('provider')
  const json=await response.json()
  const results=[...local,...photonResults(json).filter(p=>!local.some(v=>Math.abs(p.lat-v.lat)<.001&&Math.abs(p.lng-v.lng)<.001))].slice(0,8)
  if(cache.size>=80)cache.delete(cache.keys().next().value)
  cache.set(key,{expires:at+10*60*1000,results})
  return {status:'online',results}
 }catch{return {status:'offline',results:local}}
}
