# План розробки: «Кольорові поверхи» (ревізія 3)

> Вхідні дані: `01-business-analysis.md` (R0–R25, Q1–Q3), `_brief.md`, `docs/rules.md`.
> Кодова база — greenfield (лише `docs/`, `simino_manual.pdf`, `.gitignore`); `CLAUDE.md` проєкту немає, тож діють
> глобальні правила: код/ідентифікатори/коміти — англійською, UI — українською.
> Стек: vanilla HTML + CSS + JS (ES-модулі) у розробці — без кроку збірки, без runtime-залежностей, без CDN. Для продакшну — `npm run build` → `dist/` (Proposals 11–14). Тести — `node --test` (Node ≥18; локально 22.11), завжди проти `src/`, без збірки.
> Ревізія 2: усі 10 пропозицій вирішені користувачем (раунд 1) — кожна переписана як обрана альтернатива й позначена ✓.
> Ревізія 3: за побажанням користувача («розмістити гру на VPS на домені, потрібен dist для збірки готових файлів») додано нові пропозиції 11–14 (ще не затверджені). Пропозиції 1–10 не змінені.

## Proposals

### 1. ✓ Код — нативні ES-модулі (`<script type="module">`, `import`/`export`); гра запускається через будь-який статичний сервер (`npx serve .` або `python -m http.server 8000`), а не подвійним кліком по `index.html`.
**Why not класичні скрипти з реєстрацією в `globalThis.CF`?** Користувач обрав чисті імпорти; ціна — `file://` не працює в Chrome (CORS для модулів), тому інструкція запуску йде в `README.md` (BA Q3, `[hypothesis]` про спосіб запуску тепер закрито рішенням).
Рішення користувача: 1a.

### 2. ✓ Правило «дірки» (R5) — спрощене: хід на поверсі 1 нелегальний, якщо після нього з'являється зв'язна область вільних клітинок поверху 1 непарного розміру (зокрема ізольована одиночна клітинка). Перевірка ізольована в одній функції `isRegionFillable(region)` у `board.js`, щоб пізніше замінити її на точне покриття доміно без змін в інших модулях.
**Why not точна перевірка покриваності (паросочетання по шахівниці)?** Користувач свідомо обрав простіше правило з `docs/rules.md:43-44`. BA позначив його як слабше (`[inference]` R5): парні, але непокривні області (напр. Т-тетроміно) будуть дозволені — див. «Ризики».
Рішення користувача: 2a.

### 3. ✓ Порядок після викладання: спершу гравець, що ходив, добирає до розміру руки (R13), потім штраф наступному гравцю береться з резерву; нестачу гравець, що ходив, доплачує зі своєї руки на власний вибір (BA Q2, R15–R16).
**Why not «спершу штраф, потім добір»?** Користувач обрав звичний ритм ходу; наслідок — при майже порожньому резерві штраф частіше йде з руки того, хто ходив (`[inference]` R15 — порядок у PDF не визначений).
Рішення користувача: 3a.

### 4. ✓ Тандем: гравець, що виходить, отримує суму тайлів у руках **усіх** ще активних гравців, включно з власним партнером; раунд закінчується, щойно обидва партнери однієї команди без тайлів; бали команди = сума балів партнерів (BA Q1, R18, R20).
**Why not рахувати лише суперників?** Користувач обрав буквальне перенесення класичного правила R18 (`[inference]` R20 у BA рекомендував інакше); правило ізольоване в `scoreOnExit()`.
Рішення користувача: 4a.

### 5. ✓ На стартовому екрані — плаский список із 6 варіантів, як у брифі: Класика, Тандем, Пасьянс, З білими, З чорними, З білими й чорними. Колірні варіанти — це протистояння за схемою Класики (1 людина проти 1–3 ШІ) з відповідним колірним правилом; Тандем і Пасьянс грають зі звичайним колірним правилом.
**Why not дві незалежні осі «режим × колірне правило»?** Користувач обрав простіший екран і менше комбінацій для тестування; рушій усе одно зберігає `mode` і `colourRule` окремо (мапінг у `variants.js`), тож розширення до осей — локальна зміна UI (`[inference]` про конфлікт `_brief.md` vs `docs/rules.md:117`).
Рішення користувача: 5a.

### 6. ✓ «Складний» ШІ — зважена сума ознак позиції без симуляції ходів суперників: штраф, нанесений наступному гравцю, поверх, кількість скинутих тайлів, збереження дублів, відповідність кольорів решти руки відкритим стикам/краям, ризик відкрити вигідний стик; ваги — константи в `features.js`.
**Why not відбір кандидатів + симуляція мобільності?** Користувач обрав найшвидший і найпростіший для тестування варіант; ризик — «Складний» слабко відрізнятиметься від «Середнього» (`[inference]` R24), див. «Ризики».
Рішення користувача: 6b.

### 7. ✓ Два дублі за хід (R7a) — один атомарний хід `place` з двома розміщеннями: обидва тайли — дублі, обидва на поверхах ≥2, обидва стоять на стиках, що існували **до** ходу (перевірка по дошці до ходу), їхні клітинки не перетинаються; штраф — сума за обидва.
**Why not окрема фаза «другий дубль» з перевіркою по дошці після першого?** Користувач обрав простішу перевірку; наслідок — заборонено приклад PDF «один на 2-й, один на 3-й», коли 3-й спирається на щойно викладений дубль (`[inference]` R7a). Якщо стик 2-го поверху вже існував до ходу, дубль на 3-й поверх дозволений.
Рішення користувача: 7a.

### 8. ✓ Рівності: при блокуванні гравці з однаковою кількістю тайлів впорядковуються за порядком ходу (раніше від першого гравця раунду — вище) і отримують бали як за строгим рангом (суму тайлів гравців, що стоять нижче); у матчі рівна найбільша сума — спільна перемога; перший хід раунду 1 — жереб за сідом, далі переходить по колу (R19, R22).
**Why not однакові бали рівним гравцям?** Користувач обрав детерміноване впорядкування (PDF рівностей не визначає, `[inference]` R19). Частини про нічию в матчі та першого гравця альтернатива 8b не змінювала — залишені як були.
Рішення користувача: 8b.

