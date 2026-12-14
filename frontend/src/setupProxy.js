const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function (app) {
  const target = (process.env.REACT_APP_PROXY_TARGET || 'http://127.0.0.1:5000').trim();

  // Forward all /api and /uploads requests (including images, PDFs, EPUBs, and AI RAG calls)
  // to the backend server so remote devices (LAN or Cloudflare Tunnel) only need the frontend URL.
  app.use(
    createProxyMiddleware(['/api', '/uploads'], {
      target,
      changeOrigin: true,
      proxyTimeout: 300000,
      timeout: 300000,
      logLevel: 'warn',
    })
  );
};
