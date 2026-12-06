import React, { useState, useEffect, useCallback } from 'react';
import api from '../api/api';
import { useAuth } from '../context/AuthContext';

const CATEGORY_LABELS = {
  general: 'Góp ý chung',
  book: 'Sách / Tài liệu',
  service: 'Dịch vụ thư viện',
  system: 'Lỗi hệ thống',
};

const STATUS_META = {
  pending: { label: 'Chờ xử lý', bg: '#fef3c7', color: '#b45309' },
  in_progress: { label: 'Đang xử lý', bg: '#dbeafe', color: '#1d4ed8' },
  resolved: { label: 'Đã giải quyết', bg: '#dcfce7', color: '#15803d' },
};

export default function Feedbacks() {
  const { user } = useAuth();
  const isStaff = user?.role === 'admin' || user?.role === 'librarian';

  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Reader create form
  const [form, setForm] = useState({
    title: '',
    category: 'general',
    content: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // Staff reply state per feedback id
  const [replyDrafts, setReplyDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);

  const showToast = (msg, isErr = false) => {
    if (isErr) {
      setError(msg);
      setMessage('');
    } else {
      setMessage(msg);
      setError('');
    }
    setTimeout(() => {
      setMessage('');
      setError('');
    }, 5000);
  };

  const loadFeedbacks = useCallback(async () => {
    setLoading(true);
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const res = await api.get('/feedbacks', { params });
      const rows = Array.isArray(res.data) ? res.data : [];
      setList(rows);
      if (isStaff) {
        setReplyDrafts((prev) => {
          const next = { ...prev };
          for (const item of rows) {
            if (!next[item.id]) {
              next[item.id] = {
                status: item.status || 'pending',
                reply: item.reply || '',
              };
            }
          }
          return next;
        });
      }
    } catch (err) {
      showToast(err.response?.data?.error || 'Không thể tải danh sách phản ánh.', true);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, isStaff]);

  useEffect(() => {
    loadFeedbacks();
  }, [loadFeedbacks]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      showToast('Vui lòng nhập đầy đủ tiêu đề và nội dung phản ánh.', true);
      return;
    }

    try {
      setSubmitting(true);
      await api.post('/feedbacks', {
        title: form.title.trim(),
        category: form.category,
        content: form.content.trim(),
      });
      setForm({ title: '', category: 'general', content: '' });
      showToast('Đã gửi phản ánh đến thủ thư và quản trị viên!');
      loadFeedbacks();
    } catch (err) {
      showToast(err.response?.data?.error || 'Gửi phản ánh thất bại.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplySubmit = async (id) => {
    const draft = replyDrafts[id];
    if (!draft) return;

    try {
      setSavingId(id);
      await api.put(`/feedbacks/${id}/reply`, {
        status: draft.status,
        reply: draft.reply,
      });
      showToast(`Đã cập nhật phản hồi cho phản ánh #${id}.`);
      loadFeedbacks();
    } catch (err) {
      showToast(err.response?.data?.error || 'Cập nhật phản hồi thất bại.', true);
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Bạn có chắc muốn xóa phản ánh này?')) return;
    try {
      await api.delete(`/feedbacks/${id}`);
      showToast('Đã xóa phản ánh.');
      loadFeedbacks();
    } catch (err) {
      showToast(err.response?.data?.error || 'Không thể xóa phản ánh.', true);
    }
  };

  return (
    <div className="container">
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '1.8rem', color: '#0f172a', fontWeight: 800, marginBottom: '6px' }}>
          <i className="fa-solid fa-comment-dots" style={{ color: '#2563eb', marginRight: '10px' }}></i>
          {isStaff ? 'Quản Lý Phản Ánh Từ Độc Giả' : 'Gửi Phản Ánh Đến Thư Viện'}
        </h1>
        <p style={{ color: '#64748b', margin: 0 }}>
          {isStaff
            ? 'Xem, cập nhật trạng thái xử lý và phản hồi các góp ý/phản ánh của độc giả.'
            : 'Gửi góp ý, báo lỗi sách hoặc phản ánh dịch vụ trực tiếp đến thủ thư và quản trị viên.'}
        </p>
      </div>

      {message && (
        <div style={{ background: '#dcfce7', color: '#15803d', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px', fontWeight: 500 }}>
          {message}
        </div>
      )}

      {error && (
        <div style={{ background: '#fee2e2', color: '#b91c1c', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px', fontWeight: 500 }}>
          {error}
        </div>
      )}

      {/* Reader Form */}
      {!isStaff && (
        <div style={{ background: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.05)', marginBottom: '28px' }}>
          <h3 style={{ marginTop: 0, marginBottom: '16px', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <i className="fa-solid fa-paper-plane"></i> Tạo Phản Ánh Mới
          </h3>
          <form onSubmit={handleCreate}>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">Tiêu đề phản ánh *:</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="VD: Sách bị rách trang, góp ý giờ mở cửa..."
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  maxLength={255}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Danh mục:</label>
                <select
                  className="form-control"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Nội dung chi tiết *:</label>
              <textarea
                className="form-control"
                rows="4"
                placeholder="Mô tả chi tiết vấn đề hoặc góp ý của bạn để thủ thư và admin hỗ trợ..."
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <i className="fa-solid fa-paper-plane"></i>
              {submitting ? 'Đang gửi...' : 'Gửi phản ánh'}
            </button>
          </form>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="tabs-container" style={{ marginBottom: '20px' }}>
        {[
          { key: '', label: 'Tất cả' },
          { key: 'pending', label: 'Chờ xử lý' },
          { key: 'in_progress', label: 'Đang xử lý' },
          { key: 'resolved', label: 'Đã giải quyết' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`tab-btn ${statusFilter === tab.key ? 'active' : ''}`}
            onClick={() => setStatusFilter(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Feedback List */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
          <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: '8px' }}></i>
          Đang tải danh sách phản ánh...
        </div>
      ) : list.length === 0 ? (
        <div style={{ background: '#fff', padding: '40px', borderRadius: '12px', border: '1px solid #e2e8f0', textAlign: 'center', color: '#64748b' }}>
          {isStaff ? 'Chưa có phản ánh nào từ độc giả.' : 'Bạn chưa gửi phản ánh nào.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {list.map((item) => {
            const st = STATUS_META[item.status] || STATUS_META.pending;
            const draft = replyDrafts[item.id] || { status: item.status, reply: item.reply || '' };

            return (
              <div
                key={item.id}
                style={{
                  background: '#fff',
                  padding: '20px',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1.05rem', color: '#0f172a' }}>
                        #{item.id} - {item.title}
                      </strong>
                      <span className="badge" style={{ background: '#ede9fe', color: '#6d28d9' }}>
                        {CATEGORY_LABELS[item.category] || item.category}
                      </span>
                      <span className="badge" style={{ background: st.bg, color: st.color }}>
                        {st.label}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '4px' }}>
                      {isStaff && item.sender && (
                        <span>
                          <i className="fa-solid fa-user" style={{ marginRight: '4px' }}></i>
                          <strong>{item.sender.fullName}</strong> ({item.sender.username} · {item.sender.email}) ·{' '}
                        </span>
                      )}
                      <i className="fa-regular fa-clock" style={{ marginRight: '4px' }}></i>
                      {item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : ''}
                    </div>
                  </div>

                  {(isStaff || item.status === 'pending') && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDelete(item.id)}
                      title="Xóa phản ánh"
                    >
                      <i className="fa-solid fa-trash"></i>
                    </button>
                  )}
                </div>

                <div style={{ whiteSpace: 'pre-wrap', color: '#334155', lineHeight: 1.6, background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                  {item.content}
                </div>

                {/* Display reply for Reader */}
                {!isStaff && item.reply && (
                  <div style={{ marginTop: '12px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '12px 14px' }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#15803d', marginBottom: '4px' }}>
                      <i className="fa-solid fa-reply" style={{ marginRight: '6px' }}></i>
                      Phản hồi từ {item.responder?.fullName || 'Thư viện'} ({item.responder?.role || 'staff'})
                      {item.repliedAt && (
                        <span style={{ fontWeight: 400, color: '#64748b', marginLeft: '8px' }}>
                          {new Date(item.repliedAt).toLocaleString('vi-VN')}
                        </span>
                      )}
                    </div>
                    <div style={{ whiteSpace: 'pre-wrap', color: '#14532d', fontSize: '0.92rem' }}>
                      {item.reply}
                    </div>
                  </div>
                )}

                {/* Staff Reply Form */}
                {isStaff && (
                  <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px dashed #cbd5e1' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr auto', gap: '10px', alignItems: 'start' }}>
                      <select
                        className="form-control"
                        value={draft.status}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, status: e.target.value },
                          }))
                        }
                      >
                        <option value="pending">Chờ xử lý</option>
                        <option value="in_progress">Đang xử lý</option>
                        <option value="resolved">Đã giải quyết</option>
                      </select>

                      <textarea
                        className="form-control"
                        rows="2"
                        placeholder="Nhập nội dung phản hồi cho độc giả..."
                        value={draft.reply}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, reply: e.target.value },
                          }))
                        }
                      />

                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={savingId === item.id}
                        onClick={() => handleReplySubmit(item.id)}
                        style={{ height: '38px' }}
                      >
                        <i className="fa-solid fa-check"></i>
                        {savingId === item.id ? 'Đang lưu...' : 'Lưu phản hồi'}
                      </button>
                    </div>
                    {item.responder && item.repliedAt && (
                      <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '6px' }}>
                        Cập nhật lần cuối bởi <strong>{item.responder.fullName}</strong> lúc{' '}
                        {new Date(item.repliedAt).toLocaleString('vi-VN')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
