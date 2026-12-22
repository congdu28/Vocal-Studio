const express = require('express');
const cors = require('cors');
const os = require('os');
const path = require('path');
const fs = require('fs');
const studioRouter = require('./routes/studio');
const { ensureTmpDir, cleanupOldFiles } = require('./services/processor');

function createApp() {
  ensureTmpDir();
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  app.use('/api', studioRouter);

  // Phục vụ bản Web đã build (app/dist) nếu có
  const webDistDir = path.resolve(__dirname, '../../app/dist');
  if (fs.existsSync(webDistDir)) {
    app.use(express.static(webDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(webDistDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        name: 'Vocal Studio Engine',
        status: 'running',
        hint: 'Mở app Vocal Studio trên điện thoại và nhập địa chỉ IP LAN của máy tính này.',
      });
    });
  }

  // Xử lý lỗi multer / server
  app.use((err, _req, res, _next) => {
    console.error('[Server Error]', err);
    res.status(err.status || 500).json({
      error: err.message || 'Đã xảy ra lỗi không xác định trên server.',
    });
  });

  return app;
}

function getLanAddresses() {
  const interfaces = os.networkInterfaces();
  const urls = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        urls.push(iface.address);
      }
    }
  }
  return urls;
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 4000;
  const HOST = '0.0.0.0';
  const app = createApp();

  // Dọn file tạm định kỳ mỗi 30 phút
  cleanupOldFiles();
  setInterval(() => cleanupOldFiles(), 30 * 60 * 1000).unref();

  app.listen(PORT, HOST, () => {
    const lanIps = getLanAddresses();
    console.log('');
    console.log('🎤 Vocal Studio Engine đang chạy!');
    console.log(`   Trên máy tính : http://localhost:${PORT}`);
    if (lanIps.length > 0) {
      lanIps.forEach((ip) => {
        console.log(`   Trên điện thoại (cùng Wi-Fi): http://${ip}:${PORT}`);
      });
    }
    console.log('');
  });
}

module.exports = { createApp };
