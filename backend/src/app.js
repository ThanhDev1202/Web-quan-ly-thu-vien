const express = require('express');
const cors = require('cors');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { sequelize } = require('./models');
const apiRoutes = require('./routes');

const app = express();
app.set('trust proxy', 1);

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Serve uploaded files (images, PDFs, EPUBs) as binary streams under both /uploads and /api/uploads
const UPLOADS_DIR = path.join(__dirname, '../uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const uploadsStaticOptions = {
  maxAge: '7d',
  setHeaders: (res) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Access-Control-Allow-Origin', '*');
  },
};

app.use('/uploads', express.static(UPLOADS_DIR, uploadsStaticOptions));
app.use('/uploads', (req, res) => {
  res.status(404).json({ error: 'Không tìm thấy tệp tải lên' });
});

app.use('/api/uploads', express.static(UPLOADS_DIR, uploadsStaticOptions));
app.use('/api/uploads', (req, res) => {
  res.status(404).json({ error: 'Không tìm thấy tệp tải lên' });
});

// Mount centralized API routes
app.use('/api', apiRoutes);
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint không tồn tại' });
});

// Serve built React frontend in single-port / LAN / tunnel production mode if present
const FRONTEND_BUILD_DIR = path.join(__dirname, '../../frontend/build');
if (fs.existsSync(path.join(FRONTEND_BUILD_DIR, 'index.html'))) {
  app.use(express.static(FRONTEND_BUILD_DIR));
  app.get('*', (req, res) => {
    res.sendFile(path.join(FRONTEND_BUILD_DIR, 'index.html'));
  });
}

// Global error handler
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.statusCode || 500;
  res.status(status).json({ error: err.message || 'Server error' });
});

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';

sequelize.sync()
  .then(() => {
    app.listen(PORT, HOST, () => {
      console.log(`API listening on http://localhost:${PORT}`);
      const nets = os.networkInterfaces();
      for (const addrs of Object.values(nets)) {
        for (const net of addrs || []) {
          if (net.family === 'IPv4' && !net.internal) {
            console.log(`API accessible on LAN: http://${net.address}:${PORT}`);
          }
        }
      }
    });
  })
  .catch((err) => {
    console.error('Database synchronization failed:', err);
  });
