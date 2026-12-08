# Philosophy CMS

Публичният сайт и CMS интерфейсът се публикуват в GitHub Pages. Входът е чрез Firebase Authentication. CMS API-то се изпълнява като Cloudflare Worker, а акаунтите с роли, страници, чернови, одобрения, чат и настройки се пазят в Cloudflare D1.

## Първоначална настройка

1. Във Firebase включи **Authentication → Email/Password** и добави `spacerocketsci.github.io` в **Authorized domains**. Създай акаунта на собственика със същия имейл, който вече е зададен като `OWNER_EMAIL` за Worker.
2. D1 базата `philosophy-cms` вече е създадена и свързана в `worker/wrangler.toml`. Не създавай втора база.

3. Преди първото разгръщане добави Cloudflare deployment credentials в **GitHub → Settings → Secrets and variables → Actions**. Workflow-ът очаква secrets с имената `CLOUDFLARE_API_TOKEN` и `CLOUDFLARE_ACCOUNT_ID`. Те дават на GitHub Actions право да приложи D1 миграцията и да разположи Worker; те не са runtime secrets на Worker. За API token използвай Account token с права за Workers Scripts и D1. [Cloudflare GitHub Actions инструкции](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)
4. След като `database_id` е зададен и deployment credentials са налични, push към `main` задейства `.github/workflows/worker.yml`. Workflow-ът прилага D1 миграциите и `wrangler deploy` създава Worker `philosophy-cms-api` в Cloudflare, ако още не съществува.
5. Едва след първия успешен deployment добави runtime secrets в настройките на вече създадения Worker: `GITHUB_TOKEN` и `OWNER_EMAIL`, ако още не са зададени там. Използвай съществуващите си стойности; не ги сменяй. `GITHUB_TOKEN` трябва да е fine-grained token с `Contents: write` за `SpaceRocketSci/philosophy`. `OWNER_NAME` е по избор. [Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
6. След deployment задай GitHub Actions repository variable `VITE_API_URL` на Worker адреса, например `https://philosophy-cms-api.<account>.workers.dev`, и задействай Pages workflow. Избери **Settings → Pages → Build and deployment → GitHub Actions**. Комитът на `web/public/content.json`, направен от Worker с fine-grained token, задейства ново Pages публикуване.

## Редакторски акаунти

Създай редакторските потребители във Firebase Authentication. След това в CMS панела **Потребители** добави същите имейли и роли. Worker свързва Firebase UID с CMS профила при първия вход. Само имейлът, зададен за `OWNER_EMAIL`, получава началната роля `owner`.

## Локална разработка

```powershell
npm install
npm run dev
```

За локален Worker използвай Wrangler и `worker/.dev.vars`; този файл не трябва да се commit-ва. Работната конфигурация на Worker е в `worker/wrangler.toml`, а D1 схемата е в `worker/migrations/`.

## Безплатни квоти

Cloudflare Worker и D1 имат безплатни дневни квоти; GitHub Actions за публични хранилища и GitHub Pages са безплатни при стандартните лимити. Ако някоя квота бъде достигната, API заявките или публикуването могат временно да спрат.
