const express = require('express');
const router = express.Router();
const { verifyToken, authorize } = require('../middleware/auth');
const chatbot = require('../services/chatbot/chatbot.service');
const auditService = require('../services/audit.service');

const wrap = (fn) => async (req, res) => {
  try {
    res.json(await fn(req));
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

const log = (req, action, description) =>
  auditService.createAuditLog({ userId: req.user.id, action, description }).catch(() => {});

// Public: AI Chatbot (Function Calling + Pre-LLM Filters)
router.post('/chat', wrap(async (req) => {
  const question = String(req.body?.prompt || '').trim().slice(0, 600);
  if (!question) {
    const e = new Error('Thiếu nội dung câu hỏi');
    e.statusCode = 400;
    throw e;
  }
  const history = Array.isArray(req.body?.history) ? req.body.history : [];
  return chatbot.chat(question, history);
}));

// Admin only
const admin = [verifyToken, authorize('admin')];

router.get('/status', ...admin, wrap(() => chatbot.getStatus()));

router.post('/enabled', ...admin, wrap(async (req) => {
  const on = !!req.body?.enabled;
  log(req, on ? 'CHATBOT_ENABLE' : 'CHATBOT_DISABLE', on ? 'Bật dịch vụ trợ lý AI' : 'Dừng dịch vụ trợ lý AI');
  return chatbot.setEnabled(on);
}));

router.put('/config', ...admin, wrap(async (req) => {
  log(req, 'CHATBOT_CONFIG_UPDATE', 'Cập nhật cấu hình bộ lọc ngôn từ / FAQ của trợ lý AI');
  return chatbot.updateConfig(req.body || {});
}));

router.post('/reset-defaults', ...admin, wrap(async (req) => {
  log(req, 'CHATBOT_CONFIG_RESET', 'Khôi phục bộ lọc ngôn từ & FAQ mặc định của trợ lý AI');
  return chatbot.resetDefaults();
}));

module.exports = router;
