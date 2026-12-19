# Security Review: «Кольорові поверхи»

> Гілка `colour-floors-game` → `main`. Звіт тільки фіксує знахідки: код не змінювався.
> Вхідні дані: `_brief.md`, `02-development-plan.md` (ревізія 3), `02-development.md`. Усі змінені файли перечитано з диска.
> `REVIEW.md` у корені проєкту немає, тому класифікація за типовими визначеннями.

## Модель загроз

Гра повністю клієнтська й статична: бекенду, автентифікації та секретів немає, мережевих викликів теж (у `src/` і в бандлі `dist/` немає `fetch`/XHR/WebSocket/`postMessage`). Що реально можна атакувати:

1. **DOM-рендеринг.** Це XSS через дані зі збереження або налаштувань.
2. **`localStorage`.** Сховище прив'язане до origin. Записати в нього може лише той, хто вже виконує код на origin гри, або має фізичний доступ до пристрою. Тому ворожі збереження тут про надійність, а не про експлойт.
3. **Ланцюжок збірки та машина розробника.** Саме на ній лежить SSH-доступ до VPS.
4. **Розгортання:** nginx-конфіг, `rsync`, права на веб-корінь.
5. **Залежності.**

## Summary
- Critical: 0 (fix pass нічого не отримує)
- High: 0 (fix pass нічого не отримує)
- Medium: 3 (лише рекомендації)
- Out of scope (Low/Info): 10

## Critical findings (for the fix pass)

Немає.

## High findings (for the fix pass)

Немає.

## Medium recommendations (not fixed this run)

### 1. `serve` запускається через `npx` без версії й поза lockfile — `package.json:11`, `package.json:13`, `README.md:10`, `README.md:27`, `docs/deploy.md:10`

**Issue:** скрипти `"start": "npx serve ."` і `"preview": "npx serve dist"` викликають пакет, якого немає ні в `devDependencies`, ні в `package-lock.json`. `npx` бере з реєстру останню опубліковану версію `serve` разом з усім її деревом залежностей, і перевірка цілісності `npm ci` на неї не поширюється. При цьому `docs/deploy.md:10` робить `npm run preview` обов'язковим кроком перед кожним деплоєм. Тобто цей код щоразу виконується на машині, де лежить SSH-ключ до VPS.

**Exploit:** хтось публікує скомпрометований реліз `serve` або однієї з його транзитивних залежностей (у 2025 році таке траплялося з популярними npm-пакетами неодноразово). Під час `npm run preview` цей код виконується з правами розробника, викрадає SSH-ключ, підміняє на VPS `assets/app-*.js`, і всі гравці отримують шкідливий JS.

**Recommended fix:**
- Додати пакет як закріплену devDependency: `npm i -D -E serve@<поточна версія>`. Він потрапить у `package-lock.json` з `integrity`.
- `package.json` → `"start": "serve -l tcp://127.0.0.1:3000 ."`, `"preview": "serve -l tcp://127.0.0.1:3000 dist"`. Без `npx` скрипти беруть локальний бінарник з `node_modules/.bin`, а сервер слухає лише loopback (див. також Low 4).
- У `README.md:10,27` і `docs/deploy.md:10` замінити `npx serve .` на `npm start` / `npm run preview`. Альтернатива без Node-залежності: `python -m http.server 8000 --bind 127.0.0.1 --directory dist`.

**Why deferred:** потрібна компрометація пакета вище за течією. Саму гру так не атакувати, це лише інструменти розробки.

### 2. `rsync -av` переносить права з Windows-машини, і веб-корінь стає доступним для запису всім — `docs/deploy.md:18-19`

**Issue:** `-a` включає `-p`, тобто точні біти доступу з джерела переносяться на сервер, а remote umask ігнорується. Розробка ведеться на Windows, тож `rsync` найімовірніше запускатиметься з WSL поверх `/mnt/e/...` (DrvFs). Без опції монтування `metadata` файли там зазвичай мають режим `0777`. У результаті `/var/www/colour-floors` і всі файли в ньому стануть `rwxrwxrwx`.

**Exploit:** будь-який інший обліковий запис або скомпрометований сервіс на VPS може переписати `assets/app-<hash>.js`. Наслідки посилює `Cache-Control: public, max-age=31536000, immutable` для `/assets/` (`nginx.conf.example:26`). Браузери, що встигли завантажити підмінений файл, тримають його рік під тим самим ім'ям. Повторний деплой тієї самої збірки (з тим самим хешем) такий кеш не скидає.

**Recommended fix:**
- В обох командах `docs/deploy.md:18-19` явно задати права:
  `rsync -av --chmod=Du=rwx,Dgo=rx,Fu=rw,Fgo=r --exclude index.html dist/ user@host:/var/www/colour-floors/`
  `rsync -av --chmod=Du=rwx,Dgo=rx,Fu=rw,Fgo=r --delete dist/ user@host:/var/www/colour-floors/`
  Для rsync ≥ 3.1 можна коротше: `--chmod=D755,F644`.
