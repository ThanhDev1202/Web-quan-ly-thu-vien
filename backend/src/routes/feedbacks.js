const express = require('express');
const router = express.Router();
const { verifyToken, authorize } = require('../middleware/auth');
const { Feedback, User } = require('../models');
const auditService = require('../services/audit.service');

const staff = authorize('admin', 'librarian');
const ALLOWED_CATEGORIES = ['general', 'book', 'service', 'system'];
const ALLOWED_STATUSES = ['pending', 'in_progress', 'resolved'];

const include = [
  { model: User, as: 'sender', attributes: ['id', 'username', 'fullName', 'email'] },
  { model: User, as: 'responder', attributes: ['id', 'username', 'fullName', 'role'] },
];

const formatFeedback = (f) => ({
  id: f.id,
  userId: f.userId,
  title: f.title,
  category: f.category,
  content: f.content,
  status: f.status,
  reply: f.reply,
  repliedBy: f.repliedBy,
  repliedAt: f.repliedAt,
  createdAt: f.get('created_at'),
  updatedAt: f.get('updated_at'),
  sender: f.sender
    ? {
        id: f.sender.id,
        username: f.sender.username,
        fullName: f.sender.fullName,
        email: f.sender.email,
      }
    : null,
  responder: f.responder
    ? {
        id: f.responder.id,
        username: f.responder.username,
        fullName: f.responder.fullName,
        role: f.responder.role,
      }
    : null,
});

const log = (req, action, description) =>
  auditService.createAuditLog({ userId: req.user.id, action, description }).catch(() => {});

const fail = (res, err) =>
  res.status(err.statusCode || 500).json({ error: err.message });

// GET /api/feedbacks – reader sees own feedbacks; admin/librarian sees all
router.get('/', verifyToken, async (req, res) => {
  try {
    const where = {};
    if (req.user.role === 'reader') {
      where.userId = req.user.id;
    }
    if (req.query.status && ALLOWED_STATUSES.includes(req.query.status)) {
      where.status = req.query.status;
    }

    const rows = await Feedback.findAll({
      where,
      include,
      order: [['id', 'DESC']],
    });
    res.json(rows.map(formatFeedback));
  } catch (err) {
    fail(res, err);
  }
});

// POST /api/feedbacks – reader creates a feedback
router.post('/', verifyToken, authorize('reader'), async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const content = String(req.body?.content || '').trim();
    const category = ALLOWED_CATEGORIES.includes(req.body?.category)
      ? req.body.category
      : 'general';

    if (!title || !content) {
      return res.status(400).json({ error: 'Vui lòng nhập tiêu đề và nội dung phản ánh.' });
    }
    if (title.length > 255) {
      return res.status(400).json({ error: 'Tiêu đề tối đa 255 ký tự.' });
    }

    const created = await Feedback.create({
      userId: req.user.id,
      title,
      category,
      content,
      status: 'pending',
    });

    log(req, 'FEEDBACK_CREATE', `Độc giả gửi phản ánh #${created.id}: ${title}`);
    const full = await Feedback.findByPk(created.id, { include });
    res.status(201).json(formatFeedback(full));
  } catch (err) {
    fail(res, err);
  }
});

// PUT /api/feedbacks/:id/reply – admin or librarian replies / updates status
router.put('/:id/reply', verifyToken, staff, async (req, res) => {
  try {
    const feedback = await Feedback.findByPk(req.params.id);
    if (!feedback) {
      return res.status(404).json({ error: 'Không tìm thấy phản ánh.' });
    }

    const reply = req.body?.reply !== undefined ? String(req.body.reply).trim() : feedback.reply;
    const status = req.body?.status && ALLOWED_STATUSES.includes(req.body.status)
      ? req.body.status
      : feedback.status;

    await feedback.update({
      reply: reply || null,
      status,
      repliedBy: req.user.id,
      repliedAt: new Date(),
    });

    log(req, 'FEEDBACK_REPLY', `Phản hồi phản ánh #${feedback.id} (trạng thái: ${status})`);
    const full = await Feedback.findByPk(feedback.id, { include });
    res.json(formatFeedback(full));
  } catch (err) {
    fail(res, err);
  }
});

// DELETE /api/feedbacks/:id – admin/librarian can delete any; reader can delete own pending feedback
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const feedback = await Feedback.findByPk(req.params.id);
    if (!feedback) {
      return res.status(404).json({ error: 'Không tìm thấy phản ánh.' });
    }

    const isStaff = req.user.role === 'admin' || req.user.role === 'librarian';
    const isOwner = Number(feedback.userId) === Number(req.user.id);

    if (!isStaff && (!isOwner || feedback.status !== 'pending')) {
      return res.status(403).json({ error: 'Bạn không có quyền xóa phản ánh này.' });
    }

    await feedback.destroy();
    log(req, 'FEEDBACK_DELETE', `Xóa phản ánh #${feedback.id}: ${feedback.title}`);
    res.json({ message: 'Đã xóa phản ánh.' });
  } catch (err) {
    fail(res, err);
  }
});

module.exports = router;
