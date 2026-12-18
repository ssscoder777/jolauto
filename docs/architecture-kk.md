# JolAuto — Жоба құжаттамасы
## Мақсат және өзектілік
Алматыдағы көліктер каталогын, жалдау өтінімдерін және қызметкерлердің операцияларын бір веб-қосымшада біріктіру. Қолданушы сүзгі арқылы модельді табады, бағасын көреді, сынақ төлемі мен брондау жұмысын тексере алады. Қосымша сынақ режимінде, нақты төлем мен көлік беру орындалмайды.

## Архитектура
```mermaid
flowchart TD
  A["Браузер: HTML/CSS/JS"] -->|"Fetch / JSON"| B["Vercel / Express REST API"]
  B --> C["JWT cookie + рөл тексеру"]
  C --> D["Баға, бронь, CRUD"]
  C --> E["Тест, викторина, чат-бот"]
  D --> F[("Neon PostgreSQL")]
  E --> F
```
- HTML — семантикалық беттер, формалар; CSS — бейімделгіш интерфейс; JavaScript — DOM, оқиғалар, Fetch API.
- Fetch API AJAX сұрауларын асинхронды жібереді. jQuery міндетті емес: DOM және Fetch браузердің стандартты мүмкіндіктері.
- Node.js және Express.js REST API құрады. PostgreSQL тұрақты деректерді сақтайды. JWT HttpOnly cookie және серверлік рөл тексерулері қолданылады.
- Қайталама броньдарды тексеру транзакцияда, PostgreSQL advisory lock арқылы орындалады.

