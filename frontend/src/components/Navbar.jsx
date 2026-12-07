import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/api';

export default function Navbar() {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [approvedList, setApprovedList] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [seenIds, setSeenIds] = useState([]);
  const notifRef = useRef(null);
  const accountRef = useRef(null);

  const storageKey = user?.id ? `seen_approved_borrows_${user.id}` : null;
  const annKey = user?.id ? `seen_announcements_${user.id}` : null;
  const [annList, setAnnList] = useState([]);
  const [seenAnn, setSeenAnn] = useState([]);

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
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target)) {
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
    if (nextOpen && unreadCount > 0) {
      markAllSeen();
    }
  };

  const handleLogout = () => {
    setNotifOpen(false);
    setAccountOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-spacer" aria-hidden="true" />
      <div className="navbar-links">
        <Link to="/">
          Tra cứu
        </Link>

        {!isAuthenticated && (
          <Link to="/about">
            Giới thiệu
          </Link>
        )}

        {isAuthenticated && (
          <>
            {user?.role === 'reader' && (
              <Link to="/my-borrows">
                Mượn sách & lịch sử
              </Link>
            )}

            <Link to="/announcements">
              Thông báo
            </Link>

            <Link to="/feedbacks">
              Phản ánh
            </Link>

            {(user?.role === 'admin' || user?.role === 'librarian') && (
              <>
                <Link to="/manage-books">
                  Quản lý sách
                </Link>

                <Link to="/manage-borrows">
                  Duyệt mượn/trả
                </Link>
              </>
            )}

            {user?.role === 'admin' && (
              <>
                <Link to="/admin/users">
                  Quản lý tài khoản
                </Link>

                <Link to="/admin/ai">
                  Tri thức AI
                </Link>

                <Link to="/audit-logs">
                  Nhật ký hệ thống
                </Link>

                <Link to="/admin/theme">
                  Giao diện
                </Link>
              </>
            )}
          </>
        )}
      </div>

      <div className="navbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px', justifySelf: 'end' }}>
        {isAuthenticated ? (
          <>
            {user?.role === 'reader' && (
              <div ref={notifRef} style={{ position: 'relative' }}>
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

                {notifOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: '48px',
                      width: '340px',
                      background: '#fff',
                      color: '#0f172a',
                      borderRadius: '12px',
                      boxShadow: '0 12px 30px rgba(15, 23, 42, 0.2)',
                      border: '1px solid #e2e8f0',
                      overflow: 'hidden',
                      zIndex: 200,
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
                        <i className="fa-solid fa-bell" style={{ color: '#2563eb', marginRight: 6 }}></i>
                        Thông báo
                      </span>
                      <span className="badge badge-available">{badgeTotal}</span>
                    </div>

                    {approvedList.length === 0 && annList.length === 0 ? (
                      <div style={{ padding: '20px 16px', textAlign: 'center', color: '#64748b', fontSize: '0.88rem' }}>
                        Hiện chưa có thông báo mới.
                      </div>
                    ) : (
                      <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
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
                )}
              </div>
            )}

            <div ref={accountRef} style={{ position: 'relative' }}>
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

              {accountOpen && (
                <div
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: '46px',
                    minWidth: '210px',
                    background: '#fff',
                    color: '#0f172a',
                    borderRadius: '10px',
                    boxShadow: '0 12px 30px rgba(15, 23, 42, 0.2)',
                    border: '1px solid #e2e8f0',
                    overflow: 'hidden',
                    zIndex: 200,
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
                    <i className="fa-solid fa-user-gear" style={{ color: '#2563eb' }}></i>
                    Tài khoản & Mật khẩu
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
              )}
            </div>
          </>
        ) : (
          <Link to="/login" className="btn btn-primary btn-sm">
            <i className="fa-solid fa-right-to-bracket"></i> Đăng nhập
          </Link>
        )}
      </div>
    </nav>
  );
}