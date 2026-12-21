import {tr as l,lang,status,errors} from './i18n.js'
import {reviewStats,filterReviews} from './review-utils.js'
import {parseFilters,visibleFleet,activeFilters,toggleCompare,rememberRecent,routeValid,storageIds,writeIds} from './explorer-utils.js'
import {mapPlanSummary} from './map-lab.js'
import {normalizeKzPhone} from './phone-utils.js'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)],main=$('main'),dialog=$('dialog')
const page=location.pathname.split('/').pop().split('.')[0]||'index',q=new URLSearchParams(location.search)
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const text=(a,k='title')=>e(a?.[k+'_'+lang]),money=n=>Number(n).toLocaleString('ru-RU')+' ₸',dt=s=>new Date(s).toLocaleString(lang==='ru'?'ru-RU':'kk-KZ',{timeZone:'Asia/Almaty',dateStyle:'short',timeStyle:'short'}),local=s=>new Date(Date.parse(s)+18000000).toISOString().slice(0,16),iso=s=>new Date(s+'+05:00').toISOString()
const form=f=>Object.fromEntries(new FormData(f)), link=(path,s,cls='')=>`<a href="${e(path)}" class="${cls}">${l(s)}</a>`,btn=(s,a='',v='',cls='')=>`<button ${a?'type="button" data-action="'+a+'" data-id="'+e(v)+'"':'type="submit"'} class="${cls}">${l(s)}</button>`
const input=(s,k,v='',type='text',extra='required')=>`<label>${l(s)}<input type="${type}" name="${k}" value="${e(v)}" ${extra}></label>`
const check=(s,k,on=false,attr='')=>`<label><input type="checkbox" name="${k}" ${on?'checked':''} ${attr}>${l(s)}</label>`
function select(s,k,arr,value){return `<label>${l(s)}<select name="${k}">${arr.map(([v,name])=>`<option value="${e(v)}" ${String(v)===String(value)?'selected':''}>${name}</option>`).join('')}</select></label>`}
const pair=(s,val)=>`<div class="spread"><span class="sub">${l(s)}</span><span class="mono">${val}</span></div>`,tag=s=>`<b class="tag">${l(status[s]||s)}</b>`
let timer
function toast(s){let out=$('output');if(dialog.open)dialog.append(out);else document.body.append(out);out.textContent=s;clearTimeout(timer);timer=setTimeout(()=>out.textContent='',4500)}
function modal(t,s,cls=''){if(dialog.contains($('output')))document.body.append($('output'));dialog.className=cls;dialog.innerHTML=`<div class="spread"><h2 id="dialog-title">${l(t)}</h2><button type="button" class="icon" data-action="close" aria-label="${l('Закрыть|Жабу')}">×</button></div><br>${s}`;dialog.setAttribute('aria-labelledby','dialog-title');if(!dialog.open)dialog.showModal()}
async function api(path,data,method=data?'POST':'GET'){
let res=await fetch('/api/'+path,{method,cache:'no-store',signal:AbortSignal.timeout(25000),credentials:'same-origin',headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined})
let v=await res.json().catch(()=>{throw Error(l(errors.service_unavailable))})
if(!res.ok){if(res.status===403&&v.error==='forbidden')location.assign('/403.html');if(res.status===401&&v.error==='login_required')location.assign('/login.html');throw Error(l(errors[v.error]||errors[res.status]||'Проверьте данные|Деректерді тексеріңіз'))}
return v}
const post=(p,x={})=>api(p,x),state=key=>{try{return JSON.parse(sessionStorage.getItem(key)||'null')}catch{return null}},save=(k,o)=>{try{sessionStorage.setItem(k,JSON.stringify(o))}catch{}}
let user,me,cars,locations,options,favs=[],orders=[],tab=location.hash.slice(1),data,chosen,step=1
const COMPARE='jol.compare.v1',RECENT='jol.recent.v1',GUEST_FAV='jol.local-favorites.v1'
let compareIds=storageIds(COMPARE,3),recentIds=storageIds(RECENT,8),guestFavs=storageIds(GUEST_FAV,60)
document.documentElement.dataset.theme=localStorage.theme||'light';document.documentElement.lang=lang==='ru'?'ru':'kk'
const dashboard=()=>user?.role==='admin'?'admin':user?.role==='manager'?'manager':'account',go=p=>location.assign('/'+p+'.html')
const nav=()=>{$('header').innerHTML=`<nav><a class="logo" href="/">Jol<span>Auto</span></a><div class="row links">${link('/catalog.html','Автомобили|Көліктер')+link('/map.html','Карта|Карта')}<button type="button" class="alt mobile-menu-toggle" data-action="mobileMenu" aria-expanded="false" aria-controls="navMore"><span aria-hidden="true">☰</span> ${l('Меню|Мәзір')}</button><div id="navMore" class="nav-more">${link('/legal.html','Условия аренды|Жалдау шарттары')+link('/help.html','Помощь|Көмек')+link('/quiz.html','Проверка знаний|Білімді тексеру')+link('/reviews.html','Отзывы|Пікірлер')}${user?.role==='customer'?link('/account.html#favorites','Избранное|Таңдаулы'):''}</div></div><div class="row">${btn(lang==='ru'?'KZ':'RU','lang','','link')+btn(document.documentElement.dataset.theme==='dark'?'☀':'☾','theme','','icon')}${user?'<a aria-label="'+l('Уведомления|Хабарландырулар')+'" href="/'+dashboard()+'.html#notices"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 18h16l-2-4V9a6 6 0 00-12 0v5zM10 21h4"/></svg></a>':''}${link('/'+(user?dashboard():'login')+'.html',user?'Кабинет|Кабинет':'Войти|Кіру','btn alt')}</div></nav><div class="service-notice">${l('Ознакомительная версия: фактическая выдача автомобилей и списание средств не предусмотрены.|Танысу нұсқасы: көлік іс жүзінде берілмейді, нақты ақша алынбайды.')}</div>`
$('footer').innerHTML=`<div class="foot-brand"><a class="logo" href="/">Jol<span>Auto</span></a><p>${l('Алматы, Казахстан|Алматы, Қазақстан')}</p><p>${l('Каталог автомобилей, расчёты и управление заявками в едином интерфейсе.|Көліктер каталогы, есептеу және өтінімдерді басқару бір интерфейсте.')}</p><span class="foot-status">${l('Деньги не списываются|Ақша алынбайды')}</span></div><div><b>${l('Сервис|Қызмет')}</b>${link('/catalog.html','Каталог автомобилей|Көліктер каталогы')+link('/map.html','Карта Алматы|Алматы картасы')+link('/compare.html','Сравнение|Салыстыру')+link('/reviews.html','Отзывы|Пікірлер')+link('/legal.html?section=about','О JolAuto|JolAuto туралы')+link('/legal.html','Условия аренды|Жалдау шарттары')}</div><div><b>${l('Клиентам|Клиенттерге')}</b>${link('/help.html','Чат-помощник|Чат-көмекші')+link('/help.html#faq','Частые вопросы|Жиі қойылатын сұрақтар')+link('/quiz.html','Тест и викторина|Тест пен викторина')+link('/legal.html?section=payment','Оплата и возврат|Төлем және қайтару')+link(user?'/'+dashboard()+'.html':'/login.html',user?'Личный кабинет|Жеке кабинет':'Войти / Регистрация|Кіру / Тіркелу')}</div><div><b>${l('Информация|Ақпарат')}</b>${link('/legal.html?section=privacy','Политика конфиденциальности|Құпиялық саясаты')+link('/legal.html?section=terms','Правила пользования|Пайдалану ережелері')+link('/help.html','Связаться с помощником|Көмекшімен байланысу')}${user?btn('Выйти|Шығу','logout','','link'):link('/reset.html','Восстановить пароль|Құпиясөзді қалпына келтіру')}</div><div class="foot-bottom"><small>© ${new Date().getFullYear()} JolAuto</small><small>${l('Используйте только вымышленные данные. Фактическая выдача и списания не предусмотрены.|Тек ойдан шығарылған деректерді пайдаланыңыз. Көлік берілмейді, ақша алынбайды.')}</small><span class="foot-language">${btn(lang==='ru'?'Қазақша':'Русский','lang','','link')}</span></div>`;enhanceNav()}
const titles={map:'Карта|Карта',compare:'Сравнение|Салыстыру',reviews:'Отзывы|Пікірлер',index:'Главная|Басты бет',catalog:'Каталог|Каталог',vehicle:'Автомобиль|Көлік',login:'Вход|Кіру',reset:'Восстановление пароля|Құпиясөзді қалпына келтіру',account:'Личный кабинет|Жеке кабинет',admin:'Управление|Басқару',manager:'Рабочий кабинет|Жұмыс кабинеті',help:'Помощь|Көмек',quiz:'Проверка знаний|Білімді тексеру',legal:'Условия|Шарттар',checkout:'Оформление|Рәсімдеу',print:'Документ|Құжат'}
if(page==='index'){
const cover=document.createElement('link');cover.rel='preload';cover.as='image';cover.href='/assets/almaty.webp';document.head.append(cover)
}
document.title=(titles[page]?l(titles[page])+' · ':'')+'JolAuto'
function enhanceNav(){
 const header=$('header'),navEl=header.querySelector('nav');if(!navEl)return
 navEl.setAttribute('aria-label',l('Основная навигация|Негізгі навигация'))
 for(const a of navEl.querySelectorAll('a'))if(new URL(a.href).pathname===location.pathname)a.setAttribute('aria-current','page')
 const theme=navEl.querySelector('[data-action=theme]');theme?.setAttribute('aria-label',l('Сменить цветовую тему|Түсті тақырыпты өзгерту'))
 const language=navEl.querySelector('[data-action=lang]');language?.setAttribute('aria-label',l('Қазақ тілі|Русский язык'))
}
const vehicle=id=>cars.find(a=>a.id===id),model=v=>e(v.brand+' '+String(v.model).replace(/ \(демо\)$/i,'')),locs=()=>locations.map(a=>[a.id,text(a,'name')]),loc=id=>locations.find(a=>a.id===id)
const findCar=b=>vehicle(b.vehicle_id)||{brand:'JolAuto',model:b.vehicle_id,image_url:'/assets/car0.webp'}
function card(v){
const id=e(v.id),selected=compareIds.includes(v.id),favorite=favs.includes(v.id)
return `<article class="car card"><a href="/vehicle.html?id=${encodeURIComponent(v.id)}"><img loading="lazy" decoding="async" src="${e(v.image_url)}" alt="${model(v)}"></a>${!user||user.role==='customer'?`<button type="button" data-action="favorite" data-id="${id}" class="heart" aria-label="${l('Избранное|Таңдаулы')}: ${model(v)}" aria-pressed="${favorite}">${favorite?'♥':'♡'}</button>`:''}<div class="stack"><div><h2>${model(v)}</h2><small>${e(v.year)} · ${e(v.class)} · ${v.seats} ${l('мест|орын')}</small></div><p>${v.fuel_type==="EV"?l("Электро|Электр"):v.engine_volume+" L"} · ${e(v.drive_type)} · ${e(v.transmission)}</p><div class="car-features">${(v.features_json||[]).slice(0,3).map(x=>tag(l(({camera:'Камера|Камера',winter:'Зимняя резина|Қысқы шина'})[x]||e(x)))).join('')}</div><hr><div class="spread"><strong class="money">${money(v.price_per_day)}<small> / 24 h</small></strong>${link('/vehicle.html?id='+encodeURIComponent(v.id),'Подробнее →|Толығырақ →')}</div><button type="button" class="alt compare-toggle ${selected?'selected':''}" data-action="compareToggle" data-id="${id}" aria-pressed="${selected}">${l(selected?'В сравнении ✓|Салыстыруда ✓':'Сравнить|Салыстыру')}</button></div></article>`
}
function mapPreview(){const summary=mapPlanSummary();return `<section class="card map-preview stack"><div><small>${l('Интерактивная карта|Интерактивті карта')}</small><h3>${l('Выбор точек на карте|Картадан нүктелерді таңдау')}</h3></div><p>${summary?summary:l('Отметьте A и B на карте Алматы или найдите публичное место по названию.|Алматы картасында A және B нүктелерін белгілеңіз немесе қоғамдық орынды атауы бойынша табыңыз.')}</p><small>${l('Выбор на карте сохраняется только в этой вкладке и не меняет заявки.|Картадағы таңдау тек осы қойындыда сақталады, өтінімдерді өзгертпейді.')}</small>${link('/map.html','Открыть интерактивную карту →|Интерактивті картаны ашу →','btn alt')}</section>`}
function recentSection(){const rows=recentIds.map(vehicle).filter(Boolean).slice(0,4);return rows.length?`<section class="stack recent-section"><div class="spread"><h2>${l('Недавно просмотренные|Жақында қаралғандар')}</h2>${btn('Очистить|Тазарту','recentClear','','link')}</div><div class="recent-grid">${rows.map(v=>`<a class="recent-card card" href="/vehicle.html?id=${encodeURIComponent(v.id)}"><img loading="lazy" src="${e(v.image_url)}" alt=""><div><b>${model(v)}</b><small>${money(v.price_per_day)} / 24 h</small></div></a>`).join('')}</div></section>`:''}
function comparisonDock(){const selected=compareIds.map(vehicle).filter(Boolean);return `<div id="compareDock" class="compare-dock ${selected.length?'':'is-empty'}">${selected.length?`<div><strong>${selected.length}/3 · ${l('Сравнение|Салыстыру')}</strong><small>${selected.map(v=>model(v)).join(' · ')}</small></div><div class="row">${btn('Очистить|Тазарту','compareClear','','alt')+link('/compare.html','Сравнить →|Салыстыру →','btn')}</div>`:''}</div>`}
function updateCompareDock(){const dock=$('#compareDock');if(dock)dock.outerHTML=comparisonDock();for(const b of $$('[data-action=compareToggle]')){const yes=compareIds.includes(b.dataset.id);b.setAttribute('aria-pressed',String(yes));b.classList.toggle('selected',yes);b.textContent=l(yes?'В сравнении ✓|Салыстыруда ✓':'Сравнить|Салыстыру')}}
function comparePage(){
 const rows=compareIds.map(vehicle).filter(Boolean)
 const specs=[
 ['Расчётная цена / 24 ч|Есептік баға / 24 сағ',v=>money(v.price_per_day)],['Год|Жылы',v=>e(v.year)],['Класс|Санат',v=>e(v.class)],['Мест|Орын',v=>e(v.seats)],['Двигатель / топливо|Қозғалтқыш / отын',v=>v.fuel_type==='EV'?l('Электро|Электр'):e(v.engine_volume)+' L · '+e(v.fuel_type)],['Коробка|Беріліс',v=>e(v.transmission)],['Привод|Жетек',v=>e(v.drive_type)],['Оснащение|Жабдық',v=>(v.features_json||[]).map(e).join(', ')||'—'],['Локация в каталоге|Каталогтағы мекен',v=>text(loc(v.location_id),'name')||'—']]
 main.innerHTML=`<section class="stack vspace"><div class="spread"><div class="stack"><h1>${l('Сравнение автомобилей|Көліктерді салыстыру')}</h1><p>${l('Сопоставьте до трёх моделей каталога по характеристикам и расчётной стоимости.|Каталогтағы үш модельге дейін сипаттамасы мен есептік бағасын салыстырыңыз.')}</p></div>${link('/catalog.html','Добавить модели|Модельдерді қосу','btn alt')}</div>${rows.length?`<div class="card scroll compare-table"><table><caption class="sr-only">${l('Характеристики моделей|Модель сипаттамалары')}</caption><thead><tr><th scope="col">${l('Характеристика|Сипаттама')}</th>${rows.map(v=>`<th scope="col"><img loading="lazy" src="${e(v.image_url)}" alt="${model(v)}"><h3>${model(v)}</h3><div class="row">${link('/vehicle.html?id='+encodeURIComponent(v.id),'Карточка|Карточка','btn alt')+btn('Удалить|Жою','compareToggle',v.id,'link')}</div></th>`).join('')}</tr></thead><tbody>${specs.map(([label,render])=>`<tr><th scope="row">${l(label)}</th>${rows.map(v=>`<td>${render(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="row">${btn('Очистить сравнение|Салыстыруды тазарту','compareClear','','alt')}${link('/catalog.html','Вернуться в каталог|Каталогқа қайту')}</div>`:`<div class="card stack empty-state"><h2>${l('Пока нет моделей для сравнения|Салыстыру үшін модель жоқ')}</h2><p>${l('Нажмите «Сравнить» на карточках каталога.|Каталог карточкаларынан «Салыстыру» батырмасын басыңыз.')}</p>${link('/catalog.html','В каталог|Каталогқа','btn')}</div>`}${recentSection()}</section>`
}
function routeFields(r){return select('Получение|Алу орны','pickup_location_id',locs(),r.pickup_location_id)+input('Дата и время|Күні мен уақыты','start',local(r.start_at),'datetime-local')+select('Возврат|Қайтару орны','return_location_id',locs(),r.return_location_id)+input('Дата и время|Күні мен уақыты','end',local(r.end_at),'datetime-local')}
function routeData(f){let x=form(f),start_at,end_at;try{start_at=iso(x.start);end_at=iso(x.end)}catch{throw Error(l(errors.date_range))}if(!routeValid(start_at,end_at))throw Error(l(errors.date_range));return {pickup_location_id:x.pickup_location_id,return_location_id:x.oneway?x.return_location_id:x.pickup_location_id,start_at,end_at}}
function syncRouteFields(f){if(!f?.elements.oneway||!f.elements.return_location_id)return;const same=!f.elements.oneway.checked;f.elements.return_location_id.disabled=same;if(same)f.elements.return_location_id.value=f.elements.pickup_location_id.value;if(f.elements.start&&f.elements.end)f.elements.end.min=f.elements.start.value}

function defaults(){const day=86400000,base=Math.ceil(Date.now()/day)*day+5*3600000;const first=locations?.[0]?.id||'1';return {pickup_location_id:first,return_location_id:first,start_at:new Date(base).toISOString(),end_at:new Date(base+day*3).toISOString(),protection_tier:'basic',extra_options_json:[]}}
function home(){main.innerHTML=`<div class="stack vspace"><section class="hero"><div class="wrap"><small>${l('АЛМАТЫ   /   КАЗАХСТАН|АЛМАТЫ   /   ҚАЗАҚСТАН')}</small><h1>${l('Авто напрокат<br>в Алматы|Алматыда көлікті<br>жалға алу')}</h1><p>${l('Выберите маршрут и узнайте полную стоимость.|Бағытты таңдап, толық құнын біліңіз.')}</p><form id="search" class="card search">${routeFields(data)}${btn('Найти автомобиль →|Көлік іздеу →')}<div class="wide">${check('Вернуть в другом месте|Басқа жерде қайтару','oneway',data.pickup_location_id!==data.return_location_id)}</div></form></div></section>${mapPreview()}${recentSection()}<div class="spread"><h2>${l('Автомобили в Алматы|Алматыдағы көліктер')}</h2>${link('/catalog.html','Весь каталог →|Барлық көліктер →')}</div><div class="grid">${cars.slice(0,3).map(card).join('')}</div><section class="home-guide"><div class="stack"><h2>${l('Всё под рукой|Барлығы қолжетімді')}</h2><p>${l('Каталог, справка и личный кабинет в одном месте.|Каталог, анықтама және жеке кабинет бір жерде.')}</p></div><div class="grid guide-grid"><article class="card stack"><span class="guide-symbol" aria-hidden="true">⌕</span><h3>${l('Каталог автомобилей|Көліктер каталогы')}</h3><p>${cars.length} · ${l('моделей в каталоге|каталогтағы көлік')}</p>${link('/catalog.html','Смотреть каталог →|Каталогты көру →')}</article><article class="card stack"><span class="guide-symbol" aria-hidden="true">?</span><h3>${l('Центр помощи|Көмек орталығы')}</h3><p>${l('Ответы на вопросы о работе сайта.|Сайт жұмысы туралы сұрақтарға жауаптар.')}</p>${link('/help.html','Открыть справку →|Анықтаманы ашу →')}</article><article class="card stack"><span class="guide-symbol" aria-hidden="true">✓</span><h3>${l('Проверьте знания|Біліміңізді тексеріңіз')}</h3><p>${l('Интерактивный тест и викторина.|Интерактивті тест пен викторина.')}</p>${link('/quiz.html','Начать тест →|Тестті бастау →')}</article></div></section>${comparisonDock()}</div>`;syncRouteFields($('#search'))}
let filter=parseFilters(q),availabilityCache,activeFleet=[]
const filterLabel={query:'Поиск|Іздеу',class:'Класс|Санат',drive_type:'Привод|Жетек',engine_volume:'Двигатель|Қозғалтқыш',transmission:'Коробка|Беріліс',fuel_type:'Топливо|Отын',seats:'Места от|Орын саны',location_id:'Локация|Мекен',min:'От, ₸|Бастап, ₸',max:'До, ₸|Дейін, ₸',cp:'CarPlay',saved:'Избранное|Таңдаулы'}
function filters(){
 const list=(key,label)=>select(label,key,[['',l('Любой|Барлығы')],...[...new Set(cars.map(v=>v[key]).filter(v=>v!==undefined))].map(x=>[String(x),key==='engine_volume'&&Number(x)===0?l('Электро|Электр'):e(x)])],filter[key])
 return `<form class="stack" id="filters">${input('Марка или модель|Марка немесе модель','query',filter.query,'search','placeholder="'+l('Например, Toyota|Мысалы, Toyota')+'" autocomplete="off"')}${select('Сортировка|Сұрыптау','sort',[['',l('По умолчанию|Әдепкі')],['asc',l('Сначала дешевле|Арзаннан бастап')],['desc',l('Сначала дороже|Қымбаттан бастап')],['new',l('Сначала новые|Алдымен жаңа')]],filter.sort)}${list('class','Класс|Санат')+list('drive_type','Привод|Жетек')+list('engine_volume','Двигатель|Қозғалтқыш')+list('transmission','Трансмиссия|Трансмиссия')+list('fuel_type','Топливо|Отын')+select('Места от|Орын саны','seats',[['',l('Любое|Барлығы')],...Array.from({length:5},(_,i)=>[i+3,i+3+'+'])],filter.seats)+select('Локация модели|Көлік мекені','location_id',[['',l('Любая|Барлығы')],...locs()],filter.location_id)}<div class="duo">${input('Цена от, ₸|Баға бастап, ₸','min',filter.min,'number','min="0" max="100000000"')+input('Цена до, ₸|Баға дейін, ₸','max',filter.max,'number','min="0" max="100000000"')}</div>${check('CarPlay','cp',!!filter.cp)+check('Только избранное|Тек таңдаулы','saved',!!filter.saved)+btn('Применить|Қолдану')+btn('Сбросить|Тазарту','clear','','alt')}</form>`
}
function persistFilter(){const str=new URLSearchParams(filter).toString();history.replaceState(null,'','/catalog.html'+(str?'?'+str:''))}
function paintCatalog(persist=true){
 const rows=visibleFleet(activeFleet,filter,favs),count=activeFilters(filter)
 if(persist)persistFilter()
 $('#fleetCount').textContent=rows.length+' / '+activeFleet.length+' · '+l('моделей на выбранные даты|таңдалған күндердегі модельдер')
 $('#activeFilters').innerHTML=Object.entries(filter).filter(([k,v])=>k!=='sort'&&v).map(([k,v])=>`<button type="button" class="alt filter-chip" data-action="removeFilter" data-id="${e(k)}">${l(filterLabel[k]||k)}: ${e(k==='location_id'?loc(v)?.['name_'+lang]||v:k==='cp'||k==='saved'?l('Да|Иә'):v)} ×</button>`).join('')
 $('#catalogMobileFilters').textContent=l('Фильтры|Сүзгілер')+(count?' · '+count:'')
 $('#fleetResults').innerHTML=rows.map(card).join('')||`<div class="card stack empty-state"><h2>${l('Ничего не найдено|Ештеңе табылмады')}</h2><p>${l('Измените даты или очистите фильтры. Не все модели доступны на выбранные даты.|Күндерді өзгертіңіз немесе сүзгілерді тазалаңыз. Таңдалған күндерде барлық модель қолжетімді емес.')}</p>${btn('Сбросить фильтры|Сүзгілерді тазарту','clear','','alt')+link('/','Изменить даты|Күндерді өзгерту','btn alt')}</div>`
 updateCompareDock()
}
async function catalog(){
 const query=new URLSearchParams({start_at:data.start_at,end_at:data.end_at}).toString()
 if(availabilityCache?.key!==query||Date.now()-availabilityCache.time>15000){
  const result=await api('vehicles?'+query);availabilityCache={key:query,time:Date.now(),result}
 }
 activeFleet=availabilityCache.result
 main.innerHTML=`<div class="stack vspace"><div class="spread"><div><h1>${l('Каталог автомобилей|Көліктер каталогы')}</h1><p id="fleetCount" aria-live="polite"></p></div><div class="row"><button type="button" data-action="filters" class="alt onlyMobile" id="catalogMobileFilters">${l('Фильтры|Сүзгілер')}</button>${link('/compare.html','Сравнение|Салыстыру','btn alt')+link('/map.html','Карта|Карта','btn alt')}</div></div><div class="card catalog-dates spread"><div><small>${l('Выбранный период|Таңдалған мерзім')}</small><b>${dt(data.start_at)} → ${dt(data.end_at)}</b></div>${link('/','Изменить даты|Күндерді өзгерту','btn alt')}</div><div id="activeFilters" class="row filter-chips"></div><div class="shell"><aside class="card filters stack"><h3>${l('Фильтры|Сүзгілер')}</h3>${filters()}</aside><div id="fleetResults" class="duo"></div></div>${comparisonDock()}${recentSection()}</div>`;paintCatalog(false)
}
function terms(){return `<div class="card stack"><h2>${l('Условия аренды|Жалдау шарттары')}</h2><p>${l('24 часа + 2 льготных часа. Топливо как при выдаче. За каждый лишний километр — 80 ₸, за литр — 250 ₸.|24 сағат және 2 сағат жеңілдік. Жанармай бастапқы деңгейде. Артық әр км — 80 ₸, литрі — 250 ₸.')}</p><p>${l('Ночная выдача и возврат с 22:00 до 08:00 — по 4 000 ₸. Другая точка возврата — 3 000 ₸.|22:00–08:00 аралығында алу мен қайтару — әрқайсысы 4 000 ₸. Басқа жерде қайтару — 3 000 ₸.')}</p><h3>${l('Возврат при отмене|Бас тартқандағы қайтарым')}</h3><div class="row">${tag('≥ 48 h · 100%')+tag('24–48 h · 50%')+tag('< 24 h · 0%')}</div></div>`}
function legal(){
const section=q.get('section')
if(['about','terms'].includes(section)){
const about=section==='about'
const sections=about?[
 ['Что такое JolAuto?|JolAuto деген не?','JolAuto объединяет каталог, расчёты и управление заявками. Модели и расчёты приведены для ознакомления и не являются коммерческим предложением.|JolAuto каталогты, есептеуді және өтінімдерді басқаруды біріктіреді. Модельдер мен есептер танысу үшін берілген және коммерциялық ұсыныс емес.'],
 ['Как устроен сервис|Қызмет қалай құрылған','Гость изучает каталог, пользователь просматривает заявки, менеджер работает с операциями, администратор управляет справочниками. Доступ зависит от роли.|Қонақ каталогты қарайды, пайдаланушы өтінімдерді көреді, менеджер операциялармен, әкімші анықтамалармен жұмыс істейді. Қолжетімділік рөлге байланысты.'],
 ['Помощь и обратная связь|Көмек және кері байланыс','Справочный чат поясняет функции. Отзывы описывают работу интерфейса и не подтверждают реальный опыт аренды. Не публикуйте личные сведения.|Анықтамалық чат функцияларды түсіндіреді. Пікірлер интерфейстің жұмысын сипаттайды, нақты жалдау тәжірибесін растамайды. Жеке мәліметтерді жарияламаңыз.']
]:[
 ['Назначение платформы|Платформаның мақсаты','Платформа предназначена для изучения и проверки сценариев. Она не осуществляет реальный прокат, не списывает деньги и не запрашивает банковские реквизиты.|Платформа сценарийлерді зерттеп, тексеруге арналған. Нақты жалдау жүргізілмейді, ақша алынбайды және банк деректері сұралмайды.'],
 ['Данные аккаунта|Тіркелгі деректері','Используйте вымышленные данные и синтетические изображения. Не передавайте реальные удостоверения, номера карт, пароли или информацию о других людях.|Ойдан шығарылған деректер мен жасанды суреттерді пайдаланыңыз. Нақты куәліктерді, карта нөмірін, құпиясөздерді немесе басқа адамдардың мәліметін жібермеңіз.'],
 ['Публикации и модерация|Жариялау және модерация','Публичные отзывы должны описывать опыт проверки функций и не содержать личных данных, оскорблений или рекламы. Администратор может скрыть отзыв и ответить.|Ашық пікірлер функцияны тексеру тәжірибесін сипаттап, жеке дерек, қорлау немесе жарнама қамтымауы тиіс. Әкімші пікірді жасырып, жауап бере алады.']
]
main.innerHTML=`<section class="narrow stack"><h1>${l(about?'О JolAuto|JolAuto туралы':'Правила пользования|Пайдалану ережелері')}</h1>${sections.map(([title,body])=>`<article class="card stack"><h2>${l(title)}</h2><p>${l(body)}</p></article>`).join('')}<div class="row">${link('/help.html','Центр помощи|Көмек орталығы','btn')+ link('/legal.html?section=privacy','Конфиденциальность|Құпиялық','btn alt')}</div></section>`;return
}
if(['privacy','payment'].includes(section)){
const privacy=section==='privacy'
const topics=privacy?[
['Какие данные сохраняются|Қандай деректер сақталады','Имя, телефон, электронная почта, история бронирований, загруженные файлы и записи операций. Используйте только вымышленные данные и образцы документов.|Аты-жөні, телефон, пошта, броньдар тарихы, жүктелген файлдар мен операциялар сақталады. Тек ойдан шығарылған деректер мен құжат үлгілерін пайдаланыңыз.'],
['Кто видит данные|Деректерді кім көреді','Менеджер проверяет документы и оформляет осмотр. Администратор управляет учётными записями и разбирает споры. Текст и оценка опубликованного отзыва видны посетителям.|Менеджер құжаттарды тексеріп, көлікті қабылдайды. Әкімші тіркелгілерді басқарады және дауларды қарайды. Жарияланған пікір мен баға барлығына көрінеді.'],
['Настройки браузера|Браузер баптаулары','Cookie поддерживает вход в аккаунт. Браузер запоминает язык, тему, сравнение, гостевое избранное и недавно просмотренные модели. Точки карты хранятся только в текущей вкладке; их можно очистить на карте.|Cookie сеансты сақтайды. Браузер тіл, тақырып, салыстыру, қонақтың таңдаулылары мен соңғы қаралған модельдерді есте сақтайды. Карта нүктелері тек ағымдағы қойындыда сақталады; оларды картадан тазартуға болады.'],
['Карта и подсказки|Карта және ұсыныстар','Подложка карты поступает от OpenStreetMap. Если включить онлайн-подсказки, поисковый запрос о публичном месте передаётся сервису Photon. Не вводите домашние адреса и личные сведения. Выбор точек не меняет заявки.|Карта негізін OpenStreetMap ұсынады. Онлайн ұсыныстар қосылса, қоғамдық орын туралы сұрау Photon қызметіне жіберіледі. Үй мекенжайын және жеке деректерді енгізбеңіз. Нүктелерді таңдау өтінімдерді өзгертпейді.'],
['Управление данными|Деректерді басқару','Отозвать согласие можно в профиле после закрытия обязательств. Контакты обезличиваются, файлы удаляются, учёт операций сохраняется.|Міндеттемелер аяқталған соң профильден келісімді қайтарып алуға болады. Байланыс деректері иесіздендіріліп, файлдар жойылады, операциялар есебі сақталады.']
]:[
['Подтверждение|Растау','Перед подтверждением проверьте итог. Списаний и реальной выдачи нет. Данные банковской карты не нужны. Квитанция доступна в карточке аренды.|Соманы тексеріңіз. Ақша алынбайды, көлік берілмейді. Карта деректері қажет емес. Түбіртек жалдау карточкасында.'],
['После выдачи|Көлікті алғаннан кейін','В разделе «Моя аренда» выберите «Вернуть авто». Менеджер сверит пробег, топливо и состояние машины и подпишет акт.|«Жалдау» бөлімінде «Қайтару» батырмасын басыңыз. Менеджер жүрісті, жанармайды және көлік күйін тексеріп, актіге қол қояды.'],
['Депозит и отзыв|Кепіл және пікір','Без доплат и повреждений депозит возвращается при закрытии аренды. Спорные начисления рассматривает администратор. После завершения оставьте отзыв в истории.|Қосымша төлем мен зақым болмаса, кепіл қайтарылады. Дауларды әкімші қарайды. Жалдау аяқталған соң тарихтан пікір қалдырыңыз.']]
main.innerHTML=`<section class="narrow stack"><h1>${l(privacy?'Политика конфиденциальности|Құпиялық саясаты':'Оплата и возврат|Төлем және қайтару')}</h1>${topics.map(([t,v])=>`<article class="stack card"><h3>${l(t)}</h3><p>${l(v)}</p></article>`).join('')}${privacy?'':terms()}${link('/legal.html','Условия аренды|Жалдау шарттары')}</section>`;return}
main.innerHTML=`<div class="stack narrow"><h1>${l('Договор и данные|Шарт және деректер')}</h1>${terms()}<article class="card stack"><h2>${l('Аренда ТС без экипажа|Экипажсыз көлік жалдау')}</h2><p>${l('По договору автомобиль передаётся во временное пользование за плату. Модель, срок, места, стоимость, депозит и состояние фиксируются в брони и акте. Для выдачи необходимы оригиналы водительских удостоверений.|Шарт бойынша көлік ақыға уақытша пайдалануға беріледі. Көлік, мерзім, орындар, төлем, кепіл және жай-күйі бронь мен актіде көрсетіледі. Жүргізуші куәлігінің түпнұсқасы қажет.')}</p>${link('https://adilet.zan.kz/rus/docs/K990000409_','ГК РК, ст. 594-1|ҚР АК, 594-1-бап')}<h3>${l('Персональные данные|Дербес деректер')}</h3><p>${l('Данные используются для бронирования и проверки документов. Отозвать согласие можно в профиле. После закрытия обязательств файлы удаляются, контакты обезличиваются, финансовые записи сохраняются.|Деректер брондау мен құжаттарды тексеруге қолданылады. Профильде келісімді қайтарып алуға болады. Міндеттемелер аяқталған соң файлдар жойылып, байланыс деректері иесіздендіріледі. Қаржы жазбалары сақталады.')}</p>${link('https://adilet.zan.kz/rus/docs/Z1300000094','Закон РК № 94-V|ҚР № 94-V Заңы')}<p>${l('Фактических списаний нет. Не загружайте настоящие документы и не вводите личные данные.|Нақты ақша алынбайды. Шынайы құжаттар мен жеке деректерді енгізбеңіз.')}</p></article></div>`}

function auth(reset=false){main.innerHTML=`<div class="card narrow stack"><h1>${l(reset?'Смена пароля|Құпиясөзді өзгерту':'Войти в JolAuto|JolAuto жүйесіне кіру')}</h1>${me.demo?'<p>'+l('Используйте только вымышленные данные. Сеанс изолирован в этом браузере.|Тек ойдан шығарылған деректерді пайдаланыңыз. Сеанс осы браузерде оқшауланған.')+'</p>':''}<form id="${reset?'forgot':'login'}" class="stack">${input('Почта|Пошта','email','','email')}${reset?'':input('Пароль|Құпиясөз','password','','password')+link('/reset.html','Забыли пароль?|Құпиясөзді ұмыттыңыз ба?')}${btn(reset?'Получить код|Код алу':'Войти|Кіру')}</form>
${reset?`<form id="reset" class="stack">${input('Код','token')+input('Новый пароль · 10+|Жаңа құпиясөз · 10+','password','','password','required minlength="10"')+btn('Сохранить|Сақтау')}</form>`:btn('Регистрация|Тіркелу','register','','alt')}
${!reset&&me.accounts.length?`<hr><h3>${l('Быстрый вход в роли|Рөл арқылы жылдам кіру')}</h3><div class="duo">${me.accounts.map(a=>btn(a.name,'demo',a.name,'alt')).join('')}</div>`:''}</div>`}
function register(){
modal('Регистрация|Тіркелу',`<form id="register" class="stack">${input('ФИО|Аты-жөні','full_name')+input('Телефон (+7…)','phone','+7','tel','required inputmode="tel" autocomplete="tel" placeholder="+7 777 123-45-67" aria-describedby="register-phone-hint register-phone-error"')}<small id="register-phone-hint">${l('Введите номер Казахстана, например +7 777 123-45-67 или 8 (777) 123-45-67. Он сохранится в формате +7 и 10 цифр.|Қазақстан нөмірін енгізіңіз, мысалы +7 777 123-45-67 немесе 8 (777) 123-45-67. Ол +7 және 10 сан форматында сақталады.')}</small><small id="register-phone-error" class="danger" role="status" aria-live="polite"></small>${input('Почта|Пошта','email','','email')+input('Пароль · 10+|Құпиясөз · 10+','password','','password','required minlength="10"')+link('/legal.html','Условия|Шарттар')+check('Согласен на обработку данных|Деректерді өңдеуге келісемін','consent',false,'required')+btn('Создать аккаунт|Аккаунт ашу')}</form>`)
const phone=$('#register [name=phone]')
phone.addEventListener('input',()=>{phone.setCustomValidity('');phone.removeAttribute('aria-invalid');$('#register-phone-error').textContent=''})
}
function addons(){return `<div class="stack card"><h2>${l('Пакеты покрытия|Қамту пакеттері')}</h2>${options.map(o=>`<label><input type="${o.kind==='protection'?'radio':'checkbox'}" name="${o.kind==='protection'?'protection_tier':'addon'}" value="${e(o.code)}" ${(data.protection_tier===o.code||data.extra_options_json.includes(o.code))?'checked':''}>${text(o)} · ${money(o.price)} ${o.price_mode==='per_day'?'/ 24 h':''}</label>`).join('')}<div id="driver" class="stack" ${data.extra_options_json.includes('driver')?'':'hidden'}>${input('ФИО второго водителя|Екінші жүргізушінің аты-жөні','extra_driver_name',data.extra_driver_name,'text','')}<p>${l('Оригинал ВУ при получении|Куәлік түпнұсқасын көрсетіңіз')}</p></div></div>`}
function cost(b,cta=''){return `<div class="stack card cost stick"><h2>${l('Расчёт стоимости|Құнды есептеу')}</h2><small>${l('Пример расчёта, без реального списания|Есептеу үлгісі, нақты ақша алынбайды')}</small><b>${model(findCar(b))}</b><small>${dt(b.start_at)} → ${dt(b.end_at)}</small><hr>${pair(b.days+' × '+money(b.daily_rate),money(b.base_total))+pair('Пункт выдачи|Алу орны',money(b.pickup_fee))+pair('Опции и покрытие|Қосымша қызметтер',money(b.options_total))+pair('Доставка|Жеткізу',money(b.delivery_fee))+pair('Ночной тариф|Түнгі тариф',money(b.night_fee))+pair('One-Way',money(b.one_way_fee))}<hr><p>${l('Депозит отдельно|Кепіл бөлек')} · ${money(b.deposit_amount)}</p><div class="bar stack"><div class="spread"><b>${l('Итого|Барлығы')}</b><b class="blue money">${money(b.final_total)}</b></div>${cta}</div></div>`}
let serial=0,displayedAmount=null
async function quote(){let s=++serial;displayedAmount=null
if(!$('#total'))return
$('#total').innerHTML='<progress></progress>'
let b;try{b=await post('bookings/quote',data)}catch(err){if(s===serial&&$('#total'))$('#total').innerHTML='<div class="card stack"><p class="danger">'+e(err.message)+'</p><p>'+l('Проверьте параметры аренды|Жалдау параметрлерін тексеріңіз')+'</p></div>';return}if(s!==serial||!$('#total'))return
displayedAmount=b.final_total
let label=page==='vehicle'?'Забронировать →|Брондау →':step===3?'Перейти к оплате →|Төлемге өту →':'Продолжить →|Жалғастыру →'
$('#total').innerHTML=cost(b,b.available?btn(label):'<p class="danger">'+l('Модель недоступна на выбранные даты.|Модель таңдалған күндерде қолжетімді емес.')+'</p>'+link('/','Изменить даты|Күндерді өзгерту','btn'))}
function mapPoint(){return mapPreview()}
function reviewSummary(rows){
 const stats=reviewStats(rows)
 return `<section class="card review-summary" aria-label="${l('Сводка оценок|Бағалар жиынтығы')}"><div><strong class="review-average">${stats.average===null?'—':stats.average.toFixed(1)}</strong><div class="stars-display" aria-hidden="true">${'★'.repeat(Math.round(stats.average||0))+'☆'.repeat(5-Math.round(stats.average||0))}</div><small>${stats.count} · ${l('опубликованных отзывов|жарияланған пікір')}</small></div><div class="review-bars">${[5,4,3,2,1].map(n=>`<div class="review-bar"><span>${n} ★</span><progress max="${stats.count||1}" value="${stats.counts[n-1]}" aria-label="${n} ${l('звёзд|жұлдыз')}"></progress><span>${stats.counts[n-1]}</span></div>`).join('')}</div></section>`
}
function reviewCard(r,showVehicle=true){
 const v=vehicle(r.vehicle_id),rating=Math.max(1,Math.min(5,Number(r.rating)||1))
 return `<article class="card review-card stack"><div class="spread"><span class="stars-display" aria-label="${rating} / 5">${'★'.repeat(rating)+'☆'.repeat(5-rating)}</span><small>${dt(r.created_at)}</small></div>${showVehicle&&v?link('/vehicle.html?id='+encodeURIComponent(v.id),model(v)):''}<span class="review-verified">${l('Отзыв об интерфейсе|Интерфейс туралы пікір')}</span><p>${e(r.comment)}</p>${r.admin_reply?`<blockquote><b>${l('Ответ JolAuto|JolAuto жауабы')}</b><p>${e(r.admin_reply)}</p></blockquote>`:''}</article>`
}
function emptyReviews(){return `<div class="card stack empty-state"><h3>${l('Отзывов пока нет|Әзірге пікір жоқ')}</h3><p>${l('Нет подходящих отзывов. Попробуйте изменить фильтры.|Сәйкес пікірлер жоқ. Сүзгілерді өзгертіп көріңіз.')}</p></div>`}
let reviewRows=[],reviewFilter={vehicle:q.get('vehicle')||'',rating:'',sort:'recent'}
function paintReviews(){
 const visible=filterReviews(reviewRows,reviewFilter)
 $('#reviewResults').innerHTML=`<div class="spread"><h2>${l('Отзывы о JolAuto|JolAuto туралы пікірлер')}</h2><span class="sub">${visible.length} · ${l('результатов|нәтиже')}</span></div>${visible.map(r=>reviewCard(r)).join('')||emptyReviews()}`
}
async function reviewsPage(){
 reviewRows=await api('reviews');if(reviewFilter.vehicle&&!vehicle(reviewFilter.vehicle))reviewFilter.vehicle=''
 main.innerHTML=`<section class="stack review-page"><div class="stack"><h1>${l('Отзывы|Пікірлер')}</h1><p>${l('Отзывы о работе интерфейса, включая вымышленные примеры. Они не подтверждают реальную аренду.|Интерфейс жұмысына қатысты пікірлер, оның ішінде ойдан шығарылған үлгілер. Олар нақты жалдауды растамайды.')}</p></div>${reviewSummary(reviewRows)}<form id="reviewFilters" class="card review-filters">${select('Автомобиль|Көлік','vehicle',[['',l('Все автомобили|Барлық көлік')],...cars.map(v=>[v.id,model(v)])],reviewFilter.vehicle)+select('Оценка|Баға','rating',[['',l('Все оценки|Барлық баға')],...[5,4,3,2,1].map(n=>[n,n+' ★'])],reviewFilter.rating)+select('Сортировка|Сұрыптау','sort',[['recent',l('Сначала новые|Алдымен жаңалары')],['high',l('Высокие оценки|Жоғары бағалар')],['low',l('Низкие оценки|Төмен бағалар')]],reviewFilter.sort)+btn('Применить|Қолдану')}</form><div id="reviewResults" class="stack" aria-live="polite"></div><section class="card spread"><div class="stack"><h3>${l('Хотите оставить свой отзыв?|Өз пікіріңізді қалдырғыңыз келе ме?')}</h3><p>${l('В истории завершённых заявок можно оценить работу интерфейса.|Аяқталған өтінімдер тарихында интерфейс жұмысын бағалауға болады.')}</p></div>${link(user?.role==='customer'?'/account.html#history':'/help.html',user?.role==='customer'?'История|Тарих':'Как работают отзывы|Пікір қалай жұмыс істейді','btn alt')}</section></section>`;paintReviews()
}
async function order(){
chosen=vehicle(data.vehicle_id);if(!chosen)return go('catalog')
let v=chosen,info=''
if(page==='vehicle'){
let reviews=await api('reviews?vehicle_id='+v.id)
info=`<div class="spread"><h1>${model(v)}</h1><button class="alt compare-toggle" data-action="compareToggle" data-id="${e(v.id)}" type="button" aria-pressed="${compareIds.includes(v.id)}">${l(compareIds.includes(v.id)?'В сравнении ✓|Салыстыруда ✓':'Сравнить|Салыстыру')}</button></div>${v.id.startsWith('demo-')?'<p>'+l('Изображение иллюстративное. Характеристики ориентировочные.|Сурет көрнекі. Сипаттамалары шамамен берілген.')+'</p>':''}<p>${v.year} · ${v.drive_type} · ${v.fuel_type==="EV"?l("Электро|Электр"):v.engine_volume+" L"} · ${e(v.transmission)} · ${e(v.fuel_type)}</p><img class="cover" src="${e(v.image_url)}" alt="${model(v)}"><div class="row">${v.features_json.map(x=>tag(l(({camera:'Камера',winter:'Зимняя резина|Қысқы шина'})[x]||e(x)))).join('')}</div><div class="card stack">${pair('Возраст / стаж|Жас / өтіл',v.min_age+'+ / '+v.min_experience+'+')+pair('Лимит|Шек',v.mileage_limit_km+' км / 24 h')+pair('За город|Қала сыртына',l(v.allow_out_of_city?'Можно|Болады':'Нельзя|Болмайды'))}${v.tariffs.sort((a,b)=>a.min_days-b.min_days).map(t=>pair(t.min_days+(t.max_days?'–'+t.max_days:'+')+' '+l('дней|күн'),money(t.daily_rate))).join('')}</div>${addons()+terms()+mapPoint()}<h2>${l('Отзывы|Пікірлер')}</h2>${reviewSummary(reviews)}${filterReviews(reviews).slice(0,4).map(r=>reviewCard(r,false)).join('')||emptyReviews()}${link('/reviews.html?vehicle='+encodeURIComponent(v.id),'Все отзывы об автомобиле →|Көлік туралы барлық пікірлер →','btn alt')}`
}else{
info=`<h1>${l('Оформление брони|Бронды рәсімдеу')}</h1><div class="steps">${['Маршрут|Бағыт','Водители|Жүргізушілер','Оплата|Төлем'].map((s,i)=>`<div class="${i<step?'blue':''}">${i+1} · ${l(s)}</div>`).join('')}</div>`
if(step===1)info+=`<div class="duo card">${routeFields(data)}</div>${check('Другая точка возврата|Басқа жерде қайтару','oneway',data.return_location_id!==data.pickup_location_id)}${check('Доставка|Жеткізу','delivery',!!data.delivery)}<div id="address" ${data.delivery?'':'hidden'}>${input('Вымышленный адрес для сценария|Сценарийге ойдан шығарылған мекенжай','delivery_address',data.delivery_address,'text','maxlength="240" autocomplete="off"')+'<small>'+l('Не вводите настоящий домашний адрес.|Нақты үй мекенжайын енгізбеңіз.')+'</small>'}</div>${mapPoint()}`
if(step===2)info+=`<div class="card stack"><h3>${e(user.full_name)}</h3>${e(user.email)}</div>${addons()}`
if(step===3)info+=`<div class="card stack"><h2>${model(v)}</h2><p>${text(loc(data.pickup_location_id),'name')} → ${text(loc(data.return_location_id),'name')}</p>${e(data.delivery_address)} ${e(data.extra_driver_name)}${options.filter(a=>data.extra_options_json.includes(a.code)||data.protection_tier===a.code).map(a=>text(a)).join(' · ')}</div>${terms()}<section class="card stack"><h2>${l('Способ оплаты|Төлем тәсілі')}</h2><p>${l('Расчёт без списания средств. Не вводите реквизиты карты.|Қаражат алынбайтын есептеу. Карта деректерін енгізбеңіз.')}</p><label class="pay-choice"><input type="radio" name="payment_method" value="test_card" checked>JolAuto Card •••• 4242</label><label class="pay-choice"><input type="radio" name="payment_method" value="test_declined">JolAuto Card •••• 0000 · ${l('недостаточно средств|қаражат жеткіліксіз')}</label>${check('Я проверил условия и сумму|Шарттар мен соманы тексердім','agree',false,'required')}</section>`
if(step>1)info+=btn('← Назад|← Артқа','back','','alt')}
main.innerHTML=`<form id="order" class="split"><div class="stack">${info}</div><aside id="total" class="stick"></aside></form>`
syncRouteFields($('#order'));await quote()}
function sync(f){let x=form(f);if(f.elements.start){Object.assign(data,routeData(f),{delivery:!!x.delivery,delivery_address:x.delivery?x.delivery_address:''});$('#address').hidden=!x.delivery}
if(f.elements.protection_tier){data.protection_tier=x.protection_tier;data.extra_options_json=new FormData(f).getAll('addon');data.extra_driver_name=x.extra_driver_name;$('#driver').hidden=!data.extra_options_json.includes('driver')}
save('order',data)}
function shell(items,body){
const roleTitle={admin:'Администратор|Әкімші',manager:'Менеджер|Менеджер',account:'Арендатор|Жалға алушы'}
const counts=page==='manager'?[['pickup','Выдача|Беру','confirmed'],['return','Заявки на возврат|Қайтару өтінімдері','return_pending']]:page==='account'?[['all','В аренде|Жалдауда','active'],['history','Завершено|Аяқталды','completed']]:[['disputes','Споры|Даулар','disputed'],['vehicles','В аренде|Жалдауда','active']]
main.innerHTML=`<section class="role-head"><div><small>${l(roleTitle[page])}</small><h2>${e(user.full_name)}</h2></div><div class="role-counts">${counts.map(([key,label,state])=>`<a href="#${key}"><strong>${orders.filter(b=>b.status===state).length}</strong>${l(label)}</a>`).join('')}</div></section><div class="shell workspace"><aside class="card tabs stick">${[...items,['notices','Уведомления|Хабарландырулар']].map(([k,v])=>link('#'+k,v,tab===k?'selected':'')).join('')}${btn('Выйти|Шығу','logout','','link')}</aside><div class="stack vspace">${body}</div></div>`}
const fileInput=(s,k,req=true)=>input(s,k,'','file','accept="image/jpeg,image/png,image/webp" '+(req?'required':''))
const pic=a=>`<a href="${e(a)}" target="_blank" rel="noopener"><img class="evidence" src="${e(a)}" alt=""></a>`
const returned=b=>b.inspections?.find(i=>i.type==='return')
const archived=b=>['cancelled','rejected','completed','no_show'].includes(b.status)||!!returned(b)
function settlement(b){
const act=returned(b)
if(!act)return ''
const rate=Number(b.terms?.km),km=rate>0?act.mileage_overage_fee/rate:0
const review=b.status==='disputed'
return `<section class="stack"><div class="spread"><strong class="green">✓ ${l('Автомобиль возвращён|Көлік қайтарылды')}</strong><small>${dt(act.signed_at)}</small></div>
${km?pair('Перепробег|Артық жүріс',km+' км × '+money(rate)+' = '+money(act.mileage_overage_fee)):''}
${act.fuel_fee?pair('Топливо|Жанармай',money(act.fuel_fee)):''}
${act.late_fee?pair('Опоздание|Кешігу',money(act.late_fee)):''}
${review?'<p>'+l('Аренда закончена. Решение по депозиту принимает администратор.|Жалдау аяқталды. Кепіл бойынша шешімді әкімші қабылдайды.')+'</p>':''}
${review&&b.disputed_comment_customer?tag('Апелляция отправлена|Шағым жіберілді'):''}</section>`}
function summary(b){return `<div class="spread"><code>${e(b.id)}</code>${tag(b.status)}</div><h3>${model(findCar(b))} · ${money(b.final_total)}</h3><p>${dt(b.start_at)} → ${dt(b.end_at)}</p>`}
function evidence(b){return b.inspections.map(i=>`<section class="stack"><h3>${l(i.type==='pickup'?'Выдача|Беру':'Возврат|Қайтару')} · ${dt(i.signed_at)}</h3><div class="pics">${i.photos_json.map(pic).join('')}</div><p>${i.odometer_km} км · ${i.fuel_level} L · ${l('Подписано|Қол қойылды')}</p>${i.damages.map(a=>`<div class="row"><div style="width:100px">${pic(a.photo_path)}</div>${e(a.zone)} · ${e(a.damage_type)} · ${e(a.comment)}</div>`).join('')}${i.type==='return'?fees(i):''}</section>`).join('')}
function fees(r){return pair('Перепробег|Артық жүріс',money(r.mileage_overage_fee))+pair('Топливо|Жанармай',money(r.fuel_fee))+pair('Опоздание|Кешігу',money(r.late_fee))}
function receipt(b){main.innerHTML=`<article class="card stack"><div class="spread"><h1>JolAuto · ${l('Договор и акт (образец)|Шарт пен акт (үлгі)')}</h1>${btn('Печать / PDF|Басып шығару / PDF','print')}</div>${summary(b)}<p>${e(user.full_name)} · ${e(findCar(b).plate_masked)}</p><p>${e(loc(b.pickup_location_id)?.name_ru)} → ${e(loc(b.return_location_id)?.name_ru)}</p><p>${l('Аренда ТС без экипажа · ГК РК, ст. 594-1|Экипажсыз көлік жалдау · ҚР АК 594-1-бап')}</p>${pair('Депозит|Кепіл',money(b.deposit_amount))+pair('Лимит|Шек',b.terms.mileage*b.days+' км')+evidence(b)}<hr>${b.payments.map(p=>pair(e(p.kind),money(p.amount))).join('')}<p>${l('Арендатор ____________________   Менеджер ____________________|Жалға алушы ____________________   Менеджер ____________________')}</p></article>`}
async function notices(){return (await api('notifications')).reverse().map(n=>`<article class="card stack"><h3>${text(n)}</h3><p>${text(n,'body')}</p>${n.is_read?'':btn('Прочитано|Оқылды','read',n.id,'alt')}</article>`).join('')}
function empty(){return `<div class="card stack"><p>${l('Здесь пока нет записей|Әзірше жазбалар жоқ')}</p>${link('/catalog.html','В каталог|Каталогқа')}</div>`}
function documentCard(k,a){
const title=l(k==='license'?'Водительское удостоверение|Жүргізуші куәлігі':'Удостоверение личности|Жеке куәлік')
return `<form class="stack card doc-card" data-form="docs" data-id="${k}"><h3>${title}</h3>
${a?`<div class="row">${tag(a.reject_reason?'rejected':a.verified_at?'verified':'pending')}${link(a.file_path,'Открыть файл|Файлды ашу')}</div><small>${l('Срок действия|Жарамдылық мерзімі')} · ${local(a.expires_at).slice(0,10)}</small>`:''}
${a?.reject_reason?'<strong class="danger">'+e(a.reject_reason)+'</strong>':''}
<div class="doc-preview"><img alt="${title}" ${a?'src="'+e(a.file_path)+'"':'hidden'}><span ${a?'hidden':''}>JPG · PNG · WebP</span></div>
${fileInput('Изображение|Сурет','image')+btn('Выбрать образец|Үлгіні таңдау','docSample',k,'alt')+input('Действует до|Жарамды күні','expiry','','date','required min="'+local(new Date().toISOString()).slice(0,10)+'"')}
<small class="doc-state" role="status"></small>${btn(a?'Заменить документ|Құжатты ауыстыру':'Загрузить документ|Құжатты жүктеу')}</form>`
}
async function loadSample(f){
const canvas=document.createElement('canvas');canvas.width=760;canvas.height=440
const ctx=canvas.getContext('2d')
ctx.fillStyle='#123263';ctx.fillRect(0,0,760,440);ctx.fillStyle='#fff';ctx.font='bold 36px Arial';ctx.fillText('JolAuto',44,70)
ctx.fillStyle='#a6ceff';ctx.font='bold 28px Arial';ctx.fillText(l('ОБРАЗЕЦ / НЕ ДОКУМЕНТ|ҮЛГІ / ҚҰЖАТ ЕМЕС'),44,160)
ctx.fillStyle='#fff';ctx.font='bold 32px Arial';ctx.fillText(f.querySelector('h3').textContent,44,245,670)
const expiry=local(new Date(Date.now()+1095*86400000).toISOString()).slice(0,10)
ctx.font='24px Arial';ctx.fillText(l('Действует до|Жарамды күні')+' · '+expiry,44,350)
const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9))
const file=new File([blob],'JolAuto-'+f.dataset.id+'.jpg',{type:'image/jpeg'})
const transfer=new DataTransfer();transfer.items.add(file);f.elements.image.files=transfer.files;f.elements.expiry.value=expiry
f.elements.image.dispatchEvent(new Event('change',{bubbles:true}))
}
async function previewDocument(f){
const field=f.elements.image,file=field.files[0],img=f.querySelector('img'),msg=f.querySelector('.doc-state')
if(!file)return
msg.textContent='…';msg.classList.remove('danger')
try{
const src=await imageData(file)
if(field.files[0]!==file)return
img.src=src;img.hidden=false;f.querySelector('.doc-preview span').hidden=true
msg.textContent=file.name+' · '+Math.ceil(file.size/1024)+' KB'
}catch(err){if(field.files[0]!==file)return;field.value='';img.hidden=true;f.querySelector('.doc-preview span').hidden=false;msg.classList.add('danger');msg.textContent=l('Выберите JPG, PNG или WebP до 2 МБ.|2 МБ дейінгі JPG, PNG немесе WebP таңдаңыз.')}
}
async function accountReload(){orders=await api('bookings');await account()}
function ledger(b){
if(!b.payments?.length)return ''
const kinds={extension_fee:'Продление|Ұзарту',prepayment:'Предоплата|Алдын ала төлем',deposit_hold:'Резерв депозита|Кепілді резервтеу',deposit_refund:'Возврат депозита|Кепілді қайтару',rental:'Начисление|Есептеу',refund:'Возврат|Қайтару',deposit_capture:'Удержание|Ұстап қалу'}
return `<details class="ledger" open><summary>${l('Квитанция|Түбіртек')} · ${e(b.id)}</summary>${b.payments.map(a=>`<div class="spread"><div>${l(kinds[a.note==='refund'?'refund':a.kind]||e(a.kind))}<br><small>${dt(a.created_at)}</small></div><strong>${money(a.amount)}</strong></div>`).join('')}<small>${l('Без списания средств. Не является фискальным чеком.|Ақша алынбайды. Фискалдық чек емес.')}</small></details>`}
function journey(b){
const position={pending:1,awaiting_verification:1,confirmed:2,active:3,return_pending:3,disputed:returned(b)?4:3,completed:4}[b.status]
if(position==null)return ''
const hint={pending:'Загрузите два образца документов для проверки.|Тексеру үшін екі құжат үлгісін жүктеңіз.',awaiting_verification:'Документы ожидают проверки менеджером.|Құжаттарды менеджер тексереді.',confirmed:'Передайте код менеджеру при выдаче.|Көлікті алу кезінде кодты менеджерге беріңіз.',active:'Готовы вернуть автомобиль? Запросите осмотр ниже.|Көлікті қайтару үшін төменде тексеруге өтінім беріңіз.',return_pending:'Запрос отправлен. Ожидайте акта менеджера.|Өтінім жіберілді. Менеджер актісін күтіңіз.',disputed:'Расчёт на рассмотрении.|Есеп қаралуда.',completed:'Аренда завершена.|Жалдау аяқталды.'}
return `<div class="journey">${['Оплата|Төлем','Проверка|Тексеру','Выдача|Беру','Возврат|Қайтару','Итог|Нәтиже'].map((t,i)=>`<span class="${i<position?'done':i===position?'current':''}">${l(t)}</span>`).join('')}</div><p>${l(hint[b.status])}</p>`}
async function account(){let items=[['all','Моя аренда|Жалдау'],['docs','Документы|Құжаттар'],['favorites','Избранное|Таңдаулы'],['history','История|Тарих'],['profile','Профиль и безопасность|Профиль және қауіпсіздік']]
tab||='all';let body=''
if(tab==='favorites')body=`<div class="duo">${cars.filter(v=>favs.includes(v.id)).map(card).join('')||empty()}</div>`
if(tab==='notices')body=await notices()
if(tab==='docs'){
const docs=await api('documents')
body=`<div class="spread"><div class="row" id="docSummary">${tag(user.doc_status)}<strong>${docs.length} / 2</strong></div>${link('#all','К бронированиям →|Броньдарға →')}</div><p>${l('Используйте только вымышленные данные. Выберите образец или загрузите изображение до 2 МБ. Не отправляйте настоящие документы.|Тек ойдан шығарылған деректерді пайдаланыңыз. Үлгіні таңдаңыз немесе 2 МБ дейінгі сурет жүктеңіз. Нақты құжаттарды жібермеңіз.')}</p><div class="duo doc-list">${['license','id_card'].map(k=>documentCard(k,docs.find(a=>a.doc_type===k))).join('')}</div>`
}
if(tab==='profile')body=`<form id="pass" class="stack card"><h2>${e(user.full_name)}</h2>${input('Текущий пароль|Қазіргі құпиясөз','current','','password')+input('Новый пароль · 10+|Жаңа құпиясөз · 10+','password','','password')+btn('Сменить пароль|Құпиясөзді ауыстыру')}</form><section class="card stack">${link('/legal.html','Закон РК № 94-V|ҚР № 94-V Заңы')+btn('Отозвать согласие и удалить аккаунт|Келісімді қайтарып, аккаунтты жою','erase','','alt danger')}</section>`
if(['all','history'].includes(tab))body=orders.filter(b=>archived(b)===(tab==='history')).map(b=>`<article class="card stack">${summary(b)+journey(b)+settlement(b)+ledger(b)}${b.pickup_code_4d?`<b class="money blue">${l('Код выдачи|Алу коды')} · ${b.pickup_code_4d}</b>`:''}<div class="actions">${['pending','awaiting_verification'].includes(b.status)?link('#docs','Проверить документы|Құжаттарды тексеру','btn'):''}${b.status==='active'?btn('Помощь / ДТП|Көмек / ЖКО','help')+btn('Вернуть авто|Қайтару','return',b.id,'alt'):''}${['active','confirmed'].includes(b.status)?btn('Продлить|Ұзарту','extend',b.id,'alt'):''}${['pending','awaiting_verification','confirmed'].includes(b.status)?btn('Отменить|Бас тарту','cancel',b.id,'alt'):''}${b.status==='completed'&&b.review?'<span class="tag">★ '+b.review.rating+' · '+l('Отзыв отправлен|Пікір жіберілді')+'</span>':b.status==='completed'?btn('Оставить отзыв|Пікір жазу','review',b.id):''}${b.status==='disputed'&&!b.disputed_comment_customer?btn('Подать апелляцию|Шағым беру','appeal',b.id):''}${link('/print.html?id='+b.id,'Договор и акт|Шарт пен акт')}</div>${e(b.disputed_comment_customer)}${b.status==='disputed'?evidence(b):''}</article>`).join('')
if(tab==='all'&&orders.some(returned)){
const count=orders.filter(b=>returned(b)&&b.status==='disputed').length
body=`<div class="card spread"><div class="stack"><b>${l('Возвращённые автомобили|Қайтарылған көліктер')}</b>${count?'<p>'+l('На рассмотрении у администратора|Әкімші қарауында')+' · '+count+'</p>':''}</div>${link('#history','Открыть историю →|Тарихты ашу →','btn alt')}</div>`+body
}
shell(items,`<h1>${l(items.find(a=>a[0]===tab)?.[1]||'Уведомления|Хабарландырулар')}</h1>`+(body||(page==='account'?empty():'<section class="card"><p>'+l('В этом разделе пока нет записей|Бұл бөлімде әзірге жазба жоқ')+'</p></section>')))}

let clients=[],days=14,range=0,inspectOrder,adminRows=[]
const byId=id=>orders.find(b=>b.id===id)
function table(headers,rows){return `<div class="card scroll table-panel">${rows.length>4?input('Поиск по таблице|Кестеден іздеу','tableSearch','','search','autocomplete="off"'):''}<p class="no-rows" hidden>${l('Совпадений нет|Сәйкестік жоқ')}</p><table><thead><tr>${headers.map(s=>'<th>'+l(s)+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`}
document.addEventListener('input',ev=>{if(ev.target.name!=='tableSearch')return;const panel=ev.target.closest('.table-panel');let found=0;for(const row of panel.querySelectorAll('tbody tr')){row.hidden=!row.textContent.toLowerCase().includes(ev.target.value.trim().toLowerCase());if(!row.hidden)found++}panel.querySelector('.no-rows').hidden=found>0})
function schedule(calendar){
let start=Math.floor((Date.now()+18000000)/86400000)*86400000-18000000+range*86400000
let dates=Array.from({length:days},(_,i)=>new Date(start+i*86400000).toLocaleDateString('ru-RU',{timeZone:'Asia/Almaty',day:'2-digit',month:'2-digit'}))
let width=days*68,px=t=>(Date.parse(t)-start)/86400000*68
return `<div class="row">${btn('←','period','-1','alt')+btn('14','days','14',days===14?'':'alt')+btn('30','days','30',days===30?'':'alt')+btn('→','period','1','alt')+btn('+ Ручная бронь|+ Қолмен брондау','manual')+btn('Блокировка на ТО/мойку|Сервиске не жууға жабу','block','','alt')}</div><small>${l('Серая полоса · подготовка|Сұр жолақ · дайындау')} · ${calendar.buffer} h</small><div class="scroll card"><div class="gantt" style="width:${width+155}px"><div>Алматы</div><div>${dates.map(s=>'<b class="day">'+s+'</b>').join('')}</div>${cars.map(v=>`<div>${model(v)}<br><small>${e(v.plate_masked)}</small></div><div class="track" style="overflow:hidden">${[...calendar.bookings,...calendar.blocks].filter(a=>a.vehicle_id===v.id).map(a=>`<button class="slot ${a.type?'block':''}" data-action="${a.type?'unblock':'booking'}" data-id="${a.id}" title="${dt(a.start_at)} — ${dt(a.end_at)}" style="left:${px(a.start_at)}px;width:${px(a.end_at)-px(a.start_at)}px;padding:0;border:0">${a.type?l(status[a.type]):e(a.id)}</button><i class="slot pad" style="left:${px(a.end_at)}px;width:${calendar.buffer*68/24}px"></i>`).join('')}</div>`).join('')}</div></div>`}
function manual(block){let v=cars.map(a=>[a.id,model(a)+' · '+e(a.plate_masked)]);modal(block?'Блокировка|Бұғаттау':'Ручная бронь|Қолмен брондау',`<form id="${block?'block':'manual'}" class="stack">${select('Автомобиль|Көлік','vehicle_id',v)}${block?select('Тип|Түрі','type',['maintenance','wash','other'].map(a=>[a,l(status[a])]))+input('Причина|Себеп','note'):select('Клиент','user_id',clients.map(a=>[a.id,e(a.full_name)]))+select('Пакет','protection_tier',options.filter(a=>a.kind==='protection').map(a=>[a.code,text(a)]))}${block?input('Начало|Басы','start',local(data.start_at),'datetime-local')+input('Конец|Соңы','end',local(data.end_at),'datetime-local'):routeFields(data)+check('Другая точка возврата|Басқа жерде қайтару','oneway',true)}${btn('Сохранить|Сақтау')}</form>`)}
async function manager(){let items=[['calendar','Расписание|Кесте'],['queue','Проверка документов|Құжаттарды тексеру'],['pickup','Выдача|Беру'],['return','Возврат|Қайтару'],['history','Принятые авто|Қабылданған көліктер']]
tab||='calendar';let body=''
let calendar,docs
if(tab==='calendar'||tab==='queue'){
const [people,result]=await Promise.all([api('manager/queue'),api(tab==='calendar'?'manager/calendar':'documents')])
clients=people
if(tab==='calendar')calendar=result;else docs=result
}
if(tab==='calendar')body=schedule(calendar)
if(tab==='notices')body=await notices()
if(tab==='queue'){body=clients.filter(r=>['pending','rejected'].includes(r.doc_status)).map(c=>`<article class="card stack"><h3>${e(c.full_name)}</h3>${tag(c.doc_status)}<div class="duo">${docs.filter(a=>a.user_id===c.id).map(a=>`<div>${tag(a.doc_type)} · ${dt(a.expires_at)} ${pic(a.file_path)}<p>${e(a.reject_reason)}</p></div>`).join('')}</div>${c.doc_status==='pending'?'<div class="row">'+btn('Одобрить|Мақұлдау','approve',c.id)+btn('Пересъёмка|Қайта түсіру','reject',c.id,'alt')+'</div>':''}</article>`).join('')}
if(tab==='history')body=orders.filter(returned).sort((a,b)=>Date.parse(returned(b).signed_at)-Date.parse(returned(a).signed_at)).map(b=>`<article class="card stack">${summary(b)+settlement(b)+link('/print.html?id='+b.id,'Договор и акт|Шарт пен акт')}</article>`).join('')
if(['pickup','return'].includes(tab))body=orders.slice().sort((a,b)=>Number(b.status==='return_pending')-Number(a.status==='return_pending')).filter(b=>tab==='pickup'?b.status==='confirmed':['return_pending','active'].includes(b.status)).map(b=>`<article class="card stack">${summary(b)}<p>${text(loc(tab==='return'?b.return_location_id:b.pickup_location_id),'name')}</p>${btn('Начать осмотр|Тексеруді бастау','inspect',b.id)}</article>`).join('')
shell(items,'<h1>'+l(items.find(a=>a[0]===tab)?.[1]||'Уведомления|Хабарландырулар')+'</h1>'+(body||(page==='account'?empty():'<section class="card"><p>'+l('В этом разделе пока нет записей|Бұл бөлімде әзірге жазба жоқ')+'</p></section>')))}
function openInspection(b){
inspectOrder=b
let pickup=b.status==='confirmed',prev=b.inspections.find(i=>i.type==='pickup'),old=prev?.damages||[]
let shape=(zone,d)=>`<path class="zone ${old.some(a=>a.zone===zone)?'old':''}" data-zone="${zone}" d="${d}" tabindex="0" role="button" aria-label="${l(status[zone])}"/>`
main.innerHTML=`<form id="inspection" class="stack"><div class="spread"><h1>${l(pickup?'Выдача|Беру':'Возврат|Қайтару')}</h1>${btn('Назад|Артқа','refresh','','alt')}</div>${summary(b)}<section class="card stack"><h2>01 · ${l('Кузов|Шанақ')}</h2><svg class="body" viewBox="0 0 490 220">${shape('front','M355 36 L416 40 Q460 44 460 82 V138 Q460 176 416 180 L355 184 L330 144 V76Z')+shape('rear','M130 36 L66 40 Q30 43 30 78 V142 Q30 177 66 180 L130 184 L152 145 V75Z')+shape('left','M130 36 Q245 21 355 36 L330 76 H152Z')+shape('right','M130 184 Q245 199 355 184 L330 144 H152Z')+shape('roof','M152 76 H330 V144 H152Z')}<path pointer-events="none" fill="#3b4a5f" d="M316 48 L352 44 Q377 110 352 177 L316 171 Q339 110 316 48M136 48 L167 66 V154 L136 172Z"/></svg><small>${l('Выберите зону. Серый — прежний дефект, красный — новый.|Аймақты таңдаңыз. Сұр — бұрынғы ақау, қызыл — жаңа ақау.')}</small><div class="row">${old.map(a=>`<div style="width:132px">${tag(a.zone)} ${pic(a.photo_path)}</div>`).join('')}</div><div id="zones" class="stack"></div></section>
<section class="card stack"><h2>02 · ${l('Фотографии|Суреттер')}</h2>${b.sample_media?check('Приложить пять образцов осмотра|Бес тексеру үлгісін қосу','sampleViews',false,'required'):'<div class="duo">'+['front','rear','left','right','panel'].map((s,i)=>fileInput(l(status[s]),'photo'+i)).join('')+'</div>'}${me.demo?btn('Выбрать образцы фото|Фото үлгілерін таңдау','samples','','alt'):''}</section>
<section class="card stack"><h2>03 · ${l('Акт осмотра|Тексеру актісі')}</h2>${pickup?input('Код выдачи|Алу коды','pickup_code_4d','','text','inputmode="numeric" pattern="[0-9]{4}" required'):''}<div class="duo">${input('Пробег, км|Жүріс, км','odometer_km',prev?.odometer_km||0,'number','required min="0"')+input('Топливо, л|Жанармай, л','fuel_level',prev?.fuel_level??40,'number','required min="0" max="250" step="0.1"')}</div><div id="fees" class="stack"></div>${input('Примечание|Ескертпе','notes','','text','maxlength="600"')+check('Подписываю акт осмотра|Тексеру актісіне қол қоямын','signed',false,'required')+btn(pickup?'Выдать автомобиль|Көлікті беру':'Принять автомобиль|Көлікті қабылдау')}</section></form>`;scrollTo(0,0)}
function zone(el){let k=el.dataset.zone;el.classList.toggle('new')
if(!el.classList.contains('new'))return $('#zone-'+k)?.remove()
$('#zones').insertAdjacentHTML('beforeend',`<section id="zone-${k}" class="card stack" data-damage="${k}">${tag(k)+select('Дефект|Ақау','type-'+k,['chip','scratch','dent'].map(s=>[s,l(status[s])]))+input('Описание|Сипаттама','note-'+k)+(inspectOrder.sample_media?'':fileInput('Фото','file-'+k))}</section>`)}
async function imageData(file){if(!file?.size||file.size>2097152||!/^image\/(jpeg|webp|png)$/.test(file.type))throw Error(l('Нужно фото до 2 МБ|2 МБ дейінгі сурет қажет'))
const bmp=await createImageBitmap(file);let canvas=document.createElement('canvas'),scale=Math.min(1,920/Math.max(bmp.width,bmp.height));canvas.width=bmp.width*scale;canvas.height=bmp.height*scale;canvas.getContext('2d').drawImage(bmp,0,0,canvas.width,canvas.height);bmp.close();return canvas.toDataURL('image/jpeg',.76)}
async function samples(){let inputs=$$('#inspection input[type=file]');await Promise.all(inputs.map(async(a,i)=>{let dt=new DataTransfer(),b=await (await fetch('/assets/view'+Math.min(i,5)+'.jpg')).blob();dt.items.add(new File([b],'sample-'+i+'.jpg',{type:'image/jpeg'}));a.files=dt.files}));toast(l('Фото добавлены|Суреттер қосылды'))}
function meter(x){return {odometer_km:Number(x.odometer_km),fuel_level:Number(x.fuel_level),booking_id:inspectOrder.id}}
async function submitInspection(x){let photos_json=x.sampleViews?['front','rear','left','right','panel'].map(k=>'sample:'+k):await Promise.all([0,1,2,3,4].map(i=>imageData(x['photo'+i]))),damages=await Promise.all($$('[data-damage]').map(async a=>{let zone=a.dataset.damage;return {zone,damage_type:x['type-'+zone],comment:x['note-'+zone],photo:x.sampleViews?'sample:damage':await imageData(x['file-'+zone])}}))
let b=await post('inspections',{...meter(x),type:inspectOrder.status==='confirmed'?'pickup':'return',pickup_code_4d:x.pickup_code_4d,photos_json,damages,signed:!!x.signed,notes:x.notes});main.innerHTML=`<article class="card narrow stack"><h1>${l(b.status==='active'?'Выдача оформлена|Көлік берілді':'Возврат оформлен|Көлік қайтарылды')}</h1>${summary(b)+settlement(b)+ledger(b)}${link('/print.html?id='+b.id,'Договор и акт →|Шарт пен акт →','btn')+link('/manager.html#return','К возвратам|Қайтаруларға','btn alt')}</article>`;scrollTo(0,0)}
const adminItems=[['kpi','Обзор|Шолу'],['vehicles','Автопарк|Көліктер'],['tariffs','Тарифы|Тарифтер'],['locations','Локации|Мекендер'],['options','Опции|Қызметтер'],['settings','Настройки|Баптау'],['users','Пользователи|Қолданушылар'],['disputes','Споры|Даулар'],['payments_ledger','Реестр платежей|Төлем тізілімі'],['reviews','Отзывы|Пікірлер'],['audit_logs','Журнал действий|Әрекеттер журналы']]
const resources=['vehicles','tariffs','locations','options','settings']
function editor(r){let keys=Object.keys(r||adminRows[0]||{}).filter(k=>k!=='id')
if(!keys.length)throw Error(l('Нет полей|Өрістер жоқ'))
let fields=keys.map(k=>{let value=r?.[k],example=(r||adminRows[0])[k],title=l(status[k]||k)
if(k==='location_id')return select(title,k,adminRows.length?locs():[],value)
if(k==='vehicle_id')return select(title,k,cars.map(a=>[a.id,model(a)+' '+e(a.plate_masked)]),value)
if(typeof example==='boolean')return check(title,k,value??true)
if(k==='key')return '<b>'+e(value)+'</b>'
if(k==='features_json')return input(title,k,value?.join(', ')||'','text','')
let allowed={drive_type:['FWD','AWD','RWD'],status:['available','hidden'],price_mode:['flat','per_day'],kind:['protection','addon']}[k]
if(allowed)return select(title,k,allowed.map(a=>[a,l(status[a]||a)]),value)
return input(title,k,value??'',typeof example==='number'||k==='max_days'?'number':'text',k==='max_days'?'min="1"':'required step="any"')}).join('')
modal('Изменить данные|Деректерді өзгерту',`<form id="editor" data-id="${e(r?.id||r?.key)}" class="stack"><div class="duo">${fields}</div>${btn('Сохранить|Сақтау')}</form>`)}
async function admin(params=''){tab||='kpi';if(!adminItems.some(v=>v[0]===tab)&&tab!=='notices')tab='kpi'
let body='',rows=tab==='notices'?[]:await api('admin/'+tab+params);adminRows=rows
if(tab==='notices')body=await notices()
if(tab==='kpi'){body='<div class="grid metrics">'+['vehicles','active','disputes'].map(s=>`<article class="card stack">${l(status[s])}<h2>${rows[s]}</h2></article>`).join('')+'</div><div class="duo">'+['income','bookings'].map((s,j)=>`<div class="card stack"><h3>${l(status[s])}</h3><div class="chart ${j?'other':''}">${rows[s].map((n,i)=>`<div title="${n}"><span>${j?n:Math.round(n/1000)+'k'}</span><i style="height:${Math.max(2,120*Math.abs(n)/Math.max(1,...rows[s].map(Math.abs)))}px"></i>${rows.days[i].slice(-2)}</div>`).join('')}</div><small>${rows.days[0]} — ${rows.days[6]}</small></div>`).join('')+'</div>'}
if(resources.includes(tab))body=(tab==='settings'?'':'<div>'+btn('+ Добавить|+ Қосу','new')+'</div>')+table(['Запись|Жазба','Значение|Мән',''],rows.map(a=>[e(a.brand?[a.brand,a.model,a.plate_masked].join(' · '):a['name_'+lang]||a['title_'+lang]||a.plate_masked||l(status[a.key]||a.key)||a.vehicle_id),tab==='tariffs'?model(vehicle(a.vehicle_id)||{brand:a.vehicle_id,model:''})+' · '+a.min_days+'–'+(a.max_days||'∞')+' · '+money(a.daily_rate):e(a.value_json??a.status??(a.is_active?l('Активно|Белсенді'):l('Скрыто|Жасырылған'))),btn('Изменить|Өзгерту','edit',a.id||a.key,'link')+btn(tab==='settings'?'Сбросить|Тазарту':tab==='tariffs'?'Удалить|Жою':'Скрыть|Жасыру','remove',a.id||a.key,'link danger')]))
if(tab==='users')body=table(['Пользователь|Қолданушы','Контакт','Роль|Рөл',''],rows.map(a=>[e(a.full_name),e(a.email)+' '+e(a.phone),e(a.role),a.id===user.id?'—':btn('Роль|Рөл','role',a.id,'link')+btn(a.is_blocked?'Разблокировать|Бұғаттан шығару':'Блокировать|Бұғаттау','ban',a.id,'link')]))
if(tab==='disputes')body=rows.map(b=>`<article class="stack card">${summary(b)+settlement(b)+evidence(b)}<h3>${l('Апелляция|Шағым')}</h3><p>${e(b.disputed_comment_customer||'—')}</p>${pair('Депозит|Кепіл',money(b.deposit_amount))+btn('Решение по депозиту|Кепіл туралы шешім','resolve',b.id)}</article>`).join('')
if(tab==='reviews')body=rows.map(r=>`<article class="stack card"><div class="spread"><strong>★ ${r.rating} / 5</strong>${tag(r.is_hidden?'Скрыт|Жасырылған':'Опубликован|Жарияланған')}</div><p>${e(r.comment)}</p><small>${dt(r.created_at)} · ${e(r.vehicle_id)}</small>${r.admin_reply?'<blockquote>'+e(r.admin_reply)+'</blockquote>':''}<div class="row">${btn(r.is_hidden?'Показать|Көрсету':'Скрыть|Жасыру','hide',r.id,'alt')+btn('Ответить|Жауап беру','reply',r.id)}</div></article>`).join('')
if(tab==='payments_ledger')body=`<div class="row">${link('/api/admin/payments_ledger.csv','Экспорт CSV|CSV жүктеу','btn')+btn('+ Штраф ПДД / Сергек|+ ЖҚЕ айыппұлы / Сергек','fine','','alt')}</div>`+table(['Дата|Күні','ID','Тип|Түрі','Сумма|Сома',''],rows.map(a=>[dt(a.created_at),e(a.booking_id),e(a.kind),money(a.amount),e(a.note)]))
if(tab==='audit_logs')body=`<form id="audit" class="duo card">${['entity_id','actor_id','action','entity_type','from','to'].map(k=>input(l(status[k]||k),k,new URLSearchParams(params).get(k)||'',['from','to'].includes(k)?'date':'text','')).join('')}${btn('Фильтровать|Сүзу')}</form>`+table(['Дата|Күні','Событие|Оқиға','ID',''],rows.map(a=>[dt(a.created_at),e(a.action),e(a.entity_id),btn('Детали|Толығырақ','diff',a.id,'link')]))
shell(adminItems,'<h1>'+l(adminItems.find(a=>a[0]===tab)?.[1]||'Уведомления|Хабарландырулар')+'</h1>'+(body||(page==='account'?empty():'<section class="card"><p>'+l('В этом разделе пока нет записей|Бұл бөлімде әзірге жазба жоқ')+'</p></section>')))}

const patch=(p,x)=>api(p,x,'PATCH')
const refresh=()=>location.reload()
async function login(x){user=await post('auth/login',x);go(sessionStorage.after==='checkout'&&user.role==='customer'?'checkout':dashboard())}
function simple(id,k,fields,title='Сохранить|Сақтау'){modal(title,`<form data-form="${k}" data-id="${e(id)}" class="stack">${fields+btn(title)}</form>`)}
async function act(k,id,el){
const r=Array.isArray(adminRows)?adminRows.find(a=>(a.id||a.key)===id):null
switch(k){
case'docSample':return loadSample(el.form)
case'mobileMenu':{const expanded=el.getAttribute('aria-expanded')!=='true';el.setAttribute('aria-expanded',String(expanded));el.closest('.links').classList.toggle('expanded',expanded);return}
case'close':return dialog.close()
case'lang':localStorage.lang=lang==='ru'?'kz':'ru';return refresh()
case'theme':{let v=document.documentElement.dataset.theme==='dark'?'light':'dark';localStorage.theme=v;document.documentElement.dataset.theme=v;return nav()}
case'logout':await post('auth/logout');sessionStorage.removeItem('after');return go('login')
case'demo':return login(me.accounts.find(a=>a.name===id))
case'register':return register()
case'filters':return modal('Фильтры|Сүзгілер',filters(),'drawer')
case'quizMode':quizMode=id;return quizPage()
case'chatTopic':{let f=$('#chatForm');if(chatBusy||!f)return;f.elements.message.value=el.textContent;return sendChat(f)}
case'chatReset':if(!chatBusy){chatTopic=null;helpPage()}return
case'chatAll':$('#chatSuggestions').innerHTML=chatPrompts.map(t=>btn(t,'chatTopic','','alt')).join('');return
case'clear':filter={};dialog.close();persistFilter();return catalog()
case'removeFilter':delete filter[id];persistFilter();return catalog()
case'compareToggle':{if(!vehicle(id))return;const updated=toggleCompare(compareIds,id);if(updated.full)return toast(l('Можно сравнить до трёх моделей. Удалите одну из сравнения.|Үш модельге дейін салыстыруға болады. Біреуін алып тастаңыз.'));compareIds=updated.ids;writeIds(COMPARE,compareIds);if(page==='compare')return comparePage();updateCompareDock();return}
case'compareClear':compareIds=[];writeIds(COMPARE,compareIds);if(page==='compare')return comparePage();updateCompareDock();return
case'recentClear':recentIds=[];writeIds(RECENT,[]);for(const section of $$('.recent-section'))section.remove();return
case'favorite':{if(!vehicle(id))return;let saved
if(!user){saved=!guestFavs.includes(id);guestFavs=saved?[id,...guestFavs].slice(0,60):guestFavs.filter(v=>v!==id);writeIds(GUEST_FAV,guestFavs);favs=guestFavs;toast(l(saved?'Сохранено на этом устройстве|Осы құрылғыда сақталды':'Удалено из избранного|Таңдаулыдан жойылды'))}
else{let a=await post('favorites',{vehicle_id:id});saved=a.saved;favs=saved?[...new Set([...favs,id])]:favs.filter(v=>v!==id)}
for(const b of $$('[data-action=favorite]').filter(b=>b.dataset.id===id)){b.textContent=saved?'♥':'♡';b.setAttribute('aria-pressed',String(saved))}
if(page==='account')return refresh();if(page==='catalog'&&filter.saved)paintCatalog();return}
case'back':step--;return order()
case'print':return window.print()
case'help':return modal('Помощь / ДТП|Көмек / ЖКО','<p>'+l('Остановитесь, включите аварийные огни. При необходимости вызовите службы помощи.|Тоқтап, апаттық шамдарды қосыңыз. Қажет болса, жедел қызметтерге хабарласыңыз.')+'</p><br><div class="row">'+link('tel:112','112','btn')+link('tel:102','102 · Полиция','btn alt')+link('tel:103','103','btn alt')+'</div>')
case'extend':return simple(id,k,input('Новый срок|Жаңа мерзім','end',local(byId(id).end_at),'datetime-local'),'Продлить|Ұзарту')
case'cancel':return simple(id,k,input('Причина|Себеп','reason'),'Отменить бронь|Броннан бас тарту')
case'return':{const b=byId(id);return modal('Возврат автомобиля|Көлікті қайтару',`<form class="stack" data-form="returnRequest" data-id="${e(id)}">${summary(b)}<h3>${text(loc(b.return_location_id),'name')}</h3><p>${text(loc(b.return_location_id),'address')}</p><p>${l('После отправки менеджер сверит пробег, топливо и повреждения. Итог и возврат депозита появятся в квитанции после осмотра и урегулирования возможных споров.|Менеджер жүрісті, жанармай мен зақымдарды тексереді. Қорытынды мен кепілдің қайтарылуы тексеру және даулар шешілген соң түбіртекте көрсетіледі.')}</p>${btn('Запросить осмотр|Тексеруге өтінім беру')+btn('Назад|Артқа','close','','alt')}</form>`)}
case'appeal':return simple(id,k,input('Комментарий|Түсініктеме','comment'),'Отправить апелляцию|Шағым жіберу')
case'review':return simple(id,k,`<fieldset class="stars"><legend>${l('Ваша оценка|Бағаңыз')}</legend>${[1,2,3,4,5].map(n=>`<label><input type="radio" name="rating" value="${n}" required><span>★ ${n}</span></label>`).join('')}</fieldset><label>${l('Как прошла аренда?|Жалдау қалай өтті?')}<textarea name="comment" rows="4" required maxlength="650"></textarea></label><small>${l('Публикуется на странице автомобиля. Не указывайте личные данные.|Көлік бетінде жарияланады. Жеке деректерді жазбаңыз.')}</small>`,'Опубликовать|Жариялау')
case'read':await post('notifications/'+id+'/read');break
case'erase':if(!confirm(l('Удалить аккаунт и файлы без возможности восстановления?|Аккаунт пен файлдар қайтарымсыз жойылсын ба?')))return;await api('profile',undefined,'DELETE');return go('login')
case'days':days=Number(id);return manager()
case'period':range+=Number(id)*days;return manager()
case'block':case'manual':return manual(k==='block')
case'unblock':if(confirm(l('Снять блокировку?|Бұғаттауды алып тастау керек пе?')))await api('manager/blocks/'+id,undefined,'DELETE');break
case'booking':{let b=byId(id);return modal('Бронь',summary(b)+link('/print.html?id='+id,'Договор|Шарт')+(['active','confirmed','return_pending'].includes(b.status)?btn('Осмотр|Тексеру','inspect',id):'')+btn('Отмена|Бас тарту','cancel',id,'alt')+btn('Отклонить / неявка|Бас тарту / келмеді','rejectBooking',id,'alt'))}
case'rejectBooking':return simple(id,k,select('Статус|Күй','status',['rejected','no_show'].map(s=>[s,l(status[s])]))+input('Причина|Себеп','reason'))
case'approve':await post('manager/verify/'+id,{approve:true});break
case'reject':return simple(id,k,select('Документ|Құжат','doc_type',['license','id_card'].map(s=>[s,l(status[s])]))+input('Причина|Себеп','reject_reason'),'Запросить пересъёмку|Қайта түсіруді сұрау')
case'inspect':dialog.close();return openInspection(byId(id))
case'samples':return samples()
case'new':return editor(null)
case'edit':return editor(r)
case'remove':if(confirm(l('Подтвердить изменение?|Өзгерісті растау керек пе?')))await api('admin/'+tab+'/'+id,undefined,'DELETE');break
case'role':return simple(id,k,select('Роль|Рөл','role',['customer','manager','admin'].map(a=>[a,a]),r.role))
case'ban':await patch('admin/users/'+id,{is_blocked:!r.is_blocked});break
case'fine':return simple('',k,select('Бронь','booking_id',orders.map(a=>[a.id,e(a.id)]))+input('Сумма|Сома','amount','','number')+input('Основание|Негіздеме','note','Сергек'))
case'resolve':return simple(id,k,input('Удержать из депозита, ₸|Кепілден ұстау, ₸','amount',0,'number')+input('Основание|Негіздеме','note'))
case'hide':await patch('admin/reviews/'+id,{is_hidden:!r.is_hidden});break
case'reply':return simple(id,k,input('Ответ|Жауап','admin_reply'))
case'diff':return modal('Аудит','<pre>'+e(JSON.stringify({before:r.old_value_json,after:r.new_value_json},null,2))+'</pre>')
}
refresh()}
async function submit(f){let x=form(f),id=f.dataset.id,k=f.dataset.form||f.id
switch(k){
case'returnRequest':await post('bookings/'+id+'/return');dialog.close();refresh();return
case'quizForm':return grade(f)
case'reviewFilters':reviewFilter=x;return paintReviews()
case'chatForm':return sendChat(f)
case'search':save('order',{...defaults(),...routeData(f)});return go('catalog')
case'filters':filter=parseFilters(x);if(Number(filter.min||0)>Number(filter.max||Infinity))throw Error(l('Минимальная цена больше максимальной.|Ең төмен баға ең жоғары бағадан көп.'));dialog.close();persistFilter();return catalog()
case'order':{sync(f);const currentQuote=await post('bookings/quote',data);if(!currentQuote.available)throw Error(l(errors.unavailable))
if(page==='vehicle'){if(user&&user.role!=='customer')return go(dashboard());sessionStorage.after='checkout';return go(user?'checkout':'login')}
if(step<3){step++;scrollTo(0,0);return order()}
if(currentQuote.final_total!==displayedAmount){await quote();throw Error(l(errors.payment_amount_changed))}
return modal('Подтверждение оплаты|Төлемді растау',`<form id="confirmPay" class="stack"><div class="payment-face"><b>JolAuto Card</b><strong>••••  ••••  ••••  ${x.payment_method==='test_card'?'4242':'0000'}</strong><span>${money(displayedAmount)}</span></div><h3>${model(findCar(data))}</h3><p>${dt(data.start_at)} → ${dt(data.end_at)}</p><p>${l('Деньги не списываются. Реальная выдача не производится.|Ақша алынбайды. Көлік іс жүзінде берілмейді.')}</p><input type="hidden" name="method" value="${e(x.payment_method)}"><input type="hidden" name="amount" value="${displayedAmount}"><div role="alert" class="danger"></div>${btn(l('Подтвердить|Растау')+' · '+money(displayedAmount))+btn('Изменить|Өзгерту','close','','alt')}</form>`)}
case'confirmPay':{
let b
try{b=await post('bookings',{...data,payment_method:x.method,payment_amount:Number(x.amount),payment_confirmed:true})}
catch(err){f.querySelector('[role=alert]').textContent=err.message;return}
sessionStorage.removeItem('after');sessionStorage.removeItem('order')
dialog.close();main.innerHTML=`<section class="card stack narrow"><b class="green">${l('Оплата подтверждена|Төлем расталды')}</b><h1>${money(b.final_total)}</h1>${summary(b)+journey(b)+ledger(b)}${link('/account.html','Моя аренда →|Жалдау →','btn')}${b.status==='pending'?link('/account.html#docs','К документам|Құжаттарға','btn alt'):''}</section>`;scrollTo(0,0);return}
case'login':return login(x)
case'register':{
const phone=f.elements.phone,normalized=normalizeKzPhone(x.phone)
if(!normalized){const message=l('Введите номер Казахстана с кодом +7 и 10 цифрами.|Қазақстан нөмірін +7 кодымен және 10 санмен енгізіңіз.');phone.setCustomValidity(message);phone.setAttribute('aria-invalid','true');$('#register-phone-error').textContent=message;phone.reportValidity();return}
phone.setCustomValidity('');phone.removeAttribute('aria-invalid');phone.value=normalized;x.phone=normalized
user=await post('auth/register',{...x,consent:!!x.consent});return go(sessionStorage.after==='checkout'?'checkout':'account')
}
case'forgot':{let a=await post('auth/forgot',x);if(a.inbox)$('#reset [name=token]').value=a.inbox;return toast(l(a.inbox?'Пример кода подставлен|Код үлгісі енгізілді':'Проверьте почту|Поштаны тексеріңіз'))}
case'reset':await post('auth/reset',x);return go('login')
case'pass':await patch('profile',x);break
case'docs':{
const msg=f.querySelector('.doc-state');msg.classList.remove('danger');msg.textContent=l('Загрузка…|Жүктелуде…')
try{
const file=await imageData(x.image)
const uploaded=await post('documents',{doc_type:id,file,expires_at:iso(x.expiry+'T23:59')})
if(!f.isConnected)return
f.outerHTML=documentCard(id,uploaded)
toast(l('Документ загружен|Құжат жүктелді'))
const profile=await api('auth/me')
if(tab==='docs'&&profile.user?.id===user.id){user=profile.user;const head=$('#docSummary');if(head)head.innerHTML=tag(user.doc_status)+'<strong>'+$$('.doc-card a').length+' / 2</strong>'}
}catch(err){msg.classList.add('danger');msg.textContent=err.message}
return}
case'extend':case'cancel':case'appeal':await post('bookings/'+id+'/'+k,k==='extend'?{end_at:iso(x.end)}:x);break
case'review':if(!x.comment.trim())throw Error(l('Напишите отзыв|Пікір жазыңыз'));await post('reviews',{...x,rating:Number(x.rating),booking_id:id});dialog.close();await accountReload();return toast(l('Спасибо за отзыв!|Пікіріңізге рақмет!'))
case'block':await post('manager/blocks',{...x,start_at:iso(x.start),end_at:iso(x.end)});break
case'manual':await post('manager/bookings',{...x,...routeData(f)});break
case'reject':await post('manager/verify/'+id,{...x,approve:false});break
case'rejectBooking':await post('manager/bookings/'+id+'/status',x);break
case'inspection':return submitInspection(x)
case'editor':{let a=adminRows.find(r=>(r.id||r.key)===id)||adminRows[0];let data={};for(let key of Object.keys(a)){if(['id','key'].includes(key))continue;let v=x[key];data[key]=key==='features_json'?v.split(',').map(a=>a.trim()).filter(Boolean):typeof a[key]==='boolean'?!!v:key==='max_days'&&!v?null:typeof a[key]==='number'||key==='max_days'?Number(v):v}
await api('admin/'+tab+(id?'/'+id:''),data,id?'PATCH':'POST');break}
case'fine':await post('admin/fines',{...x,amount:Number(x.amount)});break
case'resolve':await post('admin/disputes/'+id+'/resolve',{...x,amount:Number(x.amount)});break
case'role':await patch('admin/users/'+id,x);break
case'reply':await patch('admin/reviews/'+id,x);break
case'audit':return admin('?'+new URLSearchParams(x))}
refresh()}
function safe(fn){return async ev=>{try{await fn(ev)}catch(err){toast(err.message)}}}
document.addEventListener('click',safe(async ev=>{let el=ev.target.closest('[data-action]');if(ev.target.dataset.zone)return zone(ev.target);if(!el)return;el.disabled=true;try{await act(el.dataset.action,el.dataset.id,el)}finally{el.disabled=false}}))
document.addEventListener('keydown',ev=>{if(ev.target.dataset.zone&&['Enter',' '].includes(ev.key)){ev.preventDefault();zone(ev.target)}})
document.addEventListener('submit',safe(async ev=>{ev.preventDefault();let f=ev.target;if(f.dataset.busy)return;f.dataset.busy='1';const controls=[...f.querySelectorAll('button[type=submit]')].filter(b=>!b.disabled);controls.forEach(b=>b.disabled=true);f.setAttribute('aria-busy','true');try{await submit(f)}finally{controls.forEach(b=>b.disabled=false);f.removeAttribute('aria-busy');delete f.dataset.busy}}))
document.addEventListener('change',safe(async ev=>{let f=ev.target.form;if(f?.elements.oneway)syncRouteFields(f);if(f?.dataset.form==='docs'&&ev.target.name==='image')return previewDocument(f);if(f?.id==='order'&&!['payment_method','agree'].includes(ev.target.name)){sync(f);await quote()}if(f?.id==='inspection'&&inspectOrder.status!=='confirmed'&&['fuel_level','odometer_km'].includes(ev.target.name))$('#fees').innerHTML=fees(await post('manager/return-quote',meter(form(f))))}))
let filterTimer
document.addEventListener('input',ev=>{
 const f=ev.target.form
 if(page!=='catalog'||f?.id!=='filters'||!main.contains(f)||ev.target.name!=='query')return
 clearTimeout(filterTimer);filterTimer=setTimeout(()=>{if(f.isConnected){filter=parseFilters(form(f));paintCatalog()}},250)
})
document.addEventListener('change',ev=>{
 const f=ev.target.form
 if(page==='catalog'&&f?.id==='filters'&&main.contains(f)&&ev.target.name!=='query'){
  const next=parseFilters(form(f));if(Number(next.min||0)>Number(next.max||Infinity)){toast(l('Проверьте диапазон цены.|Баға ауқымын тексеріңіз.'));return}
  filter=next;paintCatalog()
 }
})
let viewTask=Promise.resolve(),viewNumber=0
function switchView(){
const number=++viewNumber
viewTask=viewTask.then(async()=>{
if(number!==viewNumber)return
if(!sessionReady||!user||!cars||!['account','manager','admin'].includes(page))return refresh()
if(dialog.open)dialog.close()
tab=location.hash.slice(1)
main.setAttribute('aria-busy','true')
try{
const [profile,list,saved]=await Promise.all([api('auth/me'),api('bookings'),page==='account'&&tab==='favorites'?api('favorites'):null])
if(!profile.user||profile.user.id!==user.id||profile.user.role!==user.role)return refresh()
if(number!==viewNumber)return
user=profile.user;me=profile;orders=list
if(saved)favs=saved.map(a=>a.vehicle_id)
await ({account,manager,admin})[page]()
if(number===viewNumber)scrollTo(0,0)
}finally{main.removeAttribute('aria-busy')}
}).catch(err=>{toast(err.message);if(number===viewNumber)refresh()})
}
window.addEventListener('hashchange',switchView)
let pollingOrders=false
async function syncOrders(){
if(!sessionReady||!user||page!=='account'||!['all','history'].includes(tab)||document.hidden||dialog.open||pollingOrders||main.hasAttribute('aria-busy'))return
const version=viewNumber,previous=orders
pollingOrders=true
try{
const next=await api('bookings')
if(version!==viewNumber||dialog.open||document.hidden||orders!==previous||main.hasAttribute('aria-busy'))return
const key=list=>JSON.stringify(list.map(b=>[b.id,b.status,b.end_at,b.final_total,b.disputed_comment_customer,b.payments?.length,b.inspections?.length,b.review?.rating]))
if(key(next)===key(previous))return
orders=next
await account()
if(tab==='all'&&next.some(b=>returned(b)&&previous.some(a=>a.id===b.id&&!archived(a))))toast(l('Возврат принят. Заказ в истории.|Көлік қабылданды. Тапсырыс тарихта.'))
}catch{}finally{pollingOrders=false}
}
if(page==='account')setInterval(syncOrders,15000)
async function checkSession(){
if(!sessionReady||document.hidden)return
try{
const current=await api('auth/me')
if(current.user?.id!==user?.id||current.user?.role!==user?.role)return refresh()
if(page==='account'&&['all','history'].includes(tab))return syncOrders()
if(user&&current.user.doc_status!==user.doc_status&&page==='account'&&!document.querySelector('form[data-form="docs"] input[type=file]:valid'))switchView()
}catch{}
}
window.addEventListener('pageshow',ev=>{if(ev.persisted)checkSession()})
document.addEventListener('visibilitychange',checkSession)
let sessionReady=false
async function start(){
const full=['index','catalog','vehicle','checkout','account','manager','admin','print','reviews','compare'].includes(page)
const initial=await api(full?'bootstrap':'auth/me')
me={user:initial.user,demo:initial.demo,accounts:initial.accounts};user=me.user
if(full){cars=initial.cars;locations=initial.locations;options=initial.options;favs=user?initial.favorites:guestFavs;compareIds=compareIds.filter(id=>cars.some(v=>v.id===id));recentIds=recentIds.filter(id=>cars.some(v=>v.id===id));writeIds(COMPARE,compareIds);writeIds(RECENT,recentIds)}
sessionReady=true;nav()
if(page==='403'||page==='404'){main.innerHTML=`<article class="card narrow stack"><h1>${page}</h1><p>${l(page==='403'?'Доступ ограничен|Қолжетімсіз':'Страница не найдена|Бет табылмады')}</p>${link('/','На главную|Басты бетке','btn')}</article>`;return}

if(page==='map'){const {mountMap}=await import('./map-lab.js');return mountMap(main)}
if(page==='compare')return comparePage()
if(page==='legal')return legal()
if(page==='help')return helpPage()
if(page==='quiz')return quizPage()
if(page==='reviews')return reviewsPage()
if(['login','reset'].includes(page))return auth(page==='reset')
if(['account','manager','admin','checkout','print'].includes(page)&&!user)return go('login')
if(['account','manager','admin'].includes(page)&&dashboard()!==page&&!(page==='manager'&&user.role==='admin'))return go('403')
data=state('order')||defaults();if(!routeValid(data.start_at,data.end_at)||!loc(data.pickup_location_id)||!loc(data.return_location_id))data={...defaults(),vehicle_id:data.vehicle_id}
if(page==='vehicle'){data.vehicle_id=q.get('id');if(vehicle(data.vehicle_id)){recentIds=rememberRecent(recentIds,data.vehicle_id);writeIds(RECENT,recentIds)}return order()}
if(page==='checkout')return user.role==='customer'?order():go('403')
if(page==='print')return receipt(await api('bookings/'+encodeURIComponent(q.get('id'))))
if(page==='index')return home()
if(page==='catalog')return catalog()
orders=await api('bookings')
if(page==='account')return account()
if(page==='manager')return manager()
if(page==='admin')return admin()
go('404')}

let quizMode='test',quizSerial=0
async function quizPage(){
 const version=++quizSerial,mode=quizMode
 const questions=await api('quiz?'+new URLSearchParams({mode,lang}))
 if(version!==quizSerial)return
 main.innerHTML=`<section class="stack quiz-page"><div class="stack"><h1>${l('Проверка знаний|Білімді тексеру')}</h1><p>${l('Два режима по 10 вопросов о том, как пользоваться JolAuto. После проверки получите пояснения к каждому ответу.|JolAuto сайтын пайдалану туралы 10 сұрақтан тұратын екі режим. Тексергеннен кейін әр жауаптың түсіндірмесін аласыз.')}</p></div><div class="quiz-modes"><button type="button" class="quiz-mode card ${mode==='test'?'selected':''}" data-action="quizMode" data-id="test" aria-pressed="${mode==='test'}"><b>${l('Тест|Тест')}</b><span>${l('Каталог, сравнение, избранное и помощь|Каталог, салыстыру, таңдаулылар және көмек')}</span></button><button type="button" class="quiz-mode card ${mode==='quiz'?'selected':''}" data-action="quizMode" data-id="quiz" aria-pressed="${mode==='quiz'}"><b>${l('Викторина|Викторина')}</b><span>${l('Практические подсказки на каждый день|Күнделікті пайдалы кеңестер')}</span></button></div><div class="quiz-progress card"><span id="quizProgressText">${l('Отвечено|Жауап берілді')}: 0 / ${questions.length}</span><progress id="quizProgress" max="${questions.length}" value="0" aria-label="${l('Прогресс|Прогресс')}"></progress></div><form id="quizForm" class="stack">${questions.map((q,i)=>`<fieldset class="card stack quiz-question"><legend>${i+1}. ${e(q.title)}</legend>${q.options.map((o,i)=>`<label class="quiz-option"><input type="radio" name="${e(q.id)}" value="${i}" required><span>${e(o)}</span></label>`).join('')}</fieldset>`).join('')}${btn('Проверить ответы|Жауаптарды тексеру')}</form><section id="quizResult" aria-live="polite"></section></section>`
}
document.addEventListener('change',ev=>{if(ev.target.form?.id!=='quizForm')return;const progress=$('#quizProgress');if(!progress)return;progress.value=ev.target.form.querySelectorAll('input:checked').length;$('#quizProgressText').textContent=l('Отвечено|Жауап берілді')+': '+progress.value+' / '+progress.max})
async function grade(f){
 const version=quizSerial,mode=quizMode,answers=Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,Number(v)]))
 const r=await post('quiz/grade',{mode,lang,answers})
 if(version!==quizSerial||!$('#quizResult'))return
 const percent=Math.round(r.score*100/r.total)
 $('#quizResult').innerHTML=`<div class="card stack quiz-result"><div class="spread"><div><h2>${l('Результат|Нәтиже')}</h2><p>${l(percent>=80?'Отлично! Разберите объяснения.|Керемет! Түсіндірмелерді қараңыз.':'Разберите ошибки и попробуйте ещё раз.|Қателерді талдап, қайта көріңіз.')}</p></div><strong class="quiz-score">${r.score} / ${r.total}<span>${percent}%</span></strong></div><progress max="100" value="${percent}" aria-label="${l('Итоговый результат|Қорытынды нәтиже')}"></progress>${r.results.map((v,i)=>`<article class="quiz-feedback"><strong class="${v.correct?'green':'danger'}">${i+1}. ${l(v.correct?'Верно|Дұрыс':'Неверно|Қате')}</strong><p><b>${l('Ответ|Жауап')}:</b> ${e(v.answer)}</p><p>${e(v.explanation)}</p></article>`).join('')}${btn('Пройти ещё раз|Қайта өту','quizMode',mode,'alt')}</div>`
 $('#quizResult').scrollIntoView({block:'start'})
}
const faq=[
 ['Можно выбрать произвольную точку на карте?|Картадан еркін нүкте таңдауға бола ма?','Да, в разделе «Карта» можно выбрать и переместить две метки. Выбор не меняет заявки и не задаёт место фактической выдачи или возврата.|Иә, «Карта» бөлімінде екі белгіні таңдап, жылжытуға болады. Таңдау өтінімді өзгертпейді және нақты алу не қайтару орнын белгілемейді.'],
 ['Как сравнить модели?|Модельдерді қалай салыстыруға болады?','Нажмите «Сравнить» на карточках каталога. В сравнении доступны три модели, их основные характеристики и расчётные цены.|Каталог карточкаларындағы «Салыстыру» батырмасын басыңыз. Үш модельдің сипаттамалары мен есептік бағаларын салыстыруға болады.'],

 ['Как посмотреть каталог?|Каталогты қалай қарауға болады?','В каталоге можно исследовать модели, параметры и фильтры. Данные приведены для ознакомления.|Каталогта модельдер, параметрлер мен сүзгілерді қарауға болады. Деректер үлгі ретінде берілген.'],
 ['Будут ли списаны деньги?|Ақша алына ма?','Нет. Фактических списаний нет, банковские реквизиты не нужны.|Жоқ. Нақты ақша алынбайды, банк деректері қажет емес.'],
 ['Почему отзыв не опубликован?|Пікір неге жарияланбаған?','Отзывы отражают работу интерфейса. Администратор может скрыть публикацию при модерации.|Пікірлер интерфейс жұмысын сипаттайды. Модерация кезінде әкімші жарияланымды жасыра алады.'],
 ['Можно ли загрузить настоящие документы?|Нақты құжат жүктеуге бола ма?','Нет, используйте только синтетические образцы без личных сведений.|Жоқ, жеке мәліметсіз жасанды үлгілерді ғана пайдаланыңыз.'],
 ['Что делать, если бот не понял вопрос?|Бот сұрақты түсінбесе не істеу керек?','Выберите подсказанную тему или сформулируйте один конкретный вопрос.|Ұсынылған тақырыпты таңдаңыз немесе бір нақты сұрақ қойыңыз.']
]
const chatPrompts=['Карта|Карта','Сравнение|Салыстыру','Каталог|Каталог','Стоимость|Құн','Оплата|Төлем','Депозит|Кепіл','Документы|Құжаттар','Возврат|Қайтару','Отзывы|Пікірлер','Викторина|Викторина']
function helpPage(){
 main.innerHTML=`<section class="stack help-page"><div class="stack"><h1>${l('Центр помощи|Көмек орталығы')}</h1><p>${l('Справочный чат и ответы на частые вопросы о работе JolAuto.|JolAuto жұмысы туралы анықтамалық чат және жиі қойылатын сұрақтар.')}</p></div><div class="help-layout"><section class="card stack chat-panel"><div class="spread"><div><h2>${l('Помощник JolAuto|JolAuto көмекшісі')}</h2><small>${l('Справочный бот · два языка|Анықтамалық бот · екі тіл')}</small></div>${btn('Очистить чат|Чатты тазарту','chatReset','','alt')}</div><div id="chatLog" class="chat-log" role="log" aria-live="polite"><p class="chat-message">${l('Здравствуйте! Выберите тему или напишите вопрос о функциях сайта.|Сәлеметсіз бе! Тақырып таңдаңыз немесе сайт функциясы туралы сұрақ қойыңыз.')}</p></div><div id="chatSuggestions" class="row chat-topics">${chatPrompts.map(t=>btn(t,'chatTopic','','alt')).join('')}</div><form id="chatForm" class="stack">${input('Ваш вопрос|Сұрағыңыз','message','','text','required maxlength="500" autocomplete="off" placeholder="'+l('Например: что означает статус?|Мысалы: өтінім күйі нені білдіреді?')+'"')}${btn('Отправить|Жіберу')}</form><small>${l('Не отправляйте личные данные. Бот использует правила справки и не является оператором реального проката.|Жеке дерек жібермеңіз. Бот анықтама ережелеріне сүйенеді және нақты жалдау операторы емес.')}</small></section><section class="card stack faq-panel" id="faq"><h2>${l('Частые вопросы|Жиі қойылатын сұрақтар')}</h2>${faq.map(([t,v])=>`<details><summary>${l(t)}</summary><p>${l(v)}</p></details>`).join('')}<div class="stack">${link('/legal.html?section=privacy','Конфиденциальность|Құпиялық','btn alt')+link('/quiz.html','Тест и викторина|Тест пен викторина','btn alt')}</div></section></div></section>`
 if(location.hash==='#faq')$('#faq')?.scrollIntoView({block:'start'})
}
let chatBusy=false,chatTopic=null
async function sendChat(f){
 if(chatBusy)return
 let message=f.elements.message.value.trim();if(!message)return
 chatBusy=true;let log=$('#chatLog')
 log.insertAdjacentHTML('beforeend','<p class="chat-message from-user">'+e(message)+'</p>');f.reset()
 const pending=document.createElement('p');pending.className='chat-message sub';pending.textContent=l('Готовим ответ…|Жауап дайындалуда…');log.append(pending);log.scrollTop=log.scrollHeight
 try{
  const r=await post('chat',{message,lang,previousTopic:chatTopic})
  if(r.topic!=='other')chatTopic=r.topic
  log.insertAdjacentHTML('beforeend','<div class="chat-message stack">'+e(r.reply)+(r.link?link(r.link,'Открыть раздел|Бөлімді ашу'):'')+'</div>')
  if(r.suggestions?.length)$('#chatSuggestions').innerHTML=r.suggestions.map(t=>btn(e(t),'chatTopic','','alt')).join('')+btn('Все темы|Барлық тақырып','chatAll','','link')
 }catch(err){log.insertAdjacentHTML('beforeend','<p class="danger">'+e(err.message)+'</p>');f.elements.message.value=message}finally{pending.remove();chatBusy=false;log.scrollTop=log.scrollHeight;f.elements.message.focus()}
}

start().catch(err=>{main.innerHTML=`<div class="card stack narrow"><h2>JolAuto</h2><p>${e(err.name==='TimeoutError'?l('Сервис не успел ответить. Повторите попытку.|Қызмет жауап бермеді. Қайталап көріңіз.'):err.message)}</p>${btn('Повторить|Қайталау','refresh')}</div>`})

