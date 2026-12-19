import {tr as l,lang,status,errors} from './i18n.js'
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
let res=await fetch('/api/'+path,{method,signal:AbortSignal.timeout(25000),credentials:'same-origin',headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined})
let v=await res.json().catch(()=>({error:'service_unavailable'}))
if(!res.ok){if(res.status===403&&v.error==='forbidden')location.assign('/403.html');if(res.status===401&&v.error==='login_required')location.assign('/login.html');throw Error(l(errors[v.error]||errors[res.status]||'Проверьте данные|Деректерді тексеріңіз'))}
return v}
const post=(p,x={})=>api(p,x),state=key=>JSON.parse(sessionStorage.getItem(key)||'null'),save=(k,o)=>sessionStorage.setItem(k,JSON.stringify(o))
let user,me,cars,locations,options,favs=[],orders=[],tab=location.hash.slice(1),data,chosen,step=1
document.documentElement.dataset.theme=localStorage.theme||'light';document.documentElement.lang=lang==='ru'?'ru':'kk'
const dashboard=()=>user?.role==='admin'?'admin':user?.role==='manager'?'manager':'account',go=p=>location.assign('/'+p+'.html')
const nav=()=>{$('header').innerHTML=`<nav><a class="logo" href="/">Jol<span>Auto</span></a><div class="row links">${link('/catalog.html','Автомобили|Көліктер')+link('/legal.html','Условия аренды|Жалдау шарттары')+link('/help.html','Помощь|Көмек')+link('/quiz.html','Проверка знаний|Білімді тексеру')}${user?.role==='customer'?link('/account.html#favorites','Избранное|Таңдаулы'):''}</div><div class="row">${btn(lang==='ru'?'KZ':'RU','lang','','link')+btn(document.documentElement.dataset.theme==='dark'?'☀':'☾','theme','','icon')}${user?'<a aria-label="'+l('Уведомления|Хабарландырулар')+'" href="/'+dashboard()+'.html#notices"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 18h16l-2-4V9a6 6 0 00-12 0v5zM10 21h4"/></svg></a>':''}${link('/'+(user?dashboard():'login')+'.html',user?'Кабинет|Кабинет':'Войти|Кіру','btn alt')}</div></nav><div class="service-notice">${l("Тестовый режим · без списаний и реальной выдачи автомобилей|Сынақ режимі · ақша алынбайды және көлік берілмейді")}</div>`
$('footer').innerHTML=`<b>JolAuto · Алматы</b>${link('/catalog.html','Каталог|Каталог')+link('/legal.html','Условия и данные|Шарттар мен деректер')}${me?.demo?'<small>'+l('Тестовый режим. Только синтетические данные. |Сынақ режимі. Тек жасанды деректер. ')+'</small>':''}${user?btn('Выйти|Шығу','logout','','link'):''}`;enhanceNav()}
const titles={index:'Главная|Басты бет',catalog:'Каталог|Каталог',vehicle:'Автомобиль|Көлік',login:'Вход|Кіру',reset:'Восстановление пароля|Құпиясөзді қалпына келтіру',account:'Личный кабинет|Жеке кабинет',admin:'Управление|Басқару',manager:'Рабочий кабинет|Жұмыс кабинеті',help:'Помощь|Көмек',quiz:'Проверка знаний|Білімді тексеру',legal:'Условия|Шарттар',checkout:'Оформление|Рәсімдеу',print:'Документ|Құжат'}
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
function card(v){return `<article class="car card"><a href="/vehicle.html?id=${v.id}"><img loading="lazy" decoding="async" src="${e(v.image_url)}" alt="${model(v)}"></a>${!user||user.role==='customer'?`<button type="button" data-action="favorite" data-id="${e(v.id)}" class="heart" aria-label="${l('Избранное|Таңдаулы')}: ${model(v)}" aria-pressed="${favs.includes(v.id)}">${favs.includes(v.id)?'♥':'♡'}</button>`:''}<div class="stack"><h2>${model(v)}</h2><p>${v.fuel_type==="EV"?l("Электро|Электр"):v.engine_volume+" L"} · ${v.drive_type} · ${e(v.transmission)} · ${v.seats} ${l('мест|орын')}</p><hr><div class="spread"><strong class="money">${money(v.price_per_day)}<small> / 24 h</small></strong>${link('/vehicle.html?id='+v.id,'Подробнее →|Толығырақ →')}</div></div></article>`}
function routeFields(r){return select('Получение|Алу орны','pickup_location_id',locs(),r.pickup_location_id)+input('Дата и время|Күні мен уақыты','start',local(r.start_at),'datetime-local')+select('Возврат|Қайтару орны','return_location_id',locs(),r.return_location_id)+input('Дата и время|Күні мен уақыты','end',local(r.end_at),'datetime-local')}
function routeData(f){let x=form(f);return {pickup_location_id:x.pickup_location_id,return_location_id:x.oneway?x.return_location_id:x.pickup_location_id,start_at:iso(x.start),end_at:iso(x.end)}}
function defaults(){const day=86400000,base=Math.ceil(Date.now()/day)*day+5*3600000;return {pickup_location_id:'1',return_location_id:'2',start_at:new Date(base).toISOString(),end_at:new Date(base+day*3).toISOString(),protection_tier:'basic',extra_options_json:[]}}
function home(){main.innerHTML=`<div class="stack vspace"><section class="hero"><div class="wrap"><small>${l('АЛМАТЫ   /   КАЗАХСТАН|АЛМАТЫ   /   ҚАЗАҚСТАН')}</small><h1>${l('Авто напрокат<br>в Алматы|Алматыда көлікті<br>жалға алу')}</h1><p>${l('Выберите маршрут и узнайте полную стоимость.|Бағытты таңдап, толық құнын біліңіз.')}</p><form id="search" class="card search">${routeFields(data)}${btn('Найти автомобиль →|Көлік іздеу →')}<div class="wide">${check('Вернуть в другом месте|Басқа жерде қайтару','oneway',data.pickup_location_id!==data.return_location_id)}</div></form></div></section><div class="spread"><h2>${l('Автомобили в Алматы|Алматыдағы көліктер')}</h2>${link('/catalog.html','Весь каталог →|Барлық көліктер →')}</div><div class="grid">${cars.slice(0,3).map(card).join('')}</div><section class="home-guide"><div class="stack"><h2>${l('Всё под рукой|Барлығы қолжетімді')}</h2><p>${l('Каталог, справка и личный кабинет в одном месте.|Каталог, анықтама және жеке кабинет бір жерде.')}</p></div><div class="grid guide-grid"><article class="card stack"><span class="guide-symbol" aria-hidden="true">⌕</span><h3>${l('Каталог автомобилей|Көліктер каталогы')}</h3><p>${cars.length} · ${l('моделей в каталоге|каталогтағы көлік')}</p>${link('/catalog.html','Смотреть каталог →|Каталогты көру →')}</article><article class="card stack"><span class="guide-symbol" aria-hidden="true">?</span><h3>${l('Центр помощи|Көмек орталығы')}</h3><p>${l('Ответы на вопросы о работе сайта.|Сайт жұмысы туралы сұрақтарға жауаптар.')}</p>${link('/help.html','Открыть справку →|Анықтаманы ашу →')}</article><article class="card stack"><span class="guide-symbol" aria-hidden="true">✓</span><h3>${l('Проверьте знания|Біліміңізді тексеріңіз')}</h3><p>${l('Интерактивный тест и викторина.|Интерактивті тест пен викторина.')}</p>${link('/quiz.html','Начать тест →|Тестті бастау →')}</article></div></section></div>`}
let filter={}
function filters(){return `<form class="stack" id="filters">${input('Марка или модель|Марка немесе модель','query',filter.query,'search','')}${select('Сортировка|Сұрыптау','sort',[['',l('По умолчанию|Әдепкі')],['asc',l('Сначала дешевле|Арзаннан бастап')],['desc',l('Сначала дороже|Қымбаттан бастап')]],filter.sort)}${['class','drive_type','engine_volume','transmission'].map((k,i)=>select(['Класс|Санат','Привод|Жетек','Двигатель|Қозғалтқыш','Трансмиссия'][i],k,[['',l('Любой|Барлығы')],...[...new Set(cars.map(v=>v[k]))].map(s=>[String(s),k==='engine_volume'&&s===0?l('Электро|Электр'):e(s)])],filter[k])).join('')}${input('Цена до, ₸|Ең жоғары баға, ₸','max',filter.max,'number','min="0"')}${check('CarPlay','cp',!!filter.cp)+btn('Применить|Қолдану')+btn('Сбросить|Тазарту','clear','','alt')}</form>`}
async function catalog(){
let rows=await api('vehicles?'+new URLSearchParams({start_at:data.start_at,end_at:data.end_at}))
rows=rows.filter(a=>Object.entries(filter).every(([k,v])=>!v||k==='sort'||(k==='query'?(a.brand+' '+a.model).toLowerCase().includes(String(v).trim().toLowerCase()):k==='cp'?a.features_json.includes('CarPlay'):k==='max'?a.price_per_day<=Number(v):String(a[k])===v)))
if(filter.sort)rows.sort((a,b)=>(a.price_per_day-b.price_per_day)*(filter.sort==='desc'?-1:1))
main.innerHTML=`<div class="stack vspace"><div class="spread"><h1>${l('Выберите автомобиль|Көлікті таңдаңыз')}</h1>${btn('Фильтры|Сүзгілер','filters','','alt onlyMobile')}</div><p>${rows.length} · ${l('Автомобили на выбранные даты|Таңдалған күндерге көліктер')}</p><div class="row"><p>${dt(data.start_at)} → ${dt(data.end_at)}</p>${link('/','Изменить|Өзгерту')}</div><div class="shell"><aside class="card filters stack"><h3>${l('Фильтры|Сүзгілер')}</h3>${filters()}</aside><div class="duo">${rows.map(card).join('')||`<div class="card stack empty-state"><h2>${l('Ничего не найдено|Ештеңе табылмады')}</h2><p>${l('Измените даты или очистите фильтры.|Күндерді өзгертіңіз немесе сүзгілерді тазалаңыз.')}</p>${btn('Сбросить фильтры|Сүзгілерді тазарту','clear','','alt')}</div>`}</div></div></div>`}
function terms(){return `<div class="card stack"><h2>${l('Условия аренды|Жалдау шарттары')}</h2><p>${l('24 часа + 2 льготных часа. Топливо как при выдаче. За каждый лишний километр — 80 ₸, за литр — 250 ₸.|24 сағат және 2 сағат жеңілдік. Жанармай бастапқы деңгейде. Артық әр км — 80 ₸, литрі — 250 ₸.')}</p><p>${l('Ночная выдача и возврат с 22:00 до 08:00 — по 4 000 ₸. Другая точка возврата — 3 000 ₸.|22:00–08:00 аралығында алу мен қайтару — әрқайсысы 4 000 ₸. Басқа жерде қайтару — 3 000 ₸.')}</p><h3>${l('Возврат при отмене|Бас тартқандағы қайтарым')}</h3><div class="row">${tag('≥ 48 h · 100%')+tag('24–48 h · 50%')+tag('< 24 h · 0%')}</div></div>`}
function legal(){main.innerHTML=`<div class="stack narrow"><h1>${l('Договор и данные|Шарт және деректер')}</h1>${terms()}<article class="card stack"><h2>${l('Аренда ТС без экипажа|Экипажсыз көлік жалдау')}</h2><p>${l('По договору автомобиль передаётся во временное пользование за плату. Модель, срок, места, стоимость, депозит и состояние фиксируются в брони и акте. Для выдачи необходимы оригиналы водительских удостоверений.|Шарт бойынша көлік ақыға уақытша пайдалануға беріледі. Көлік, мерзім, орындар, төлем, кепіл және жай-күйі бронь мен актіде көрсетіледі. Жүргізуші куәлігінің түпнұсқасы қажет.')}</p>${link('https://adilet.zan.kz/rus/docs/K990000409_','ГК РК, ст. 594-1|ҚР АК, 594-1-бап')}<h3>${l('Персональные данные|Дербес деректер')}</h3><p>${l('Данные используются для бронирования и проверки документов. Отозвать согласие можно в профиле. После закрытия обязательств файлы удаляются, контакты обезличиваются, финансовые записи сохраняются.|Деректер брондау мен құжаттарды тексеруге қолданылады. Профильде келісімді қайтарып алуға болады. Міндеттемелер аяқталған соң файлдар жойылып, байланыс деректері иесіздендіріледі. Қаржы жазбалары сақталады.')}</p>${link('https://adilet.zan.kz/rus/docs/Z1300000094','Закон РК № 94-V|ҚР № 94-V Заңы')}<p>${l('Платежи тестовые. Используйте только синтетические документы. До приёма реальных данных нужны внешний PostgreSQL и изолированное объектное хранилище в Казахстане, проверка договора и политики обработки данных.|Төлемдер сынақ режимінде. Тек жасанды құжаттарды пайдаланыңыз. Нақты деректер үшін Қазақстанда сыртқы PostgreSQL мен оқшауланған файл қоймасы және шарт пен деректер саясатын тексеру қажет.')}</p></article></div>`}

