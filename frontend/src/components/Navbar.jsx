import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../api/api';
import MobileBottomNav from './MobileBottomNav';
import LibraryLogo from './LibraryLogo';
import {
  HOLIDAY_TAB_TOKENS,
  HOLIDAY_TOPBAR_BANNER,
  renderHolidayToken,
} from './HolidayDecorations';

export default function Navbar() {
  const { user, logout, isAuthenticated } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [approvedList, setApprovedList] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [seenIds, setSeenIds] = useState([]);
  const [annList, setAnnList] = useState([]);
  const [seenAnn, setSeenAnn] = useState([]);

  const desktopNotifRef = useRef(null);
  const mobileNotifRef = useRef(null);
  const desktopAccountRef = useRef(null);
  const mobileAccountRef = useRef(null);

  const storageKey = user?.id ? `seen_approved_borrows_${user.id}` : null;
  const annKey = user?.id ? `seen_announcements_${user.id}` : null;

  useEffect(() => {
    if (!annKey) {
      setSeenAnn([]);
      return;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(annKey) || '[]');
      setSeenAnn(Array.isArray(saved) ? saved : []);
    } catch {
      setSeenAnn([]);
    }
  }, [annKey]);

  useEffect(() => {
    if (!storageKey) {
      setSeenIds([]);
      return;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      setSeenIds(Array.isArray(saved) ? saved : []);
    } catch {
      setSeenIds([]);
    }
  }, [storageKey]);

  const fetchApprovedNotifications = useCallback(async () => {
    if (!isAuthenticated || user?.role !== 'reader') {
      setApprovedList([]);
      setAnnList([]);
      return;
    }
    try {
      const [res, annRes] = await Promise.all([
        api.get('/borrow/all'),
        api.get('/announcements', { params: { limit: 10 } }).catch(() => ({ data: [] })),
      ]);
      const rows = Array.isArray(res.data) ? res.data : [];
      setApprovedList(rows.filter((r) => r.status === 'approved'));
      setAnnList(Array.isArray(annRes.data) ? annRes.data : []);
    } catch {
      // ignore background poll errors
    }
  }, [isAuthenticated, user?.role]);

  useEffect(() => {
    fetchApprovedNotifications();
    if (!isAuthenticated || user?.role !== 'reader') return;
    const timer = setInterval(fetchApprovedNotifications, 15000);
    return () => clearInterval(timer);
  }, [fetchApprovedNotifications, isAuthenticated, user?.role, location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      const insideNotif =
        (desktopNotifRef.current && desktopNotifRef.current.contains(e.target)) ||
        (mobileNotifRef.current && mobileNotifRef.current.contains(e.target));
      if (!insideNotif) {
        setNotifOpen(false);
      }

      const insideAccount =
        (desktopAccountRef.current && desktopAccountRef.current.contains(e.target)) ||
        (mobileAccountRef.current && mobileAccountRef.current.contains(e.target));
      if (!insideAccount) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadAnn = annList.filter((a) => !seenAnn.includes(a.id));
  const unreadCount = approvedList.filter((r) => !seenIds.includes(r.id)).length + unreadAnn.length;
  const badgeTotal = approvedList.length + unreadAnn.length;

  const markAllSeen = () => {
    if (storageKey) {
      const next = Array.from(new Set([...seenIds, ...approvedList.map((r) => r.id)]));
      setSeenIds(next);
      localStorage.setItem(storageKey, JSON.stringify(next));
    }
    if (annKey) {
      const nextAnn = Array.from(new Set([...seenAnn, ...annList.map((a) => a.id)]));
      setSeenAnn(nextAnn);
      localStorage.setItem(annKey, JSON.stringify(nextAnn));
    }
  };

  const handleToggleNotif = () => {
    const nextOpen = !notifOpen;
    setNotifOpen(nextOpen);
    setAccountOpen(false);
    if (nextOpen && unreadCount > 0) {
      markAllSeen();
    }
  };

  useEffect(() => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    setNotifOpen(false);
    setAccountOpen(false);
    setMobileMenuOpen(false);
    logout();
    navigate('/login');
  };

  const isRouteActive = (target) => {
    if (target === '/') return location.pathname === '/' || location.pathname.startsWith('/books/');
    return location.pathname === target || location.pathname.startsWith(`${target}/`);
  };

  const showBrandText = theme?.logoTextVisible !== false;
  const displayName = user?.fullName || user?.username || 'Tài khoản';
  const holidayMode = HOLIDAY_TOPBAR_BANNER[theme?.heroBgMode] ? theme.heroBgMode : null;
  const holidayBanner = holidayMode ? HOLIDAY_TOPBAR_BANNER[holidayMode] : null;
  const holidayTabTokens = holidayMode ? HOLIDAY_TAB_TOKENS[holidayMode] : null;

  const renderNotifDropdown = (className = 'notif-dropdown', inlineStyle = {}) => (
    <div
      className={className}
      style={{
        background: '#fff',
        color: '#0f172a',
        borderRadius: '12px',
        boxShadow: '0 12px 32px rgba(15, 23, 42, 0.22)',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
        zIndex: 1200,
        ...inlineStyle,
      }}
    >
      <div
        style={{
          padding: '12px 16px',
          background: '#f8fafc',
          borderBottom: '1px solid #e2e8f0',
          fontWeight: 700,
          fontSize: '0.92rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span>
          <i className="fa-solid fa-bell" style={{ color: 'var(--primary-color)', marginRight: 6 }}></i>
          Thông báo
        </span>
        <span className="badge badge-available">{badgeTotal}</span>
      </div>

      {approvedList.length === 0 && annList.length === 0 ? (
        <div style={{ padding: '20px 16px', textAlign: 'center', color: '#64748b', fontSize: '0.88rem' }}>
          Hiện chưa có thông báo mới.
        </div>
      ) : (
        <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
          {annList.map((a) => (
            <div
              key={`ann-${a.id}`}
              onClick={() => {
                setNotifOpen(false);
                navigate(`/announcements/${a.id}`);
              }}
              style={{
                padding: '12px 16px',
                borderBottom: '1px solid #f1f5f9',
                cursor: 'pointer',
                background: unreadAnn.some((u) => u.id === a.id) ? '#eff6ff' : '#fff',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1d4ed8', marginBottom: 4 }}>
                <i className="fa-solid fa-bullhorn" style={{ marginRight: 6 }}></i>
                {a.title}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                {a.excerpt}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 2 }}>
                {new Date(a.createdAt).toLocaleString('vi-VN')}
              </div>
            </div>
          ))}
          {approvedList.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                setNotifOpen(false);
                navigate('/my-borrows');
              }}
              style={{
                padding: '12px 16px',
                borderBottom: '1px solid #f1f5f9',
                cursor: 'pointer',
                background: '#f0fdf4',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#15803d', marginBottom: 4 }}>
                <i className="fa-solid fa-circle-check" style={{ marginRight: 6 }}></i>
                Yêu cầu mượn #{item.id} đã được chấp nhận!
              </div>
              <div style={{ fontSize: '0.86rem', color: '#0f172a' }}>
                Sách: <strong>{item.BookCopy?.Book?.title || 'Không rõ'}</strong>
              </div>
              <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: 2 }}>
                Mã bản sao: <code>{item.BookCopy?.accessionCode || `#${item.copyId}`}</code> · Hạn trả:{' '}
                {item.dueDate ? new Date(item.dueDate).toLocaleDateString('vi-VN') : '-'}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#15803d', marginTop: 4, fontWeight: 600 }}>
                Vui lòng đến quầy thư viện để nhận sách.
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderAccountMenu = (inlineStyle = {}) => (
    <div
      style={{
        minWidth: '215px',
        background: '#fff',
        color: '#0f172a',
        borderRadius: '10px',
        boxShadow: '0 12px 32px rgba(15, 23, 42, 0.22)',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
        zIndex: 1200,
        ...inlineStyle,
      }}
    >
      <button
        type="button"
        onClick={() => {
          setAccountOpen(false);
          navigate('/change-password');
        }}
        style={{
          width: '100%',
          padding: '11px 16px',
          border: 'none',
          borderBottom: '1px solid #f1f5f9',
          background: '#fff',
          color: '#0f172a',
          textAlign: 'left',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontSize: '0.9rem',
          fontWeight: 500,
        }}
      >
        <i className="fa-solid fa-user-gear" style={{ color: 'var(--primary-color)' }}></i>
        Tài khoản &amp; Mật khẩu
      </button>

      <button
        type="button"
        onClick={handleLogout}
        style={{
          width: '100%',
          padding: '11px 16px',
          border: 'none',
          background: '#fff',
          color: '#ef4444',
          textAlign: 'left',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontSize: '0.9rem',
          fontWeight: 600,
        }}
      >
        <i className="fa-solid fa-right-from-bracket"></i>
        Đăng xuất
      </button>
    </div>
  );

  const sidebarLink = (to, icon, label, index = 0) => {
    const active = isRouteActive(to);
    const holidayToken = holidayTabTokens
      ? holidayTabTokens[index % holidayTabTokens.length]
      : null;

    return (
      <Link
        key={to}
        to={to}
        title={label}
        className={`sidebar-item ${active ? 'active' : ''}`}
      >
        <span className="sidebar-item-icon">
          <i className={`fa-solid ${icon}`}></i>
        </span>
        <span className="sidebar-item-label">{label}</span>
        {holidayToken && (
          <span className="sidebar-tab-holiday-accent" aria-hidden="true">
            {renderHolidayToken(holidayToken, 14)}
          </span>
        )}
      </Link>
    );
  };

  return (
    <>
      {/* ================================================================
          Desktop Top Navigation Bar (> 768px)
          Logo + Site Name on the left; Notifications + Account on the right
          ================================================================ */}
      <header className="desktop-topbar">
        <Link to="/" className="topbar-brand" title={theme?.siteName || 'Smart Library'}>
          <LibraryLogo theme={theme} sizeOverride={36} />
          {showBrandText && (
            <span className="topbar-brand-text">{theme?.siteName || 'Smart Library'}</span>
          )}
        </Link>

        {holidayBanner && (
          <div className="topbar-holiday-strip" aria-hidden="true">
            <span className="topbar-holiday-tokens">
              {holidayBanner.tokens.map((tk, i) => (
                <span key={i} className="topbar-holiday-token">
                  {renderHolidayToken(tk, 16)}
                </span>
              ))}
            </span>
            <span className="topbar-holiday-text">{holidayBanner.label}</span>
          </div>
        )}

        <div className="topbar-actions">
          {isAuthenticated ? (
            <>
              {user?.role === 'reader' && (
                <div ref={desktopNotifRef} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={handleToggleNotif}
                    title="Thông báo duyệt mượn sách"
                    className="topbar-icon-btn"
                  >
                    <i className="fa-solid fa-bell"></i>
                    {badgeTotal > 0 && (
                      <span
                        className="topbar-notif-badge"
                        style={{
                          background: unreadCount > 0 ? '#ef4444' : '#10b981',
                        }}
                      >
                        {badgeTotal > 9 ? '9+' : badgeTotal}
                      </span>
                    )}
                  </button>

                  {notifOpen &&
                    renderNotifDropdown('notif-dropdown', {
                      position: 'absolute',
                      right: 0,
                      top: '48px',
                      width: '340px',
                    })}
                </div>
              )}

              <div ref={desktopAccountRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="user-badge topbar-account-btn"
                  onClick={() => {
                    setAccountOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  title={displayName}
                >
                  <i className="fa-solid fa-user-circle" style={{ fontSize: '1.18rem' }}></i>
                  <span className="topbar-account-name">{displayName}</span>
                  <span className={`role-tag role-${user?.role || 'reader'}`}>
                    {user?.role}
                  </span>
                  <i
                    className={`fa-solid fa-chevron-${accountOpen ? 'up' : 'down'}`}
                    style={{ fontSize: '0.7rem', marginLeft: '2px', opacity: 0.85 }}
                  ></i>
                </button>

                {accountOpen &&
                  renderAccountMenu({
                    position: 'absolute',
                    right: 0,
                    top: '48px',
                  })}
              </div>
            </>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm topbar-login-btn">
              <i className="fa-solid fa-right-to-bracket"></i> Đăng nhập
            </Link>
          )}
        </div>
      </header>

      {/* ================================================================
          Desktop Collapsible Left Sidebar (> 768px)
          Expands smoothly on hover and collapses back when not in use
          ================================================================ */}
      <aside
        className="desktop-sidebar"
        aria-label="Thanh điều hướng chính"
      >
        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Khám phá</div>
          {sidebarLink('/', 'fa-book-open', 'Tra cứu', 0)}
          {!isAuthenticated && sidebarLink('/about', 'fa-circle-info', 'Giới thiệu', 1)}

          {isAuthenticated && (
            <>
              {user?.role === 'reader' &&
                sidebarLink('/my-borrows', 'fa-bookmark', 'Mượn sách & lịch sử', 1)}
              {sidebarLink('/announcements', 'fa-bullhorn', 'Thông báo', 2)}
              {sidebarLink('/feedbacks', 'fa-comment-dots', 'Phản ánh', 3)}

              {(user?.role === 'admin' || user?.role === 'librarian') && (
                <>
                  <div className="sidebar-divider" />
                  <div className="sidebar-section-label">Quản lý thư viện</div>
                  {sidebarLink('/manage-books', 'fa-book', 'Quản lý sách', 4)}
                  {sidebarLink('/manage-borrows', 'fa-clipboard-check', 'Duyệt mượn/trả', 5)}
                </>
              )}

              {user?.role === 'admin' && (
                <>
                  <div className="sidebar-divider" />
                  <div className="sidebar-section-label">Quản trị hệ thống</div>
                  {sidebarLink('/admin/users', 'fa-users-gear', 'Quản lý tài khoản', 6)}
                  {sidebarLink('/admin/ai', 'fa-robot', 'Trợ lý AI', 7)}
                  {sidebarLink('/audit-logs', 'fa-clock-rotate-left', 'Nhật ký hệ thống', 8)}
                  {sidebarLink('/admin/theme', 'fa-palette', 'Giao diện', 9)}
                </>
              )}
            </>
          )}
        </nav>
      </aside>

      {/* ================================================================
          Mobile Top App Bar (<= 768px only)
          ================================================================ */}
      <nav className="navbar">
        <div className="navbar-left">
          <button
            type="button"
            className="mobile-menu-toggle"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Mở menu điều hướng"
          >
            <i className="fa-solid fa-bars"></i>
          </button>
          <Link to="/" className="navbar-brand mobile-brand">
            <LibraryLogo theme={theme} sizeOverride={30} />
            <span>{theme?.siteName || 'Smart Library'}</span>
            {holidayTabTokens && (
              <span style={{ display: 'inline-flex', alignItems: 'center', marginLeft: '2px' }}>
                {renderHolidayToken(holidayTabTokens[0], 14)}
              </span>
            )}
          </Link>
        </div>

        <div className="navbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px', justifySelf: 'end' }}>
          {isAuthenticated ? (
            <>
              {user?.role === 'reader' && (
                <div ref={mobileNotifRef} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={handleToggleNotif}
                    title="Thông báo duyệt mượn sách"
                    style={{
                      position: 'relative',
                      background: 'rgba(255, 255, 255, 0.12)',
                      border: '1px solid rgba(255, 255, 255, 0.25)',
                      color: '#fff',
                      width: '38px',
                      height: '38px',
                      borderRadius: '50%',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1rem',
                    }}
                  >
                    <i className="fa-solid fa-bell"></i>
                    {badgeTotal > 0 && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '-4px',
                          right: '-4px',
                          background: unreadCount > 0 ? '#ef4444' : '#10b981',
                          color: '#fff',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          minWidth: '18px',
                          height: '18px',
                          padding: '0 5px',
                          borderRadius: '999px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: '2px solid #1e3a8a',
                        }}
                      >
                        {badgeTotal}
                      </span>
                    )}
                  </button>

                  {notifOpen &&
                    renderNotifDropdown('notif-dropdown', {
                      position: 'absolute',
                      right: 0,
                      top: '48px',
                      width: '340px',
                    })}
                </div>
              )}

              <div ref={mobileAccountRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="user-badge"
                  onClick={() => {
                    setAccountOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  style={{
                    cursor: 'pointer',
                    border: '1px solid rgba(255, 255, 255, 0.25)',
                    background: 'rgba(255, 255, 255, 0.12)',
                    color: '#fff',
                  }}
                  title="Tài khoản"
                >
                  <i className="fa-solid fa-user-circle" style={{ fontSize: '1.15rem' }}></i>
                  <span className={`role-tag role-${user?.role || 'reader'}`}>
                    {user?.role}
                  </span>
                  <i
                    className={`fa-solid fa-chevron-${accountOpen ? 'up' : 'down'}`}
                    style={{ fontSize: '0.7rem', marginLeft: '4px', opacity: 0.85 }}
                  ></i>
                </button>

                {accountOpen &&
                  renderAccountMenu({
                    position: 'absolute',
                    right: 0,
                    top: '46px',
                  })}
              </div>
            </>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm">
              <i className="fa-solid fa-right-to-bracket"></i> Đăng nhập
            </Link>
          )}
        </div>
      </nav>

      {/* Mobile Slide-Over Drawer Menu */}
      {mobileMenuOpen && (
        <div
          className="mobile-drawer-backdrop"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="mobile-drawer"
            onClick={(e) => e.stopPropagation()}
            aria-label="Menu di động"
          >
            <div className="mobile-drawer-header">
              <div className="mobile-drawer-brand">
                <LibraryLogo theme={theme} sizeOverride={34} />
                <span>{theme?.siteName || 'Smart Library'}</span>
              </div>
              <button
                type="button"
                className="mobile-drawer-close"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng menu"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            {isAuthenticated && (
              <div className="mobile-drawer-user">
                <i className="fa-solid fa-user-circle"></i>
                <div>
                  <div className="mobile-drawer-username">
                    {displayName}
                  </div>
                  <span className={`role-tag role-${user?.role || 'reader'}`}>
                    {user?.role}
                  </span>
                </div>
              </div>
            )}

            <div className="mobile-drawer-links">
              <Link to="/" className={isRouteActive('/') ? 'active' : ''}>
                <i className="fa-solid fa-book-open"></i> Tra cứu kho sách
              </Link>

              {!isAuthenticated && (
                <Link to="/about" className={isRouteActive('/about') ? 'active' : ''}>
                  <i className="fa-solid fa-circle-info"></i> Giới thiệu
                </Link>
              )}

              {isAuthenticated && (
                <>
                  {user?.role === 'reader' && (
                    <Link to="/my-borrows" className={isRouteActive('/my-borrows') ? 'active' : ''}>
                      <i className="fa-solid fa-bookmark"></i> Mượn sách &amp; lịch sử
                    </Link>
                  )}

                  <Link to="/announcements" className={isRouteActive('/announcements') ? 'active' : ''}>
                    <i className="fa-solid fa-bullhorn"></i> Thông báo
                  </Link>

                  <Link to="/feedbacks" className={isRouteActive('/feedbacks') ? 'active' : ''}>
                    <i className="fa-solid fa-comment-dots"></i> Phản ánh
                  </Link>

                  {(user?.role === 'admin' || user?.role === 'librarian') && (
                    <>
                      <div className="mobile-drawer-section">Quản lý thư viện</div>
                      <Link to="/manage-books" className={isRouteActive('/manage-books') ? 'active' : ''}>
                        <i className="fa-solid fa-book"></i> Quản lý sách
                      </Link>
                      <Link to="/manage-borrows" className={isRouteActive('/manage-borrows') ? 'active' : ''}>
                        <i className="fa-solid fa-clipboard-check"></i> Duyệt mượn/trả
                      </Link>
                    </>
                  )}

                  {user?.role === 'admin' && (
                    <>
                      <div className="mobile-drawer-section">Quản trị hệ thống</div>
                      <Link to="/admin/users" className={isRouteActive('/admin/users') ? 'active' : ''}>
                        <i className="fa-solid fa-users-gear"></i> Quản lý tài khoản
                      </Link>
                      <Link to="/admin/ai" className={isRouteActive('/admin/ai') ? 'active' : ''}>
                        <i className="fa-solid fa-robot"></i> Trợ lý AI
                      </Link>
                      <Link to="/audit-logs" className={isRouteActive('/audit-logs') ? 'active' : ''}>
                        <i className="fa-solid fa-clock-rotate-left"></i> Nhật ký hệ thống
                      </Link>
                      <Link to="/admin/theme" className={isRouteActive('/admin/theme') ? 'active' : ''}>
                        <i className="fa-solid fa-palette"></i> Tùy chỉnh giao diện
                      </Link>
                    </>
                  )}

                  <div className="mobile-drawer-section">Tài khoản</div>
                  <Link to="/change-password" className={isRouteActive('/change-password') ? 'active' : ''}>
                    <i className="fa-solid fa-user-gear"></i> Tài khoản &amp; Mật khẩu
                  </Link>
                </>
              )}
            </div>

            <div className="mobile-drawer-footer">
              {isAuthenticated ? (
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={handleLogout}
                >
                  <i className="fa-solid fa-right-from-bracket"></i> Đăng xuất
                </button>
              ) : (
                <Link
                  to="/login"
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  <i className="fa-solid fa-right-to-bracket"></i> Đăng nhập
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Fixed Mobile Bottom Navigation Bar */}
      <MobileBottomNav onOpenMenu={() => setMobileMenuOpen(true)} />
    </>
  );
}
