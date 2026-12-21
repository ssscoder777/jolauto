import test from 'node:test'
import assert from 'node:assert/strict'
import {localPlaces,inArea,pointDistance,coordinatePoint,validPoint} from '../public/geodata.js'
import {searchPublicPlaces,normalizedQuery,photonResults} from '../lib/geocode.js'
import {visibleFleet,parseFilters,toggleCompare,rememberRecent,routeValid,activeFilters} from '../public/explorer-utils.js'
import {chatReply} from '../lib/guide.js'
const fleet=[
 {id:'a',brand:'Toyota',model:'Camry',price_per_day:24000,year:2024,class:'Sedan',seats:5,engine_volume:2.5,fuel_type:'АИ-95',drive_type:'FWD',features_json:['CarPlay'],location_id:'1'},
 {id:'b',brand:'Kia',model:'EV6',price_per_day:38000,year:2025,class:'SUV',seats:5,engine_volume:0,fuel_type:'EV',drive_type:'AWD',features_json:['camera'],location_id:'2'},
 {id:'c',brand:'Toyota',model:'RAV4',price_per_day:30000,year:2023,class:'SUV',seats:7,engine_volume:2.5,fuel_type:'АИ-95',drive_type:'AWD',features_json:['CarPlay','winter'],location_id:'1'}
]
test('catalog query, zero-volume, price range, location, seats and feature filters compose',()=>{
 assert.deepEqual(visibleFleet(fleet,{query:'toyota camry',max:25000}).map(x=>x.id),['a'])
 assert.deepEqual(visibleFleet(fleet,{engine_volume:'0',fuel_type:'EV'}).map(x=>x.id),['b'])
 assert.deepEqual(visibleFleet(fleet,{min:25000,max:35000,seats:6,location_id:'1',cp:'1'}).map(x=>x.id),['c'])
 assert.deepEqual(visibleFleet(fleet,{saved:'1'},['b']).map(x=>x.id),['b'])
 assert.equal(visibleFleet(fleet,{query:'nothing'}).length,0)
})
test('catalog sort, parse and filter count are deterministic and nondestructive',()=>{
 assert.deepEqual(visibleFleet(fleet,{sort:'new'}).map(x=>x.id),['b','a','c'])
 assert.deepEqual(visibleFleet(fleet,{sort:'desc'}).map(x=>x.id),['b','c','a'])
 assert.deepEqual(fleet.map(x=>x.id),['a','b','c'])
 assert.deepEqual(parseFilters(new URLSearchParams('max=32000&engine_volume=0&extra=bad&sort=asc&saved=1')),{sort:'asc',engine_volume:'0',max:'32000',saved:'1'})
 assert.equal(activeFilters({max:'32000',sort:'asc'}),1)
})
test('comparison is capped at three and recent history is ordered and unique',()=>{
 assert.deepEqual(toggleCompare(['a','b'],'c'),{ids:['a','b','c'],full:false})
 assert.deepEqual(toggleCompare(['a','b','c'],'d'),{ids:['a','b','c'],full:true})
 assert.deepEqual(toggleCompare(['a','b','c'],'b'),{ids:['a','c'],full:false})
 assert.deepEqual(rememberRecent(['a','b','c'],'b',3),['b','a','c'])
})
test('local public places are bilingual, support partial and one-character typo matching',()=>{
 assert.equal(localPlaces('Кабанбай батыр 110')[0].id,'opera')
 assert.equal(localPlaces('панфилов')[0].id,'panfilov')
 assert.equal(localPlaces('ботаничский')[0].id,'garden')
 assert.equal(localPlaces('көк базар','kz')[0].label,'Көк базар')
 assert.equal(localPlaces('Байтурсынова Алматы')[0].id,'metrobaikonur');assert.equal(localPlaces('москва','kz')[0].id,'metromoskva');assert.equal(localPlaces('unknownXYZ').length,0)
 assert(localPlaces('').every(p=>validPoint(p)&&p.sourceUrl.startsWith('https://')))
})
test('map coordinates and straight-line distance are validated, arbitrary out-of-area points rejected',()=>{
 const a=coordinatePoint(43.24,76.94,'A'),b=coordinatePoint(43.25,76.95,'B')
 assert(inArea(a.lat,a.lng));assert(validPoint(b));assert(pointDistance(a,b)>1&&pointDistance(a,b)<2)
 assert.equal(coordinatePoint(0,0,'X'),null);assert.equal(pointDistance(a,null),null)
 assert.equal(pointDistance(a,a),0)
})
test('reject contact details, private apartment identifiers and malformed search queries',()=>{
 for(const q of [null,'ab','12345678','Алматы, квартира 5','+7 777 123 45 67','person@example.com','<script>'])assert.equal(normalizedQuery(q),null)
 assert.equal(normalizedQuery('  Кабанбай   батыр 110 '),'Кабанбай батыр 110')
})
const publicFeature={geometry:{type:'Point',coordinates:[76.95520,43.26320]},properties:{countrycode:'KZ',osm_key:'amenity',osm_type:'N',osm_id:42,name:'Публичное место',street:'Жибек Жолы',housenumber:'1',city:'Алматы'}}
test('geocoder only accepts public, local KZ point features and whitelists safe fields',()=>{
 const bad=[{...publicFeature,properties:{...publicFeature.properties,osm_key:'building'}},{...publicFeature,geometry:{type:'Point',coordinates:[0,0]}},{...publicFeature,properties:{...publicFeature.properties,countrycode:'US'}},{}]
 const result=photonResults({features:[publicFeature,publicFeature,...bad]})
 assert.equal(result.length,1);assert.equal(result[0].source,'photon');assert.equal(result[0].label,'Публичное место')
 assert.deepEqual(Object.keys(result[0]),['id','label','address','lat','lng','source'])
})
test('geocoder sends bounded fixed-host query; upstream errors fall back to verified local results',async()=>{
 const result=await searchPublicPlaces({query:'публичное место'},async (url,opts)=>{assert.equal(url.hostname,'photon.komoot.io');assert.equal(url.pathname,'/api');assert.equal(url.searchParams.has('lang'),false);assert.match(opts.headers['Accept-Language'],/^ru/);assert.equal(url.searchParams.get('countrycode'),'KZ');assert(url.searchParams.has('bbox'));return {ok:true,json:async()=>({features:[publicFeature]})}}, {throttle:false})
 assert.equal(result.status,'online');assert.equal(result.results[0].source,'photon')
 const offline=await searchPublicPlaces({query:'ботанический сад'},async()=>{throw Error('offline')},{throttle:false})
 assert.equal(offline.status,'offline');assert.equal(offline.results[0].id,'garden')
 const invalid=await searchPublicPlaces({query:'x'},async()=>{throw Error('unexpected')},{throttle:false})
 assert.equal(invalid.status,'invalid')
})
test('route control blocks invalid, expired and unreasonable dates',()=>{
 const now=Date.parse('2026-12-22T00:00:00Z')
 assert(routeValid('2026-12-23T00:00:00Z','2026-12-24T00:00:00Z',now))
 assert(!routeValid('bad','2026-12-24T00:00:00Z',now))
 assert(!routeValid('2026-12-21T00:00:00Z','2026-12-24T00:00:00Z',now))
 assert(!routeValid('2026-12-23T00:00:00Z','2026-12-23T00:00:00Z',now))
})
test('assistant routes map and comparison topics without confusing payment card or normal return',()=>{
 assert.equal(chatReply({vehicles:[]},{message:'Как отметить точку возврата на карте?'}).link,'/map.html')
 assert.equal(chatReply({vehicles:[]},{message:'Сравнить модели'}).link,'/compare.html')
 assert.equal(chatReply({vehicles:[]},{message:'Оплата картой'}).topic,'payment')
 assert.equal(chatReply({vehicles:[]},{message:'возврат автомобиля'}).topic,'return')
})
