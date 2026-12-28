# DimaService

Фронтенд — Nginx и статические файлы в frontend/public. API — Laravel 13, PHP-FPM и PostgreSQL. Время Москвы, один пост, 09–19 ежедневно. Старт каждые 30 минут, резерв на всю длительность работы. Исходный каталог загружается первой миграцией из backend/database/catalog.json. Дальше управление через /admin.

Клиент входит на /client по почте и паролю или по коду гостевой заявки. Для добавления визита в существующий аккаунт сначала войдите в него. Вход на другом устройстве завершает предыдущий сеанс зарегистрированного клиента. Мастер на /master меняет статусы. Ключи MASTER_KEY и ADMIN_KEY задаются раздельно.

## Сервер

В /opt/dimaservice/.env нужны APP_KEY (base64 с 32 случайными байтами), ADMIN_KEY, MASTER_KEY, HOOK_SECRET и DB_PASSWORD. Сеть crm внешняя. Traefik читает метки frontend. Сервис systemd dimaservice-deploy.timer запускает deploy.sh каждые три минуты. Обновление только после успешного push workflow ci.yml для текущего SHA main. Состояние хранится в .deployed-sha. База в томе pgdata. Не удаляйте том при обновлении.

## Уведомления

Используйте выделенных ботов. В .env задайте tg_TOKEN, tg_URL (https://t.me/имя_бота), tg_ADMIN (chat ID) и/или mx_TOKEN, mx_URL (https://max.ru/имя_бота), mx_ADMIN (user ID). Регистр важен. Администратору нужно сначала открыть диалог с ботом. При доступном HTTPS выполните на сервере

```sh
docker compose up -d --no-build backend worker
docker compose exec -T backend php artisan messages:connect
```

Клиент выбирает бота после записи и запускает его. Подписка действует для этого визита. Статус доставки контролируется в outbox, после пяти ошибок отправка останавливается.
