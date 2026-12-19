<div align="center" style="margin: 24px 0 72px; padding: 0 0 40px;">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-dark.svg">
    <img alt="Avnora" src=".github/assets/logo-light.svg" height="56">
  </picture>
</div>

<h2>About AvnoraJS</h2>

> **Note:** This repository contains the core code of the AvnoraJS framework. If you want to build an application using AvnoraJS, start with the [Quick Start](#quick-start).

**AvnoraJS is a full-stack JavaScript framework for building ambitious web applications.**

AvnoraJS gives you everything you need out of the box, with the same conventions and architecture as AvnoraPHP.

---

Follows the exact **AvnoraPHP** architecture and directory layout:
- `core/` (`Application`, `Router`, `PageRouter`, `Ssr`, `Actions`, `Build`, `Isr`, `ClientRuntime`, `Validator`, `Auth`, `Gate`, `Queue`, `Cache`, `Event`, `Security`)
- `app/` (`controllers/`, `models/`, `middlewares/`)
- `resources/views/` (`home.js`, `users/[id].js`, `layouts/main.js`)
- `routes/web.js`
- `migrations/`, `storage/`, `assets/`, `tests/`, `config.js`, `avnora`

## Core Capabilities

- **Routing & SSR:** Named and dynamic routes, route groups, middleware pipelines, file-based routing, streaming SSR, and static site generation.
- **Database & Models:** SQLite engine, migrations, standard `User`, `EmailLog`, and `SystemSetting` models.
- **Auth & Security:** Bearer tokens, validation, queues, cache, events, CSRF, CORS, idempotency, rate limiting, and role middleware.
- **Developer Tooling:** Built-in development server, builder, route listing, and test runner.

## Project Structure

```text
app/
  controllers/       Application controllers
  middlewares/       Application middleware aliases
  models/            User, EmailLog, SystemSetting
core/                Framework kernel and services
migrations/          Versioned database migrations
resources/views/     Pages and layouts
routes/              HTTP routes
tests/               Framework and parity tests
```

## Quick Start

```sh
node avnora dev
node avnora build
node avnora route:list
node avnora test
```

## Models & Migrations

The initial migration creates the standard `users`, `email_logs`, and `system_settings` tables.

```js
import { Application } from './core/Application.js';
import { Migrator } from './core/Migrator.js';
import { SqliteDb } from './core/SqliteDb.js';

const app = new Application();
const db = new SqliteDb('storage/db/database.sqlite');
await new Migrator(db, 'migrations').migrate();
```

## License

MIT — see [LICENSE](LICENSE).