## Site Map
```mermaid
flowchart TD
  H["Басты бет"] --> C["Каталог"]
  H --> S["Көмек / чат-бот"]
  H --> Q["Тест / викторина"]
  H --> L["Кіру / тіркелу"]
  C --> V["Көлік карточкасы"]
  V --> O["Бронь рәсімдеу"]
  L --> R["Жалға алушы кабинеті"]
  L --> M["Менеджер панелі"]
  L --> A["Әкімші панелі"]
  R --> P["Броньдар / таңдаулы / құжаттар"]
  M --> K["Күнтізбе / тексеру / акт"]
  A --> U["Автопарк / тарифтер / пайдаланушылар"]
  K --> D["Басып шығарылатын акт"]
```
## ER-диаграмма
```mermaid
erDiagram
  USERS ||--o{ BOOKINGS : creates
  USERS ||--o{ USER_DOCUMENTS : owns
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ AUDIT_LOGS : acts
  USERS ||--o{ FAVORITES : saves
  VEHICLES ||--o{ FAVORITES : saved
  LOCATIONS ||--o{ VEHICLES : houses
  VEHICLES ||--o{ VEHICLE_TARIFFS : has
  VEHICLES ||--o{ VEHICLE_BLOCKS : blocks
  VEHICLES ||--o{ BOOKINGS : reserved
  LOCATIONS ||--o{ BOOKINGS : pickup_or_return
  BOOKINGS ||--o{ INSPECTIONS : records
  BOOKINGS ||--o{ PAYMENTS_LEDGER : contains
  BOOKINGS ||--o| REVIEWS : gets
  INSPECTIONS ||--o{ INSPECTION_DAMAGES : lists
  BOOKINGS ||--o{ FILES : attachments
  USERS {
    text id PK
    text email UK
    text role
    text doc_status
  }
  VEHICLES {
    text id PK
    text location_id FK
    text model
    int price_per_day
  }
  BOOKINGS {
    text id PK
    text user_id FK
    text vehicle_id FK
    timestamptz start_at
    timestamptz end_at
    text status
  }
  PAYMENTS_LEDGER {
    text id PK
    text booking_id FK
    int amount
    text kind
  }
```
Қосымша кестелер: catalog_options — қызметтер, app_settings — параметрлер, purge_queue — файлдарды тазарту. Толық схема: db/schema.sql (18 кесте).
## Рөлдер және сценарийлер
| Актер | Мақсат | Орта және әрекеттер | Нәтиже |
|---|---|---|---|
| Қонақ | Қосымшаны зерттеу | Браузер → басты бет → каталог → сүзгі → көлік карточкасы; көмек пен викторина | Қызметті түсінеді |
| Жалға алушы | Өтінімді басқару | Тіркелу → кіру → кабинет → сынақ рәсімдеу → өтінім күйі, таңдаулы, хабарландыру | Өтінім тарихы |
| Менеджер | Операцияларды басқару | Кіру → менеджер панелі → күнтізбе → құжат мәртебесі → тексеру → акт | Операция күйі тіркеледі |
| Әкімші | Деректер мен рұқсаттарды басқару | Кіру → әкімші панелі → автопарк CRUD → тариф → пайдаланушылар → аудит | Өзгерістер дерекқорда |
```mermaid
flowchart TD
  G["Қонақ"] --> GC["Каталог · тест · чат"]
  U["Жалға алушы"] --> UC["Жеке кабинет · өтінім"]
  M["Менеджер"] --> MC["Күнтізбе · акт · тексеру"]
  A["Әкімші"] --> AC["CRUD · рөлдер · аудит"]
  GC --> API["REST API"]
  UC --> API
  MC --> API
  AC --> API
```
Гость — авторизацияланбаған актер; қалған үш рөл users.role бағанында. Менеджер мен әкімші аккаунттары production дерекқорында әлі расталмаған.
## REST API және CRUD
| Әдіс | Бағыт | Мақсат |
|---|---|---|
| GET | /api/vehicles | Каталогты оқу |
| POST | /api/auth/register, /api/auth/login | Тіркелу, кіру |
| POST | /api/bookings/quote | Серверлік баға есебі |
| POST | /api/bookings | Сынақ өтінімі |
| GET / POST | /api/admin/vehicles | Автопаркті оқу / қосу |
| PATCH / DELETE | /api/admin/vehicles/:id | Өзгерту / жасыру (бронь тарихы сақталады) |
| GET | /api/quiz?mode=test | Тест сұрақтары |
| GET | /api/quiz?mode=quiz | Викторина |
| POST | /api/quiz/grade | Жауаптарды тексеру |
| POST | /api/chat | Сұраққа тақырып бойынша жауап |
Тест пен викторинада әрқайсысында 5 сұрақ бар. Жауап кілті серверде сақталады; клиент ықтимал жауаптарды ғана алады. Чат-бот сөздік ережелер арқылы тақырыпты анықтайды; каталогтағы модельдер санын PostgreSQL деректерінен есептейді. Белгісіз сұраққа нақтылау ұсынады.
## Тексеру
- node --test test/payment.test.js: сынақ төлемінің 4 тесті (растау, кері қайтару, соманың сәйкестігі).
- node --test test/guide.test.js: тест/викторина, жауап кілті, қате жауап пішімі, чат-бот.
- test/smoke.js: толық сценарийлер (200/403/409); жергілікті оқшауланған ортада іске қосу қажет. Production-да барлық рөл бойынша end-to-end тексеру әлі расталмаған.
- UI: 320/375 px каталог пен карточка тексерілді; мобильді навигация мен баға блогы түзетілді.
- Production сайт: https://jolauto.vercel.app/ ; health: /api/health.
## Көрсету реті
1. Каталог, модель іздеу, сұрыптау; телефон экраны.
2. Тестті және викторинаны орындау, нәтиже мен түсіндірме көрсету.
3. Көмек бетінде чат-боттан каталог және төлем туралы сұрау.
4. Сынақ төлем экраны мен HTTP тексерулерін көрсету.
5. ER, сайт картасы, рөлдер мен архитектураны түсіндіру. Менеджер/әкімші рөліне тек уәкілетті аккаунтпен кіру.
