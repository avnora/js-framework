# AvnoraJS

**Full-stack JavaScript web framework** from **AVNORA** — *Engineering What's Next.*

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
