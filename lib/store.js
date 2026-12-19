import pg from 'pg'
pg.types.setTypeParser(1184, value=>new Date(value).toISOString())
import {seed} from '../db/seed.js'
import {must} from './pricing.js'
export const persistent=Boolean(process.env.DATABASE_URL)
export const pool=persistent?new pg.Pool({connectionString:process.env.DATABASE_URL,max:4,connectionTimeoutMillis:7000,idleTimeoutMillis:20000,allowExitOnIdle:true}):null
const tables=Object.keys(seed()),spaces=new Map()
const keys=t=>t==='favorites'?['user_id','vehicle_id']:t==='app_settings'?['key']:['id']
const key=(t,row)=>JSON.stringify(keys(t).map(k=>row[k]))
export async function persist(c,t,row){
const fields=Object.keys(row)
must(tables.includes(t)&&fields.every(x=>/^[a-z_0-9]+$/.test(x)))
const set=fields.filter(f=>!keys(t).includes(f)).map(f=>f+'=excluded.'+f).join(',')
await c.query('insert into '+t+' ('+fields.join(',')+') values ('+fields.map((_,i)=>'$'+(i+1)).join(',')+') on conflict ('+keys(t).join(',')+') do '+(set?'update set '+set:'nothing'),fields.map(f=>f.endsWith('_json')||f==='terms'?JSON.stringify(row[f]):row[f]))
}
async function flush(c,old,d){
for(const t of tables.slice().reverse()){
let keep=new Set(d[t].map(a=>key(t,a)))
for(const a of old[t])if(!keep.has(key(t,a)))await c.query('delete from '+t+' where '+keys(t).map((k,i)=>k+'=$'+(i+1)).join(' and '),keys(t).map(k=>a[k]))
}
for(const t of tables){
let prev=new Map(old[t].map(a=>[key(t,a),JSON.stringify(a)]))
for(const a of d[t])if(prev.get(key(t,a))!==JSON.stringify(a))await persist(c,t,a)
}
}
const empty=()=>Object.fromEntries(tables.map(t=>[t,[]]))
async function readSnapshot(fn,history,scope){
const selected=tables.filter(t=>(scope?scope.tables.includes(t):t!=='files'&&t!=='purge_queue')&&(history||t!=='audit_logs'))
if(!selected.length)return fn(empty())
const params=[]
const columns=selected.map(t=>{
let condition=''
if(t==='users'&&scope?.sessionOnly){params.push(scope.userId);condition=' WHERE id=$'+params.length}
if(t==='files'&&scope?.fileId){params.push(scope.fileId);condition=' WHERE id=$'+params.length}
return "(SELECT COALESCE(json_agg(r),'[]'::json) FROM "+t+" r"+condition+") AS "+t
})
const {rows}=await pool.query('SELECT '+columns.join(','),params)
return fn({...empty(),...rows[0]})
}
export async function transaction(space,write,fn,history=false,scope=null){
if(!pool){
let s=spaces.get(space)
if(!s){for(const [k,v] of spaces)if(Date.now()-v.used>3600000&&!v.busy)spaces.delete(k)
if(spaces.size>=80){const first=[...spaces].find(([,v])=>!v.busy);must(first,503);spaces.delete(first[0])}
s={data:seed(),tail:Promise.resolve(),busy:0};spaces.set(space,s)}
s.used=Date.now();s.busy++
let release;const wait=s.tail;s.tail=new Promise(r=>release=r)
await wait
try{const d=write?structuredClone(s.data):s.data;const result=await fn(d);if(write){must(Buffer.byteLength(JSON.stringify(d))<=12e6,413,'space_limit');s.data=d}return result}finally{s.busy--;release()}
}
if(!write)return readSnapshot(fn,history,scope)
const c=await pool.connect()
try{
await c.query('BEGIN; SELECT pg_advisory_xact_lock(5131007)')
const needsFiles=!scope||['/documents','/profile','/inspections'].includes(scope.path)
const selected=tables.filter(t=>(t!=='audit_logs'||history)&&(t!=='files'||needsFiles))
const batches=await c.query(selected.map(t=>'SELECT * FROM '+t).join(';'))
const d=empty()
selected.forEach((t,i)=>{d[t]=batches[i].rows})
const old=structuredClone(d)
let out=await fn(d)
if(write)await flush(c,old,d)
await c.query('commit')
return out
}catch(e){await c.query('rollback');throw e}finally{c.release()}
}