### 9. ✓ Автозбереження матчу в `localStorage` після кожного застосованого ходу (і налаштувань стартового екрана); при відкритті — пропозиція «Продовжити матч». Збережений JSON має версію (`v: 1`) і проходить повну валідацію; невалідний/застарілий запис видаляється і гра стартує з нуля.
**Why not зберігати лише налаштування?** Користувач обрав зручність на телефоні (перезавантаження вкладки не губить матч); ціна — серіалізація стану RNG, валідатор і тести формату.
Рішення користувача: 9a.

### 10. ✓ Поле рендериться в `<canvas>` з масштабуванням під `devicePixelRatio`, власним hit-testing по pointer-подіях (торкання/миша) і перемальовуванням при `resize`/повороті; рука, кнопки й список доступних місць — звичайні DOM-контроли поза canvas (доступність з клавіатури та скрінрідера).
**Why not DOM-сітка (CSS Grid)?** Користувач обрав canvas заради плавнішої графіки поверхів; ціна — ручні hit-test, DPR-масштаб і дубль-інтерфейс для доступності (див. «Ризики»).
Рішення користувача: 10a.

### 11. `npm run build` запускає `scripts/build.mjs`, який через **esbuild** (єдина devDependency, точна версія закріплена в `package-lock.json`) збирає `src/ui/main.js` в один мініфікований IIFE-файл `dist/assets/app-[hash].js`, а `styles/main.css` — у `dist/assets/styles-[hash].css`, і переписує `index.html` на ці хешовані імена. Через те що бандл — звичайний (не модульний) `<script defer>`, `dist/index.html` відкривається і з `file://`. У розробці нічого не змінюється: `npx serve .` поверх `src/`, `node --test` — проти `src/`.
**Why not скрипт копіювання без залежностей?** Копія ES-модулів не дає хешів для вкладених `import` (кешування `app.js?v=…` оновить лише вхідний файл, а решта модулів лишиться старими у браузері), не мініфікує і не прибирає вимогу локального сервера; писати власний бандлер — більше коду й ризику, ніж одна перевірена devDependency, яка не потрапляє в рантайм.
Alternatives:
- 11a — Node-скрипт без залежностей: копіює `index.html`, `styles/`, `src/` у `dist/` як є; кеш-бастинг лише через `?v={hash вмісту}` у `index.html`, вкладені модулі — коротким `Cache-Control` замість `immutable`: нуль залежностей, але ~25 HTTP-запитів, без мініфікації, `file://` не працює.
- 11b — Vite як devDependency (`vite build`): хеші, мініфікація, dev-сервер з HMR із коробки; ціна — важча залежність і конфіг, власний dev-сервер замість `npx serve .`, а `file://` все одно не працює (ES-модульний вихід).

### 12. `dist/` містить лише те, що віддає вебсервер: `index.html`, `assets/app-[hash].js`, `assets/styles-[hash].css`, `favicon.svg` (без sourcemap). Ніколи не потрапляють: `tests/`, `docs/`, `simino_manual.pdf`, `scripts/`, `package*.json`, `node_modules/`, `.claude/`, `README.md`. Збірка спершу видаляє старий `dist/`, а наприкінці перевіряє результат (усі `src`/`href` з `dist/index.html` існують; у `dist/` немає `.md`, `.pdf`, `.test.js`, `.map`) і падає з ненульовим кодом при порушенні.
**Why not додати зовнішні sourcemap (`.map`) у dist?** Вони роздають несмінімізований вихідний код усім відвідувачам і нічого не дають гравцям; для налагодження продакшну достатньо локального `npm run build -- --sourcemap` (прапорець пише мапи лише за явним запитом).
Alternatives:
- 12a — додавати `assets/*.map` у кожну збірку: зручне налагодження на сервері, але відкритий вихідний код і зайві файли.
- 12b — плюс `apple-touch-icon.png` 180×180 і `robots.txt`: краща іконка на iOS при «На початковий екран», але PNG треба згенерувати й зберігати як бінарний файл; `robots.txt` без потреби (сайт без приватних сторінок).

### 13. Розгортання на VPS — лише документація, без автоматизації: `docs/deploy.md` (покроково: `npm ci && npm run build` локально → `rsync` вмісту `dist/` у `/var/www/colour-floors/` → nginx → `certbot --nginx -d {домен} --redirect`) і приклад `docs/deploy/nginx.conf.example`: `root` на `dist`, `gzip` для `text/css application/javascript image/svg+xml`, `charset utf-8`, `Cache-Control: public, max-age=31536000, immutable` для `/assets/`, `no-cache` для `index.html`, 1 день для `favicon.svg`, заголовки `Content-Security-Policy: default-src 'self'` (+ `img-src 'self' data:`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`; HSTS — закоментований рядок, вмикати після перевірки HTTPS. У `README.md` — короткий розділ «Збірка і розгортання» з посиланням.
**Why not скрипт `npm run deploy` (rsync за змінною `DEPLOY_TARGET`)?** Хост, користувач і шлях на VPS ще невідомі, а автоматичне `rsync --delete` на неправильний шлях — руйнівна помилка; три ручні команди з документації легко перетворити на скрипт пізніше. На VPS Node не потрібен — туди їде лише готовий `dist/`.
Alternatives:
- 13a — додати `scripts/deploy.sh` / `npm run deploy` з rsync за змінною середовища: один крок на публікацію, але ризик `--delete` і SSH-налаштування в репозиторії.
- 13b — Caddy замість nginx у документації: автоматичний HTTPS без certbot і коротший конфіг; nginx поширеніший на типових VPS.
- 13c — GitHub Actions: збірка і деплой по SSH при пуші в `main`: повністю автоматично, але потребує секретів SSH у репозиторії та CI, якого зараз немає.

