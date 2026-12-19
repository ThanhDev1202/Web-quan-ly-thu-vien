import React, { useState, useEffect, useRef } from 'react';
import { useTheme, DEFAULT_THEME, applyThemeToDom } from '../context/ThemeContext';
import LibraryLogo from '../components/LibraryLogo';
import DynamicHeroBackground from '../components/DynamicHeroBackground';
import api, { getFullFileUrl } from '../api/api';

const PRESETS = [
  {
    name: 'Mặc định (Không hiệu ứng)',
    values: {
      primaryColor: '#2563eb',
      navbarBg: '#1e3a8a',
      navbarBgEnd: '#1e40af',
      backgroundColor: '#f1f5f9',
      textColor: '#1e293b',
      heroBgMode: 'static',
      heroBgColor1: '#1e3a8a',
      heroBgColor2: '#1e40af',
      heroBgColor3: '#0ea5e9',
      heroBgOverlay: '0.35',
    },
  },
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

const HOLIDAY_PRESETS = [
  {
    name: 'Giáng Sinh (Tuyết rơi)',
    icon: 'fa-snowflake',
    badgeColor: '#15803d',
    values: {
      primaryColor: '#b91c1c',
      navbarBg: '#14532d',
      navbarBgEnd: '#166534',
      backgroundColor: '#f0fdf4',
      textColor: '#1e293b',
      heroBgMode: 'christmas',
      heroBgColor1: '#14532d',
      heroBgColor2: '#166534',
      heroBgColor3: '#b91c1c',
      heroBgOverlay: '0.32',
    },
  },
  {
    name: 'Lễ Tết (Hoa mai & Lồng đèn)',
    icon: 'fa-fan',
    badgeColor: '#d97706',
    values: {
      primaryColor: '#b91c1c',
      navbarBg: '#991b1b',
      navbarBgEnd: '#b45309',
      backgroundColor: '#fffbeb',
      textColor: '#1e293b',
      heroBgMode: 'tet',
      heroBgColor1: '#991b1b',
      heroBgColor2: '#b91c1c',
      heroBgColor3: '#f59e0b',
      heroBgOverlay: '0.28',
    },
  },
  {
    name: 'Quốc Khánh 2/9 (Sao vàng)',
    icon: 'fa-star',
    badgeColor: '#dc2626',
    values: {
      primaryColor: '#dc2626',
      navbarBg: '#991b1b',
      navbarBgEnd: '#dc2626',
      backgroundColor: '#fef2f2',
      textColor: '#1e293b',
      heroBgMode: 'national_day',
      heroBgColor1: '#991b1b',
      heroBgColor2: '#dc2626',
      heroBgColor3: '#facc15',
      heroBgOverlay: '0.28',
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
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingHeroBg, setUploadingHeroBg] = useState(false);
  const [newHeroUrl, setNewHeroUrl] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);
  const heroBgFileInputRef = useRef(null);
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

  const handleLogoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'image/svg+xml'];
    if (!allowedTypes.includes(file.type)) {
      setError('Vui lòng chọn tệp ảnh hợp lệ (PNG, JPG, WEBP, GIF hoặc SVG).');
      e.target.value = '';
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setError('Dung lượng ảnh logo không được vượt quá 3MB.');
      e.target.value = '';
      return;
    }

    setError('');
    setMessage('');
    setUploadingLogo(true);

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await api.post('/upload', {
          fileName: file.name,
          fileData: reader.result,
          fileType: 'image',
        });
        if (res.data?.fileUrl) {
          updateDraft({ logoUrl: res.data.fileUrl });
          setMessage('Đã tải lên logo! Nhấn "Lưu giao diện" để áp dụng cho toàn hệ thống.');
        }
      } catch (err) {
        setError(err.response?.data?.error || 'Không thể tải lên logo.');
      } finally {
        setUploadingLogo(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.onerror = () => {
      setError('Không thể đọc tệp ảnh logo.');
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleHeroBgFileChange = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'image/svg+xml'];
    const currentImages = Array.isArray(draft.heroBgImages) && draft.heroBgImages.length > 0
      ? draft.heroBgImages
      : draft.heroBgImageUrl
      ? [draft.heroBgImageUrl]
      : [];

    if (currentImages.length >= 12) {
      setError('Tối đa 12 ảnh nền trong danh sách xoay vòng.');
      e.target.value = '';
      return;
    }

    const validFiles = [];
    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        setError('Chỉ hỗ trợ tệp ảnh/GIF (PNG, JPG, WEBP, GIF, SVG).');
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(`Ảnh "${file.name}" vượt quá giới hạn 5MB.`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) {
      e.target.value = '';
      return;
    }

    setError('');
    setMessage('');
    setUploadingHeroBg(true);

    const readAsDataUrl = (file) =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Không thể đọc tệp'));
        reader.readAsDataURL(file);
      });

    try {
      const uploadedUrls = [];
      for (const file of validFiles.slice(0, 12 - currentImages.length)) {
        const fileData = await readAsDataUrl(file);
        const res = await api.post('/upload', {
          fileName: file.name,
          fileData,
          fileType: 'image',
        });
        if (res.data?.fileUrl) {
          uploadedUrls.push(res.data.fileUrl);
        }
      }

      if (uploadedUrls.length > 0) {
        const nextImages = [...currentImages, ...uploadedUrls].slice(0, 12);
        updateDraft({
          heroBgImages: nextImages,
          heroBgImageUrl: nextImages[0] || '',
          heroBgMode: 'image',
        });
        setMessage(`Đã tải lên ${uploadedUrls.length} ảnh nền! Nhấn "Lưu giao diện" để áp dụng.`);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Không thể tải lên hình nền.');
    } finally {
      setUploadingHeroBg(false);
      if (heroBgFileInputRef.current) heroBgFileInputRef.current.value = '';
    }
  };

  const getDraftHeroImages = () => {
    if (Array.isArray(draft.heroBgImages) && draft.heroBgImages.length > 0) {
      return draft.heroBgImages;
    }
    return draft.heroBgImageUrl ? [draft.heroBgImageUrl] : [];
  };

  const handleAddHeroUrl = () => {
    const trimmed = newHeroUrl.trim();
    if (!trimmed) return;
    const current = getDraftHeroImages();
    if (current.length >= 12) {
      setError('Tối đa 12 ảnh nền trong danh sách xoay vòng.');
      return;
    }
    const nextImages = [...current, trimmed];
    updateDraft({
      heroBgImages: nextImages,
      heroBgImageUrl: nextImages[0] || '',
      heroBgMode: 'image',
    });
    setNewHeroUrl('');
    setError('');
  };

  const handleRemoveHeroImage = (idx) => {
    const nextImages = getDraftHeroImages().filter((_, i) => i !== idx);
    updateDraft({
      heroBgImages: nextImages,
      heroBgImageUrl: nextImages[0] || '',
    });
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
          Thay đổi logo thư viện, tên thư viện, bảng màu, phông chữ và bo góc. Thay đổi sẽ xem trước trực tiếp và áp dụng cho toàn bộ người dùng sau khi lưu.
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

        <h3 style={{ marginTop: '18px', marginBottom: '10px', fontSize: '1rem' }}>
          Chủ đề dịp lễ có hiệu ứng (Holiday Patterns)
        </h3>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {HOLIDAY_PRESETS.map((p) => (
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
              <i className={`fa-solid ${p.icon}`} style={{ color: p.badgeColor }}></i>
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Custom form */}
      <form onSubmit={handleSave} className="card" style={{ padding: '24px' }}>
        {/* Logo Thư Viện Section */}
        <div
          style={{
            padding: '18px',
            background: '#f8fafc',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            marginBottom: '22px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
                <i className="fa-solid fa-image" style={{ color: 'var(--primary-color)', marginRight: '8px' }}></i>
                Logo thư viện
              </h3>
              <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#64748b' }}>
                Hiển thị trên thanh menu bên trái (desktop) và thanh tiêu đề di động. Để trống để dùng biểu tượng thư viện mặc định.
              </p>
            </div>
          </div>

          {/* Live Preview */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              flexWrap: 'wrap',
              marginBottom: '16px',
            }}
          >
            {/* Expanded preview */}
            <div
              style={{
                flex: '1 1 260px',
                minHeight: '72px',
                padding: '14px 18px',
                borderRadius: '12px',
                background: `linear-gradient(135deg, ${draft.navbarBg} 0%, ${draft.navbarBgEnd} 100%)`,
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                color: '#ffffff',
                boxShadow: '0 4px 14px rgba(15, 23, 42, 0.16)',
              }}
            >
              <LibraryLogo theme={draft} />
              {draft.logoTextVisible !== false && (
                <span style={{ fontWeight: 800, fontSize: '1.08rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {draft.siteName || 'Smart Library'}
                </span>
              )}
            </div>

            {/* Collapsed preview */}
            <div
              title="Xem trước khi thanh menu thu gọn"
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '12px',
                background: `linear-gradient(180deg, ${draft.navbarBg} 0%, ${draft.navbarBgEnd} 100%)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 14px rgba(15, 23, 42, 0.16)',
                flexShrink: 0,
              }}
            >
              <LibraryLogo theme={draft} />
            </div>
          </div>

          {/* Upload & URL controls */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '14px' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              style={{ display: 'none' }}
              onChange={handleLogoFileChange}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingLogo}
            >
              <i className={`fa-solid ${uploadingLogo ? 'fa-spinner fa-spin' : 'fa-upload'}`}></i>
              {uploadingLogo ? 'Đang tải lên...' : 'Tải ảnh logo từ máy'}
            </button>

            {draft.logoUrl && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => updateDraft({ logoUrl: '' })}
                disabled={uploadingLogo}
              >
                <i className="fa-solid fa-trash-can"></i> Xóa logo (dùng mặc định)
              </button>
            )}
          </div>

          <div className="form-group" style={{ marginBottom: '14px' }}>
            <label className="form-label">Đường dẫn URL logo (hoặc tự động điền khi tải ảnh):</label>
            <input
              type="text"
              className="form-control"
              placeholder="Ví dụ: https://example.com/logo.png hoặc /uploads/logo.png"
              value={draft.logoUrl || ''}
              onChange={(e) => updateDraft({ logoUrl: e.target.value })}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', marginBottom: '12px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Hình dạng khung logo:</label>
              <select
                className="form-control"
                value={draft.logoShape || 'rounded'}
                onChange={(e) => updateDraft({ logoShape: e.target.value })}
              >
                <option value="rounded">Bo góc (Mặc định)</option>
                <option value="circle">Hình tròn</option>
                <option value="square">Hình vuông</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Kích thước logo:</label>
              <select
                className="form-control"
                value={draft.logoSize || 'md'}
                onChange={(e) => updateDraft({ logoSize: e.target.value })}
              >
                <option value="sm">Nhỏ (34px)</option>
                <option value="md">Vừa (40px)</option>
                <option value="lg">Lớn (46px)</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Nền khung logo:</label>
              <select
                className="form-control"
                value={draft.logoBg || 'subtle'}
                onChange={(e) => updateDraft({ logoBg: e.target.value })}
              >
                <option value="subtle">Kính mờ (Mặc định)</option>
                <option value="white">Nền trắng (tốt cho logo tối)</option>
                <option value="transparent">Trong suốt (tốt cho SVG/PNG)</option>
              </select>
            </div>
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500, color: '#334155' }}>
            <input
              type="checkbox"
              checked={draft.logoTextVisible !== false}
              onChange={(e) => updateDraft({ logoTextVisible: e.target.checked })}
              style={{ width: '16px', height: '16px', cursor: 'pointer' }}
            />
            Hiển thị tên thư viện cạnh logo khi mở rộng thanh menu
          </label>
        </div>

        {/* Hình nền động mục Tra cứu Section */}
        <div
          style={{
            padding: '18px',
            background: '#f8fafc',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            marginBottom: '22px',
          }}
        >
          <div style={{ marginBottom: '14px' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
              <i className="fa-solid fa-wand-magic-sparkles" style={{ color: 'var(--primary-color)', marginRight: '8px' }}></i>
              Hình nền động mục Tra cứu
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#64748b' }}>
              Tùy chỉnh hiệu ứng nền chuyển động hoặc ảnh/GIF nền hiển thị tại trang Tra cứu kho sách.
            </p>
          </div>

          {/* Live Preview */}
          <div
            style={{
              position: 'relative',
              height: '150px',
              borderRadius: '12px',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              padding: '16px',
              marginBottom: '16px',
              boxShadow: '0 4px 16px rgba(15, 23, 42, 0.16)',
            }}
          >
            <DynamicHeroBackground theme={draft} />
            <div style={{ position: 'relative', zIndex: 2, color: '#fff', fontWeight: 800, fontSize: '1.05rem', textAlign: 'center' }}>
              {draft.siteName || 'Smart Library'}
            </div>
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                background: 'rgba(255, 255, 255, 0.94)',
                borderRadius: '999px',
                padding: '7px 16px',
                width: 'min(340px, 90%)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '0.82rem',
                color: '#64748b',
                boxShadow: '0 6px 20px rgba(15, 23, 42, 0.2)',
              }}
            >
              <i className="fa-solid fa-magnifying-glass" style={{ color: 'var(--primary-color)' }}></i>
              <span>Tìm kiếm sách, tác giả, ISBN...</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Kiểu hình nền động:</label>
              <select
                className="form-control"
                value={draft.heroBgMode || 'aurora'}
                onChange={(e) => updateDraft({ heroBgMode: e.target.value })}
              >
                <option value="static">Mặc định (Không hiệu ứng)</option>
                <option value="aurora">Sóng cực quang (Aurora)</option>
                <option value="gradient">Dải màu chuyển động (Gradient)</option>
                <option value="particles">Ánh sáng trôi nổi (Particles)</option>
                <option value="christmas">Pattern Giáng Sinh (Tuyết rơi)</option>
                <option value="tet">Pattern Lễ Tết (Hoa mai &amp; Lồng đèn)</option>
                <option value="national_day">Pattern Quốc Khánh (Sao vàng)</option>
                <option value="image">Ảnh nền tự chuyển (Slideshow)</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">
                Thời gian chuyển ảnh ({draft.heroBgSlideInterval ?? 5} giây):
              </label>
              <input
                type="range"
                min="2"
                max="20"
                step="1"
                value={draft.heroBgSlideInterval ?? 5}
                onChange={(e) => updateDraft({ heroBgSlideInterval: Number(e.target.value) })}
                style={{ width: '100%', marginTop: '8px', cursor: 'pointer' }}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">
                Độ tối lớp phủ ({Math.round(Number(draft.heroBgOverlay ?? 0.42) * 100)}%):
              </label>
              <input
                type="range"
                min="0"
                max="0.85"
                step="0.05"
                value={draft.heroBgOverlay ?? '0.42'}
                onChange={(e) => updateDraft({ heroBgOverlay: e.target.value })}
                style={{ width: '100%', marginTop: '8px', cursor: 'pointer' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginBottom: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Màu nền động 1:</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="color"
                  value={draft.heroBgColor1 || '#1e3a8a'}
                  onChange={(e) => updateDraft({ heroBgColor1: e.target.value })}
                  style={{ width: '40px', height: '36px', border: 'none', cursor: 'pointer' }}
                />
                <input
                  type="text"
                  className="form-control"
                  value={draft.heroBgColor1 || '#1e3a8a'}
                  onChange={(e) => updateDraft({ heroBgColor1: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Màu nền động 2:</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="color"
                  value={draft.heroBgColor2 || '#4f46e5'}
                  onChange={(e) => updateDraft({ heroBgColor2: e.target.value })}
                  style={{ width: '40px', height: '36px', border: 'none', cursor: 'pointer' }}
                />
                <input
                  type="text"
                  className="form-control"
                  value={draft.heroBgColor2 || '#4f46e5'}
                  onChange={(e) => updateDraft({ heroBgColor2: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Màu nền động 3:</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="color"
                  value={draft.heroBgColor3 || '#0ea5e9'}
                  onChange={(e) => updateDraft({ heroBgColor3: e.target.value })}
                  style={{ width: '40px', height: '36px', border: 'none', cursor: 'pointer' }}
                />
                <input
                  type="text"
                  className="form-control"
                  value={draft.heroBgColor3 || '#0ea5e9'}
                  onChange={(e) => updateDraft({ heroBgColor3: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '12px' }}>
            <input
              ref={heroBgFileInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              style={{ display: 'none' }}
              onChange={handleHeroBgFileChange}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => heroBgFileInputRef.current?.click()}
              disabled={uploadingHeroBg}
            >
              <i className={`fa-solid ${uploadingHeroBg ? 'fa-spinner fa-spin' : 'fa-images'}`}></i>
              {uploadingHeroBg ? 'Đang tải ảnh lên...' : 'Tải nhiều ảnh nền từ máy (tối đa 12)'}
            </button>

            {getDraftHeroImages().length > 0 && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => updateDraft({ heroBgImages: [], heroBgImageUrl: '', heroBgMode: 'aurora' })}
                disabled={uploadingHeroBg}
              >
                <i className="fa-solid fa-trash-can"></i> Xóa tất cả ảnh
              </button>
            )}
          </div>

          <div className="form-group" style={{ marginBottom: '12px' }}>
            <label className="form-label">Hoặc thêm nhanh ảnh bằng URL:</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                className="form-control"
                placeholder="Ví dụ: https://example.com/library-1.jpg"
                value={newHeroUrl}
                onChange={(e) => setNewHeroUrl(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleAddHeroUrl}
                style={{ whiteSpace: 'nowrap' }}
              >
                <i className="fa-solid fa-plus"></i> Thêm ảnh
              </button>
            </div>
          </div>

          {getDraftHeroImages().length > 0 && (
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#334155', marginBottom: '8px' }}>
                Danh sách ảnh tự xoay ({getDraftHeroImages().length}/12):
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))',
                  gap: '10px',
                }}
              >
                {getDraftHeroImages().map((imgUrl, idx) => (
                  <div
                    key={`${imgUrl}-${idx}`}
                    style={{
                      position: 'relative',
                      height: '74px',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      border: '1px solid #cbd5e1',
                      background: '#e2e8f0',
                    }}
                  >
                    <img
                      src={getFullFileUrl(imgUrl)}
                      alt={`Ảnh nền ${idx + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: '4px',
                        left: '4px',
                        background: 'rgba(15, 23, 42, 0.75)',
                        color: '#fff',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: '999px',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveHeroImage(idx)}
                      title="Xóa ảnh này"
                      style={{
                        position: 'absolute',
                        top: '4px',
                        right: '4px',
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        border: 'none',
                        background: 'rgba(239, 68, 68, 0.9)',
                        color: '#fff',
                        fontSize: '0.72rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <i className="fa-solid fa-xmark"></i>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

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

        <div className="mobile-stack-grid" style={{ gap: '16px', marginBottom: '20px' }}>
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
