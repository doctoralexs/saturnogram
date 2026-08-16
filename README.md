# Saturnogram — Render-ready

Это версия Saturnogram для бесплатного Node.js Web Service. Сайт и WebSocket работают из одного сервиса.

## Публикация на Render

1. Создай репозиторий GitHub и загрузи сюда все файлы проекта.
2. В Render выбери **New → Web Service** и подключи этот репозиторий.
3. Поставь:
   - Runtime: Node
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Instance Type: Free
4. Нажми Deploy.
5. Открой выданный Render URL — скачивать пользователям ничего не нужно.

WebSocket подключается автоматически к `/ws`.

## Важно про бесплатный Render

Файловая система бесплатного Web Service непостоянная: данные из `data/state.json` могут исчезнуть после перезапуска/деплоя/остановки. Для реального проекта подключи постоянную БД (например PostgreSQL) и вынеси данные туда.