### 14. PWA/офлайн у цю ітерацію **не** додаємо: лише `favicon.svg` і `<meta name="theme-color">`; без `manifest.webmanifest` і без service worker.
**Why not маніфест + service worker (повний офлайн і встановлення на телефон)?** Service worker — найчастіше джерело «застряглої старої версії» після деплою (потрібні версіонування кешу, оновлення і тести); гра і так легка й кешується `immutable`-заголовками; хешовані імена з Proposal 11 дозволяють додати precache пізніше як локальну зміну `scripts/build.mjs`.
Alternatives:
- 14a — лише `manifest.webmanifest` (назва, `display: standalone`, `theme_color`, SVG-іконка): «На початковий екран» відкриває гру без рамки браузера; офлайну немає, на iOS без PNG-іконки вигляд гірший.
- 14b — маніфест + service worker, який генерує збірка (precache списку хешованих файлів, cache-first, версія = хеш збірки, підказка «Доступна нова версія»): гра працює без мережі; ціна — додатковий модуль, логіка оновлення, ручне тестування оновлень, працює лише з HTTPS (є після certbot).

## Огляд архітектури

Три шари, залежності лише вниз:

```
ui/*  ──►  ai/*  ──►  core/*        (core не знає про ai і ui; ai не знає про ui)
```

- `core` — чистий детермінований рушій правил (без DOM, без `Math.random`, без часу, без `localStorage`). Усі випадковості — через сідований RNG, стан якого серіалізується.
- `ai` — функції вибору ходу, що бачать лише `PlayerView` (R23).
- `ui` — рендер (canvas + DOM), ввід, темп ходів ШІ, збереження; отримує стан тільки через `getPlayerView(state, 'human')` і надсилає лише `Move`.

### Модулі та запуск (Proposal 1)

- Кожен `src/**/*.js` — ES-модуль з іменованими `export`; імпорти — відносні шляхи з розширенням `.js` (вимога браузера).
- `index.html` підключає один вхід: `<script type="module" src="src/ui/main.js"></script>`, обгорнутий маркерами `<!-- build:js -->…<!-- /build:js -->`; `<link rel="stylesheet" href="styles/main.css">` — маркерами `<!-- build:css -->…<!-- /build:css -->`. Жодних inline-скриптів і `style="…"` в HTML (сумісність із CSP з Proposal 13).
- `package.json`: `"private": true`, `"type": "module"`, `"engines": { "node": ">=18" }`, `"scripts": { "test": "node --test", "start": "npx serve .", "build": "node scripts/build.mjs", "preview": "npx serve dist" }`, `devDependencies: { "esbuild": "<точна версія на момент реалізації>" }` (встановлення `npm i -D -E esbuild`), runtime-залежностей нуль. `node --test` (Node 22) сам знаходить `tests/**/*.test.js` і не торкається `dist/`/`scripts/` (у них немає `*.test.js`); тестам esbuild не потрібен.
- `README.md` — як запустити: `npx serve .` → `http://localhost:3000` або `python -m http.server 8000` → `http://localhost:8000`; попередження, що подвійний клік по вихідному `index.html` не працює (а по `dist/index.html` — працює); як запустити тести; розділ «Збірка і розгортання» (`npm ci`, `npm run build`, `npm run preview`, посилання на `docs/deploy.md`).

### Збірка (Proposals 11–12)

`scripts/build.mjs` (Node ESM: `esbuild`, `node:fs/promises`, `node:path`; хеші імен файлів дає esbuild):
1. `fs.rm('dist', { recursive: true, force: true })`.
2. `esbuild.build({ entryPoints: { app: 'src/ui/main.js', styles: 'styles/main.css' }, bundle: true, format: 'iife', minify: true, target: ['chrome98','firefox94','safari15.4','edge98'], outdir: 'dist/assets', entryNames: '[name]-[hash]', metafile: true, sourcemap: argv.includes('--sourcemap'), legalComments: 'none', charset: 'utf8', logLevel: 'info' })` — ціль обрана за мінімумом для `structuredClone`.
3. З `metafile.outputs` знайти фактичні імена `app-*.js` і `styles-*.css`; у копії `index.html` замінити вміст між маркерами на `<script defer src="assets/app-HASH.js"></script>` і `<link rel="stylesheet" href="assets/styles-HASH.css">`; відсутній маркер → помилка збірки.
4. Скопіювати статичні файли зі списку `STATIC_FILES = ['favicon.svg']` у корінь `dist/`.
5. Перевірка результату: кожен `src`/`href` у `dist/index.html` (крім абсолютних URL) існує в `dist/`; у дереві `dist/` немає файлів з розширеннями `.md`, `.pdf`, `.test.js` і (без `--sourcemap`) `.map`; вивести список файлів із розмірами. Будь-яке порушення → `process.exitCode = 1`.

Повідомлення-заглушка «Запустіть гру через локальний сервер» (видиме, доки модуль не ініціалізувався, Proposal 1) у зібраній версії ховається так само — `main.js` прибирає її при старті незалежно від способу підключення.

## Files to create