- Додати в розділ «Перевірка» (`docs/deploy.md`, крок 5) одноразове виправлення й контроль на VPS: `chmod -R go-w /var/www/colour-floors`. Після цього `find /var/www/colour-floors -perm /022` нічого не має виводити.

**Why deferred:** для експлуатації потрібен другий плацдарм на VPS. Виправлення стосується лише документації.

### 3. Тиха відмова: збережені налаштування перевіряються частково, і «Почати гру» ламається без жодного повідомлення — `src/ui/setup.js:39-40`, `src/ui/storage.js:19`, `src/ui/main.js:45-50`

**Issue:** `loadSettings()` зливає з дефолтами будь-який JSON із `localStorage`, а `createSetup` перевіряє тільки `variant`. Значення `difficulty` або `matchLength` може не входити в `DIFFICULTIES`/`MATCH_LENGTHS`: запис пошкоджено, або його залишила старіша чи новіша версія гри після перейменування опції в майбутньому деплої. Тоді жодна радіокнопка в групі не позначена. Після натискання «Почати гру» `main.js` по черзі робить:
1. `clearGame()` видаляє незавершений матч;
2. `showScreen('game')`;
3. `game.start(config)` → `createMatch` кидає `unknown difficulty`.

Виняток ніде не перехоплюється. Користувач бачить порожній ігровий екран без пояснень, і так буде при кожній спробі, доки він сам не вибере опцію вручну.

**Recommended fix:**
- У `src/ui/storage.js` замінити злиття на `normaliseSettings(raw)`. Функція бере лише ключі з `DEFAULT_SETTINGS`, значення, яких немає в `VARIANTS` / `DIFFICULTIES` / `MATCH_LENGTHS` / `[1, 2, 3]`, замінює дефолтними і повертає результат. `loadSettings()` повертає `normaliseSettings(JSON.parse(raw))`.
- Перевірку `variant` у `setup.js:40` прибрати, бо її покриває нормалізація.
- У `src/ui/main.js` в `onStart` спершу створити матч (`game.start(config)` або окремий `createMatch`), і лише після успіху викликати `clearGame()` та `showScreen('game')`. Помилку показати в статусі на екрані налаштувань, а не залишати неперехопленою.

**Why deferred:** це не вразливість, бо `localStorage` доступний лише своєму origin. Але відмова реалістична вже після першого оновлення на домені, і помилка ніде не видна.

## Out of scope

Знахідки Low/Info, коротко:

1. **CSP можна посилити** (`docs/deploy/nginx.conf.example:6`). Варто додати `frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'` і прибрати `data:` з `img-src`: він ніде не використовується (у CSS немає `url()`, тайли малюються як DOM-SVG, favicon лежить окремим файлом). Сумісність поточної політики перевірено: у `dist/index.html` немає inline-скриптів і стилів, у бандлі немає `eval`/`new Function`, динамічні стилі задаються лише через CSSOM (`canvas.style.width` у `boardCanvas.js:166-167`), а атрибути SVG у `palette.js` є презентаційними. Тобто CSP нічого не ламає.
2. **HSTS закоментовано** (`nginx.conf.example:10`). Документація каже ввімкнути його після перевірки HTTPS, це варто не забути. Додатково можна поставити `server_tokens off;`, щоб приховати версію nginx.
3. **Немає заборони на dotfiles і `.map`.** Як захист у глибину: `location ~ /\. { deny all; }` і `location ~ \.map$ { return 404; }`. Це на випадок, якщо хтось задеплоїть збірку з `--sourcemap` або скопіює весь репозиторій замість `dist/`.
4. **`npx serve .` віддає весь корінь репозиторію** (`.git/`, `.claude/`, `docs/plans/`, PDF), а `serve` за замовчуванням слухає всі інтерфейси. Поки працює dev-сервер, усе це видно в локальній мережі. Виправляється прив'язкою до `127.0.0.1` (див. Medium 1).
5. **Валідація збереження неповна** (`src/core/save.js:37-77`). Не перевіряються:
   - `match.mode` і `match.colourRule`;
   - `state.mode`, `state.colourRule`, `state.variant`, `state.config`;
   - `players[].kind`, `difficulty`, `teamId`, а також чи існує гравець `'human'`;
   - структура `lastMove`;
   - `cell.colour ∈ COLOURS`;
   - ключі `match.totals`;
   - елементи `solitaire.byLayer`.

   Підправлене або застаріле збереження пройде перевірку і впаде при «Продовжити матч»: `getPlayerView(state, 'human')` кидає виняток, а `TILE_COLOURS[colour]` повертає `undefined`. Вихід з такої ситуації — «Нова гра». Безпекового впливу немає.
