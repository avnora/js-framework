/**
 * AvnoraJS Core - Platform Services: Mailer, Logger, Prometheus Metrics, CircuitBreaker, HttpClient, SearchIndex, Csv, Audit, Debugger
 */
export const Logger = {
  _logs: [],
  _write(level, msg, meta = {}) {
    const entry = { ts: new Date().toISOString(), level, msg, meta };
    this._logs.push(entry);
    return entry;
  },
  info: (m, meta) => Logger._write('INFO', m, meta),
  warn: (m, meta) => Logger._write('WARN', m, meta),
  error: (m, meta) => Logger._write('ERROR', m, meta),
  getLogs: () => [...Logger._logs],
  clear: () => { Logger._logs = []; },
};

export const Mailer = {
  _sent: [],
  async send({ to, subject, html, text = '' }) {
    const msg = { id: this._sent.length + 1, to, subject, html, text, sentAt: new Date().toISOString() };
    this._sent.push(msg);
    return msg;
  },
  sent: () => [...Mailer._sent],
  clear: () => { Mailer._sent = []; },
};

export const Metrics = {
  _requests: 0,
  _errors: 0,
  _latencies: [],
  record(ms, isError = false) {
    this._requests++;
    if (isError) this._errors++;
    this._latencies.push(ms);
  },
  prometheus() {
    const avg = this._latencies.length ? (this._latencies.reduce((a, b) => a + b, 0) / this._latencies.length).toFixed(2) : '0';
    return `# TYPE avnorajs_requests_total counter\navnorajs_requests_total ${this._requests}\navnorajs_errors_total ${this._errors}\navnorajs_latency_avg_ms ${avg}\n`;
  },
  reset() { this._requests = 0; this._errors = 0; this._latencies = []; },
};

export class CircuitBreaker {
  constructor(failureThreshold = 3, resetTimeoutMs = 5000) {
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.failures = 0;
    this.state = 'CLOSED';
    this.openedAt = 0;
  }

  async exec(fn) {
    if (this.state === 'OPEN') {
      if (Date.now() - this.openedAt < this.resetTimeoutMs) {
        throw new Error('CircuitBreaker is OPEN');
      }
      this.state = 'HALF_OPEN';
    }
    try {
      const res = await fn();
      this.failures = 0;
      this.state = 'CLOSED';
      return res;
    } catch (e) {
      this.failures++;
      if (this.failures >= this.failureThreshold) {
        this.state = 'OPEN';
        this.openedAt = Date.now();
      }
      throw e;
    }
  }
}

export const SearchIndex = {
  _docs: [],
  add(id, text, meta = {}) {
    this._docs.push({ id, text: String(text).toLowerCase(), raw: text, meta });
  },
  search(query) {
    const terms = String(query).toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return this._docs
      .map((d) => ({
        ...d,
        score: terms.reduce((acc, t) => acc + (d.text.includes(t) ? 1 : 0), 0),
      }))
      .filter((d) => d.score > 0)
      .sort((a, b) => b.score - a.score);
  },
  clear() { this._docs = []; },
};

export const Csv = {
  parse(raw) {
    const lines = String(raw).trim().split(/\r?\n/);
    if (!lines.length) return [];
    const headers = lines[0].split(',').map((h) => h.trim());
    return lines.slice(1).map((line) => {
      const cols = line.split(',');
      const obj = {};
      headers.forEach((h, i) => { obj[h] = (cols[i] ?? '').trim(); });
      return obj;
    });
  },
  stringify(rows) {
    if (!rows.length) return '';
    const headers = Object.keys(rows[0]);
    return [headers.join(','), ...rows.map((r) => headers.map((h) => String(r[h] ?? '')).join(','))].join('\n');
  },
};

export const Audit = {
  _entries: [],
  record(action, entity, entityId, changes = {}) {
    this._entries.push({ id: this._entries.length + 1, action, entity, entityId, changes, ts: new Date().toISOString() });
  },
  forEntity(entity, entityId) {
    return this._entries.filter((e) => e.entity === entity && String(e.entityId) === String(entityId));
  },
  clear() { this._entries = []; },
};

