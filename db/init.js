import {readFileSync,writeFileSync} from 'node:fs'
import {pool} from '../lib/store.js'
import {seed} from './seed.js'
const sample=seed()
if(process.argv.includes('--generate')){
let sql='BEGIN;\n'
for(const [t,rows] of Object.entries(sample))for(let row of rows){
if(t==='users')row.password_hash='!'
sql+='INSERT INTO '+t+' SELECT * FROM jsonb_populate_record(NULL::'+t+',\''+JSON.stringify(row).replaceAll("'","''")+'\'::jsonb) ON CONFLICT DO NOTHING;\n'
}
writeFileSync('db/seed.sql',sql+'COMMIT;\n')
}else{
if(!pool)throw Error('DATABASE_URL required')
await pool.query(readFileSync('db/schema.sql','utf8'))
if(process.env.LOAD_SYNTHETIC==='1'){
await pool.query(readFileSync('db/seed.sql','utf8'))
if(process.env.LOCAL_TEST==='1'&&!process.env.VERCEL&&['localhost','127.0.0.1'].includes(new URL(process.env.DATABASE_URL).hostname))
await pool.query("update users set password_hash=$1 where password_hash='!' and email like '%@jolauto.test'",[sample.users[0].password_hash])
}
await pool.end()
}
