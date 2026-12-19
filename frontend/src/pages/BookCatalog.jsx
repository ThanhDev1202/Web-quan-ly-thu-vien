import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api, { getFullFileUrl } from '../api/api';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import DynamicHeroBackground from '../components/DynamicHeroBackground';
import LibraryLogo from '../components/LibraryLogo';

const NO_COVER_FALLBACK =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="280" height="200" viewBox="0 0 280 200"><rect width="100%" height="100%" fill="#f1f5f9"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="16">No Cover</text></svg>'
  );

export default function BookCatalog() {
  const { theme } = useTheme();
  const { isAuthenticated } = useAuth();

  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [copies, setCopies] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [browseAll, setBrowseAll] = useState(false);
  const [loading, setLoading] = useState(true);

  const siteName = theme?.siteName || 'Smart Library';

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [bookRes, catRes, copyRes] = await Promise.all([
        api.get('/books'),
        api.get('/categories').catch(() => ({ data: [] })),
        api.get('/copies').catch(() => ({ data: [] })),
      ]);
      setBooks(Array.isArray(bookRes.data) ? bookRes.data : []);
      setCategories(Array.isArray(catRes.data) ? catRes.data : []);
      setCopies(Array.isArray(copyRes.data) ? copyRes.data : []);
    } catch (err) {
      console.error('Error fetching data', err);
    } finally {
      setLoading(false);
    }
  };

  const getAvailableCopies = (book) => {
    if (book.BookCopies) {
      return book.BookCopies.filter((c) => c.status === 'available');
    }
    return copies.filter((c) => c.bookId === book.id && c.status === 'available');
  };

  const getTotalCopiesCount = (book) => {
    if (book.BookCopies) return book.BookCopies.length;
    return copies.filter((c) => c.bookId === book.id).length;
  };

  const showResults =
    browseAll ||
    search.trim() !== '' ||
    selectedCategory !== '' ||
    selectedStatus !== '';

  const filteredBooks = books.filter((b) => {
    const q = search.trim().toLowerCase();
    const authorText = Array.isArray(b.Authors)
      ? b.Authors.map((a) => a.name).join(' ').toLowerCase()
      : '';
    const matchSearch =
      !q ||
      b.title.toLowerCase().includes(q) ||
      (b.isbn && b.isbn.toLowerCase().includes(q)) ||
      (b.publisher && b.publisher.toLowerCase().includes(q)) ||
      authorText.includes(q);

    const matchCat =
      !selectedCategory || String(b.categoryId) === String(selectedCategory);

    const availCount = getAvailableCopies(b).length;
    const hasOnline = b.BookPreviews && b.BookPreviews.length > 0;
    const matchStatus =
      !selectedStatus ||
      (selectedStatus === 'available' && availCount > 0) ||
      (selectedStatus === 'online' && hasOnline);

    return matchSearch && matchCat && matchStatus;
  });

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setBrowseAll(true);
  };

  const handleResetSearch = () => {
    setSearch('');
    setSelectedCategory('');
    setSelectedStatus('');
    setBrowseAll(false);
  };

  const totalCopiesAll = books.reduce(
    (sum, b) => sum + getTotalCopiesCount(b),
    0
  );
  const onlineBooksCount = books.filter(
    (b) => b.BookPreviews && b.BookPreviews.length > 0
  ).length;

  return (
    <div className="catalog-page">
      {/* ================================================================
          Hero Section with Dynamic Animated Background & Centered Search
          ================================================================ */}
      <section
        className={`catalog-hero ${
          showResults ? 'catalog-hero-compact' : 'catalog-hero-full'
        }`}
      >
        <DynamicHeroBackground theme={theme} />

        <div className="catalog-hero-inner">
          {!showResults && (
            <div className="catalog-hero-header">
              <div className="catalog-hero-logo">
                <LibraryLogo theme={theme} sizeOverride={54} />
              </div>
              <h1 className="catalog-hero-title">{siteName}</h1>
              <p className="catalog-hero-subtitle">
                Tra cứu kho sách, đọc thử tài liệu điện tử trực tuyến và đăng ký mượn sách nhanh chóng
              </p>
            </div>
          )}

          {showResults && (
            <div className="catalog-compact-title-row">
              <h1 className="catalog-compact-title">
                <i className="fa-solid fa-magnifying-glass"></i> Tra Cứu Kho Sách
              </h1>
              <button
                type="button"
                className="catalog-back-btn"
                onClick={handleResetSearch}
              >
                <i className="fa-solid fa-arrow-left"></i> Quay lại trang chính
              </button>
            </div>
          )}

          {/* Centered Search + Filter Bar */}
          <form className="catalog-search-hub" onSubmit={handleSearchSubmit}>
            <div className="catalog-search-input-wrap">
              <i className="fa-solid fa-magnifying-glass catalog-search-icon"></i>
              <input
                type="text"
                className="catalog-search-input"
                placeholder="Tìm sách theo tiêu đề, tác giả, ISBN, nhà xuất bản..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="catalog-clear-input"
                  onClick={() => setSearch('')}
                  title="Xóa từ khóa"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              )}
            </div>

            <div className="catalog-search-filters">
              <select
                className="catalog-filter-select"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label="Lọc theo thể loại"
              >
                <option value="">Tất cả thể loại</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                className="catalog-filter-select"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                aria-label="Lọc theo trạng thái"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="available">Còn sách tại quầy</option>
                <option value="online">Có bản đọc online</option>
              </select>

              <button type="submit" className="btn btn-primary catalog-search-btn">
                <i className="fa-solid fa-magnifying-glass"></i> Tìm kiếm
              </button>
            </div>
          </form>
        </div>

        {!showResults && (
          <a href="#library-info" className="catalog-scroll-cue">
            <span>Thông tin chung về thư viện</span>
            <i className="fa-solid fa-chevron-down"></i>
          </a>
        )}
      </section>

      {/* ================================================================
          Book Results Grid (only shown after user searches or filters)
          ================================================================ */}
      {showResults ? (
        <div className="container">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              marginBottom: '6px',
            }}
          >
            <div style={{ color: '#475569', fontSize: '0.94rem' }}>
              Tìm thấy <strong>{filteredBooks.length}</strong> đầu sách phù hợp
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleResetSearch}
            >
              <i className="fa-solid fa-rotate-left"></i> Xóa bộ lọc
            </button>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '60px', color: '#64748b' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: '2rem' }}></i>
              <p style={{ marginTop: '12px' }}>Đang tải danh sách sách...</p>
            </div>
          ) : filteredBooks.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '60px',
                background: 'white',
                borderRadius: '12px',
                marginTop: '20px',
                border: '1px solid #e2e8f0',
              }}
            >
              <i className="fa-solid fa-book-open" style={{ fontSize: '3rem', color: '#cbd5e1' }}></i>
              <p style={{ marginTop: '12px', color: '#64748b' }}>
                Không tìm thấy cuốn sách nào phù hợp.
              </p>
            </div>
          ) : (
            <div className="grid">
              {filteredBooks.map((book) => {
                const availCopies = getAvailableCopies(book);
                const totalCopies = getTotalCopiesCount(book);
                const hasPreview = book.BookPreviews && book.BookPreviews.length > 0;

                return (
                  <div key={book.id} className="card">
                    <Link
                      to={`/books/${book.id}`}
                      style={{
                        height: '200px',
                        background: '#f1f5f9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        position: 'relative',
                        textDecoration: 'none',
                      }}
                      title="Nhấn để xem chi tiết sách"
                    >
                      {book.coverImage ? (
                        <img
                          src={getFullFileUrl(book.coverImage)}
                          alt={book.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = NO_COVER_FALLBACK;
                          }}
                        />
                      ) : (
                        <div style={{ textAlign: 'center', color: '#94a3b8' }}>
                          <i
                            className="fa-solid fa-book"
                            style={{ fontSize: '3.5rem', marginBottom: '8px' }}
                          ></i>
                          <div style={{ fontSize: '0.8rem' }}>Chưa có ảnh bìa</div>
                        </div>
                      )}

                      {hasPreview && (
                        <span
                          style={{
                            position: 'absolute',
                            top: '10px',
                            right: '10px',
                            background: '#ef4444',
                            color: 'white',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '12px',
                            boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                          }}
                        >
                          <i className="fa-solid fa-file-pdf"></i> Đọc online
                        </span>
                      )}
                    </Link>

                    <div className="card-body">
                      <span
                        className="badge"
                        style={{
                          alignSelf: 'flex-start',
                          background: '#ede9fe',
                          color: '#6d28d9',
                          marginBottom: '8px',
                        }}
                      >
                        {book.Category?.name || 'Chung'}
                      </span>

                      <Link to={`/books/${book.id}`} style={{ textDecoration: 'none' }}>
                        <h3 className="card-title" style={{ transition: 'color 0.2s' }}>
                          {book.title}
                        </h3>
                      </Link>

                      <p className="card-subtitle">
                        <i className="fa-solid fa-barcode"></i> ISBN: {book.isbn || 'Chưa cập nhật'} | Năm:{' '}
                        {book.publicationYear || 'N/A'}
                      </p>

                      <p className="card-text">
                        {book.description
                          ? book.description.length > 90
                            ? book.description.substring(0, 90) + '...'
                            : book.description
                          : 'Không có mô tả chi tiết.'}
                      </p>

                      <div
                        style={{
                          marginTop: 'auto',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: '0.85rem',
                        }}
                      >
                        <span>
                          Tồn kho: <strong>{availCopies.length}</strong> / {totalCopies} cuốn
                        </span>
                        <span
                          className={`badge ${
                            availCopies.length > 0 ? 'badge-available' : 'badge-borrowed'
                          }`}
                        >
                          {availCopies.length > 0 ? 'Còn sách tại quầy' : 'Hết bản sao'}
                        </span>
                      </div>
                    </div>

                    <div className="card-footer" style={{ justifyContent: 'space-between' }}>
                      <Link
                        to={`/books/${book.id}`}
                        className="btn btn-primary btn-sm"
                        style={{ textDecoration: 'none', width: '100%', justifyContent: 'center' }}
                      >
                        <i className="fa-solid fa-book-open"></i> Xem chi tiết &amp; Đọc thử
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ==============================================================
           Below the fold: General Library Information
           ============================================================== */
        <section id="library-info" className="catalog-info-section">
          <div className="container">
            {/* Library Stats */}
            <div className="catalog-stats-grid">
              <div className="card catalog-stat-card">
                <div className="catalog-stat-icon">
                  <i className="fa-solid fa-book"></i>
                </div>
                <div className="catalog-stat-value">{loading ? '...' : books.length}</div>
                <div className="catalog-stat-label">Đầu sách trong kho</div>
              </div>

              <div className="card catalog-stat-card">
                <div className="catalog-stat-icon">
                  <i className="fa-solid fa-copy"></i>
                </div>
                <div className="catalog-stat-value">{loading ? '...' : totalCopiesAll}</div>
                <div className="catalog-stat-label">Tổng bản sao phục vụ</div>
              </div>

              <div className="card catalog-stat-card">
                <div className="catalog-stat-icon">
                  <i className="fa-solid fa-tags"></i>
                </div>
                <div className="catalog-stat-value">{loading ? '...' : categories.length}</div>
                <div className="catalog-stat-label">Thể loại &amp; chuyên ngành</div>
              </div>

              <div className="card catalog-stat-card">
                <div className="catalog-stat-icon">
                  <i className="fa-solid fa-file-pdf"></i>
                </div>
                <div className="catalog-stat-value">{loading ? '...' : onlineBooksCount}</div>
                <div className="catalog-stat-label">Tài liệu đọc trực tuyến</div>
              </div>
            </div>

            {/* Services */}
            <div style={{ marginTop: '36px' }}>
              <h2 className="catalog-section-heading">Dịch vụ &amp; Tiện ích tại {siteName}</h2>
              <div className="catalog-services-grid">
                <div className="card" style={{ padding: '24px' }}>
                  <h3 style={{ marginBottom: '10px', color: 'var(--primary-color)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <i className="fa-solid fa-magnifying-glass-chart"></i> Tra cứu &amp; Đọc trực tuyến
                  </h3>
                  <p style={{ color: '#475569', fontSize: '0.93rem', lineHeight: 1.65 }}>
                    Tìm kiếm nhanh theo tiêu đề, tác giả, mã ISBN, nhà xuất bản và thể loại. Hỗ trợ xem trước và tải tài liệu PDF/EPUB mọi lúc.
                  </p>
                </div>

                <div className="card" style={{ padding: '24px' }}>
                  <h3 style={{ marginBottom: '10px', color: 'var(--primary-color)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <i className="fa-solid fa-hand-holding-heart"></i> Mượn &amp; Trả sách dễ dàng
                  </h3>
                  <p style={{ color: '#475569', fontSize: '0.93rem', lineHeight: 1.65 }}>
                    Độc giả có thể gửi yêu cầu mượn sách trực tuyến, nhận thông báo khi thủ thư duyệt và theo dõi hạn trả ngay trên hệ thống.
                  </p>
                </div>

                <div className="card" style={{ padding: '24px' }}>
                  <h3 style={{ marginBottom: '10px', color: 'var(--primary-color)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <i className="fa-solid fa-robot"></i> Trợ lý AI &amp; Hỗ trợ 24/7
                  </h3>
                  <p style={{ color: '#475569', fontSize: '0.93rem', lineHeight: 1.65 }}>
                    Hỏi đáp thông minh với trợ lý AI về kho sách, nội quy thư viện hoặc gửi phản ánh, góp ý trực tiếp tới ban quản trị.
                  </p>
                </div>
              </div>
            </div>

            {/* General Info & Opening Hours */}
            <div className="card" style={{ padding: '28px', marginTop: '28px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                <h2 className="catalog-section-heading" style={{ margin: 0 }}>
                  Thông tin chung &amp; Giờ phục vụ
                </h2>
                {!isAuthenticated && (
                  <Link to="/login" className="btn btn-primary btn-sm">
                    <i className="fa-solid fa-right-to-bracket"></i> Đăng nhập để mượn sách
                  </Link>
                )}
              </div>

              <div className="catalog-hours-grid">
                <div className="catalog-info-item">
                  <i className="fa-solid fa-clock"></i>
                  <div>
                    <strong>Giờ mở cửa quầy thư viện</strong>
                    <p>Thứ 2 – Thứ 7 (07:30 – 20:00)</p>
                  </div>
                </div>

                <div className="catalog-info-item">
                  <i className="fa-solid fa-globe"></i>
                  <div>
                    <strong>Tra cứu &amp; Đọc thử trực tuyến</strong>
                    <p>Hoạt động 24/7 trên máy tính và điện thoại</p>
                  </div>
                </div>

                <div className="catalog-info-item">
                  <i className="fa-solid fa-users"></i>
                  <div>
                    <strong>Đối tượng phục vụ</strong>
                    <p>Độc giả, Thủ thư, Quản trị viên hệ thống</p>
                  </div>
                </div>

                <div className="catalog-info-item">
                  <i className="fa-solid fa-calendar-check"></i>
                  <div>
                    <strong>Lưu ý nhận sách</strong>
                    <p>Độc giả vui lòng đến quầy nhận sách trước ngày hết hạn đã đăng ký</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
