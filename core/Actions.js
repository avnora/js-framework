/**
 * AvnoraJS Core - Server Actions (RPC endpoints with automatic validation)
 */
import { validate } from './Validator.js';

export const ServerActions = {
  _actions: new Map(),

  define(name, { rules = null, handler }) {
    this._actions.set(name, { rules, handler });
    return `/_avnora/action/${name}`;
  },

  registerRoutes(router) {
    router.post('/_avnora/action/{name}', async (req, res) => {
      const name = req.params[0];
      const entry = this._actions.get(name);
      if (!entry) {
        return res.status(404).json({ message: `Server action '${name}' not found.` });
      }
      const input = entry.rules ? validate(req.body, entry.rules) : req.body;
      const result = await entry.handler(input, req);
      return res.status(200).json({ ok: true, data: result });
    });
  },

  clear() {
    this._actions.clear();
  },
};
