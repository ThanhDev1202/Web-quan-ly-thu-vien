import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import api, { getFullFileUrl } from '../api/api';
import { useAuth } from '../context/AuthContext';

const fmt = (d) => (d ? new Date(d).toLocaleString('vi-VN') : '');

const URL_REGEX = /(https?:\/\/[^\s]+)/g;

function renderContentWithLinks(text) {
  if (!text) return null;
  const parts = String(text).split(URL_REGEX);
  return parts.map((part, idx) => {
    if (/^https?:\/\/[^\s]+$/.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: '#2563eb', textDecoration: 'underline', wordBreak: 'break-all' }}
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function Composer({ onCreated }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const pickImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return setErr('Chỉ chấp nhận file ảnh');
    if (file.size > 5 * 1024 * 1024) return setErr('Ảnh tối đa 5MB');
    setUploading(true);
    setErr('');
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const res = await api.post('/upload', { fileName: file.name, fileData: reader.result, fileType: 'image' });
        setImageUrl(res.data.fileUrl);
      } catch (ex) {
        setErr(ex.response?.data?.error || 'Tải ảnh thất bại');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      const trimmedLink = linkUrl.trim();
      const finalContent = trimmedLink
        ? `${content.trim()}\n\nLiên kết: ${trimmedLink}`
        : content;
      await api.post('/announcements', { title, content: finalContent, imageUrl: imageUrl || null });
      setTitle(''); setContent(''); setLinkUrl(''); setImageUrl('');
      onCreated();
    } catch (ex) {
      setErr(ex.response?.data?.error || 'Đăng thông báo thất bại');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="card" style={{ padding: 20, marginBottom: 20 }}>
      <h3 style={{ marginTop: 0 }}><i className="fa-solid fa-pen-to-square"></i> Đăng thông báo mới</h3>
      {err && <div style={{ background: '#fee2e2', color: '#991b1b', padding: 8, borderRadius: 8, marginBottom: 10 }}>{err}</div>}
      <input className="form-control" placeholder="Tiêu đề" value={title} maxLength={255}
        onChange={(e) => setTitle(e.target.value)} required style={{ marginBottom: 10 }} />
      <textarea className="form-control" placeholder="Nội dung thông báo (có thể dán trực tiếp đường dẫn https://...)..." rows={5} value={content}
        onChange={(e) => setContent(e.target.value)} required style={{ marginBottom: 10 }} />
      <input
        type="url"
        className="form-control"
        placeholder="Đường dẫn liên kết đính kèm (tùy chọn, VD: https://...)"
        value={linkUrl}
        onChange={(e) => setLinkUrl(e.target.value)}
        style={{ marginBottom: 10 }}
      />
      <div style={{ marginBottom: 10 }}>
        <input type="file" accept="image/*" onChange={pickImage} disabled={uploading} />
        {uploading && <small> Đang tải ảnh...</small>}
        {imageUrl && (
          <div style={{ marginTop: 8 }}>
            <img src={getFullFileUrl(imageUrl)} alt="preview" style={{ maxHeight: 120, borderRadius: 8 }} />
            <button type="button" className="btn btn-secondary btn-sm" style={{ marginLeft: 8 }} onClick={() => setImageUrl('')}>Bỏ ảnh</button>
          </div>
        )}
      </div>
      <button className="btn btn-primary" disabled={saving || uploading}>
        <i className="fa-solid fa-paper-plane"></i> {saving ? 'Đang đăng...' : 'Đăng thông báo'}
      </button>
    </form>
  );
}

export function AnnouncementDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [a, setA] = useState(null);
  const [error, setError] = useState('');
  const isStaff = user?.role === 'admin' || user?.role === 'librarian';

  useEffect(() => {
    setA(null);
    api.get(`/announcements/${id}`).then((r) => setA(r.data))
      .catch((e) => setError(e.response?.data?.error || 'Không tải được thông báo'));
  }, [id]);

  const remove = async () => {
    if (!window.confirm('Xoá thông báo này?')) return;
    await api.delete(`/announcements/${id}`);
    navigate('/announcements');
  };

  return (
    <div className="container" style={{ maxWidth: 800 }}>
      <Link to="/announcements"><i className="fa-solid fa-arrow-left"></i> Quay lại thông báo chung</Link>
      {error && <p style={{ color: '#dc2626' }}>{error}</p>}
      {!a && !error && <p>Đang tải...</p>}
      {a && (
        <article className="card" style={{ padding: 24, marginTop: 12 }}>
          <h2 style={{ marginTop: 0 }}>{a.title}</h2>
          <small style={{ color: '#64748b' }}>{fmt(a.createdAt)}{a.author ? ` · ${a.author}` : ''}</small>
          {a.imageUrl && (
            <img
              src={getFullFileUrl(a.imageUrl)}
              alt=""
              style={{
                maxWidth: '100%',
                maxHeight: 360,
                objectFit: 'contain',
                borderRadius: 10,
                margin: '14px auto',
                display: 'block',
              }}
            />
          )}
          <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7, marginTop: 12 }}>
            {renderContentWithLinks(a.content)}
          </div>
          {isStaff && (
            <button className="btn btn-secondary btn-sm" style={{ color: '#ef4444', marginTop: 18 }} onClick={remove}>
              <i className="fa-solid fa-trash"></i> Xoá thông báo
            </button>
          )}
        </article>
      )}
    </div>
  );
}

export default function Announcements() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isStaff = user?.role === 'admin' || user?.role === 'librarian';

  const load = useCallback(async () => {
    try {
      const res = await api.get('/announcements');
      setItems(res.data);
      setError('');
    } catch (e) {
      setError(e.response?.data?.error || 'Không tải được danh sách thông báo');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="container" style={{ maxWidth: 800 }}>
      <h2><i className="fa-solid fa-bullhorn"></i> Thông báo chung</h2>
      {isStaff && <Composer onCreated={load} />}
      {error && <p style={{ color: '#dc2626' }}>{error}</p>}
      {loading && <p>Đang tải...</p>}
      {!loading && !items.length && !error && <p style={{ color: '#64748b' }}>Chưa có thông báo nào.</p>}

      {items.map((a) => (
        <Link key={a.id} to={`/announcements/${a.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="card" style={{ display: 'flex', gap: 14, padding: 16, marginBottom: 12, cursor: 'pointer' }}>
            {a.imageUrl && (
              <img src={getFullFileUrl(a.imageUrl)} alt="" style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />
            )}
            <div style={{ minWidth: 0 }}>
              <h3 style={{ margin: '0 0 4px' }}>{a.title}</h3>
              <small style={{ color: '#64748b' }}>{fmt(a.createdAt)}{a.author ? ` · ${a.author}` : ''}</small>
              <p style={{ margin: '8px 0 0', color: '#334155' }}>{a.excerpt}</p>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
