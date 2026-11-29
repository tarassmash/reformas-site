# Reformas — сайт по ремонту и строительству

Одностраничный сайт (ES/EN/RU) с админ-панелью `/admin`, заявками, уведомлениями в Telegram и SEO.

## Railway
1. New Project → Deploy from GitHub repo → этот репозиторий (используется `Dockerfile`).
2. Variables: `ADMIN_PASSWORD` (длинный пароль), `DATA_DIR=/data`.
3. Добавьте Volume с Mount path `/data`, иначе правки, заявки и фото пропадут при обновлении.
4. Settings → Networking → Generate Domain.

## Перед запуском (в /admin)
- Имя, телефон, WhatsApp (только цифры), email, NIF и адрес в страницах Aviso legal / Privacidad.
- Фото: главное, «обо мне», галерея.
- «SEO и AI-поиск» → включить «Разрешить индексацию сайта» (сейчас выключено, пока на сайте заглушки).

## Локально
    npm install
    ADMIN_PASSWORD=... npm start
