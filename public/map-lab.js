import {CENTER,BOUNDS,localPlaces,coordinatePoint,validPoint,pointDistance} from './geodata.js'
import {tr as t,lang} from './i18n.js'
const KEY='jol.map.lab.v1'
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export function loadMapPlan(){
 try{const x=JSON.parse(sessionStorage.getItem(KEY)||'{}');return {pickup:validPoint(x.pickup)?x.pickup:null,return:validPoint(x.return)?x.return:null}}catch{return {pickup:null,return:null}}
}
function storePlan(plan){try{sessionStorage.setItem(KEY,JSON.stringify(plan))}catch{}}
export function mapPlanSummary(){
 const p=loadMapPlan()
 return (p.pickup||p.return)?[p.pickup?.label||'—',p.return?.label||'—'].map(esc).join(' → '):''
}
const labelFor=k=>t(k==='pickup'?'Точка A · получение|A нүктесі · алу':'Точка B · возврат|B нүктесі · қайтару')
const selectedLabel=k=>t(k==='pickup'?'Поставьте точку A|A нүктесін қойыңыз':'Поставьте точку B|B нүктесін қойыңыз')
const manualLabel=k=>t(k==='pickup'?'Метка A на карте|Картадағы A белгісі':'Метка B на карте|Картадағы B белгісі')
const area=[[BOUNDS[1],BOUNDS[0]],[BOUNDS[3],BOUNDS[2]]]
export async function mountMap(root){
 const plan=loadMapPlan(),markers={},controllers={},listState={},searchTimers={}
 let mode=plan.pickup&&!plan.return?'return':'pickup',map,L,line,tilesFailed=0,destroyed=false
 root.innerHTML=`<section class="map-lab stack vspace">
 <div class="spread"><div class="stack"><h1>${t('Карта Алматы|Алматы картасы')}</h1><p>${t('Выберите произвольные точки для демонстрационного сценария. Это карта для изучения интерфейса, а не реальные пункты проката.|Демонстрациялық сценарий үшін еркін нүктелерді таңдаңыз. Бұл нақты жалға алу орындары емес, интерфейсті зерттеу картасы.')}</p></div><a class="btn alt" href="/catalog.html">${t('К каталогу|Каталогқа')}</a></div>
 <div class="map-layout"><section class="card stack map-controls">
 <h2>${t('Точки на карте|Картадағы нүктелер')}</h2>
 <div class="map-fields">${['pickup','return'].map(k=>`<div class="map-field" data-point="${k}">
 <div class="map-field-title"><span class="point-letter ${k}">${k==='pickup'?'A':'B'}</span><label for="geo-${k}">${labelFor(k)}</label><button class="link map-remove" type="button" data-map-action="clear" data-role="${k}" aria-label="${t('Удалить точку|Нүктені жою')} ${k==='pickup'?'A':'B'}">×</button></div>
 <div class="geo-search"><input id="geo-${k}" type="search" placeholder="${t('Улица или публичное место…|Көше немесе қоғамдық орын…')}" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="suggest-${k}" aria-expanded="false" maxlength="90"><div class="geo-suggestions" id="suggest-${k}" role="listbox" hidden></div></div>
 <small id="coord-${k}">${t('Точка не выбрана|Нүкте таңдалмады')}</small>
 </div>`).join('')}</div>
 <label class="map-online"><input type="checkbox" id="geoOnline"> <span><b>${t('Онлайн-подсказки адресов|Онлайн мекенжай ұсыныстары')}</b><small>${t('Запрос передаётся Photon / OSM. Ищите только публичные улицы и места, не вводите домашний адрес или личные данные.|Сұрау Photon / OSM қызметіне беріледі. Тек қоғамдық көшелер мен орындарды іздеңіз, үй мекенжайын не жеке деректерді енгізбеңіз.')}</small></span></label>
 <div class="map-mode" role="group" aria-label="${t('Какую точку поставить|Қай нүктені қою')}">
 <button class="alt" type="button" data-map-action="mode" data-role="pickup">${t('Поставить A|A қою')}</button><button class="alt" type="button" data-map-action="mode" data-role="return">${t('Поставить B|B қою')}</button></div>
 <div class="map-summary" id="mapSummary" aria-live="polite"></div>
 <div class="row map-actions"><button type="button" class="alt" data-map-action="swap">${t('Поменять A ↔ B|A ↔ B ауыстыру')}</button><button type="button" class="alt" data-map-action="reset">${t('Очистить|Тазарту')}</button></div>
 </section>
 <section class="card map-card"><div class="map-toolbar spread"><div><strong id="mapModeText"></strong><small>${t('Нажмите на карту или перетащите метку|Картаны басыңыз немесе белгіні жылжытыңыз')}</small></div><div class="row"><button class="alt" type="button" data-map-action="center">${t('Метка в центре|Ортасына белгі')}</button><button class="alt" type="button" data-map-action="fit">${t('Показать точки|Нүктелерді көрсету')}</button></div></div><div class="map-view" id="leaflet-map" aria-label="${t('Интерактивная карта области Алматы|Алматы аумағының интерактивті картасы')}"></div><div id="tileNotice" class="map-notice" role="status" hidden></div><div class="map-bottom"><small>${t('Доступна вся видимая демонстрационная область Алматы. Расстояние — по прямой, не маршрут движения.|Алматының көрінетін демонстрациялық аумағы қолжетімді. Қашықтық түзу сызық бойынша, қозғалыс бағыты емес.')}</small></div></section></div>
 <section class="card stack"><h2>${t('Публичные места для примера|Мысалға қоғамдық орындар')}</h2><p>${t('Выберите место — оно станет активной точкой на карте.|Орынды таңдаңыз, ол картадағы белсенді нүкте болады.')}</p><div class="map-presets">${localPlaces('',lang).slice(0,6).map(p=>`<button class="alt" type="button" data-map-action="preset" data-id="${p.id}">${esc(p.label)} <small>${esc(p.address)}</small></button>`).join('')}</div><small>${t('Координаты примеров: национальный туристический портал|Мысал координаттары: ұлттық туристік портал')} <a href="https://kazakhstan.travel/" target="_blank" rel="noopener">Kazakhstan Travel</a>.</small></section></section>`
 const $=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)]
 const inputFor=k=>$('#geo-'+k),listFor=k=>$('#suggest-'+k)
 function closeList(k){
  listFor(k).hidden=true;inputFor(k).setAttribute('aria-expanded','false');inputFor(k).removeAttribute('aria-activedescendant')
 }
 function cancelSearch(k){clearTimeout(searchTimers[k]);controllers[k]?.abort();controllers[k]=null}
 function setMode(k){mode=k;$$('[data-map-action=mode]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.role===k));b.classList.toggle('selected',b.dataset.role===k)})
  $('#mapModeText').textContent=selectedLabel(k)}
 function renderSummary(){
  const range=pointDistance(plan.pickup,plan.return)
  const summary=$('#mapSummary')
  summary.innerHTML=`<div><small>${t('Точка A|A нүктесі')}</small><b>${esc(plan.pickup?.label||'—')}</b></div><div><small>${t('Точка B|B нүктесі')}</small><b>${esc(plan.return?.label||'—')}</b></div><hr><div class="spread"><span>${t('По прямой|Түзу сызық бойынша')}</span><strong>${range===null?'—':range.toLocaleString(lang==='ru'?'ru-RU':'kk-KZ',{maximumFractionDigits:2})+' '+t('км|км')}</strong></div><small>${t('Сохраняется только в этой вкладке. Не передаётся в заявки, оплату или базу данных.|Тек осы қойындыда сақталады. Өтінімге, төлемге немесе деректер қорына берілмейді.')}</small>`
  for(const k of ['pickup','return']){const p=plan[k];$('#coord-'+k).textContent=p?`${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`:t('Точка не выбрана|Нүкте таңдалмады')}
  storePlan(plan)
 }
 function syncMarkers(){
  if(!map)return
  for(const k of ['pickup','return']){
   const p=plan[k],existing=markers[k]
   if(!p){if(existing){existing.remove();delete markers[k]}continue}
   if(existing){existing.setLatLng([p.lat,p.lng]);const tip=document.createElement('span');tip.textContent=p.label;existing.setTooltipContent(tip);continue}
   const icon=L.divIcon({className:'jal-marker '+k,html:k==='pickup'?'A':'B',iconSize:[34,34],iconAnchor:[17,17]})
   const marker=L.marker([p.lat,p.lng],{icon,draggable:true,keyboard:true,title:p.label,alt:labelFor(k)}).addTo(map)
   const tip=document.createElement('span');tip.textContent=p.label;marker.bindTooltip(tip)
   marker.on('dragend',()=>{const pos=marker.getLatLng();const v=coordinatePoint(pos.lat,pos.lng,manualLabel(k));if(v)choose(k,v,false,false);else syncMarkers()})
   markers[k]=marker
  }
  if(line){line.remove();line=null}
  if(plan.pickup&&plan.return)line=L.polyline([[plan.pickup.lat,plan.pickup.lng],[plan.return.lat,plan.return.lng]],{color:'#2b69da',weight:3,dashArray:'7 7',interactive:false}).addTo(map)
 }
 function fit(){
  if(!map)return
  const points=Object.values(plan).filter(Boolean).map(p=>[p.lat,p.lng])
  if(points.length===2)map.fitBounds(points,{padding:[50,50],maxZoom:15})
  else if(points.length===1)map.setView(points[0],15)
  else map.setView(CENTER,12)
 }
 function choose(k,p,recenter=true,advance=true){
  if(!validPoint(p))return
  cancelSearch(k);plan[k]=p;inputFor(k).value=p.label;closeList(k);renderSummary();syncMarkers()
  if(recenter&&map)map.setView([p.lat,p.lng],Math.max(map.getZoom(),14))
  if(advance&&k==='pickup'&&!plan.return)setMode('return')
 }
 function updateList(k,rows,message=''){
  const list=listFor(k),input=inputFor(k)
  if(document.activeElement!==input&&!list.contains(document.activeElement))return
  const state=listState[k]={rows,active:-1}
  list.replaceChildren()
  for(const [i,p] of rows.entries()){
   const b=document.createElement('button');b.type='button';b.className='geo-option';b.id='option-'+k+'-'+i;b.setAttribute('role','option');b.setAttribute('aria-selected','false');b.tabIndex=-1
   const name=document.createElement('b');name.textContent=p.label
   const address=document.createElement('small');address.textContent=(p.address||'')+(p.source==='photon'?' · OSM':'')
   b.append(name,address);b.addEventListener('pointerdown',ev=>ev.preventDefault());b.addEventListener('click',()=>choose(k,p))
   list.append(b)
  }
  if(message||!rows.length){const msg=document.createElement('small');msg.className='geo-status';msg.textContent=message||t('Ничего не найдено. Измените запрос или поставьте точку на карте.|Нәтиже жоқ. Сұрауды өзгертіңіз немесе картадан нүкте қойыңыз.');list.append(msg)}
  list.hidden=false;input.setAttribute('aria-expanded','true')
 }
 function highlight(k,delta){
  const st=listState[k];if(!st?.rows.length)return
  st.active=(st.active+delta+st.rows.length)%st.rows.length
  const nodes=[...listFor(k).querySelectorAll('[role=option]')]
  nodes.forEach((n,i)=>n.setAttribute('aria-selected',String(i===st.active)))
  const selected=nodes[st.active];inputFor(k).setAttribute('aria-activedescendant',selected.id);selected.scrollIntoView({block:'nearest'})
 }
 async function search(k){
  cancelSearch(k)
  const input=inputFor(k),q=input.value.trim(),local=localPlaces(q,lang).slice(0,8)
  const online=$('#geoOnline').checked&&q.length>=3
  updateList(k,local,online?t('Ищем в открытой карте…|Ашық картадан ізделуде…'):q.length>=3&&!local.length?t('Включите онлайн-подсказки или отметьте место на карте.|Онлайн ұсыныстарды қосыңыз немесе картадан белгілеңіз.'):'')
  if(!online)return
  searchTimers[k]=setTimeout(async()=>{
   const controller=new AbortController();controllers[k]=controller
   try{
    const res=await fetch('/api/geo/search',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:q,lang}),signal:controller.signal})
    const result=await res.json()
    if(destroyed||controller.signal.aborted||input.value.trim()!==q)return
    const rows=Array.isArray(result.results)?result.results.filter(validPoint):local
    const msg=result.status==='online'?'':result.status==='invalid'?t('Введите только название публичного места или улицы.|Тек қоғамдық орынның не көшенің атауын енгізіңіз.'):t('Онлайн-поиск временно недоступен. Можно выбрать точку вручную.|Онлайн іздеу уақытша қолжетімсіз. Нүктені қолмен таңдауға болады.')
    updateList(k,rows,msg)
   }catch(err){if(!controller.signal.aborted&&input.value.trim()===q)updateList(k,local,t('Не удалось связаться с поиском. Карта и местные подсказки доступны.|Іздеумен байланыс орнамады. Карта мен жергілікті ұсыныстар қолжетімді.'))}
  },1000)
 }
 for(const k of ['pickup','return']){
  const input=inputFor(k);input.value=plan[k]?.label||''
  input.addEventListener('focus',()=>{setMode(k);search(k)})
  input.addEventListener('input',()=>{setMode(k);search(k)})
  input.addEventListener('keydown',ev=>{
   if(ev.key==='Escape'){closeList(k);cancelSearch(k);return}
   if(['ArrowDown','ArrowUp'].includes(ev.key)){ev.preventDefault();if(listFor(k).hidden)search(k);highlight(k,ev.key==='ArrowDown'?1:-1)}
   if(ev.key==='Enter'){ev.preventDefault();const st=listState[k];if(!listFor(k).hidden&&st?.rows.length)choose(k,st.rows[Math.max(0,st.active)])}
  })
  input.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==input&&!listFor(k).contains(document.activeElement)){closeList(k);cancelSearch(k);input.value=plan[k]?.label||''}},160))
 }
 $('#geoOnline').addEventListener('change',()=>{for(const k of ['pickup','return'])cancelSearch(k);inputFor(mode).focus();search(mode)})
 root.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-map-action]');if(!b)return
  const k=b.dataset.role
  switch(b.dataset.mapAction){
   case'mode':setMode(k);break
   case'clear':cancelSearch(k);plan[k]=null;inputFor(k).value='';closeList(k);setMode(k);renderSummary();syncMarkers();break
   case'reset':for(const key of ['pickup','return']){cancelSearch(key);plan[key]=null;inputFor(key).value='';closeList(key)}setMode('pickup');renderSummary();syncMarkers();fit();break
   case'swap':{[plan.pickup,plan.return]=[plan.return,plan.pickup];for(const key of ['pickup','return']){cancelSearch(key);inputFor(key).value=plan[key]?.label||'';closeList(key)}renderSummary();syncMarkers();break}
   case'center':if(map){const pos=map.getCenter();const p=coordinatePoint(pos.lat,pos.lng,manualLabel(mode));if(p)choose(mode,p,false)}break
   case'fit':fit();break
   case'preset':{const p=localPlaces('',lang).find(v=>v.id===b.dataset.id);choose(mode,p);break}
  }
 })
 renderSummary();setMode(mode)
 try{
  await import('./vendor/leaflet.js');L=window.L
  if(!L)throw Error('map')
  map=L.map($('#leaflet-map'),{maxBounds:area,maxBoundsViscosity:1,minZoom:11,maxZoom:18,scrollWheelZoom:false,zoomControl:true}).setView(CENTER,12)
  L.rectangle(area,{color:'#1d65db',fill:false,weight:2,dashArray:'5 6',interactive:false}).addTo(map)
  const tileLayer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',minZoom:11,maxZoom:18,updateWhenIdle:true,keepBuffer:1}).addTo(map)
  tileLayer.on('tileerror',()=>{if(++tilesFailed>=3){$('#tileNotice').hidden=false;$('#tileNotice').textContent=t('Подложка карты временно недоступна. Выбор координат и публичных мест продолжает работать.|Карта фоны уақытша қолжетімсіз. Координат пен қоғамдық орынды таңдауға болады.')}})
  tileLayer.on('tileload',()=>{tilesFailed=0;$('#tileNotice').hidden=true})
  map.on('click',ev=>{const p=coordinatePoint(ev.latlng.lat,ev.latlng.lng,manualLabel(mode));if(p)choose(mode,p,false)})
  syncMarkers();fit()
  if(window.ResizeObserver)new ResizeObserver(()=>map?.invalidateSize()).observe($('#leaflet-map'))
 }catch{
  $('#leaflet-map').classList.add('map-unavailable')
  $('#leaflet-map').textContent=t('Карта не загрузилась. Используйте публичные подсказки и примеры слева.|Карта жүктелмеді. Сол жақтағы қоғамдық орындар мен мысалдарды пайдаланыңыз.')
  $$('[data-map-action=center],[data-map-action=fit]').forEach(b=>b.disabled=true)
 }
 window.addEventListener('pagehide',()=>{destroyed=true;for(const k of ['pickup','return'])cancelSearch(k)},{once:true})
}
