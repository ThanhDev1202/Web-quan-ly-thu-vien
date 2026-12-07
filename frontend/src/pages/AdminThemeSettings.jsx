import React, { useState, useEffect, useRef } from 'react';
import { useTheme, DEFAULT_THEME, applyThemeToDom } from '../context/ThemeContext';

const PRESETS = [
  {
    name: 'Mặc định (Xanh dương)',
    values: {
      primaryColor: '#2563eb',
      navbarBg: '#1e3a8a',
      navbarBgEnd: '#1e40af',
      backgroundColor: '#f1f5f9',
      textColor: '#1e293b',
    },
  },
  {
    name: 'Xanh lá thiên nhiên',
    values: {
      primaryColor: '#15803d',
      navbarBg: '#14532d',
      navbarBgEnd: '#166534',
      backgroundColor: '#f0fdf4',
      textColor: '#1e293b',
    },
  },
  {
    name: 'Tím hiện đại',
    values: {
      primaryColor: '#7c3aed',
      navbarBg: '#4c1d95',
      navbarBgEnd: '#6d28d9',
      backgroundColor: '#f5f3ff',
      textColor: '#1e293b',
    },
  },
  {
    name: 'Tối giản (Xám đậm)',
    values: {
      primaryColor: '#0f172a',
      navbarBg: '#0f172a',
      navbarBgEnd: '#334155',
      backgroundColor: '#f8fafc',
      textColor: '#0f172a',
    },
  },
  {
    name: 'Ấm áp (Đỏ đô)',
    values: {
      primaryColor: '#be123c',
      navbarBg: '#881337',
      navbarBgEnd: '#9f1239',
      backgroundColor: '#fff1f2',
      textColor: '#1e293b',
    },
  },
];

const FONT_OPTIONS = [
  { label: 'Inter / Hệ thống (Mặc định)', value: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  { label: 'Segoe UI / Sans-serif', value: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif" },
  { label: 'Georgia / Serif (Cổ điển)', value: "Georgia, 'Times New Roman', serif" },
  { label: 'Monospace (Kỹ thuật)', value: "'Consolas', 'Courier New', monospace" },
];

export default function AdminThemeSettings() {
  const { theme, saveTheme, resetTheme } = useTheme();
  const [draft, setDraft] = useState(theme);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    setDraft(theme);
  }, [theme]);

  // Restore latest saved theme only when unmounting the page
  useEffect(() => {
    return () => {
      applyThemeToDom(themeRef.current);
    };
  }, []);

  const updateDraft = (patch) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    applyThemeToDom(next); // Live preview
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const res = await saveTheme(draft);
      setMessage(res?.message || 'Đã lưu giao diện thành công!');
    } catch (err) {
      setError(err.response?.data?.error || 'Không thể lưu giao diện.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Khôi phục giao diện về mặc định?')) return;
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await resetTheme();
      setDraft(DEFAULT_THEME);
      setMessage('Đã khôi phục giao diện mặc định.');
    } catch (err) {
      setError(err.response?.data?.error || 'Không thể khôi phục mặc định.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: '860px' }}>
      <div style={{ marginBottom: '20px' }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: '6px' }}>
          Tùy Chỉnh Giao Diện Hệ Thống
        </h1>
        <p style={{ color: '#64748b', margin: 0 }}>
          Thay đổi tên thư viện, bảng màu, phông chữ và bo góc. Thay đổi sẽ xem trước trực tiếp và áp dụng cho toàn bộ người dùng sau khi lưu.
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

      {/* Presets */}
      <div className="card" style={{ padding: '20px', marginBottom: '20px' }}>
        <h3 style={{ marginTop: 0, marginBottom: '12px' }}>Bộ màu có sẵn (Presets)</h3>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => updateDraft(p.values)}
              style={{
                border: '1px solid #cbd5e1',
                background: '#fff',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '50%',
                  background: p.values.navbarBg,
                  display: 'inline-block',
                }}
              />
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Custom form */}
      <form onSubmit={handleSave} className="card" style={{ padding: '24px' }}>
        <div className="form-group">
          <label className="form-label">Tên website / Thư viện:</label>
          <input
            type="text"
            className="form-control"
            value={draft.siteName}
            maxLength={80}
            onChange={(e) => updateDraft({ siteName: e.target.value })}
            required
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '16px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Màu chủ đạo (Nút / Link):</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="color"
                value={draft.primaryColor}
                onChange={(e) => updateDraft({ primaryColor: e.target.value })}
                style={{ width: '44px', height: '38px', border: 'none', cursor: 'pointer' }}
              />
              <input
                type="text"
                className="form-control"
                value={draft.primaryColor}
                onChange={(e) => updateDraft({ primaryColor: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Màu thanh điều hướng (Đầu):</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="color"
                value={draft.navbarBg}
                onChange={(e) => updateDraft({ navbarBg: e.target.value })}
                style={{ width: '44px', height: '38px', border: 'none', cursor: 'pointer' }}
              />
              <input
                type="text"
                className="form-control"
                value={draft.navbarBg}
                onChange={(e) => updateDraft({ navbarBg: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Màu thanh điều hướng (Cuối):</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="color"
                value={draft.navbarBgEnd}
                onChange={(e) => updateDraft({ navbarBgEnd: e.target.value })}
                style={{ width: '44px', height: '38px', border: 'none', cursor: 'pointer' }}
              />
              <input
                type="text"
                className="form-control"
                value={draft.navbarBgEnd}
                onChange={(e) => updateDraft({ navbarBgEnd: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Màu nền trang:</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="color"
                value={draft.backgroundColor}
                onChange={(e) => updateDraft({ backgroundColor: e.target.value })}
                style={{ width: '44px', height: '38px', border: 'none', cursor: 'pointer' }}
              />
              <input
                type="text"
                className="form-control"
                value={draft.backgroundColor}
                onChange={(e) => updateDraft({ backgroundColor: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Màu chữ chính:</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="color"
                value={draft.textColor}
                onChange={(e) => updateDraft({ textColor: e.target.value })}
                style={{ width: '44px', height: '38px', border: 'none', cursor: 'pointer' }}
              />
              <input
                type="text"
                className="form-control"
                value={draft.textColor}
                onChange={(e) => updateDraft({ textColor: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Phông chữ:</label>
            <select
              className="form-control"
              value={draft.fontFamily}
              onChange={(e) => updateDraft({ fontFamily: e.target.value })}
            >
              {FONT_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Độ bo góc thẻ:</label>
            <select
              className="form-control"
              value={draft.borderRadius}
              onChange={(e) => updateDraft({ borderRadius: e.target.value })}
            >
              <option value="0px">Vuông</option>
              <option value="10px">Mặc định</option>
              <option value="20px">Bo tròn mạnh</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Đang lưu...' : 'Lưu giao diện'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleReset} disabled={saving}>
            Khôi phục mặc định
          </button>
        </div>
      </form>
    </div>
  );
}
