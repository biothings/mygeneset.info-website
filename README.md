## Project setup

Use the Node.js 24 version pinned in `.nvmrc` and Yarn Classic 1.22.22.
Both GitHub Actions workflows use the same Node.js version file.

```
nvm install
nvm use
npm install --global yarn@1.22.22
yarn install --frozen-lockfile
```

### Compiles and hot-reloads for development
```
yarn serve
```

### Compiles and minifies for production
```
yarn build
```

### Run your unit tests
```
yarn test:unit
```

Unit tests cover stale API responses, curated and public geneset selection,
gene identifier mapping, and source metadata and license fallbacks.

### Run your end-to-end tests

Install Google Chrome before running the browser suite. Cypress uses Chrome
locally and on GitHub-hosted runners.

```
yarn test:e2e
```

Browser tests intercept API requests with fixed responses, including failure
cases, so they do not depend on the live backend. They also verify direct
navigation to the About page and team portrait loading.

### Lints and fixes files
```
yarn lint
```
