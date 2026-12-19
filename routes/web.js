import { HomeController } from '../app/controllers/HomeController.js';
import { Sitemap, Robots } from '../core/WebEngine.js';
import { Metrics } from '../core/Platform.js';

export function registerRoutes(router) {
  const home = new HomeController();
  router.get('/health', (req, res) => home.health(req, res)).name('health');
  router.get('/api/ping', (_req, res) => res.json({ pong: true, framework: 'AvnoraJS' })).name('api.ping');
  router.get('/sitemap.xml', (_req, res) => res.header('Content-Type', 'application/xml').send(Sitemap.generate(router)));
  router.get('/robots.txt', (_req, res) => res.header('Content-Type', 'text/plain').send(Robots.txt()));
  router.get('/metrics', (_req, res) => res.header('Content-Type', 'text/plain').send(Metrics.prometheus()));
}
