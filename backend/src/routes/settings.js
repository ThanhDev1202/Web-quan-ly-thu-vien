const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const { verifyToken, authorize } = require('../middleware/auth');
const auditService = require('../services/audit.service');
const { normalizeMediaUrl } = require('../services/upload.service');

const SETTINGS_FILE = path.join(__dirname, '../../data/theme-settings.json');

const DEFAULT_THEME = {
  siteName: 'Smart Library',
  logoUrl: '',
  logoShape: 'rounded',
  logoSize: 'md',
  logoBg: 'subtle',
  logoTextVisible: true,
  heroBgMode: 'aurora',
  heroBgColor1: '#1e3a8a',
  heroBgColor2: '#4f46e5',
  heroBgColor3: '#0ea5e9',
  heroBgImageUrl: '',
  heroBgImages: [],
  heroBgSlideInterval: 5,
  heroBgOverlay: '0.42',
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
const ALLOWED_LOGO_SHAPES = ['rounded', 'circle', 'square'];
const ALLOWED_LOGO_SIZES = ['sm', 'md', 'lg'];
const ALLOWED_LOGO_BGS = ['transparent', 'subtle', 'white'];
const ALLOWED_HERO_MODES = ['static', 'aurora', 'gradient', 'particles', 'image', 'christmas', 'tet', 'national_day'];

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
    if (body.logoUrl !== undefined) {
      if (body.logoUrl === null || body.logoUrl === '') {
        next.logoUrl = '';
      } else if (typeof body.logoUrl === 'string') {
        const trimmedLogo = body.logoUrl.trim();
        if (!trimmedLogo) {
          next.logoUrl = '';
        } else {
          const normalized = normalizeMediaUrl(trimmedLogo);
          if (
            normalized &&
            (normalized.startsWith('/uploads/') ||
              /^https?:\/\//i.test(normalized) ||
              /^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,/i.test(normalized))
          ) {
            next.logoUrl = normalized.slice(0, 100000);
          }
        }
      }
    }
    if (typeof body.logoShape === 'string' && ALLOWED_LOGO_SHAPES.includes(body.logoShape)) {
      next.logoShape = body.logoShape;
    }
    if (typeof body.logoSize === 'string' && ALLOWED_LOGO_SIZES.includes(body.logoSize)) {
      next.logoSize = body.logoSize;
    }
    if (typeof body.logoBg === 'string' && ALLOWED_LOGO_BGS.includes(body.logoBg)) {
      next.logoBg = body.logoBg;
    }
    if (typeof body.logoTextVisible === 'boolean') {
      next.logoTextVisible = body.logoTextVisible;
    }
    if (typeof body.heroBgMode === 'string' && ALLOWED_HERO_MODES.includes(body.heroBgMode)) {
      next.heroBgMode = body.heroBgMode;
    }
    if (typeof body.heroBgColor1 === 'string' && HEX_COLOR_RE.test(body.heroBgColor1)) {
      next.heroBgColor1 = body.heroBgColor1;
    }
    if (typeof body.heroBgColor2 === 'string' && HEX_COLOR_RE.test(body.heroBgColor2)) {
      next.heroBgColor2 = body.heroBgColor2;
    }
    if (typeof body.heroBgColor3 === 'string' && HEX_COLOR_RE.test(body.heroBgColor3)) {
      next.heroBgColor3 = body.heroBgColor3;
    }
    if (body.heroBgImageUrl !== undefined) {
      if (body.heroBgImageUrl === null || body.heroBgImageUrl === '') {
        next.heroBgImageUrl = '';
      } else if (typeof body.heroBgImageUrl === 'string') {
        const trimmedHero = body.heroBgImageUrl.trim();
        if (!trimmedHero) {
          next.heroBgImageUrl = '';
        } else {
          const normalizedHero = normalizeMediaUrl(trimmedHero);
          if (
            normalizedHero &&
            (normalizedHero.startsWith('/uploads/') ||
              /^https?:\/\//i.test(normalizedHero) ||
              /^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,/i.test(normalizedHero))
          ) {
            next.heroBgImageUrl = normalizedHero.slice(0, 100000);
          }
        }
      }
    }
    if (body.heroBgImages !== undefined) {
      if (Array.isArray(body.heroBgImages)) {
        const sanitizedImages = body.heroBgImages
          .filter((item) => typeof item === 'string' && item.trim())
          .map((item) => normalizeMediaUrl(item.trim()))
          .filter(
            (u) =>
              u &&
              (u.startsWith('/uploads/') ||
                /^https?:\/\//i.test(u) ||
                /^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,/i.test(u))
          )
          .slice(0, 12);
        next.heroBgImages = sanitizedImages;
        next.heroBgImageUrl = sanitizedImages[0] || '';
      }
    }
    if (body.heroBgSlideInterval !== undefined) {
      const sec = Number(body.heroBgSlideInterval);
      if (!Number.isNaN(sec) && sec >= 2 && sec <= 30) {
        next.heroBgSlideInterval = Math.round(sec);
      }
    }
    if (body.heroBgOverlay !== undefined) {
      const num = Number(body.heroBgOverlay);
      if (!Number.isNaN(num) && num >= 0 && num <= 0.85) {
        next.heroBgOverlay = String(num);
      }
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
