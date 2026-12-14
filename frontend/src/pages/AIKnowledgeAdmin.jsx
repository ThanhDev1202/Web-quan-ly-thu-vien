import React, { useState, useEffect, useCallback } from 'react';
import api from '../api/api';

const Dot = ({ ok }) => (
  <span
    style={{
      display: 'inline-block',
      width: 10,
      height: 10,
      borderRadius: '50%',
      marginRight: 6,
      background: ok ? '#10b981' : '#ef4444',
    }}
  />
);

export default function AIKnowledgeAdmin() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // Banned words state
  const [newBannedWord, setNewBannedWord] = useState('');
  const [wordSearch, setWordSearch] = useState('');

  // Add new FAQ form
  const [faqTitle, setFaqTitle] = useState('');
  const [faqKeywords, setFaqKeywords] = useState('');
  const [faqReply, setFaqReply] = useState('');

  // Inline edit FAQ state
  const [editingFaqId, setEditingFaqId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editKeywords, setEditKeywords] = useState('');
  const [editReply, setEditReply] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api.get('/chatbot/status');
      setStatus(res.data);
      setError('');
    } catch (e) {
      setError(e.response?.data?.error || 'Không lấy được trạng thái dịch vụ AI');
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load]);

  const runAction = async (method, url, body, successMsg = '') => {
    setBusy(true);
    setNotice('');
    try {
      const res = await api({ method, url, data: body || {} });
      setStatus(res.data);
      setError('');
      if (successMsg) setNotice(successMsg);
    } catch (e) {
      setError(e.response?.data?.error || 'Thao tác thất bại');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleConfig = (key) => {
    if (!status) return;
    runAction(
      'put',
      '/chatbot/config',
      { [key]: !status.config[key] },
      'Đã cập nhật cấu hình bộ lọc AI.'
    );
  };

  const handleAddBannedWord = (e) => {
    e.preventDefault();
    const word = newBannedWord.trim();
    if (!word || !status) return;
    const next = [...(status.config.bannedWords || []), word];
    setNewBannedWord('');
    runAction('put', '/chatbot/config', { bannedWords: next }, `Đã thêm từ khóa lọc "${word}".`);
  };

  const handleRemoveBannedWord = (word) => {
    if (!status) return;
    const next = (status.config.bannedWords || []).filter((w) => w !== word);
    runAction('put', '/chatbot/config', { bannedWords: next }, `Đã xóa từ khóa lọc "${word}".`);
  };

  const handleAddFaq = (e) => {
    e.preventDefault();
    if (!status || !faqKeywords.trim() || !faqReply.trim()) return;
    const nextFaqs = [
      {
        id: `faq_${Date.now()}`,
        title: faqTitle.trim() || 'Câu hỏi thường gặp',
        keywords: faqKeywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
        reply: faqReply.trim(),
      },
      ...(status.config.faqs || []),
    ];
    setFaqTitle('');
    setFaqKeywords('');
    setFaqReply('');
    runAction('put', '/chatbot/config', { faqs: nextFaqs }, 'Đã thêm câu hỏi thường gặp (FAQ) mới.');
  };

  const startEditFaq = (faq) => {
    setEditingFaqId(faq.id);
    setEditTitle(faq.title || '');
    setEditKeywords(Array.isArray(faq.keywords) ? faq.keywords.join(', ') : String(faq.keywords || ''));
    setEditReply(faq.reply || '');
  };

  const cancelEditFaq = () => {
    setEditingFaqId(null);
    setEditTitle('');
    setEditKeywords('');
    setEditReply('');
  };

  const handleSaveEditFaq = (e) => {
    e.preventDefault();
    if (!status || !editingFaqId || !editKeywords.trim() || !editReply.trim()) return;
    const nextFaqs = (status.config.faqs || []).map((f) =>
      f.id === editingFaqId
        ? {
            ...f,
            title: editTitle.trim() || 'Câu hỏi thường gặp',
            keywords: editKeywords
              .split(',')
              .map((k) => k.trim())
              .filter(Boolean),
            reply: editReply.trim(),
          }
        : f
    );
    cancelEditFaq();
    runAction('put', '/chatbot/config', { faqs: nextFaqs }, 'Đã cập nhật nội dung FAQ.');
  };

  const handleRemoveFaq = (id) => {
    if (!status) return;
    const nextFaqs = (status.config.faqs || []).filter((f) => f.id !== id);
    if (editingFaqId === id) cancelEditFaq();
    runAction('put', '/chatbot/config', { faqs: nextFaqs }, 'Đã xóa mục FAQ.');
  };

  const handleResetDefaults = () => {
    if (!window.confirm('Khôi phục toàn bộ bộ lọc ngôn từ và danh sách FAQ về mặc định?')) return;
    cancelEditFaq();
    runAction('post', '/chatbot/reset-defaults', {}, 'Đã khôi phục bộ lọc và FAQ mặc định.');
  };

  if (!status) {
    return (
      <div className="container">
        <p>{error || 'Đang tải trạng thái trợ lý AI...'}</p>
      </div>
    );
  }

  const cfg = status.config || {};
  const bannedWords = cfg.bannedWords || [];
  const filteredWords = wordSearch.trim()
    ? bannedWords.filter((w) => w.toLowerCase().includes(wordSearch.trim().toLowerCase()))
    : bannedWords;
  const faqs = cfg.faqs || [];

  return (
    <div className="container" style={{ maxWidth: 960 }}>
      <h2 style={{ marginBottom: 16 }}>
        <i className="fa-solid fa-robot" style={{ marginRight: 8 }}></i>
        Quản lý Trợ lý AI
      </h2>

      {error && (
        <div style={{ background: '#fee2e2', color: '#991b1b', padding: 12, borderRadius: 8, marginBottom: 14 }}>
          {error}
        </div>
      )}
      {notice && (
        <div style={{ background: '#dcfce7', color: '#166534', padding: 12, borderRadius: 8, marginBottom: 14 }}>
          {notice}
        </div>
      )}

      {/* 1. Service & Ollama Connection Status */}
      <div className="card" style={{ padding: 20, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <p style={{ marginBottom: 6 }}>
              <Dot ok={status.ollamaOnline} />
              Ollama Server: <b>{status.ollamaOnline ? 'Online' : 'Offline'}</b>{' '}
              <code style={{ fontSize: '0.85rem' }}>{status.ollamaUrl}</code>
            </p>
            <p style={{ marginBottom: 6 }}>
              Model LLM: <code>{status.chatModel}</code>{' '}
              {status.ollamaOnline && (
                <span
                  className={`badge ${status.modelAvailable ? 'badge-available' : 'badge-borrowed'}`}
                  style={{ marginLeft: 6 }}
                >
                  {status.modelAvailable ? 'Sẵn sàng' : 'Chưa tải model này'}
                </span>
              )}
            </p>
            <p>
              Trạng thái dịch vụ:{' '}
              <b style={{ color: status.enabled ? '#059669' : '#dc2626' }}>
                {status.enabled ? 'ĐANG CHẠY' : 'ĐÃ DỪNG'}
              </b>
              {status.lastActiveAt && (
                <span style={{ color: '#64748b', marginLeft: 10, fontSize: '0.85rem' }}>
                  (Hoạt động gần nhất: {new Date(status.lastActiveAt).toLocaleString('vi-VN')})
                </span>
              )}
            </p>
            {status.lastError && (
              <p style={{ color: '#dc2626', marginTop: 6, fontSize: '0.88rem' }}>
                Lỗi gần nhất: {status.lastError}
              </p>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ color: status.enabled ? '#ef4444' : '#059669' }}
              disabled={busy}
              onClick={() =>
                runAction(
                  'post',
                  '/chatbot/enabled',
                  { enabled: !status.enabled },
                  status.enabled ? 'Đã tạm dừng trợ lý AI.' : 'Đã bật lại trợ lý AI.'
                )
              }
            >
              <i className={`fa-solid ${status.enabled ? 'fa-power-off' : 'fa-play'}`}></i>
              {status.enabled ? 'Dừng dịch vụ' : 'Bật dịch vụ'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={handleResetDefaults}
            >
              <i className="fa-solid fa-rotate-left"></i> Khôi phục mặc định
            </button>
          </div>
        </div>
      </div>

      {/* 2. Database Access Scope */}
      <div className="card" style={{ padding: 20, marginBottom: 16 }}>
        <h3 style={{ marginBottom: 10, fontSize: '1.05rem' }}>
          <i className="fa-solid fa-database" style={{ marginRight: 8, color: '#2563eb' }}></i>
          Phạm vi truy vấn CSDL (Chỉ đọc)
        </h3>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <span style={{ fontSize: '0.88rem', color: '#475569' }}>Các bảng được phép truy vấn:</span>
          {(status.allowedTables || []).map((tbl) => (
            <span key={tbl} className="badge badge-approved">
              {tbl}
            </span>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
          {(status.tools || []).map((t) => (
            <div
              key={t.name}
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                padding: 12,
                background: '#f8fafc',
              }}
            >
              <div style={{ fontWeight: 700, color: '#1e3a8a', fontFamily: 'monospace', marginBottom: 4 }}>
                {t.name}({(t.parameters || []).join(', ')})
              </div>
              <div style={{ fontSize: '0.82rem', color: '#475569' }}>{t.description}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Pre-LLM Filter & Editable Default Banned Words */}
      <div className="card" style={{ padding: 20, marginBottom: 16 }}>
        <h3 style={{ marginBottom: 12, fontSize: '1.05rem' }}>
          <i className="fa-solid fa-shield-halved" style={{ marginRight: 8, color: '#7c3aed' }}></i>
          Bộ lọc xưng hô & ngôn từ ({bannedWords.length} từ khóa)
        </h3>

        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', marginBottom: 14 }}>
          <input
            type="checkbox"
            checked={!!cfg.profanityFilterEnabled}
            disabled={busy}
            onChange={() => handleToggleConfig('profanityFilterEnabled')}
          />
          <span>
            <b>Bật bộ lọc xưng hô bậy bạ / ngôn từ thiếu lịch sự</b> (chặn ngay trước khi gọi Ollama)
          </span>
        </label>

        <div className="mobile-stack-grid" style={{ marginBottom: 12 }}>
          <form onSubmit={handleAddBannedWord} style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="form-control"
              placeholder="Thêm từ hoặc cụm từ cần chặn..."
              value={newBannedWord}
              onChange={(e) => setNewBannedWord(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={busy || !newBannedWord.trim()}>
              <i className="fa-solid fa-plus"></i> Thêm
            </button>
          </form>
          <input
            type="text"
            className="form-control"
            placeholder="Lọc nhanh từ khóa đang có..."
            value={wordSearch}
            onChange={(e) => setWordSearch(e.target.value)}
          />
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            maxHeight: 200,
            overflowY: 'auto',
            padding: 10,
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            background: '#f8fafc',
          }}
        >
          {filteredWords.length === 0 ? (
            <span style={{ fontSize: '0.84rem', color: '#64748b' }}>Không có từ khóa phù hợp.</span>
          ) : (
            filteredWords.map((word) => (
              <span
                key={word}
                className="badge badge-borrowed"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                {word}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRemoveBannedWord(word)}
                  style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontWeight: 700 }}
                  title="Xóa từ khóa này"
                >
                  ×
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {/* 4. Editable Default & Custom FAQs */}
      <div className="card" style={{ padding: 20, marginBottom: 16 }}>
        <h3 style={{ marginBottom: 12, fontSize: '1.05rem' }}>
          <i className="fa-solid fa-bolt" style={{ marginRight: 8, color: '#059669' }}></i>
          Câu hỏi thường gặp (FAQ) ({faqs.length} mục)
        </h3>

        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', marginBottom: 14 }}>
          <input
            type="checkbox"
            checked={!!cfg.faqEnabled}
            disabled={busy}
            onChange={() => handleToggleConfig('faqEnabled')}
          />
          <span>
            <b>Bật trả lời nhanh câu hỏi thường gặp (FAQ) & chào hỏi</b> (giảm tải cho Ollama)
          </span>
        </label>

        {/* Add new FAQ */}
        <form
          onSubmit={handleAddFaq}
          style={{
            display: 'grid',
            gap: 8,
            marginBottom: 16,
            padding: 14,
            background: '#f8fafc',
            borderRadius: 8,
            border: '1px solid #e2e8f0',
          }}
        >
          <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Thêm mục FAQ mới</div>
          <div className="mobile-stack-grid">
            <input
              type="text"
              className="form-control"
              placeholder="Tiêu đề FAQ (vd: Quy định thẻ thư viện)"
              value={faqTitle}
              onChange={(e) => setFaqTitle(e.target.value)}
            />
            <input
              type="text"
              className="form-control"
              placeholder="Từ khóa kích hoạt, phân cách dấu phẩy (vd: lam the, the thu vien)"
              value={faqKeywords}
              onChange={(e) => setFaqKeywords(e.target.value)}
              required
            />
          </div>
          <textarea
            className="form-control"
            rows={2}
            placeholder="Nội dung trả lời nhanh..."
            value={faqReply}
            onChange={(e) => setFaqReply(e.target.value)}
            required
          />
          <div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
              <i className="fa-solid fa-plus"></i> Thêm FAQ
            </button>
          </div>
        </form>

        {/* Existing FAQs (Default + Custom, all editable) */}
        {faqs.length === 0 ? (
          <p style={{ fontSize: '0.84rem', color: '#64748b' }}>Chưa có mục FAQ nào.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {faqs.map((f) => (
              <div
                key={f.id}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 8,
                  padding: 14,
                  background: '#ffffff',
                }}
              >
                {editingFaqId === f.id ? (
                  <form onSubmit={handleSaveEditFaq} style={{ display: 'grid', gap: 8 }}>
                    <div className="mobile-stack-grid">
                      <input
                        type="text"
                        className="form-control"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Tiêu đề FAQ"
                      />
                      <input
                        type="text"
                        className="form-control"
                        value={editKeywords}
                        onChange={(e) => setEditKeywords(e.target.value)}
                        placeholder="Từ khóa (phân cách bằng dấu phẩy)"
                        required
                      />
                    </div>
                    <textarea
                      className="form-control"
                      rows={4}
                      value={editReply}
                      onChange={(e) => setEditReply(e.target.value)}
                      required
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                        <i className="fa-solid fa-check"></i> Lưu thay đổi
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={cancelEditFaq}>
                        Hủy
                      </button>
                    </div>
                  </form>
                ) : (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>{f.title}</div>
                      <div style={{ fontSize: '0.8rem', color: '#2563eb', marginBottom: 6 }}>
                        Từ khóa: {(f.keywords || []).join(', ')}
                      </div>
                      <div style={{ fontSize: '0.86rem', color: '#334155', whiteSpace: 'pre-wrap' }}>
                        {f.reply}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busy}
                        onClick={() => startEditFaq(f)}
                        title="Chỉnh sửa"
                      >
                        <i className="fa-solid fa-pen"></i>
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={busy}
                        onClick={() => handleRemoveFaq(f.id)}
                        title="Xóa"
                      >
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
