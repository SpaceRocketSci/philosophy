# Philosophy CMS

Публичният сайт и CMS интерфейсът се публикуват в GitHub Pages. Входът е чрез Firebase Authentication. CMS API-то се изпълнява като Cloudflare Worker, а акаунтите с роли, страници, чернови, одобрения, чат и настройки се пазят в Cloudflare D1.

## Първоначална настройка

1. Във Firebase включи **Authentication → Email/Password** и добави `spacerocketsci.github.io` в **Authorized domains**. Създай акаунта на собственика със същия имейл, който вече е зададен като `OWNER_EMAIL` за Worker.
2. D1 базата `philosophy-cms` вече е създадена и свързана в `worker/wrangler.toml`. Не създавай втора база.

3. В **GitHub → Settings → Secrets and variables → Actions** добави secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` и `CMS_GITHUB_TOKEN`. Първите две позволяват на GitHub Actions да приложи D1 миграцията и да разположи Worker; `CMS_GITHUB_TOKEN` е fine-grained GitHub token с `Contents: write` за `SpaceRocketSci/philosophy`. Workflow-ът записва `CMS_GITHUB_TOKEN` в Worker като runtime secret `GITHUB_TOKEN`. За Cloudflare API token използвай Account token с права за Workers Scripts и D1. [Cloudflare GitHub Actions инструкции](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)
4. След като `database_id` е зададен и deployment credentials са налични, push към `main` задейства `.github/workflows/worker.yml`. Workflow-ът прилага D1 миграциите и `wrangler deploy` създава Worker `philosophy-cms-api` в Cloudflare, ако още не съществува.
5. Задай `OWNER_EMAIL` в настройките на Worker-а, ако още не е зададен. `OWNER_NAME` е по избор. GitHub token-ът се синхронизира от Actions secret `CMS_GITHUB_TOKEN` при deployment и не се въвежда ръчно в Cloudflare.
6. API адресът е зададен в `web/.env.production` и се включва автоматично във Vite build-а; не е нужна GitHub Actions variable `VITE_API_URL`. Избери **Settings → Pages → Build and deployment → GitHub Actions**. Комитът на `web/public/content.json`, направен от Worker с fine-grained token, задейства ново Pages публикуване.
7. За изтриване на Firebase Authentication акаунти от CMS създай Google Cloud service account в проекта `philosophy-9ecf3`, дай му ролята **Identity Toolkit Admin**, генерирай JSON key и добави целия JSON в Cloudflare Worker secret `FIREBASE_SERVICE_ACCOUNT_JSON` с `npx wrangler secret put FIREBASE_SERVICE_ACCOUNT_JSON --config worker/wrangler.toml`. Не commit-вай JSON key файла. Това е нужно за администраторско изтриване на чужд акаунт; Firebase настройката **Enable delete** сама по себе си разрешава само self-service изтриване.

## Редакторски акаунти

Във Firebase включи **Authentication → Settings → User actions → Enable create (sign-up)**, както и **Authentication → Sign-in method → Email/Password**. В CMS панела **Потребители** добави име, имейл и роля. Панелът създава Firebase акаунта, записва CMS профила и изпраща Firebase имейл за задаване на парола. Firebase акаунтът сам по себе си не дава CMS достъп без активен CMS профил. Само имейлът, зададен за `OWNER_EMAIL`, получава началната роля `owner`.

## Локална разработка

```powershell
npm install
npm run dev
```

За локален Worker използвай Wrangler и `worker/.dev.vars`; този файл не трябва да се commit-ва. Работната конфигурация на Worker е в `worker/wrangler.toml`, а D1 схемата е в `worker/migrations/`.

## Локална проверка преди публикуване

Изпълни `npm run preflight`. Командата прави production Vite build и пуска локалните Worker регресионни тестове. Тестовете използват временна SQLite база и симулиран GitHub API; покриват публикуване и rollback при отказ на GitHub, включително изтриване/редакция на публикувана страница, одобрение, шаблони, настройки, теми, шрифтове и медийни файлове. Не променят production D1 или GitHub repository.

## Безплатни квоти

Cloudflare Worker и D1 имат безплатни дневни квоти; GitHub Actions за публични хранилища и GitHub Pages са безплатни при стандартните лимити. Ако някоя квота бъде достигната, API заявките или публикуването могат временно да спрат.
