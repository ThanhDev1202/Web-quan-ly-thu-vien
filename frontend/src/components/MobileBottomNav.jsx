import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function MobileBottomNav({ onOpenMenu }) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const path = location.pathname;

  const isActive = (target) => {
    if (target === '/') return path === '/' || path.startsWith('/books/');
    return path === target || path.startsWith(`${target}/`);
  };

  let items = [];

  if (!isAuthenticated) {
    items = [
      { to: '/', icon: 'fa-book-open', label: 'Tra cứu' },
      { to: '/about', icon: 'fa-circle-info', label: 'Giới thiệu' },
      { to: '/login', icon: 'fa-right-to-bracket', label: 'Đăng nhập' },
    ];
  } else if (user?.role === 'reader') {
    items = [
      { to: '/', icon: 'fa-book-open', label: 'Tra cứu' },
      { to: '/my-borrows', icon: 'fa-bookmark', label: 'Mượn sách' },
      { to: '/announcements', icon: 'fa-bullhorn', label: 'Thông báo' },
      { to: '/feedbacks', icon: 'fa-comment-dots', label: 'Phản ánh' },
      { to: '/change-password', icon: 'fa-user', label: 'Tài khoản' },
    ];
  } else {
    // admin or librarian
    items = [
      { to: '/', icon: 'fa-book-open', label: 'Tra cứu' },
      { to: '/manage-books', icon: 'fa-book', label: 'QL Sách' },
      { to: '/manage-borrows', icon: 'fa-clipboard-check', label: 'Duyệt mượn' },
      { to: '/announcements', icon: 'fa-bullhorn', label: 'Thông báo' },
      { action: onOpenMenu, icon: 'fa-bars', label: 'Thêm' },
    ];
  }

  return (
    <nav className="mobile-bottom-nav" aria-label="Điều hướng di động">
      {items.map((item) => {
        if (item.action) {
          return (
            <button
              key={item.label}
              type="button"
              className="mobile-bottom-item"
              onClick={item.action}
            >
              <i className={`fa-solid ${item.icon}`}></i>
              <span>{item.label}</span>
            </button>
          );
        }

        const active = isActive(item.to);
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`mobile-bottom-item ${active ? 'active' : ''}`}
          >
            <i className={`fa-solid ${item.icon}`}></i>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
