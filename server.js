import express from 'express';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { diverge, MAX_IDEA_LENGTH } from './src/diverge.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Security-Policy', "default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    next();
  });

  app.post('/api/diverge', express.json({ limit: '8kb' }), (req, res) => {
    if (!req.is('application/json')) {
      return res.status(415).json({ error: '请求应使用 application/json。' });
    }
    const idea = typeof req.body?.idea === 'string' ? req.body.idea.trim() : '';
    if (!idea || idea.length > MAX_IDEA_LENGTH) {
      return res.status(400).json({ error: `请输入 1–${MAX_IDEA_LENGTH} 字符的开发想法。` });
    }
    return res.set('Cache-Control', 'no-store').json(diverge(idea));
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: '找不到此接口。' }));
  app.use(express.static(fileURLToPath(new URL('./public/', import.meta.url))));

  app.use((err, _req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON 格式无效。' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: '请求内容太大。' });
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    return res.status(status).json({ error: status === 500 ? '服务暂时不可用。' : '无法读取请求。' });
  });

  return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = '127.0.0.1';
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error('PORT 必须是 0–65535 之间的整数。');
    process.exitCode = 1;
  } else {
    const server = createApp().listen(port, host, () => {
      console.log(`思维发散器：http://${host}:${server.address().port}`);
    });
    server.on('error', (err) => {
      console.error(err.code === 'EADDRINUSE' ? `端口 ${port} 已被占用，可以用 PORT 指定其他端口。` : err.message);
      process.exitCode = 1;
    });
  }
}
