const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');

const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env';
const envPath = path.join(__dirname, envFile);
if (fs.existsSync(envPath)) {
  require('dotenv').config({ path: envPath });
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const BACKEND_PORT = Number(process.env.BACKEND_PORT) || 8000;
const DIST_DIR = path.join(__dirname, 'frontend', 'dist');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');
const BACKEND_DIR = path.join(__dirname, 'backend');
const BACKEND_PUBLIC = path.join(BACKEND_DIR, 'public');
const API_URL = (process.env.API_URL || '').trim().replace(/\/+$/, '');

app.disable('x-powered-by');

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

let proxyTarget = API_URL;
let phpProcess = null;
let phpUnavailableReason = '';

if (!proxyTarget && fs.existsSync(path.join(BACKEND_PUBLIC, 'index.php'))) {
  if (!fs.existsSync(path.join(BACKEND_DIR, 'vendor', 'autoload.php'))) {
    phpUnavailableReason = 'backend/vendor is missing. Run "composer install" in backend/ or set API_URL.';
    console.warn(phpUnavailableReason);
  } else {
    proxyTarget = `http://127.0.0.1:${BACKEND_PORT}`;
    phpProcess = spawn(
      'php',
      ['-S', `127.0.0.1:${BACKEND_PORT}`, '-t', BACKEND_PUBLIC],
      {
        cwd: BACKEND_DIR,
        stdio: 'inherit',
        env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' },
      }
    );
    phpProcess.on('error', (err) => {
      phpUnavailableReason = `Unable to start PHP backend (${err.message}). Host backend/ on PHP hosting and set API_URL.`;
      console.error(phpUnavailableReason);
      phpProcess = null;
    });
    const stopPhp = () => {
      if (phpProcess && !phpProcess.killed) {
        phpProcess.kill();
      }
    };
    process.on('exit', stopPhp);
    process.on('SIGINT', () => { stopPhp(); process.exit(0); });
    process.on('SIGTERM', () => { stopPhp(); process.exit(0); });
  }
}

if (proxyTarget) {
  const apiProxy = createProxyMiddleware({
    target: proxyTarget,
    changeOrigin: true,
    pathFilter: '/api',
    proxyTimeout: 15000,
    on: {
      error: (err, _req, res) => {
        if (!res.headersSent) {
          res.status(502).json({
            message: `Backend proxy error: ${err.code || err.message}`,
          });
        }
      },
    },
  });
  app.use((req, res, next) => {
    if (phpUnavailableReason && req.path.startsWith('/api')) {
      return res.status(503).json({ message: phpUnavailableReason });
    }
    return apiProxy(req, res, next);
  });
} else {
  app.use('/api', (_req, res) => {
    res.status(503).json({
      message: phpUnavailableReason || 'Backend API_URL is not configured on the Node.js server.',
    });
  });
}

app.use(
  express.static(DIST_DIR, {
    index: false,
    maxAge: '1d',
  })
);

app.get('*', (_req, res) => {
  if (!fs.existsSync(INDEX_HTML)) {
    return res
      .status(503)
      .send('Frontend build not found. Run "npm run build" first.');
  }
  return res.sendFile(INDEX_HTML);
});

app.listen(PORT, () => {
  console.log(`MSWDO Portal server listening on port ${PORT}`);
  if (proxyTarget) {
    console.log(`Proxying /api requests to ${proxyTarget}`);
  }
});
