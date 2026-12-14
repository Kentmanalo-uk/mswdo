const fs = require('fs');
const path = require('path');
const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const { createApiRouter } = require('./api/router');

const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env';
const envPath = path.join(__dirname, envFile);
if (fs.existsSync(envPath)) {
  require('dotenv').config({ path: envPath });
}

const backendEnvPath = path.join(__dirname, 'backend', '.env');
if (fs.existsSync(backendEnvPath)) {
  require('dotenv').config({ path: backendEnvPath });
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.join(__dirname, 'frontend', 'dist');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');
const API_URL = (process.env.API_URL || '').trim().replace(/\/+$/, '');

app.disable('x-powered-by');

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', api: API_URL ? 'proxy' : 'express' });
});

if (API_URL) {
  app.use(
    createProxyMiddleware({
      target: API_URL,
      changeOrigin: true,
      pathFilter: '/api',
      proxyTimeout: 15000,
      on: {
        error: (err, _req, res) => {
          if (!res.headersSent) {
            res.status(502).json({
              success: false,
              message: `Backend proxy error: ${err.code || err.message}`,
            });
          }
        },
      },
    })
  );
} else {
  app.use('/api', createApiRouter());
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

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`MSWDO Portal server listening on port ${PORT}`);
    if (API_URL) {
      console.log(`Proxying /api requests to ${API_URL}`);
    } else {
      console.log('Mounted Express /api router directly in single-process mode');
    }
  });
}

module.exports = app;
