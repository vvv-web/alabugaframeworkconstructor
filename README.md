# Alabuga Constructor

[English](README.en.md) · [Руководство](docs/ru/start.md) · [Разделение проектов](docs/split-implementation.ru.md)

Визуальный конструктор сайтов и презентаций с локальными проектами, автономным HTML и дополнительным ИИ. Репозиторий Constructor: https://github.com/alexonderia/alabugaframeworkconstructor. Framework выделен в https://github.com/alexonderia/alabuga-framework и устанавливается готовым архивом точной версии. Его исходники и сборка не требуются.

Node.js 24.19.0, npm 11.17.0. Текущий Framework `1.4.0-inspector.1` собран из upstream `1.4.0` с патчем типографики и закреплён архивом в `vendor/`; частный реестр и read token не нужны:

```sh
npm ci
npm run dev
```

Откройте http://127.0.0.1:5173/demo/. Для production-сборки выполните `npm run build`, затем `npm run ai:server`. Основной адрес остаётся http://127.0.0.1:4176; `/demo/`, `/builder/`, `/api/ai/` и `/docs/{ru,en}/` сохраняются. Модель для разработки редактора не нужна. Инициализация и pin Qwen3.5-2B не менялись.

Корень `/` и `/index.html`, как в прежней сборке, открывают справочник Framework. После разделения это переход на отдельный сайт из `VITE_FRAMEWORK_DOCS_URL` с сохранением query и hash раздела. Старые `/demos/{panel,form,slides,showcase}.html` открывают соответствующие примеры там же. В Constructor сохраняются только страницы перехода; исходники справочника и примеров принадлежат Framework.

Ссылка «Справочник Framework» на демонстрационной странице открывает самостоятельный сайт Framework с поиском, компонентами и живыми примерами. Локальный адрес — http://127.0.0.1:4391/; сайт запускается из репозитория Framework командой `docker compose -f compose.docs.yaml up --build -d`. Для другого адреса задайте `VITE_FRAMEWORK_DOCS_URL` перед запуском Vite или сборкой web-образа; в Actions используется repository variable `FRAMEWORK_DOCS_URL`. Подробные руководства Constructor доступны по `/docs/ru/start.html`: автор, проекты, ИИ, подбор оформления, API, хранение, эксплуатация и проверка качества. Прежний `/demo/guide.html` открывает руководство автора. Разделы «Локальный ИИ» и «Проекты и материалы» в справочнике Framework ведут к этим руководствам.

Для Docker выполните `npm run docker:build`, затем `docker compose up -d --no-build --wait web api`. Параметры `ALABUGA_NPM_REGISTRY` и `ALABUGA_NPMRC_FILE` нужны при выборе опубликованной приватной зависимости. Проверьте сервисы командой `npm run diagnose -- --require-api`. Варианты подключения Ollama и справочника описаны в [руководстве по эксплуатации](docs/ru/operations.md).

Проверки: `npm test`, `npm run test:ai`, `npm run test:bootstrap`, `npm run build`, `npm run check:docs`, `npm run test:compatibility`, `npm run test:browser`, `npm run test:release`. Установите браузеры через `npx playwright install`; для локального Chrome доступна переменная AF_BROWSER_CHANNEL=chrome. GPU-приёмка выполняется отдельно.

IndexedDB alabuga-workspace обновляется до версии 3 с сохранением данных баз 1–2. Поддерживаются документы схем 1–7: прежние схемы 1–3 нормализуются в 3, адаптивные размеры используют 4, настройки подписи и номера слайда — 5, явные рамки сетки и адаптивные колонки — 6, точная свободная геометрия — 7. Файлы проекта версий 1–3 и прежние файлы без версии читаются; новая переносимая оболочка остаётся версии 3. Неизвестные будущие версии отклоняются до сохранения. Сохраняйте origin: изменение протокола, домена или порта не переносит браузерные проекты. Резервная копия проекта — переносимый редактируемый JSON с материалами; HTML — готовый результат. Docker volumes проекты не содержат.

Framework обновляется отдельным PR с точной версией и lock-файлом. Публикация библиотеки не выпускает Constructor. Откат приложения — предыдущая согласованная пара AF_WEB_IMAGE/AF_API_IMAGE, `docker compose up -d --no-build web api`; volumes сохраняются.

Для локального реестра выполните configure-registry без аргумента (127.0.0.1:4873); инструкция администратора находится в отдельном Framework-репозитории. Скрипт перемещает URL архива между реестрами, сохраняя проверяемый integrity и версию пакета.

Код и корпоративные материалы не предоставляются по открытой лицензии.

Сверка с исходным коммитом: [отчёт сохранности](docs/split-preservation.ru.md), [карта всех файлов](docs/split-file-audit.json), [сравнение сборок 4176 и 4390](docs/parity-4176-4390.ru.md). Повторный аудит обоих checkout выполняется отдельно от сборки: `node scripts/audit-split.mjs --framework-root ../alabuga-framework --with-compose`. Обычная установка и сборка Constructor второго репозитория не требуют.
