import React from 'react';

export function BanhChungIcon({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Bánh chưng"
      style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}
    >
      <rect x="4" y="4" width="24" height="24" rx="4" fill="#16a34a" stroke="#14532d" strokeWidth="1.8" />
      <rect x="7" y="7" width="18" height="18" rx="2" fill="#22c55e" />
      {/* Lạt buộc */}
      <line x1="16" y1="4" x2="16" y2="28" stroke="#fef08a" strokeWidth="2.2" />
      <line x1="4" y1="16" x2="28" y2="16" stroke="#fef08a" strokeWidth="2.2" />
      <circle cx="16" cy="16" r="2.2" fill="#fde047" />
    </svg>
  );
}

export function VietnamFlagIcon({ size = 22 }) {
  return (
    <svg
      width={size}
      height={Math.round(size * 0.68)}
      viewBox="0 0 30 20"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Cờ Việt Nam"
      style={{
        display: 'inline-block',
        verticalAlign: 'middle',
        borderRadius: '2px',
        boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
        flexShrink: 0,
      }}
    >
      <rect width="30" height="20" fill="#da251d" />
      <polygon
        points="15,3.5 16.7,8.7 22.2,8.7 17.7,11.9 19.4,17 15,13.8 10.6,17 12.3,11.9 7.8,8.7 13.3,8.7"
        fill="#ffff00"
      />
    </svg>
  );
}

export function TankIcon({ size = 24 }) {
  return (
    <svg
      width={size}
      height={Math.round(size * 0.7)}
      viewBox="0 0 36 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Xe tăng"
      style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}
    >
      {/* Nòng pháo */}
      <rect x="20" y="6.5" width="14" height="2.8" rx="1.2" fill="#fde047" />
      {/* Tháp pháo */}
      <path d="M10 11L13 5.5H21.5L23.5 11H10Z" fill="#15803d" stroke="#fde047" strokeWidth="1.2" />
      {/* Ngôi sao trên tháp */}
      <circle cx="17" cy="8.4" r="1.4" fill="#fde047" />
      {/* Thân xe */}
      <path d="M4 15L7 11H27L30 15H4Z" fill="#166534" stroke="#dcfce7" strokeWidth="1.1" />
      {/* Bánh xích */}
      <rect x="3" y="15" width="28" height="6" rx="3" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.1" />
      <circle cx="7.5" cy="18" r="1.6" fill="#cbd5e1" />
      <circle cx="12.5" cy="18" r="1.6" fill="#cbd5e1" />
      <circle cx="17.5" cy="18" r="1.6" fill="#cbd5e1" />
      <circle cx="22.5" cy="18" r="1.6" fill="#cbd5e1" />
      <circle cx="27" cy="18" r="1.6" fill="#cbd5e1" />
    </svg>
  );
}

export function renderHolidayToken(type, size = 18) {
  switch (type) {
    case 'santa':
      return <span style={{ fontSize: `${size}px`, lineHeight: 1 }}>🎅</span>;
    case 'tree':
      return <span style={{ fontSize: `${size}px`, lineHeight: 1 }}>🎄</span>;
    case 'snow':
      return <span style={{ fontSize: `${size}px`, lineHeight: 1, color: '#e0f2fe' }}>❄️</span>;
    case 'firework':
      return <span style={{ fontSize: `${size}px`, lineHeight: 1 }}>🎆</span>;
    case 'banhchung':
      return <BanhChungIcon size={size} />;
    case 'lixi':
      return <span style={{ fontSize: `${size}px`, lineHeight: 1 }}>🧧</span>;
    case 'lantern':
      return <span style={{ fontSize: `${size}px`, lineHeight: 1 }}>🏮</span>;
    case 'blossom':
      return <span style={{ fontSize: `${size}px`, lineHeight: 1 }}>🌸</span>;
    case 'flag':
      return <VietnamFlagIcon size={size + 2} />;
    case 'tank':
      return <TankIcon size={size + 4} />;
    case 'star':
      return <span style={{ fontSize: `${size}px`, lineHeight: 1, color: '#fde047' }}>★</span>;
    default:
      return null;
  }
}

export const HOLIDAY_TAB_TOKENS = {
  christmas: ['santa', 'tree', 'snow'],
  tet: ['firework', 'banhchung', 'lixi', 'lantern', 'blossom'],
  national_day: ['flag', 'tank', 'star'],
};

export const HOLIDAY_TOPBAR_BANNER = {
  christmas: {
    label: 'Giáng Sinh An Lành',
    tokens: ['snow', 'tree', 'santa', 'tree', 'snow'],
  },
  tet: {
    label: 'Chúc Mừng Năm Mới',
    tokens: ['firework', 'banhchung', 'lantern', 'lixi', 'blossom', 'firework'],
  },
  national_day: {
    label: 'Chào Mừng Quốc Khánh 2/9',
    tokens: ['flag', 'star', 'tank', 'star', 'flag'],
  },
};