function auth(reset=false){main.innerHTML=`<div class="card narrow stack"><h1>${l(reset?'Смена пароля|Құпиясөзді өзгерту':'Войти в JolAuto|JolAuto жүйесіне кіру')}</h1>${me.demo?'<p>'+l('Только синтетические данные. Сессия изолирована в этом браузере.|Тек жасанды деректер. Сеанс осы браузерде оқшауланған.')+'</p>':''}<form id="${reset?'forgot':'login'}" class="stack">${input('Почта|Пошта','email','','email')}${reset?'':input('Пароль|Құпиясөз','password','','password')+link('/reset.html','Забыли пароль?|Құпиясөзді ұмыттыңыз ба?')}${btn(reset?'Получить код|Код алу':'Войти|Кіру')}</form>
${reset?`<form id="reset" class="stack">${input('Код','token')+input('Новый пароль · 10+|Жаңа құпиясөз · 10+','password','','password','required minlength="10"')+btn('Сохранить|Сақтау')}</form>`:btn('Регистрация|Тіркелу','register','','alt')}
${!reset&&me.accounts.length?`<hr><h3>${l('Быстрый вход в роли|Рөл арқылы жылдам кіру')}</h3><div class="duo">${me.accounts.map(a=>btn(a.name,'demo',a.name,'alt')).join('')}</div>`:''}</div>`}
function register(){modal('Регистрация|Тіркелу',`<form id="register" class="stack">${input('ФИО|Аты-жөні','full_name')+input('Телефон (+7…)','phone','+7','tel')+input('Почта|Пошта','email','','email')+input('Пароль · 10+|Құпиясөз · 10+','password','','password','required minlength="10"')+link('/legal.html','Условия|Шарттар')+check('Согласен на обработку данных|Деректерді өңдеуге келісемін','consent',false,'required')+btn('Создать аккаунт|Аккаунт ашу')}</form>`)}
function addons(){return `<div class="stack card"><h2>${l('Пакеты покрытия|Қамту пакеттері')}</h2>${options.map(o=>`<label><input type="${o.kind==='protection'?'radio':'checkbox'}" name="${o.kind==='protection'?'protection_tier':'addon'}" value="${e(o.code)}" ${(data.protection_tier===o.code||data.extra_options_json.includes(o.code))?'checked':''}>${text(o)} · ${money(o.price)} ${o.price_mode==='per_day'?'/ 24 h':''}</label>`).join('')}<div id="driver" class="stack" ${data.extra_options_json.includes('driver')?'':'hidden'}>${input('ФИО второго водителя|Екінші жүргізушінің аты-жөні','extra_driver_name',data.extra_driver_name,'text','')}<p>${l('Оригинал ВУ при получении|Куәлік түпнұсқасын көрсетіңіз')}</p></div></div>`}
function cost(b,cta=''){return `<div class="stack card cost stick"><h2>${l('Стоимость аренды|Жалдау құны')}</h2><b>${model(findCar(b))}</b><small>${dt(b.start_at)} → ${dt(b.end_at)}</small><hr>${pair(b.days+' × '+money(b.daily_rate),money(b.base_total))+pair('Пункт выдачи|Алу орны',money(b.pickup_fee))+pair('Опции и покрытие|Қосымша қызметтер',money(b.options_total))+pair('Доставка|Жеткізу',money(b.delivery_fee))+pair('Ночной тариф|Түнгі тариф',money(b.night_fee))+pair('One-Way',money(b.one_way_fee))}<hr><p>${l('Депозит отдельно|Кепіл бөлек')} · ${money(b.deposit_amount)}</p><div class="bar stack"><div class="spread"><b>${l('Итого|Барлығы')}</b><b class="blue money">${money(b.final_total)}</b></div>${cta}</div></div>`}
let serial=0,displayedAmount=null
async function quote(){let s=++serial;displayedAmount=null
if(!$('#total'))return
$('#total').innerHTML='<progress></progress>'
let b;try{b=await post('bookings/quote',data)}catch(err){if(s===serial&&$('#total'))$('#total').innerHTML='<div class="card stack"><p class="danger">'+e(err.message)+'</p><p>'+l('Проверьте параметры аренды|Жалдау параметрлерін тексеріңіз')+'</p></div>';return}if(s!==serial||!$('#total'))return
displayedAmount=b.final_total
let label=page==='vehicle'?'Забронировать →|Брондау →':step===3?'Оплатить тестово и забронировать|Сынақ төлемі және брондау':'Продолжить →|Жалғастыру →'
$('#total').innerHTML=cost(b,b.available?btn(label):link('/','Изменить даты|Күндерді өзгерту','btn'))}
function mapPoint(){let a=loc(data.pickup_location_id);return a?`<section class="card stack"><h3>${text(a,'name')} · ${text(a,'address')}</h3><iframe loading="lazy" title="Алматы" src="https://www.openstreetmap.org/export/embed.html?bbox=${a.lng-.012},${a.lat-.01},${a.lng+.012},${a.lat+.01}&amp;layer=mapnik&amp;marker=${a.lat},${a.lng}"></iframe></section>`:''}
async function order(){
chosen=vehicle(data.vehicle_id);if(!chosen)return go('catalog')
let v=chosen,info=''
if(page==='vehicle'){
let reviews=await api('reviews?vehicle_id='+v.id)
info=`<h1>${model(v)}</h1>${v.id.startsWith('demo-')?'<p>'+l('Изображение иллюстративное. Характеристики ориентировочные.|Сурет көрнекі. Сипаттамалары шамамен берілген.')+'</p>':''}<p>${v.year} · ${v.drive_type} · ${v.fuel_type==="EV"?l("Электро|Электр"):v.engine_volume+" L"} · ${e(v.transmission)} · ${e(v.fuel_type)}</p><img class="cover" src="${e(v.image_url)}" alt="${model(v)}"><div class="row">${v.features_json.map(x=>tag(l(({camera:'Камера',winter:'Зимняя резина|Қысқы шина'})[x]||e(x)))).join('')}</div><div class="card stack">${pair('Возраст / стаж|Жас / өтіл',v.min_age+'+ / '+v.min_experience+'+')+pair('Лимит|Шек',v.mileage_limit_km+' км / 24 h')+pair('За город|Қала сыртына',l(v.allow_out_of_city?'Можно|Болады':'Нельзя|Болмайды'))}${v.tariffs.sort((a,b)=>a.min_days-b.min_days).map(t=>pair(t.min_days+(t.max_days?'–'+t.max_days:'+')+' '+l('дней|күн'),money(t.daily_rate))).join('')}</div>${addons()+terms()+mapPoint()}<h2>${l('Отзывы|Пікірлер')}</h2>${reviews.map(r=>`<article class="card stack"><b>★ ${r.rating}</b>${e(r.comment)}<p>${e(r.admin_reply)}</p></article>`).join('')||l('Пока нет отзывов|Пікірлер жоқ')}`
}else{
info=`<h1>${l('Оформление брони|Бронды рәсімдеу')}</h1><div class="steps">${['Маршрут|Бағыт','Водители|Жүргізушілер','Проверка|Тексеру'].map((s,i)=>`<div class="${i<step?'blue':''}">${i+1} · ${l(s)}</div>`).join('')}</div>`
if(step===1)info+=`<div class="duo card">${routeFields(data)}</div>${check('Другая точка возврата|Басқа жерде қайтару','oneway',data.return_location_id!==data.pickup_location_id)}${check('Доставка|Жеткізу','delivery',!!data.delivery)}<div id="address" ${data.delivery?'':'hidden'}>${input('Адрес|Мекенжай','delivery_address',data.delivery_address,'text','')}</div>${mapPoint()}`
if(step===2)info+=`<div class="card stack"><h3>${e(user.full_name)}</h3>${e(user.email)}</div>${addons()}`
if(step===3)info+=`<div class="card stack"><h2>${model(v)}</h2><p>${text(loc(data.pickup_location_id),'name')} → ${text(loc(data.return_location_id),'name')}</p>${e(data.delivery_address)} ${e(data.extra_driver_name)}${options.filter(a=>data.extra_options_json.includes(a.code)||data.protection_tier===a.code).map(a=>text(a)).join(' · ')}</div>${terms()}<section class="card stack"><h2>${l('Способ оплаты|Төлем тәсілі')}</h2><p>${l('Тестовая оплата. Реальные деньги не списываются. Не вводите реквизиты карты.|Сынақ төлемі. Нақты ақша алынбайды. Карта деректерін енгізбеңіз.')}</p>${select('Результат тестовой оплаты|Сынақ төлемінің нәтижесі','payment_method',[['test_card',l('Тестовая карта · успешно|Сынақ картасы · сәтті')],['test_declined',l('Тестовая карта · отклонено|Сынақ картасы · қабылданбады')]],'test_card')}${check('Подтверждаю тестовую оплату|Сынақ төлемін растаймын','agree',false,'required')}</section>`
if(step>1)info+=btn('← Назад|← Артқа','back','','alt')}
main.innerHTML=`<form id="order" class="split"><div class="stack">${info}</div><aside id="total" class="stick"></aside></form>`
await quote()}
function sync(f){let x=form(f);if(f.elements.start){Object.assign(data,routeData(f),{delivery:!!x.delivery,delivery_address:x.delivery?x.delivery_address:''});$('#address').hidden=!x.delivery}
if(f.elements.protection_tier){data.protection_tier=x.protection_tier;data.extra_options_json=new FormData(f).getAll('addon');data.extra_driver_name=x.extra_driver_name;$('#driver').hidden=!data.extra_options_json.includes('driver')}
save('order',data)}
function shell(items,body){main.innerHTML=`<div class="shell"><aside class="card tabs stick">${[...items,['notices','Уведомления|Хабарландырулар']].map(([k,v])=>link('#'+k,v,tab===k?'selected':'')).join('')}${btn('Выйти|Шығу','logout','','link')}</aside><div class="stack vspace">${body}</div></div>`}
const fileInput=(s,k,req=true)=>input(s,k,'','file','accept="image/jpeg,image/png,image/webp" '+(req?'required':''))
const pic=a=>`<a href="${e(a)}" target="_blank" rel="noopener"><img class="evidence" src="${e(a)}" alt=""></a>`
function summary(b){return `<div class="spread"><code>${e(b.id)}</code>${tag(b.status)}</div><h3>${model(findCar(b))} · ${money(b.final_total)}</h3><p>${dt(b.start_at)} → ${dt(b.end_at)}</p>`}
function evidence(b){return b.inspections.map(i=>`<section class="stack"><h3>${l(i.type==='pickup'?'Выдача|Беру':'Возврат|Қайтару')} · ${dt(i.signed_at)}</h3><div class="pics">${i.photos_json.map(pic).join('')}</div><p>${i.odometer_km} км · ${i.fuel_level} L · ${l('Подписано|Қол қойылды')}</p>${i.damages.map(a=>`<div class="row"><div style="width:100px">${pic(a.photo_path)}</div>${e(a.zone)} · ${e(a.damage_type)} · ${e(a.comment)}</div>`).join('')}${i.type==='return'?fees(i):''}</section>`).join('')}
function fees(r){return pair('Перепробег|Артық жүріс',money(r.mileage_overage_fee))+pair('Топливо|Жанармай',money(r.fuel_fee))+pair('Опоздание|Кешігу',money(r.late_fee))}
function receipt(b){main.innerHTML=`<article class="card stack"><div class="spread"><h1>JolAuto · ${l('Договор и акт|Шарт пен акт')}</h1>${btn('Печать / PDF|Басып шығару / PDF','print')}</div>${summary(b)}<p>${e(user.full_name)} · ${e(findCar(b).plate_masked)}</p><p>${e(loc(b.pickup_location_id)?.name_ru)} → ${e(loc(b.return_location_id)?.name_ru)}</p><p>${l('Аренда ТС без экипажа · ГК РК, ст. 594-1|Экипажсыз көлік жалдау · ҚР АК 594-1-бап')}</p>${pair('Депозит|Кепіл',money(b.deposit_amount))+pair('Лимит|Шек',b.terms.mileage*b.days+' км')+evidence(b)}<hr>${b.payments.map(p=>pair(e(p.kind),money(p.amount))).join('')}<p>${l('Арендатор ____________________   Менеджер ____________________|Жалға алушы ____________________   Менеджер ____________________')}</p></article>`}
async function notices(){return (await api('notifications')).reverse().map(n=>`<article class="card stack"><h3>${text(n)}</h3><p>${text(n,'body')}</p>${n.is_read?'':btn('Прочитано|Оқылды','read',n.id,'alt')}</article>`).join('')}
function empty(){return `<div class="card stack"><p>${l('Здесь пока нет записей|Әзірше жазбалар жоқ')}</p>${link('/catalog.html','В каталог|Каталогқа')}</div>`}
async function account(){let items=[['all','Моя аренда|Жалдау'],['docs','Документы|Құжаттар'],['favorites','Избранное|Таңдаулы'],['history','История|Тарих'],['profile','Профиль и безопасность|Профиль және қауіпсіздік']]
tab||='all';let body=''
if(tab==='favorites')body=`<div class="duo">${cars.filter(v=>favs.includes(v.id)).map(card).join('')||empty()}</div>`
if(tab==='notices')body=await notices()
if(tab==='docs'){let docs=await api('documents');body=tag(user.doc_status)+`<p>${l('Только синтетические изображения до 2 МБ. Номер и углы должны быть видны.|Тек 2 МБ дейінгі жасанды суреттер. Нөмір мен бұрыштар көрінсін.')}</p>`+['license','id_card'].map(k=>{let a=docs.find(a=>a.doc_type===k);return `<form class="stack card" data-form="docs" data-id="${k}"><h3>${l(k==='license'?'Водительское удостоверение|Жүргізуші куәлігі':'Удостоверение личности|Жеке куәлік')}</h3>${a?link(a.file_path,'Открыть файл|Файлды ашу'):''}<strong class="danger">${e(a?.reject_reason)}</strong>${input('Действует до|Жарамды күні','expiry','','date')+fileInput('Фото','image')+btn(a?.reject_reason?'Переснять и отправить|Қайта түсіріп жіберу':'Загрузить|Жүктеу')}</form>`}).join('')}
if(tab==='profile')body=`<form id="pass" class="stack card"><h2>${e(user.full_name)}</h2>${input('Текущий пароль|Қазіргі құпиясөз','current','','password')+input('Новый пароль · 10+|Жаңа құпиясөз · 10+','password','','password')+btn('Сменить пароль|Құпиясөзді ауыстыру')}</form><section class="card stack">${link('/legal.html','Закон РК № 94-V|ҚР № 94-V Заңы')+btn('Отозвать согласие и удалить аккаунт|Келісімді қайтарып, аккаунтты жою','erase','','alt danger')}</section>`
if(['all','history'].includes(tab))body=orders.filter(b=>['cancelled','rejected','completed','no_show'].includes(b.status)===(tab==='history')).map(b=>`<article class="card stack">${summary(b)}${b.pickup_code_4d?`<b class="money blue">${l('Код выдачи|Алу коды')} · ${b.pickup_code_4d}</b>`:''}<div class="actions">${['pending','awaiting_verification'].includes(b.status)?link('#docs','Проверить документы|Құжаттарды тексеру','btn'):''}${b.status==='active'?btn('Помощь / ДТП|Көмек / ЖКО','help')+btn('Вернуть авто|Қайтару','return',b.id,'alt'):''}${['active','confirmed'].includes(b.status)?btn('Продлить|Ұзарту','extend',b.id,'alt'):''}${['pending','awaiting_verification','confirmed'].includes(b.status)?btn('Отменить|Бас тарту','cancel',b.id,'alt'):''}${b.status==='completed'?btn('Оставить отзыв|Пікір жазу','review',b.id):''}${b.status==='disputed'?btn('Подать апелляцию|Шағым беру','appeal',b.id):''}${link('/print.html?id='+b.id,'Договор и акт|Шарт пен акт')}</div>${e(b.disputed_comment_customer)}${b.status==='disputed'?evidence(b):''}</article>`).join('')
shell(items,`<h1>${l(items.find(a=>a[0]===tab)?.[1]||'Уведомления|Хабарландырулар')}</h1>`+(body||empty()))}

