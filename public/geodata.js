// Public landmarks only; each coordinate is sourced from the national tourism portal.
export const CENTER = [43.245,76.945]
export const BOUNDS = [76.73,43.10,77.17,43.43]
export const PLACES = [
 {id:'republic',ru:'Монумент Независимости',kz:'Тәуелсіздік монументі',address_ru:'Площадь Республики, Алматы',address_kz:'Республика алаңы, Алматы',alias:'республика площадь независимости золотой воин republic independence',lat:43.23860,lng:76.94530,source:'https://kazakhstan.travel/en/attractions/411'},
 {id:'opera',ru:'Театр оперы и балета имени Абая',kz:'Абай атындағы опера және балет театры',address_ru:'Кабанбай батыра, 110, Алматы',address_kz:'Қабанбай батыр, 110, Алматы',alias:'театр гатоб опера абай abai abay kabanbay kabанбай батыр',lat:43.24890,lng:76.94580,source:'https://kazakhstan.travel/en/attractions/414'},
 {id:'panfilov',ru:'Парк 28 гвардейцев-панфиловцев',kz:'28 гвардияшы-панфиловшылар саябағы',address_ru:'Парк Панфилова, Алматы',address_kz:'Панфилов саябағы, Алматы',alias:'панфилова панфилов парк panfilov park',lat:43.25972,lng:76.95472,source:'https://kazakhstan.travel/en/attractions/402'},
 {id:'bazaar',ru:'Зелёный базар',kz:'Көк базар',address_ru:'Жибек Жолы — Пушкина, Алматы',address_kz:'Жібек жолы — Пушкин, Алматы',alias:'зеленый базар кок базар green bazaar жибек жолы пушкина',lat:43.26320,lng:76.95520,source:'https://kazakhstan.travel/en/attractions/404'},
 {id:'koktobe',ru:'Парк Кок-Тобе',kz:'Көктөбе саябағы',address_ru:'Жамал Омаровой, 41, Алматы',address_kz:'Жамал Омарова, 41, Алматы',alias:'коктобе кок тобе көк төбе kok tobe zhamal omarova',lat:43.23394,lng:76.97528,source:'https://kazakhstan.travel/en/attractions/400'},
 {id:'garden',ru:'Ботанический сад',kz:'Ботаникалық бақ',address_ru:'Тимирязева, 36Д, Алматы',address_kz:'Тимирязев, 36Д, Алматы',alias:'ботсад ботаника тимирязева botanical garden timiryazev',lat:43.22260,lng:76.89940,source:'https://kazakhstan.travel/en/attractions/401'}
]
export const normal=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/ё/g,'е').replace(/қ/g,'к').replace(/ғ/g,'г').replace(/ә/g,'а').replace(/ө/g,'о').replace(/ұ|ү/g,'у').replace(/ң/g,'н').replace(/і/g,'и').replace(/һ/g,'х').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
export const inArea=(lat,lng)=>Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=BOUNDS[1]&&lat<=BOUNDS[3]&&lng>=BOUNDS[0]&&lng<=BOUNDS[2]
export const validPoint=p=>p&&typeof p==='object'&&inArea(p.lat,p.lng)&&typeof p.label==='string'&&p.label.length<=160
function distance(a,b){
 let prev=Array.from({length:b.length+1},(_,i)=>i)
 for(let i=1;i<=a.length;i++){
  const row=[i]
  for(let j=1;j<=b.length;j++)row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1))
  prev=row
 }
 return prev[b.length]
}
export function localPlaces(query='',lang='ru'){
 const words=normal(query).split(' ').filter(w=>w&&w!=='алматы')
 return PLACES.map(p=>{
  const hay=normal([p.ru,p.kz,p.address_ru,p.address_kz,p.alias].join(' ')),tokens=hay.split(' ')
  let score=0
  for(const word of words){
   if(tokens.includes(word))score+=5
   else if(hay.includes(word))score+=3
   else if(word.length>=4&&tokens.some(t=>Math.abs(t.length-word.length)<=1&&distance(word,t)<=1))score+=1
   else return null
  }
  const kk=lang==='kz'||lang==='kk'
  return {id:p.id,label:kk?p.kz:p.ru,address:kk?p.address_kz:p.address_ru,lat:p.lat,lng:p.lng,source:'local',sourceUrl:p.source,score}
 }).filter(Boolean).sort((a,b)=>b.score-a.score).map(({score,...p})=>p)
}
export function pointDistance(a,b){
 if(!validPoint(a)||!validPoint(b))return null
 const rad=x=>x*Math.PI/180,x=rad(b.lat-a.lat),y=rad(b.lng-a.lng)
 const h=Math.sin(x/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(y/2)**2
 return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)))
}
export function coordinatePoint(lat,lng,label){
 lat=Number(lat);lng=Number(lng)
 if(!inArea(lat,lng))return null
 return {label:String(label).slice(0,160),lat:+lat.toFixed(5),lng:+lng.toFixed(5),address:'',source:'pin'}
}
