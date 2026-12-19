# About AvnoraJS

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

## Quick Start

```sh
node avnora dev
node avnora build
node avnora route:list
node avnora test
```