let clients=[],days=14,range=0,inspectOrder,adminRows=[]
const byId=id=>orders.find(b=>b.id===id)
function table(headers,rows){return `<div class="card scroll"><table><thead><tr>${headers.map(s=>'<th>'+l(s)+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`}
function schedule(calendar){
let start=Math.floor((Date.now()+18000000)/86400000)*86400000-18000000+range*86400000
let dates=Array.from({length:days},(_,i)=>new Date(start+i*86400000).toLocaleDateString('ru-RU',{timeZone:'Asia/Almaty',day:'2-digit',month:'2-digit'}))
let width=days*68,px=t=>(Date.parse(t)-start)/86400000*68
return `<div class="row">${btn('←','period','-1','alt')+btn('14','days','14',days===14?'':'alt')+btn('30','days','30',days===30?'':'alt')+btn('→','period','1','alt')+btn('+ Ручная бронь|+ Қолмен брондау','manual')+btn('Блокировка на ТО/мойку|Сервиске не жууға жабу','block','','alt')}</div><small>${l('Серая полоса · подготовка|Сұр жолақ · дайындау')} · ${calendar.buffer} h</small><div class="scroll card"><div class="gantt" style="width:${width+155}px"><div>Алматы</div><div>${dates.map(s=>'<b class="day">'+s+'</b>').join('')}</div>${cars.map(v=>`<div>${model(v)}<br><small>${e(v.plate_masked)}</small></div><div class="track" style="overflow:hidden">${[...calendar.bookings,...calendar.blocks].filter(a=>a.vehicle_id===v.id).map(a=>`<button class="slot ${a.type?'block':''}" data-action="${a.type?'unblock':'booking'}" data-id="${a.id}" title="${dt(a.start_at)} — ${dt(a.end_at)}" style="left:${px(a.start_at)}px;width:${px(a.end_at)-px(a.start_at)}px;padding:0;border:0">${a.type?l(status[a.type]):e(a.id)}</button><i class="slot pad" style="left:${px(a.end_at)}px;width:${calendar.buffer*68/24}px"></i>`).join('')}</div>`).join('')}</div></div>`}
function manual(block){let v=cars.map(a=>[a.id,model(a)+' · '+e(a.plate_masked)]);modal(block?'Блокировка|Бұғаттау':'Ручная бронь|Қолмен брондау',`<form id="${block?'block':'manual'}" class="stack">${select('Автомобиль|Көлік','vehicle_id',v)}${block?select('Тип|Түрі','type',['maintenance','wash','other'].map(a=>[a,l(status[a])]))+input('Причина|Себеп','note'):select('Клиент','user_id',clients.map(a=>[a.id,e(a.full_name)]))+select('Пакет','protection_tier',options.filter(a=>a.kind==='protection').map(a=>[a.code,text(a)]))}${block?input('Начало|Басы','start',local(data.start_at),'datetime-local')+input('Конец|Соңы','end',local(data.end_at),'datetime-local'):routeFields(data)+check('Другая точка возврата|Басқа жерде қайтару','oneway',true)}${btn('Сохранить|Сақтау')}</form>`)}
async function manager(){let items=[['calendar','Расписание|Кесте'],['queue','Проверка документов|Құжаттарды тексеру'],['pickup','Выдача|Беру'],['return','Возврат|Қайтару']]
tab||='calendar';let body=''
clients=await api('manager/queue')
if(tab==='calendar')body=schedule(await api('manager/calendar'))
if(tab==='notices')body=await notices()
if(tab==='queue'){let docs=await api('documents');body=clients.filter(r=>['pending','rejected'].includes(r.doc_status)).map(c=>`<article class="card stack"><h3>${e(c.full_name)}</h3>${tag(c.doc_status)}<div class="duo">${docs.filter(a=>a.user_id===c.id).map(a=>`<div>${tag(a.doc_type)} · ${dt(a.expires_at)} ${pic(a.file_path)}<p>${e(a.reject_reason)}</p></div>`).join('')}</div>${c.doc_status==='pending'?'<div class="row">'+btn('Одобрить|Мақұлдау','approve',c.id)+btn('Пересъёмка|Қайта түсіру','reject',c.id,'alt')+'</div>':''}</article>`).join('')}
if(['pickup','return'].includes(tab))body=orders.filter(b=>tab==='pickup'?b.status==='confirmed':['return_pending','active'].includes(b.status)).map(b=>`<article class="card stack">${summary(b)+btn('Начать осмотр|Тексеруді бастау','inspect',b.id)}</article>`).join('')
shell(items,'<h1>'+l(items.find(a=>a[0]===tab)?.[1]||'Уведомления|Хабарландырулар')+'</h1>'+(body||empty()))}
function openInspection(b){
inspectOrder=b
let pickup=b.status==='confirmed',prev=b.inspections.find(i=>i.type==='pickup'),old=prev?.damages||[]
let shape=(zone,d)=>`<path class="zone ${old.some(a=>a.zone===zone)?'old':''}" data-zone="${zone}" d="${d}" tabindex="0" role="button" aria-label="${l(status[zone])}"/>`
main.innerHTML=`<form id="inspection" class="stack"><div class="spread"><h1>${l(pickup?'Выдача|Беру':'Возврат|Қайтару')}</h1>${btn('Назад|Артқа','refresh','','alt')}</div>${summary(b)}<section class="card stack"><h2>01 · ${l('Кузов|Шанақ')}</h2><svg class="body" viewBox="0 0 490 220">${shape('front','M355 36 L416 40 Q460 44 460 82 V138 Q460 176 416 180 L355 184 L330 144 V76Z')+shape('rear','M130 36 L66 40 Q30 43 30 78 V142 Q30 177 66 180 L130 184 L152 145 V75Z')+shape('left','M130 36 Q245 21 355 36 L330 76 H152Z')+shape('right','M130 184 Q245 199 355 184 L330 144 H152Z')+shape('roof','M152 76 H330 V144 H152Z')}<path pointer-events="none" fill="#3b4a5f" d="M316 48 L352 44 Q377 110 352 177 L316 171 Q339 110 316 48M136 48 L167 66 V154 L136 172Z"/></svg><small>${l('Выберите зону. Серый — прежний дефект, красный — новый.|Аймақты таңдаңыз. Сұр — бұрынғы ақау, қызыл — жаңа ақау.')}</small><div class="row">${old.map(a=>`<div style="width:132px">${tag(a.zone)} ${pic(a.photo_path)}</div>`).join('')}</div><div id="zones" class="stack"></div></section>
<section class="card stack"><h2>02 · ${l('Фотографии|Суреттер')}</h2><div class="duo">${['front','rear','left','right','panel'].map((s,i)=>fileInput(l(status[s]),'photo'+i)).join('')}</div>${me.demo?btn('Взять синтетические фото|Сынақ суреттерін алу','samples','','alt'):''}</section>
<section class="card stack"><h2>03 · ${l('Акт осмотра|Тексеру актісі')}</h2>${pickup?input('Код выдачи|Алу коды','pickup_code_4d','','text','inputmode="numeric" pattern="[0-9]{4}" required'):''}<div class="duo">${input('Пробег, км|Жүріс, км','odometer_km',prev?.odometer_km||0,'number','required min="0"')+input('Топливо, л|Жанармай, л','fuel_level',prev?.fuel_level??40,'number','required min="0" max="250" step="0.1"')}</div><div id="fees" class="stack"></div>${input('Примечание|Ескертпе','notes','','text','maxlength="600"')+check('Подписываю акт осмотра|Тексеру актісіне қол қоямын','signed',false,'required')+btn(pickup?'Выдать автомобиль|Көлікті беру':'Принять автомобиль|Көлікті қабылдау')}</section></form>`;scrollTo(0,0)}
function zone(el){let k=el.dataset.zone;el.classList.toggle('new')
if(!el.classList.contains('new'))return $('#zone-'+k)?.remove()
$('#zones').insertAdjacentHTML('beforeend',`<section id="zone-${k}" class="card stack" data-damage="${k}">${tag(k)+select('Дефект|Ақау','type-'+k,['chip','scratch','dent'].map(s=>[s,l(status[s])]))+input('Описание|Сипаттама','note-'+k)+fileInput('Фото','file-'+k)}</section>`)}
async function imageData(file){if(!file?.size||file.size>2097152||!/^image\/(jpeg|webp|png)$/.test(file.type))throw Error(l('Нужно фото до 2 МБ|2 МБ дейінгі сурет қажет'))
const bmp=await createImageBitmap(file);let canvas=document.createElement('canvas'),scale=Math.min(1,920/Math.max(bmp.width,bmp.height));canvas.width=bmp.width*scale;canvas.height=bmp.height*scale;canvas.getContext('2d').drawImage(bmp,0,0,canvas.width,canvas.height);bmp.close();return canvas.toDataURL('image/jpeg',.76)}
async function samples(){let inputs=$$('#inspection input[type=file]');await Promise.all(inputs.map(async(a,i)=>{let dt=new DataTransfer(),b=await (await fetch('/assets/view'+Math.min(i,5)+'.jpg')).blob();dt.items.add(new File([b],'sample-'+i+'.jpg',{type:'image/jpeg'}));a.files=dt.files}));toast(l('Фото добавлены|Суреттер қосылды'))}
function meter(x){return {odometer_km:Number(x.odometer_km),fuel_level:Number(x.fuel_level),booking_id:inspectOrder.id}}
async function submitInspection(x){let photos_json=await Promise.all([0,1,2,3,4].map(i=>imageData(x['photo'+i]))),damages=await Promise.all($$('[data-damage]').map(async a=>{let zone=a.dataset.damage;return {zone,damage_type:x['type-'+zone],comment:x['note-'+zone],photo:await imageData(x['file-'+zone])}}))
let b=await post('inspections',{...meter(x),type:inspectOrder.status==='confirmed'?'pickup':'return',pickup_code_4d:x.pickup_code_4d,photos_json,damages,signed:!!x.signed,notes:x.notes});location.assign('/print.html?id='+b.id)}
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
if(tab==='kpi'){body='<div class="grid">'+['vehicles','active','disputes'].map(s=>`<article class="card stack">${l(status[s])}<h2>${rows[s]}</h2></article>`).join('')+'</div><div class="duo">'+['income','bookings'].map((s,j)=>`<div class="card stack"><h3>${l(status[s])}</h3><div class="chart ${j?'other':''}">${rows[s].map((n,i)=>`<div title="${n}"><span>${j?n:Math.round(n/1000)+'k'}</span><i style="height:${Math.max(2,120*Math.abs(n)/Math.max(1,...rows[s].map(Math.abs)))}px"></i>${rows.days[i].slice(-2)}</div>`).join('')}</div><small>${rows.days[0]} — ${rows.days[6]}</small></div>`).join('')+'</div>'}
if(resources.includes(tab))body=(tab==='settings'?'':'<div>'+btn('+ Добавить|+ Қосу','new')+'</div>')+table(['Запись|Жазба','Значение|Мән',''],rows.map(a=>[e(a.name_ru||a.title_ru||a.plate_masked||l(status[a.key]||a.key)||a.vehicle_id),tab==='tariffs'?model(vehicle(a.vehicle_id)||{brand:a.vehicle_id,model:''})+' · '+a.min_days+'–'+(a.max_days||'∞')+' · '+money(a.daily_rate):e(a.value_json??a.status??(a.is_active?l('Активно|Белсенді'):l('Скрыто|Жасырылған'))),btn('Изменить|Өзгерту','edit',a.id||a.key,'link')+btn(tab==='settings'?'Сбросить|Тазарту':tab==='tariffs'?'Удалить|Жою':'Скрыть|Жасыру','remove',a.id||a.key,'link danger')]))
if(tab==='users')body=table(['Пользователь|Қолданушы','Контакт','Роль|Рөл',''],rows.map(a=>[e(a.full_name),e(a.email)+' '+e(a.phone),e(a.role),a.id===user.id?'—':btn('Роль|Рөл','role',a.id,'link')+btn(a.is_blocked?'Разблокировать|Бұғаттан шығару':'Блокировать|Бұғаттау','ban',a.id,'link')]))
if(tab==='disputes')body=rows.map(b=>`<article class="stack card">${summary(b)+evidence(b)}<h3>${l('Апелляция|Шағым')}</h3><p>${e(b.disputed_comment_customer||'—')}</p>${pair('Депозит|Кепіл',money(b.deposit_amount))+btn('Решение по депозиту|Кепіл туралы шешім','resolve',b.id)}</article>`).join('')
if(tab==='reviews')body=rows.map(r=>`<article class="stack card"><strong>★ ${r.rating} · ${e(r.comment)}</strong><p>${e(r.admin_reply)}</p><div class="row">${btn(r.is_hidden?'Показать|Көрсету':'Скрыть|Жасыру','hide',r.id,'alt')+btn('Ответить|Жауап беру','reply',r.id)}</div></article>`).join('')
if(tab==='payments_ledger')body=`<div class="row">${link('/api/admin/payments_ledger.csv','Экспорт CSV|CSV жүктеу','btn')+btn('+ Штраф ПДД / Сергек|+ ЖҚЕ айыппұлы / Сергек','fine','','alt')}</div>`+table(['Дата|Күні','ID','Тип|Түрі','Сумма|Сома',''],rows.map(a=>[dt(a.created_at),e(a.booking_id),e(a.kind),money(a.amount),e(a.note)]))
if(tab==='audit_logs')body=`<form id="audit" class="duo card">${['entity_id','actor_id','action','entity_type','from','to'].map(k=>input(l(status[k]||k),k,new URLSearchParams(params).get(k)||'',['from','to'].includes(k)?'date':'text','')).join('')}${btn('Фильтровать|Сүзу')}</form>`+table(['Дата|Күні','Событие|Оқиға','ID',''],rows.map(a=>[dt(a.created_at),e(a.action),e(a.entity_id),btn('Детали|Толығырақ','diff',a.id,'link')]))
shell(adminItems,'<h1>'+l(adminItems.find(a=>a[0]===tab)?.[1]||'Уведомления|Хабарландырулар')+'</h1>'+(body||empty()))}

