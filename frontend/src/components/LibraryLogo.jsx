import React, { useState, useEffect } from 'react';
import { getFullFileUrl } from '../api/api';

const SIZE_MAP = {
  sm: 34,
  md: 40,
  lg: 46,
};

const RADIUS_MAP = {
  square: '6px',
  rounded: '12px',
  circle: '50%',
};

const BG_MAP = {
  transparent: 'transparent',
  subtle: 'rgba(255, 255, 255, 0.14)',
  white: '#ffffff',
};

export function DefaultLibraryEmblem({ size = 24, color = '#ffffff' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Stylized roof/arch */}
      <path
        d="M6 12L18 5L30 12"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Open book left page */}
      <path
        d="M8 14.5C11.5 14.5 15 15.6 18 18V28.5C15 26.3 11.5 25.3 8 25.3V14.5Z"
        fill={color}
        fillOpacity="0.22"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Open book right page */}
      <path
        d="M28 14.5C24.5 14.5 21 15.6 18 18V28.5C21 26.3 24.5 25.3 28 25.3V14.5Z"
        fill={color}
        fillOpacity="0.12"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Base shelf */}
      <path
        d="M5 31H31"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function LibraryLogo({ theme, sizeOverride, className = '' }) {
  const [imgError, setImgError] = useState(false);

  const logoUrl = theme?.logoUrl ? getFullFileUrl(theme.logoUrl) : '';
  const px = sizeOverride || SIZE_MAP[theme?.logoSize] || SIZE_MAP.md;
  const borderRadius = RADIUS_MAP[theme?.logoShape] || RADIUS_MAP.rounded;
  const background = BG_MAP[theme?.logoBg] || BG_MAP.subtle;
  const border =
    theme?.logoBg === 'transparent'
      ? 'none'
      : theme?.logoBg === 'white'
      ? '1px solid rgba(15, 23, 42, 0.12)'
      : '1px solid rgba(255, 255, 255, 0.22)';
  const emblemColor = theme?.logoBg === 'white' ? (theme?.primaryColor || '#1e3a8a') : '#ffffff';

  useEffect(() => {
    setImgError(false);
  }, [logoUrl]);

  return (
    <span
      className={`library-logo-frame ${className}`}
      style={{
        width: `${px}px`,
        height: `${px}px`,
        minWidth: `${px}px`,
        minHeight: `${px}px`,
        borderRadius,
        background,
        border,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        flexShrink: 0,
        transition: 'all 0.2s ease',
        boxShadow:
          theme?.logoBg === 'white'
            ? '0 2px 8px rgba(15, 23, 42, 0.15)'
            : 'none',
      }}
    >
      {logoUrl && !imgError ? (
        <img
          src={logoUrl}
          alt={theme?.siteName || 'Logo thư viện'}
          onError={() => setImgError(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            padding: theme?.logoBg === 'transparent' ? '0px' : '3px',
            display: 'block',
          }}
        />
      ) : (
        <DefaultLibraryEmblem size={Math.round(px * 0.66)} color={emblemColor} />
      )}
    </span>
  );
}
