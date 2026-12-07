const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const { verifyToken, authorize } = require('../middleware/auth');
const auditService = require('../services/audit.service');

const SETTINGS_FILE = path.join(__dirname, '../../data/theme-settings.json');

const DEFAULT_THEME = {
  siteName: 'Smart Library',
  primaryColor: '#2563eb',
  navbarBg: '#1e3a8a',
  navbarBgEnd: '#1e40af',
  backgroundColor: '#f1f5f9',
  textColor: '#1e293b',
  borderRadius: '10px',
  fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const ALLOWED_RADII = ['0px', '10px', '20px'];

function readTheme() {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const raw = fs.readFileSync(SETTINGS_FILE, 'utf8');
      return { ...DEFAULT_THEME, ...JSON.parse(raw) };
    }
  } catch (err) {
    console.error('Failed to read theme settings:', err);
  }
  return { ...DEFAULT_THEME };
}

function writeTheme(theme) {
  const dir = path.dirname(SETTINGS_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(theme, null, 2), 'utf8');
}

// GET /api/settings/theme – public
router.get('/theme', (req, res) => {
  res.json(readTheme());
});

// PUT /api/settings/theme – admin only
router.put('/theme', verifyToken, authorize('admin'), (req, res) => {
  try {
    const current = readTheme();
    const body = req.body || {};

    const next = { ...current };

    if (typeof body.siteName === 'string' && body.siteName.trim()) {
      next.siteName = body.siteName.trim().slice(0, 80);
    }
    if (typeof body.primaryColor === 'string' && HEX_COLOR_RE.test(body.primaryColor)) {
      next.primaryColor = body.primaryColor;
    }
    if (typeof body.navbarBg === 'string' && HEX_COLOR_RE.test(body.navbarBg)) {
      next.navbarBg = body.navbarBg;
    }
    if (typeof body.navbarBgEnd === 'string' && HEX_COLOR_RE.test(body.navbarBgEnd)) {
      next.navbarBgEnd = body.navbarBgEnd;
    }
    if (typeof body.backgroundColor === 'string' && HEX_COLOR_RE.test(body.backgroundColor)) {
      next.backgroundColor = body.backgroundColor;
    }
    if (typeof body.textColor === 'string' && HEX_COLOR_RE.test(body.textColor)) {
      next.textColor = body.textColor;
    }
    if (typeof body.borderRadius === 'string' && ALLOWED_RADII.includes(body.borderRadius)) {
      next.borderRadius = body.borderRadius;
    }
    if (typeof body.fontFamily === 'string' && body.fontFamily.trim()) {
      next.fontFamily = body.fontFamily.trim().slice(0, 160);
    }

    writeTheme(next);

    auditService
      .createAuditLog({
        userId: req.user.id,
        action: 'THEME_UPDATE',
        description: `Admin cập nhật giao diện hệ thống (siteName: ${next.siteName}, primary: ${next.primaryColor})`,
      })
      .catch(() => {});

    res.json({ message: 'Cập nhật giao diện thành công!', theme: next });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Không thể lưu cài đặt giao diện.' });
  }
});

module.exports = router;