### Корінь
- `index.html` — єдина сторінка: `<meta viewport>`, `lang="uk"`, `theme-color`, контейнери екранів (старт, гра, результати, правила), `<canvas id="board">` з `role="img"` і `aria-describedby` на текстовий опис, DOM-панелі (рука, гравці, кнопки, список місць, журнал з `aria-live="polite"`), один модульний скрипт.
- `package.json` — див. вище.
- `package-lock.json` — генерується `npm i -D -E esbuild`, комітиться (відтворювана збірка через `npm ci`).
- `README.md` — запуск локально, тести, збірка і розгортання, короткий опис гри (без назви/бренду оригіналу).
- `favicon.svg` — оригінальна іконка (стос кольорових плиток), підключена в `index.html` (`<link rel="icon" href="favicon.svg" type="image/svg+xml">`), копіюється в `dist/`.
- `scripts/build.mjs` — збірка `dist/` (див. «Збірка»).
- `docs/deploy.md` — інструкція розгортання на VPS (Proposal 13): вимоги (nginx, certbot, домен з A-записом на VPS), локальна збірка, завантаження у `/var/www/colour-floors/` у два кроки (`rsync -av --exclude index.html dist/ …`, потім `rsync -av --delete dist/ …` — нові `assets/` з'являються раніше за `index.html`, що на них посилається), підключення конфігу, `nginx -t && systemctl reload nginx`, `certbot --nginx -d {домен} --redirect`, перевірка заголовків (`curl -I`), оновлення версії (повторити збірку + rsync; `index.html` з `no-cache` підтягує нові хеші), відкат (зберегти попередню `dist/` як архів).
- `docs/deploy/nginx.conf.example` — `server { listen 80; server_name example.com; root /var/www/colour-floors; index index.html; charset utf-8; gzip on; gzip_types text/css application/javascript image/svg+xml; location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; try_files $uri =404; } location = /index.html { add_header Cache-Control "no-cache"; } location = /favicon.svg { add_header Cache-Control "public, max-age=86400"; } location / { try_files $uri $uri/ =404; } }` + спільні заголовки безпеки (CSP, `nosniff`, `Referrer-Policy`), HSTS закоментовано; примітка, що `add_header` у `location` перекриває серверні — заголовки безпеки повторюються через `include` сніпета.
- `styles/main.css` — токени (кольори 8 тайлів, відступи), mobile-first портрет від 360 px, десктоп — центрована колонка ≤ 560 px; `prefers-reduced-motion`; `env(safe-area-inset-*)`; цілі торкання DOM-контролів ≥ 44 px.

### `src/core/` (рушій правил)
- `rng.js` — `createRng(seedOrState)` (mulberry32), `next()`, `int(n)`, `shuffle(arr)`, `getState()` → число; відновлення з числа (для автозбереження і детермінованих тестів).
- `tiles.js` — `COLOURS` (8, фіксований порядок), `createTileSet()` → 36 тайлів `{id, a, b, isDouble}`, `tileById(id)`.
- `variants.js` — `VARIANTS = ['classic','tandem','solitaire','whites','blacks','both']`; `resolveVariant(variant) → { mode, colourRule }` (колірні → `mode: 'classic'`), `handSize(variant)` (R12: 5 / 5 / 5 / 4 / 4 / 0), `usesAiCount(variant)` (Proposal 5).
- `board.js` — геометрія: `SIZE = 6`, `createBoard()`, `heightAt`, `topAt(board, r, c)` → `{tileId, colour, layer}`, `neighbours`, `isCorner`, `applyPlacement(board, placement)` (нова дошка), `freeRegionsLayer1(board)`, **`isRegionFillable(region)`** — єдине місце правила «дірки»: `region.length % 2 === 0` (Proposal 2), `createsHole(board, placement)`.
- `colourRules.js` — `COLOUR_RULES = ['none','whites','blacks','both']`; `canCover(rule, halfColours, underColours, isDouble)` — повна логіка R8–R11 включно з «білий-білий лише дублі», «чорний дубль лише на однакові», «чорно-білий не на білий-білий», «не більше одного типу підстановки на тайл».
- `moves.js` — генерація легальних ходів: `firstLayerPlacements(ctx, tile)` (кути R1–R2, «в стик» R3, закриття кутів R4, «дірка» R5 через `createsHole`), `upperPlacements(ctx, tile)` (стик двох різних тайлів R7, `canCover`), `doublePairs(ctx)` (Proposal 7: пари дублів на поверхах ≥2 по дошці до ходу, клітинки не перетинаються, різні тайли), `legalMoves(ctx)` для фаз `play` / `givePenalty`, `placementsForTile`, `secondDoubleOptions(ctx, firstPlacement)`, `explainIllegal(ctx, placement)` → `'hole'|'tileOnTile'|'cornersClosed'|'colourMismatch'|'notAdjacent'|'notJunction'|null`. `ctx` — зріз `{board, cornersOpen, colourRule, hand, phase}`, тож працює і з повним станом, і з `PlayerView`.
- `round.js` — автомат стану раунду: `startRound(match)`, `applyMove(state, move)` → `{state, events}` (кидає `IllegalMoveError` з `reason`); послідовність після `place`: викладання → **добір до розміру руки** (R13, крім `both`) → **штраф з резерву, нестача — фаза `givePenalty`** (Proposal 3) → перевірка виходу (R17) → перехід ходу (`nextActor`, Тандем R20) → добір 1 на початку ходу (`both`, R11) → блокування (R6, R19). Функції правил ізольовані: `penaltyFor(placements)`, `scoreOnExit(state, playerId)` (Proposal 4), `scoreBlocked(state)` (Proposal 8), `scoreSolitaire(state)` (R21).
- `match.js` — `createMatch(config)`, `startNextRound(match)`, `recordRound(match, roundResult)`, `getMatchResult(match)` (R22, спільна перемога), побудова гравців/команд за варіантом, ротація першого гравця.
- `view.js` — `getPlayerView(state, playerId)` (без чужих рук і порядку резерву; `unseenTiles`).
- `save.js` — `SAVE_VERSION = 1`, `serializeGame({match, state}) → string`, `parseSave(json) → { ok: true, match, state } | { ok: false, reason }`. Валідація: `v === SAVE_VERSION`; відомий `variant`/`difficulty`/`phase`; розміри дошки 6×6 і поверхи послідовні (клітинка поверху L має опору на L−1); кожен із 36 id рівно один раз серед дошки ∪ рук ∪ резерву; кількості рук і лічильники узгоджені; `rngState` — ціле 32-біт; `currentPlayerId` існує й активний. Будь-який виняток під час парсингу → `{ ok: false }` (Proposal 9).

### `src/ai/`
- `features.js` — ознаки ходу без симуляції суперників: `penaltyDealt`, `layer`, `tilesShed`, `doublesKept`, `handColourFit` (скільки половин решти руки збігаються з відкритими краями/стиками після ходу), `junctionsOpenedForNext` (нові стики, які можна накрити кольорами з `unseenTiles` — лише підрахунок, без перебору ходів), стан резерву; `WEIGHTS` — константи (Proposal 6).
- `ai.js` — `chooseMove(view, difficulty, rng)`, `choosePenaltyTiles(view, count, difficulty, rng)`; рівні: `easy` — рівномірно випадковий легальний хід; `medium` — жадібний (штраф ↑, кількість тайлів ↑, поверх ↑, тай-брейк — rng); `hard` — максимум `Σ WEIGHTS·features`, тай-брейк — rng. Пари дублів (Proposal 7) — звичайні кандидати з `legalMoves`.

### `src/ui/`
- `strings.js` — усі українські рядки (назви 6 варіантів, кнопок, повідомлень, короткі правила власними словами, тексти доступності).
- `palette.js` — кольори 8 тайлів, українські назви кольорів, функції малювання унікального гліфа кожного кольору на canvas (`Path2D`) — розрізнення не лише за кольором.
- `boardCanvas.js` — рендер поля в canvas: `createBoardCanvas(canvasEl)` → `{ render(view, uiState), cellAt(clientX, clientY) → Cell|null, resize() }`. DPR-масштаб (`canvas.width = cssW·dpr`, `ctx.setTransform(dpr,…)`), розмір клітинки від ширини контейнера (≥ 52 CSS px на 360 px), поверхи — зсув + тінь + бейдж номера поверху, підсвічування доступних місць, попередній перегляд вибраного розміщення, межі тайлів. Hit-test: `getBoundingClientRect` → (row, col); pointer-події з `touch-action: none` на canvas; `ResizeObserver` + `matchMedia('(resolution…)')` для зміни DPR/повороту.
- `render.js` — DOM-частини (лише `textContent`/`createElement`, без `innerHTML` з даних): рука (кожен тайл — `<button>` з `aria-label` «синій — білий»), панель гравців, резерв, журнал подій, **список доступних місць** для вибраного тайла (кнопки «Поверх 2, ряд 3, стовпці 4–5») — повноцінна альтернатива торканню canvas, текстовий опис поля для `aria-describedby`.
- `setup.js` — стартовий екран: 6 варіантів (радіогрупа), кількість ШІ (для Класики й колірних варіантів), складність, тривалість (приховано для Пасьянсу); відновлення налаштувань через `storage.js`.
- `storage.js` — обгортка `localStorage` з `try/catch` (приватний режим/квоти): ключі `colour-floors:settings`, `colour-floors:save`; `saveGame`, `loadGame` (через `parseSave`, при `ok:false` — видаляє ключ), `clearGame` (кінець матчу / «Нова гра»).
- `game.js` — контролер партії: цикл «хід людини / хід ШІ»; вибір тайла → «Повернути» (орієнтації) → підсвічування → торкання клітинки на canvas або кнопки в списку → попередній перегляд → «Покласти»; якщо перший вибраний — дубль на поверсі ≥2 і є `secondDoubleOptions` — кнопка «Додати другий дубль» (Proposal 7), потім «Покласти обидва»; діалог вибору тайлів для штрафу; «Немає ходів — пропуск»; блокування вводу під час ходів ШІ; затримка ходу ШІ ~700 мс (коротке підсвічування при reduced-motion); «Прискорити», коли людина вибула; `storage.saveGame` після кожного `applyMove`.
- `screens.js` — перемикання екранів, результати раунду/матчу, екран правил, діалог «Продовжити матч / Нова гра».
- `main.js` — точка входу: ініціалізація, спроба відновлення збереження, `resize`/орієнтація.

### `tests/` (`node --test`, лише `node:test` + `node:assert/strict`, ESM)
- `helpers.js` — конструктори дошок зі «схеми» (рядки), фабрики стану, фіксовані сіди.
- `tiles.test.js` — 36 унікальних, 8 дублів, кожна пара кольорів рівно раз.
- `variants.test.js` — мапінг 6 варіантів у `{mode, colourRule}`, розміри рук.
- `board.test.js` — `isRegionFillable`: одиночна клітинка ✗, область з 3 ✗, 2×2 ✓, **Т-тетроміно ✓ (задокументоване обмеження рішення 2a)**; `createsHole` за сценарієм PDF Мал.7б.
- `first-layer.test.js` — 16 положень на порожньому полі; другий кут за R2 (вкл. дубль); закриття кутів R4; «в стик» лише за кольором і по стороні; кутова клітинка через «в стик» після закриття.
- `upper-layers.test.js` — стик двох різних тайлів, заборона «тайл на тайл», вирівнювання висот, поверх 3, два кандидати на одне півмісце.
- `double-doubles.test.js` — пара дублів на поверх 2 (штраф 2), 3+3 (штраф 4), 2+3 по наявних стиках (штраф 3); другий дубль на стику, створеному першим — ✗; перетин клітинок — ✗; різнокольоровий у парі — ✗; пара на поверсі 1 — ✗.
- `colour-rules.test.js` — таблиця кейсів Мал.10–15 для всіх 4 правил, зокрема синьо-чорний на синьо-білий (`both`) = заборона.
- `turn-flow.test.js` — добір до розміру руки **до** штрафу; штраф з резерву після добору; нестача → `givePenalty` з руки того, хто ходив (вже після добору); вихід лише при порожньому резерві; отримувач вибув → наступний активний; `both`: добір 1 на початку ходу, без добору після.
- `scoring.test.js` — бали при виході, останній = 0, блокування з рівностями за порядком ходу, 2 гравці.
- `tandem.test.js` — розсадка, партнер ходить двічі, бали за тайли всіх активних включно з партнером, кінець раунду при виході обох партнерів, командні бали.
- `solitaire.test.js` — формула (приклад BA: 3·1 + 1·2 − 4 = 1), +5 за 36, без штрафів.
- `match.test.js` — 7 раундів, до 17 (двоє перетнули, нічия → спільна перемога), ротація першого гравця.
- `view.test.js` — `PlayerView` не містить чужих рук і порядку резерву.
- `save.test.js` — round-trip `serializeGame`/`parseSave` дає ідентичний стан і продовжує ту саму послідовність RNG; відмова при: іншій версії, зламаному JSON, дубльованому/відсутньому id тайла, невідомій фазі, «висячому» тайлі на поверсі 2, неіснуючому `currentPlayerId`.
- `ai.test.js` — усі рівні повертають лише легальні ходи (fuzz із сідами по всіх 6 варіантах), `medium` обирає хід зі штрафом, детермінованість за сідом, «Складний vs Легкий» (N=30 матчів, ≥ 60% перемог), `choosePenaltyTiles` повертає тайли з власної руки, час ходу `hard` < 50 мс на типовій позиції.

## Files to modify

- `.gitignore` — додати рядок `dist/` (зараз містить `node_modules/`, `.DS_Store`): зібрані файли не комітяться, джерело правди — `src/`. Інших існуючих файлів код не торкається.

## Порядок реалізації та залежності

1. `package.json`, `README.md` (каркас), `src/core/rng.js`, `tiles.js`, `variants.js` + тести.
2. `board.js` (геометрія, висоти, `isRegionFillable`, `createsHole`) + `board.test.js`.
3. `colourRules.js` + `colour-rules.test.js` (паралельно з 2).
4. `moves.js` + `first-layer.test.js`, `upper-layers.test.js`, `double-doubles.test.js` (залежить від 2, 3).
5. `round.js` + `turn-flow.test.js`, `scoring.test.js`, `tandem.test.js`, `solitaire.test.js` (залежить від 4).
6. `match.js`, `view.js` + `match.test.js`, `view.test.js`.
7. `save.js` + `save.test.js` (залежить від 5–6 — формат стану має бути стабільним).
8. `src/ai/features.js`, `ai.js` + `ai.test.js`; headless-симуляція повних партій ШІ проти ШІ як інтеграційний тест рушія (включно з round-trip збереження посеред партії).
9. UI: `strings.js`, `palette.js`, `styles/main.css` (візуальний напрям — skill `frontend-design`), `boardCanvas.js`, `render.js`, `storage.js`, `setup.js`, `game.js`, `screens.js`, `main.js`, `index.html`.
10. Ручна перевірка в браузері через `npx serve .` / `python -m http.server` (портрет 360×740 з DPR 2–3, десктоп, клавіатурна навігація без canvas), `node --check` на всіх файлах, `node --test`.
11. Збірка (залежить від 9): `.gitignore` (`dist/`), `npm i -D -E esbuild`, `scripts/build.mjs`, `favicon.svg`, маркери в `index.html`; `npm run build` → перевірити вихідну самоперевірку, `npm run preview` і відкриття `dist/index.html` подвійним кліком (рендер, хід, автозбереження).
12. Документація розгортання: `docs/deploy.md`, `docs/deploy/nginx.conf.example`, розділ у `README.md`.

## Contract for frontend

Усе — іменовані експорти ES-модулів (`import { applyMove } from './core/round.js'`). Стан — JSON-сумісні об'єкти;
функції рушія **не мутують** вхідний стан (повертають новий; копіювання через `structuredClone`).

### Типи

```ts
type Colour = 'white'|'yellow'|'orange'|'red'|'purple'|'blue'|'green'|'black';
type Tile = { id: number; a: Colour; b: Colour; isDouble: boolean };          // 0..35
type Cell = [row: number, col: number];                                        // 0..5
type Placement = { tileId: number; layer: number; cells: [Cell, Cell]; colours: [Colour, Colour] }; // colours[i] лежить на cells[i]
type Variant = 'classic'|'tandem'|'solitaire'|'whites'|'blacks'|'both';
type Mode = 'classic'|'tandem'|'solitaire';                                    // похідне від Variant
type ColourRule = 'none'|'whites'|'blacks'|'both';                            // похідне від Variant
type Difficulty = 'easy'|'medium'|'hard';
type MatchConfig = { variant: Variant; aiCount: 1|2|3; difficulty: Difficulty;
                     matchLength: 'rounds7'|'points17'; seed: number };       // aiCount ігнорується для tandem/solitaire
type Move =
  | { type: 'place'; placements: [Placement] | [Placement, Placement] }      // 2 — лише пара дублів на поверхах ≥2
  | { type: 'pass' }                                                         // лише якщо немає жодного 'place'
  | { type: 'givePenalty'; tileIds: number[] };                              // лише у фазі 'givePenalty', рівно pendingPenalty.fromHand тайлів
type Phase = 'play'|'givePenalty'|'roundOver';
type BoardCell = { tileId: number; colour: Colour } | null;
type Board = BoardCell[][][];               // board[layer-1][row][col]; поверхи додаються динамічно
type PlayerPublic = { id: string; name: string; kind: 'human'|'ai'; difficulty?: Difficulty; teamId?: 'A'|'B';
                      handCount: number; isOut: boolean; finishOrder: number|null; roundScore: number; matchScore: number };
type PlayerView = {
  config: MatchConfig; mode: Mode; colourRule: ColourRule; roundNumber: number; phase: Phase;
  board: Board; cornersOpen: boolean;
  currentPlayerId: string;                  // хто зараз діє (у Тандемі — фактичний виконавець)
  me: { id: string; hand: Tile[] };
  players: PlayerPublic[]; reserveCount: number;
  pendingPenalty: { fromId: string; toId: string; fromHand: number } | null;
  lastMove: { playerId: string; placements: Placement[] } | null;   // для підсвічування
  unseenTiles: Tile[];                      // 36 − дошка − моя рука
};
type GameEvent =
  | { type: 'turnStarted'; playerId: string }
  | { type: 'drew'; playerId: string; count: number; reason: 'refill'|'turnStart' }
  | { type: 'placed'; playerId: string; placements: Placement[]; penaltyDue: number }
  | { type: 'penalty'; fromId: string; toId: string; fromReserve: number; fromHand: number }
  | { type: 'passed'; playerId: string }
  | { type: 'playerOut'; playerId: string; points: number }
  | { type: 'roundOver'; result: RoundResult };
type RoundResult = { reason: 'finished'|'blocked'|'solitaireEnd';
                     scores: Record<string, number>;
                     teamScores?: Record<'A'|'B', number>;
                     finishOrder: string[]; solitaireBreakdown?: { byLayer: number[]; unplaced: number; bonus: number } };
type MatchResult = { finished: boolean; totals: Record<string, number>; winners: string[] }; // ключі — id гравців або команд
type SaveResult = { ok: true; match: Match; state: RoundState } | { ok: false; reason: string };
```

### Функції

- `core/variants.js`: `VARIANTS`, `resolveVariant(v) → {mode, colourRule}`, `handSize(v) → number`, `usesAiCount(v) → boolean`.
- `core/match.js`: `createMatch(config) → Match` (гравці `'human'`, `'ai1'..'ai3'`, команди, `rngState`); `startNextRound(match) → { match, state, events }`; `recordRound(match, result) → match`; `getMatchResult(match) → MatchResult`.
- `core/round.js`: `applyMove(state, move) → { state, events }` — кидає `IllegalMoveError { reason }`; після кожного рішення сам виконує добір → штраф → вихід → перехід ходу → добір на початку ходу (`both`) → блокування і повертає стан у наступній фазі, що потребує рішення.
- `core/view.js`: `getPlayerView(state, playerId) → PlayerView`.
- `core/moves.js`: `legalMoves(view) → Move[]` (включно з парами дублів; порожній `place` ⇒ лише `pass`); `placementsForTile(view, tileId) → Placement[]`; `secondDoubleOptions(view, first: Placement) → Placement[]`; `explainIllegal(view, placement) → reason|null`.
- `core/save.js`: `SAVE_VERSION`, `serializeGame({match, state}) → string`, `parseSave(json) → SaveResult`.
- `core/tiles.js`: `COLOURS`, `tileById(id)`; `core/rng.js`: `createRng(seedOrState)`.
- `ai/ai.js`: `chooseMove(view, difficulty, rng) → Move` (завжди елемент `legalMoves(view)` або `pass`); `choosePenaltyTiles(view, count, difficulty, rng) → number[]` (id з `view.me.hand`).
- `ui/boardCanvas.js`: `createBoardCanvas(el) → { render(view, uiState), cellAt(x, y) → Cell|null, resize() }`, де `uiState = { highlights: Placement[]; preview: Placement[] | null }`.
- `ui/storage.js`: `loadSettings()`, `saveSettings(s)`, `loadGame() → SaveResult`, `saveGame(match, state)`, `clearGame()`.

### Протокол UI

1. Старт: `storage.loadGame()`; при `ok` — запит «Продовжити матч?»; інакше `createMatch` → `startNextRound` → цикл.
2. Цикл: `view = getPlayerView(state, state.currentPlayerId)`; якщо діє ШІ — затримка, `chooseMove`/`choosePenaltyTiles`, `applyMove`; якщо людина — увімкнути ввід за фазою. Після кожного `applyMove` — `storage.saveGame`. Події з `events` анімуються послідовно (черга), ввід заблоковано до кінця черги.
3. `phase === 'roundOver'` → `recordRound` → екран результатів → `getMatchResult`; якщо матч не завершено — `startNextRound`; якщо завершено — `storage.clearGame()`.
4. Рендер для людини — завжди з `getPlayerView(state, 'human')` (ніколи не з повного стану). Збереження містить повний стан (з руками ШІ) — це локальні дані користувача, не секрет.
5. Торкання canvas: `cellAt` → серед `highlights` вибрати розміщення, у якого `cells[0]` (верхня/ліва клітинка) = торкнута клітинка; якщо таких кілька (різні поверхи неможливі — поверх визначається висотою), береться єдине; інакше показати підказку `explainIllegal`.

### Контракт збірки (Proposals 11–12)

- UI-код не покладається на `import.meta`, динамічний `import()`, top-level `await` чи шляхи до файлів під час виконання — у бандлі IIFE їх немає. Єдина точка входу — `src/ui/main.js`; він не експортує нічого і запускає гру при завантаженні (`DOMContentLoaded` або одразу, якщо DOM готовий — працює і для `type="module"`, і для `defer`).
- `index.html` містить маркери `<!-- build:css -->…<!-- /build:css -->` і `<!-- build:js -->…<!-- /build:js -->`; усе між ними збірка замінює.
- CSS не посилається на зовнішні файли через `url()` (лише `data:`), тож окремого копіювання ресурсів для стилів немає.
- Динамічні стилі — тільки через CSSOM (`el.style.x = …`, `classList`), не `setAttribute('style', …)` і не inline `style="…"` у розмітці (CSP `style-src 'self'`).

## Деталі рушія, що не потребують затвердження

- **Орієнтації:** для мішаного тайла 4 варіанти (`a|b`, `b|a`, `a/b`, `b/a`); для дубля — 2 (горизонт./верт.), дублікати відкидаються.
- **Шар розміщення** однозначно визначається клітинками: обидві мають однакову висоту `h`, тоді `layer = h + 1`; `h = 0` → поверх 1 (R1–R5), `h ≥ 1` → стик (R7), клітинки під ним належать різним `tileId`.
- **Генерація поверху 1:** кандидати лише біля зайнятих клітинок поверху 1 (і кути, поки `cornersOpen`), потім фільтр «дірки».
- **`cornersOpen`** стає `false` після першого розміщення «в стик» у раунді; розміщення в кут при відкритих кутах, що водночас є «в стик», вважається «в стик» (закриває кути).
- **Пари дублів:** генеруються з усіх `upperPlacements` дублів руки по дошці до ходу; відкидаються пари одного тайла та з перетином клітинок. Порядок у масиві не важливий; застосовуються послідовно (обидва вже перевірені по дошці до ходу, тож результат однаковий).
- **Тандем:** розсадка `human(A), ai1(B), ai2(A, партнер), ai3(B)`; `nextActor` пропускає вибулих, місце вибулого партнера займає партнер (R20). Отримувач штрафу = результат `nextActor`.
- **Блокування:** лічильник поспіль пропусків серед активних; скидається будь-яким розміщенням або добором; блок = лічильник ≥ кількості активних «виконавців». Ранг: менше тайлів — вище; рівні — за порядком ходу від першого гравця раунду.
- **Пасьянс:** `handSize` = 5, без штрафів, кінець — немає ходу або все викладено; бали за R21.
- **Колірні варіанти:** `whites`/`blacks` — руки по 4; `both` — рук немає, добір 1 на початку кожного ходу.
- **IP/тексти:** правила в грі — власні формулювання; жодних «Сіміно»/видавця в коді, рядках, метаданих, README.

## Конвенції та skills під час реалізації

- `superpowers:test-driven-development` — для `src/core` і `src/ai` (тести перед кодом, кейси з малюнків PDF).
- `frontend-design:frontend-design` — візуальний напрям «Кольорові поверхи» (палітра, типографіка системним стеком, гліфи, глибина поверхів на canvas).
- `superpowers:verification-before-completion` — перед звітом: `node --test`, `node --check` по всіх `src/**/*.js`.
- Команди проєкту: test = `node --test`; lint = немає (замінник — `node --check`); build = `npm run build` (потребує `npm ci`).

## Ризики та крайові випадки

- **Спрощене правило «дірки» (рішення 2a, BA позначив як слабше за точне покриття).** Дозволятиме ходи, після яких лишаються парні, але непокривні області (Т-тетроміно, «шахові» дисбаланси). Наслідки: такі клітинки поверху 1 просто ніколи не заповняться (рушій не повинен припускати повного заповнення поверху 1 — це врахувати в `freeRegionsLayer1`, блокуванні та ШІ); гравці, знайомі з PDF, можуть сприйняти як помилку. Пом'якшення: правило в одній функції `isRegionFillable`, тест фіксує поточну поведінку; перехід на паросочетання (Kuhn по шахівниці, ≤ 36 клітинок) — заміна тіла функції і одного тесту.
- **Два дублі лише по стиках «до ходу» (7a)** — заборонено приклад PDF 2-й+3-й поверх, коли 3-й спирається на перший дубль; ізольовано в `doublePairs`.
- **Сила «Складного» без симуляції (6b)** — може майже не відрізнятися від «Середнього»; критерій ≥ 60% проти «Легкого» може вимагати підбору `WEIGHTS`; відрізнення від «Середнього» — не гарантоване, лише через ознаки `handColourFit`/`junctionsOpenedForNext`.
- **ES-модулі (1a)** — `file://` у Chrome не працює для вихідного `index.html`; README і повідомлення-заглушка в `<noscript>`/тексті сторінки («Запустіть через локальний сервер»), видиме, поки модуль не ініціалізувався. Зібраний `dist/index.html` (Proposal 11) працює і з `file://`.
- **Збірка (11–12)** — розбіжність «працює з `src`, ламається в бандлі» (порядок ініціалізації модулів, `import.meta`): обов'язкова ручна перевірка `npm run preview` перед кожним деплоєм; esbuild ставить платформний бінарник через `optionalDependencies` — збирати на машині розробника, на VPS Node не потрібен; оновлення esbuild лише свідомо (точна версія, `npm ci`). Ціль `safari15.4`/`chrome98` відсікає старі телефони (через `structuredClone`) — прийнятно, але задокументувати в README.
- **Кешування (13)** — якщо `index.html` закешується (немає `no-cache` або CDN/проксі перед VPS його кешує), гравці отримають старі хеші; конфіг явно віддає `no-cache` для `index.html`, а хешовані `assets/` — `immutable`. `rsync --delete` видаляє старі `assets/*` — вкладка, відкрита під час деплою, може не довантажити нічого (усе в одному файлі, тож ризик лише при першому завантаженні в момент rsync); пом'якшення в `docs/deploy.md`: двокрокове завантаження (спершу нові `assets/` без `index.html`, потім `index.html` з `--delete`).
- **CSP (13)** — `default-src 'self'` зламає будь-який inline-скрипт/стиль у розмітці; контракт збірки це забороняє; `localStorage` і canvas CSP не обмежує.
- **Canvas (10a)** — розмиття без DPR-масштабу; зміна DPR при перетягуванні між моніторами; hit-test зі зсувом при скролі/масштабі (використовувати `getBoundingClientRect` на кожне торкання); скрінрідери не бачать canvas → повна дублююча функціональність у DOM-списку місць і текстовому описі поля; `touch-action: none` лише на canvas, щоб не ламати скрол сторінки.
- **Автозбереження (9a)** — несумісні/пошкоджені записи (валідація + видалення + новий старт); `localStorage` недоступний (приватний режим) — гра працює без збереження; збереження посеред черги анімацій — зберігається стан рушія, не стан анімації; при зміні формату в майбутньому — інкремент `SAVE_VERSION` (старі записи відкидаються).
- **Порядок «добір, потім штраф» (3a)** — при малому резерві штраф частіше з руки того, хто ходив; тести покривають усі розподіли reserve/hand.
- **Бали Тандему за партнера (4a)** — команді вигідно, щоб партнер тримав тайли; поведінку ШІ не оптимізуємо під це (YAGNI).
- **Читабельність стосу на 360 px** (клітинка ≈ 52 px) — бейдж поверху + тінь + гліф; на `< 360 px` — масштаб від ширини контейнера.
- **Розрізнення кольорів** (білий на світлому тлі, синій/фіолетовий) — контур тайла і унікальні гліфи.
- **Крайові випадки:** перший хід у `both` (рука 0 → добір 1 → кут); штраф більший за резерв; останній тайл на поверх 2 при порожньому резерві (штраф нічим платити → вихід); отримувач штрафу вибув; людина вибула (кнопка «Прискорити»); блокування з рівностями; 2 гравці — раунд завершується з першим виходом; швидкі торкання під час анімації ШІ; поворот екрана посеред ходу (перерендер canvas без втрати вибору); перезавантаження посеред фази `givePenalty` людини (відновлюється в ту саму фазу).
