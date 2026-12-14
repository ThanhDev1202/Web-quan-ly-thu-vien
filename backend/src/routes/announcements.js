const express = require('express');
const router = express.Router();
const { verifyToken, authorize } = require('../middleware/auth');
const { Announcement, User } = require('../models');
const auditService = require('../services/audit.service');
const { normalizeMediaUrl } = require('../services/upload.service');

const staff = authorize('admin', 'librarian');
const include = [{ model: User, as: 'author', attributes: ['id', 'fullName'] }];

const excerpt = (text, n = 160) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n).trimEnd() + '…' : t;
};

const toPreview = (a) => ({
  id: a.id,
  title: a.title,
  excerpt: excerpt(a.content),
  imageUrl: a.imageUrl,
  createdAt: a.get('created_at'),
  author: a.author ? a.author.fullName : null,
});

const log = (req, action, description) =>
  auditService.createAuditLog({ userId: req.user.id, action, description }).catch(() => {});

const fail = (res, err) => res.status(err.statusCode || 500).json({ error: err.message });

// GET /api/announcements?limit=  – danh sách xem trước (mọi user đã đăng nhập)
router.get('/', verifyToken, async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
    const rows = await Announcement.findAll({ include, order: [['id', 'DESC']], limit });
    res.json(rows.map(toPreview));
  } catch (err) { fail(res, err); }
});

// GET /api/announcements/:id – chi tiết
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const a = await Announcement.findByPk(req.params.id, { include });
    if (!a) return res.status(404).json({ error: 'Không tìm thấy thông báo' });
    res.json({ ...toPreview(a), content: a.content });
  } catch (err) { fail(res, err); }
});

// POST /api/announcements – tạo (admin, librarian)
router.post('/', verifyToken, staff, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const content = String(req.body?.content || '').trim();
    if (!title || !content) return res.status(400).json({ error: 'Cần nhập tiêu đề và nội dung' });
    if (title.length > 255) return res.status(400).json({ error: 'Tiêu đề tối đa 255 ký tự' });
    const normalizedImg = normalizeMediaUrl(req.body?.imageUrl);
    const imageUrl = normalizedImg ? String(normalizedImg).slice(0, 255) : null;
    const a = await Announcement.create({ authorId: req.user.id, title, content, imageUrl });
    log(req, 'ANNOUNCEMENT_CREATE', `Đăng thông báo #${a.id}: ${title}`);
    res.status(201).json(toPreview(await Announcement.findByPk(a.id, { include })));
  } catch (err) { fail(res, err); }
});

// DELETE /api/announcements/:id – xoá (admin, librarian)
router.delete('/:id', verifyToken, staff, async (req, res) => {
  try {
    const a = await Announcement.findByPk(req.params.id);
    if (!a) return res.status(404).json({ error: 'Không tìm thấy thông báo' });
    await a.destroy();
    log(req, 'ANNOUNCEMENT_DELETE', `Xoá thông báo #${a.id}: ${a.title}`);
    res.json({ message: 'Đã xoá' });
  } catch (err) { fail(res, err); }
});

module.exports = router;
