# Розгортання на VPS

Потрібно: VPS з nginx і certbot, домен з A-записом на IP сервера. Node на VPS не потрібен, туди їде лише готовий `dist/`.

## 1. Збірка (локально)

```
npm ci
npm run build
npm run preview    # перевірте гру в браузері перед відправкою
```

## 2. Завантаження

Нові `assets/` мають з'явитися раніше за `index.html`, який на них посилається, тому два кроки:

```
rsync -av --exclude index.html dist/ user@host:/var/www/colour-floors/
rsync -av --delete dist/ user@host:/var/www/colour-floors/
```

## 3. nginx

Скопіюйте `docs/deploy/nginx.conf.example` у `/etc/nginx/sites-available/colour-floors`, замініть `example.com` на свій домен, увімкніть сайт і перезавантажте:

```
sudo ln -s /etc/nginx/sites-available/colour-floors /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## 4. HTTPS

```
sudo certbot --nginx -d example.com --redirect
```

Після перевірки HTTPS розкоментуйте рядок HSTS у конфігу.

## 5. Перевірка

```
curl -I https://example.com/
curl -I https://example.com/assets/<файл з index.html>
```

`index.html` має віддаватися з `Cache-Control: no-cache`, файли з `assets/` з `immutable`, а також мають бути заголовки `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`.

## Оновлення і відкат

Оновлення: повторіть кроки 1 і 2. Хешовані імена файлів скидають кеш самі, а `index.html` не кешується.
Відкат: перед оновленням збережіть архів поточного каталогу (`tar czf colour-floors-$(date +%F).tgz /var/www/colour-floors`) і розпакуйте його назад.