export const Debugger = {
  renderError(err) {
    const msg = String(err?.message || err).replace(/</g, '&lt;');
    const stack = String(err?.stack || '').replace(/</g, '&lt;');
    return `<!DOCTYPE html><html><body style="background:#0B0D0E;color:#F3F5F6;font-family:Inter,sans-serif;padding:2rem;"><h1>AvnoraJS Debugger</h1><p style="color:#EAB308;">${msg}</p><pre style="background:#16181A;padding:1rem;border-radius:8px;overflow:auto;">${stack}</pre></body></html>`;
  },
};

export const AVNORAJS_FEATURES = [
  '1. HTTP Kernel', '2. DI bind', '3. DI singleton', '4. DI make', '5. Router GET/POST/PUT/PATCH/DELETE',
  '6. Route Groups', '7. Named Routes', '8. Dynamic {param} Routes', '9. Global Middleware', '10. Route Middleware',
  '11. File-Based View Routing', '12. Nested Layouts (layouts/main.js)', '13. Page Data Loaders', '14. Dynamic View Params',
  '15. SEO Title & Meta', '16. OpenGraph Tags', '17. Twitter Card Meta', '18. Canonical Links', '19. Soft SPA Navigation',
  '20. Client Signals (window.Avnora)', '21. Image Helper (lazy/async)', '22. Server Actions RPC', '23. Action Validation',
  '24. Static Site Generation (build)', '25. Incremental Static Regeneration (ISR)', '26. Stale-While-Revalidate',
  '27. Streaming SSR (Readable)', '28. Gzip Compression', '29. Static Asset Serving (assets/)', '30. SSE Live Reload (dev)',
  '31. Real SQLite Engine (node:sqlite)', '32. Schema createTable', '33. Schema hasTable', '34. Schema dropIfExists',
  '35. Blueprint id/string/text/int/bool', '36. Blueprint timestamps', '37. QueryBuilder where', '38. QueryBuilder orWhere',
  '39. QueryBuilder whereIn', '40. QueryBuilder orderBy', '41. QueryBuilder limit/offset', '42. QueryBuilder paginate',
  '43. QueryBuilder insert/update/delete', '44. QueryBuilder count/first', '45. SQLite Transactions (rollback)',
  '46. Request Validator (required/email)', '47. Validator min/max/numeric', '48. Validator in/confirmed', '49. Typed DTOs',
  '50. Resource Transformers', '51. Bearer Token Auth', '52. Token Revocation', '53. RBAC Gate', '54. 2FA TOTP (RFC 6238)',
  '55. AES-256-GCM Encryptor', '56. HMAC Sign & Verify', '57. SHA-256 Hashing', '58. Random Tokens', '59. Signed Temporary URLs',
  '60. CSRF Token & Verify', '61. CORS Middleware', '62. Rate Limit Middleware', '63. Role Middleware', '64. Idempotency Middleware',
  '65. Security Headers (X-Frame/Nosniff)', '66. Cookie Parser & Serializer', '67. Session Store', '68. Flash Messages',
  '69. File & Memory Cache (TTL)', '70. Cache remember/forget', '71. Event Bus', '72. Background Queue', '73. Task Scheduler',
  '74. Critical Section Lock', '75. Storage Driver', '76. Feature Flags', '77. i18n Lang & Placeholders',
  '78. OpenAPI 3.0 Spec Generator', '79. Health Actuator', '80. Prometheus /metrics', '81. Sitemap.xml Generator',
  '82. Robots.txt Generator', '83. RSS Feed Generator', '84. Built-in Markdown Parser', '85. Mailer & Sent Log',
  '86. Structured Logger', '87. CircuitBreaker (CLOSED/OPEN/HALF)', '88. Full-Text SearchIndex', '89. CSV Parse & Stringify',
  '90. Compliance Audit Trail', '91. SSE Event Formatter', '92. Interactive Debugger', '93. Redirect Helper (302)',
  '94. Request Timing Header (X-Avnora-Time)', '95. CLI dev', '96. CLI serve', '97. CLI build', '98. CLI route:list',
  '99. CLI make:view/controller/model/job', '100. CLI docs:generate', '101. CLI test', '102. CLI features:list',
];
