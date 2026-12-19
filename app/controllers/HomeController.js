export class HomeController {
  index(_req, res) {
    return res.json({ framework: 'AvnoraJS', tagline: "Engineering What's Next.", status: 'ok' });
  }

  health(_req, res) {
    return res.json({ status: 'ok', runtime: 'Node.js ' + process.version, memoryMb: Number((process.memoryUsage().rss / 1048576).toFixed(2)) });
  }
}