const patch=(p,x)=>api(p,x,'PATCH')
const refresh=()=>location.reload()
async function login(x){user=await post('auth/login',x);go(sessionStorage.after==='checkout'&&user.role==='customer'?'checkout':dashboard())}
function simple(id,k,fields,title='Сохранить|Сақтау'){modal(title,`<form data-form="${k}" data-id="${e(id)}" class="stack">${fields+btn(title)}</form>`)}
async function act(k,id,el){
const r=Array.isArray(adminRows)?adminRows.find(a=>(a.id||a.key)===id):null
switch(k){
case'close':return dialog.close()
case'lang':localStorage.lang=lang==='ru'?'kz':'ru';return refresh()
case'theme':{let v=document.documentElement.dataset.theme==='dark'?'light':'dark';localStorage.theme=v;document.documentElement.dataset.theme=v;return nav()}
case'logout':await post('auth/logout');sessionStorage.removeItem('after');return go('login')
case'demo':return login(me.accounts.find(a=>a.name===id))
case'register':return register()
case'filters':return modal('Фильтры|Сүзгілер',filters(),'drawer')
case'quizMode':quizMode=id;return quizPage()
case'chatTopic':{let f=$('#chatForm');f.elements.message.value=el.textContent;return sendChat(f)}
case'clear':filter={};dialog.close();return catalog()
case'favorite':if(!user)return go('login');{let a=await post('favorites',{vehicle_id:id});favs=a.saved?[...new Set([...favs,id])]:favs.filter(v=>v!==id);el.textContent=a.saved?'♥':'♡';el.setAttribute('aria-pressed',String(a.saved));if(page==='account')return refresh();return}
case'back':step--;return order()
case'print':return window.print()
case'help':return modal('Помощь / ДТП|Көмек / ЖКО','<p>'+l('Остановитесь, включите аварийные огни. При необходимости вызовите службы помощи.|Тоқтап, апаттық шамдарды қосыңыз. Қажет болса, жедел қызметтерге хабарласыңыз.')+'</p><br><div class="row">'+link('tel:112','112','btn')+link('tel:102','102 · Полиция','btn alt')+link('tel:103','103','btn alt')+'</div>')
case'extend':return simple(id,k,input('Новый срок|Жаңа мерзім','end',local(byId(id).end_at),'datetime-local'),'Продлить|Ұзарту')
case'cancel':return simple(id,k,input('Причина|Себеп','reason'),'Отменить бронь|Броннан бас тарту')
case'return':await post('bookings/'+id+'/return');break
case'appeal':return simple(id,k,input('Комментарий|Түсініктеме','comment'),'Отправить апелляцию|Шағым жіберу')
case'review':return simple(id,k,input('Оценка 1–5|Баға 1–5','rating',5,'number','min="1" max="5" required')+input('Отзыв|Пікір','comment'),'Опубликовать|Жариялау')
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
case'quizForm':return grade(f)
case'chatForm':return sendChat(f)
case'search':if(iso(x.start)>=iso(x.end))throw Error(l(errors.date_range));save('order',{...defaults(),...routeData(f)});return go('catalog')
case'filters':filter=x;dialog.close();return catalog()
case'order':{sync(f);const currentQuote=await post('bookings/quote',data);if(!currentQuote.available)throw Error(l(errors.unavailable))
if(page==='vehicle'){if(user&&user.role!=='customer')return go(dashboard());sessionStorage.after='checkout';return go(user?'checkout':'login')}
if(step<3){step++;scrollTo(0,0);return order()}
await post('bookings',{...data,payment_method:x.payment_method,payment_amount:displayedAmount,payment_confirmed:x.agree==='on'});sessionStorage.removeItem('after');sessionStorage.removeItem('order');return go('account')}
case'login':return login(x)
case'register':user=await post('auth/register',{...x,consent:!!x.consent});return go(sessionStorage.after==='checkout'?'checkout':'account')
case'forgot':{let a=await post('auth/forgot',x);if(a.inbox)$('#reset [name=token]').value=a.inbox;return toast(l(a.inbox?'Код подставлен в тестовом режиме|Сынақ коды енгізілді':'Проверьте почту|Поштаны тексеріңіз'))}
case'reset':await post('auth/reset',x);return go('login')
case'pass':await patch('profile',x);break
case'docs':await post('documents',{doc_type:id,file:await imageData(x.image),expires_at:iso(x.expiry+'T23:59')});break
case'extend':case'cancel':case'appeal':await post('bookings/'+id+'/'+k,k==='extend'?{end_at:iso(x.end)}:x);break
case'review':await post('reviews',{...x,rating:Number(x.rating),booking_id:id});break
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
document.addEventListener('change',safe(async ev=>{let f=ev.target.form;if(f?.id==='order'&&!['payment_method','agree'].includes(ev.target.name)){sync(f);await quote()}if(f?.id==='inspection'&&inspectOrder.status!=='confirmed'&&['fuel_level','odometer_km'].includes(ev.target.name))$('#fees').innerHTML=fees(await post('manager/return-quote',meter(form(f))))}))
window.addEventListener('hashchange',refresh)
async function start(){
if(page==='403'||page==='404'){nav();main.innerHTML=`<article class="card narrow stack"><h1>${page}</h1><p>${l(page==='403'?'Доступ ограничен|Қолжетімсіз':'Страница не найдена|Бет табылмады')}</p>${link('/','На главную|Басты бетке','btn')}</article>`;return}
nav();me=await api('auth/me');user=me.user;nav()
if(page==='legal')return legal()
if(page==='help')return helpPage()
if(page==='quiz')return quizPage()
if(['login','reset'].includes(page))return auth(page==='reset')
if(['account','manager','admin','checkout','print'].includes(page)&&!user)return go('login')
if(['account','manager','admin'].includes(page)&&dashboard()!==page&&!(page==='manager'&&user.role==='admin'))return go('403')
;[cars,locations,options]=await Promise.all(['vehicles','locations','options'].map(s=>api(s)))
if(user?.role==='customer')favs=(await api('favorites')).map(a=>a.vehicle_id)
data=state('order')||defaults();if(Date.parse(data.start_at)<Date.now())data={...defaults(),vehicle_id:data.vehicle_id}
if(page==='vehicle'){data.vehicle_id=q.get('id');return order()}
if(page==='checkout')return user.role==='customer'?order():go('403')
if(page==='print')return receipt(await api('bookings/'+encodeURIComponent(q.get('id'))))
if(page==='index')return home()
if(page==='catalog')return catalog()
orders=await api('bookings')
if(page==='account')return account()
if(page==='manager')return manager()
if(page==='admin')return admin()
go('404')}

let quizMode='test'
async function quizPage(){
let questions=await api('quiz?'+new URLSearchParams({mode:quizMode,lang}))
main.innerHTML=`<section class="stack narrow"><h1>${l('Проверка знаний|Білімді тексеру')}</h1><p>${l('Узнайте, как устроен JolAuto. Выберите один ответ на каждый вопрос.|JolAuto жүйесін таныңыз. Әр сұраққа бір жауап таңдаңыз.')}</p><div class="row">${btn('Тест|Тест','quizMode','test',quizMode==='test'?'':'alt')+btn('Викторина|Викторина','quizMode','quiz',quizMode==='quiz'?'':'alt')}</div><div class="quiz-progress card"><span id="quizProgressText">${l('Отвечено|Жауап берілді')}: 0 / ${questions.length}</span><progress id="quizProgress" max="${questions.length}" value="0"></progress></div><form id="quizForm" class="stack">${questions.map((q,i)=>`<fieldset class="card stack"><legend>${i+1}. ${e(q.title)}</legend>${q.options.map((o,i)=>`<label><input type="radio" name="${e(q.id)}" value="${i}" required>${e(o)}</label>`).join('')}</fieldset>`).join('')}${btn('Проверить ответы|Жауаптарды тексеру')}</form><section id="quizResult" aria-live="polite"></section></section>`
}
document.addEventListener('change',ev=>{if(ev.target.form?.id!=='quizForm')return;const progress=$('#quizProgress');if(!progress)return;progress.value=ev.target.form.querySelectorAll('input:checked').length;$('#quizProgressText').textContent=l('Отвечено|Жауап берілді')+': '+progress.value+' / '+progress.max})
async function grade(f){let r=await post('quiz/grade',{mode:quizMode,lang,answers:Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,Number(v)]))});$('#quizResult').innerHTML=`<div class="card stack"><h2>${l('Результат|Нәтиже')} · ${r.score} / ${r.total}</h2>${r.results.map((v,i)=>`<div><strong class="${v.correct?'green':'danger'}">${i+1}. ${l(v.correct?'Верно|Дұрыс':'Ошибка|Қате')}</strong><p>${e(v.answer)} · ${e(v.explanation)}</p></div>`).join('')}${btn('Пройти ещё раз|Қайта өту','quizMode',quizMode,'alt')}</div>`;$('#quizResult').scrollIntoView({block:'start'})}
function helpPage(){main.innerHTML=`<section class="stack narrow"><h1>JolAuto · ${l('Помощь|Көмек')}</h1><div class="card stack"><div id="chatLog" class="chat-log" role="log"><p class="chat-message">${l('Здравствуйте! Задайте вопрос о каталоге или работе JolAuto.|Сәлеметсіз бе! Каталог немесе JolAuto жұмысы туралы сұрақ қойыңыз.')}</p></div><div class="row chat-topics">${['Каталог|Каталог','Оплата|Төлем','Документы|Құжаттар','Личный кабинет|Жеке кабинет','Роли|Рөлдер','Викторина|Викторина'].map(t=>btn(t,'chatTopic','','alt')).join('')}</div><form id="chatForm" class="stack">${input('Ваш вопрос|Сұрағыңыз','message','','text','required maxlength="500" autocomplete="off"')}${btn('Отправить|Жіберу')}</form><small>${l('Не отправляйте пароли или персональные данные. Ответы основаны на справке JolAuto.|Құпиясөзді немесе жеке деректерді жібермеңіз. Жауаптар JolAuto анықтамасына негізделеді.')}</small></div>${link('/quiz.html','Проверка знаний|Білімді тексеру','btn alt')}</section>`}
let chatBusy=false
async function sendChat(f){if(chatBusy)return;let message=f.elements.message.value.trim();if(!message)return;chatBusy=true;let log=$('#chatLog');log.insertAdjacentHTML('beforeend','<p class="chat-message from-user">'+e(message)+'</p>');f.reset();const pending=document.createElement('p');pending.className='chat-message sub';pending.textContent=l('Готовим ответ…|Жауап дайындалуда…');log.append(pending);log.scrollTop=log.scrollHeight;try{let r=await post('chat',{message,lang});log.insertAdjacentHTML('beforeend','<div class="chat-message stack">'+e(r.reply)+(r.link?link(r.link,'Открыть раздел|Бөлімді ашу'):'')+'</div>')}catch(err){log.insertAdjacentHTML('beforeend','<p class="danger">'+e(err.message)+'</p>')}finally{pending.remove();chatBusy=false;log.scrollTop=log.scrollHeight}}

start().catch(err=>{main.innerHTML=`<div class="card stack narrow"><h2>JolAuto</h2><p>${e(err.name==='TimeoutError'?l('Сервис не успел ответить. Повторите попытку.|Қызмет жауап бермеді. Қайталап көріңіз.'):err.message)}</p>${btn('Повторить|Қайталау','refresh')}</div>`})