6. **Широкий `catch` у `parseSave`** (`save.js:84`) разом із видаленням у `loadGame` (`storage.js:50`). Будь-який виняток у валідаторі, зокрема програмна помилка, стає `'unreadable'`, і збереження тихо зникає без діагностики. Варто перехоплювати лише `JSON.parse`, а для причини відмови писати хоча б `console.warn(reason)`.
7. **Проковтнуті помилки сховища** (`storage.js:28,36,45,57`). Це зроблено свідомо, щоб гра працювала в приватному режимі. Але якщо `saveGame` впаде через квоту, користувач про це не дізнається і вважатиме матч збереженим.
8. **Неперехоплений виняток у таймері ШІ** (`game.js:252-259`) або в обробниках кліків зупиняє цикл ходів без жодного повідомлення: «Ходить: …» висить нескінченно. Варто додати `try/catch` у `step()` з повідомленням у `#status` або глобальний обробник `error`.
9. **Збереження містить руки ШІ, порядок резерву й `rngState`**, тож через DevTools можна сжульничати. Для клієнтської гри без таблиці рекордів це неминуче, і план це прийняв (контракт UI, п. 4). Info.
10. **`scripts/build.mjs:25`: `html.replace(re, replacement)` з рядковою заміною** інтерпретує шаблони `$&`, `` $` ``, `$'`. Зараз безпечно, бо підставляються лише імена з хешем esbuild (`[A-Z0-9]`). Надійніше передавати функцію: `html.replace(re, () => replacement)`. Info.

## Перевірено, проблем немає

- **XSS (A03):** у `src/` і в `dist/assets/app-4TK5M64E.js` немає `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, `javascript:` чи `setAttribute('style'|'on*'|'href'|'src')`. Увесь текст виводиться через `textContent` / `createElement` (`render.js`, `screens.js`, `setup.js`, `game.js`). Атрибути SVG беруться з констант `TILE_COLOURS`/`GLYPHS`. Імена гравців будуються з рядків `S` за `kind`/`teamId`/`Number(id.slice(2))`, а не з даних збереження.
- **Prototype pollution / небезпечна десеріалізація (A08):** `JSON.parse` створює власну властивість-дані `__proto__`. Spread у `loadSettings` використовує CreateDataProperty, рекурсивних злиттів немає. Записи `next.totals[key] += points` (`match.js:58`) і `result.teamScores[p.teamId] +=` (`round.js:106`) однорівневі: у гіршому разі вони змінюють прототип конкретного об'єкта, але не `Object.prototype`. Розмір входу обмежує квота `localStorage`.
- **Скрипт збірки:** `rm(dist)` працює з фіксованим шляхом, обчисленим від `import.meta.url`. Немає ні `exec`/`spawn`, ні аргументів від користувача, крім прапорця `--sourcemap`. Самоперевірка відкидає `.md`, `.pdf`, `.test.js` і `.map` (без прапорця).
- **Вміст `dist/`:** лише `index.html`, `favicon.svg`, `assets/app-4TK5M64E.js`, `assets/styles-JW7I3LQO.css`. Немає `tests/`, `docs/`, PDF, sourcemap і локальних шляхів (`Users`, `node_modules`, `file:/`). `favicon.svg` без скриптів. `dist/` додано в `.gitignore`.
- **Залежності (A06):** `esbuild` закріплено точно на `0.28.2`, у `package-lock.json` є sha512 `integrity` з `registry.npmjs.org`. Runtime-залежностей немає. GHSA-g7r4-m6w7-qqqr (path traversal у dev-сервері на Windows, версії 0.27.3–0.28.0) виправлено в 0.28.1, до того ж проєкт викликає лише `build()`, а не `serve`. GHSA-67mh-4wv8-2f99 виправлено ще в 0.25.0.
- **nginx:** заголовки безпеки винесено в сніпет і підключено і на рівні `server`, і в кожному `location` з власним `add_header`. Це коректно щодо правил успадкування `add_header`. `location /` власних `add_header` не має і успадковує серверні. `index.html` віддається з `no-cache`, `autoindex` вимкнено за замовчуванням. TLS і редірект налаштовує `certbot --nginx --redirect`.
- **A01, A02, A04, A07, A09, A10:** до цієї кодової бази не застосовні: немає серверної авторизації, криптографії, автентифікації, серверних логів і вихідних запитів. `Math.random` використовується лише як ігровий сід, безпекової ролі не має.

## Джерела (A06)
- [GHSA-g7r4-m6w7-qqqr (OSV)](https://osv.dev/GHSA-g7r4-m6w7-qqqr)
- [GHSA-67mh-4wv8-2f99 (OSV)](https://osv.dev/GHSA-67mh-4wv8-2f99)
- [esbuild advisories (GitLab Advisory DB)](https://advisories.gitlab.com/npm/esbuild/GHSA-g7r4-m6w7-qqqr/)
- [serve advisories (GitLab Advisory DB)](https://advisories.gitlab.com/npm/serve/CVE-2019-5417/)
