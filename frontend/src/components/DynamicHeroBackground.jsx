import React, { useState, useEffect, useMemo } from 'react';
import { getFullFileUrl } from '../api/api';
import { renderHolidayToken } from './HolidayDecorations';

const HOLIDAY_ITEMS = {
  christmas: [
    { token: 'snow', left: '6%', delay: '0s', duration: '9s', size: 18 },
    { token: 'tree', left: '16%', delay: '2.2s', duration: '11s', size: 22 },
    { token: 'santa', left: '27%', delay: '1.1s', duration: '10s', size: 24 },
    { token: 'snow', left: '38%', delay: '3.4s', duration: '8.8s', size: 16 },
    { token: 'tree', left: '50%', delay: '0.6s', duration: '10.5s', size: 24 },
    { token: 'snow', left: '61%', delay: '4.1s', duration: '9.5s', size: 18 },
    { token: 'santa', left: '72%', delay: '1.8s', duration: '11.2s', size: 22 },
    { token: 'snow', left: '83%', delay: '2.9s', duration: '9.2s', size: 17 },
    { token: 'tree', left: '92%', delay: '0.3s', duration: '10s', size: 21 },
  ],
  tet: [
    { token: 'firework', left: '7%', delay: '0s', duration: '9s', size: 22 },
    { token: 'banhchung', left: '17%', delay: '2s', duration: '10.5s', size: 22 },
    { token: 'lantern', left: '29%', delay: '1.2s', duration: '9.5s', size: 22 },
    { token: 'blossom', left: '41%', delay: '3.5s', duration: '11s', size: 20 },
    { token: 'lixi', left: '53%', delay: '0.8s', duration: '9.8s', size: 21 },
    { token: 'firework', left: '64%', delay: '2.8s', duration: '10.8s', size: 23 },
    { token: 'banhchung', left: '76%', delay: '1.6s', duration: '9.2s', size: 21 },
    { token: 'blossom', left: '88%', delay: '3.1s', duration: '10s', size: 20 },
  ],
  national_day: [
    { token: 'flag', left: '8%', delay: '0s', duration: '8.5s', size: 22 },
    { token: 'star', left: '19%', delay: '1.8s', duration: '9s', size: 18 },
    { token: 'tank', left: '31%', delay: '0.9s', duration: '9.8s', size: 24 },
    { token: 'flag', left: '45%', delay: '2.6s', duration: '10s', size: 22 },
    { token: 'star', left: '58%', delay: '1.3s', duration: '8.8s', size: 20 },
    { token: 'tank', left: '71%', delay: '3.2s', duration: '10.2s', size: 24 },
    { token: 'flag', left: '84%', delay: '0.5s', duration: '8.6s', size: 22 },
    { token: 'star', left: '93%', delay: '2.1s', duration: '9.5s', size: 18 },
  ],
};

export default function DynamicHeroBackground({ theme }) {
  const mode = theme?.heroBgMode || 'aurora';
  const c1 = theme?.heroBgColor1 || '#1e3a8a';
  const c2 = theme?.heroBgColor2 || '#4f46e5';
  const c3 = theme?.heroBgColor3 || '#0ea5e9';
  const overlayOpacity = Math.min(
    0.85,
    Math.max(0, Number(theme?.heroBgOverlay ?? 0.42))
  );
  const slideIntervalMs = Math.min(
    30,
    Math.max(2, Number(theme?.heroBgSlideInterval ?? 5))
  ) * 1000;

  const images = useMemo(() => {
    const list = Array.isArray(theme?.heroBgImages) && theme.heroBgImages.length > 0
      ? theme.heroBgImages
      : theme?.heroBgImageUrl
      ? [theme.heroBgImageUrl]
      : [];
    return list
      .map((u) => getFullFileUrl(u))
      .filter(Boolean);
  }, [theme?.heroBgImages, theme?.heroBgImageUrl]);

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [images.length]);

  useEffect(() => {
    if (mode !== 'image' || images.length <= 1) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % images.length);
    }, slideIntervalMs);
    return () => clearInterval(timer);
  }, [mode, images.length, slideIntervalMs]);

  const holidayItems = HOLIDAY_ITEMS[mode] || null;

  return (
    <div
      className={`hero-bg-layer hero-bg-${mode}`}
      style={{
        '--hero-c1': c1,
        '--hero-c2': c2,
        '--hero-c3': c3,
      }}
      aria-hidden="true"
    >
      {mode === 'image' && images.length > 0
        ? images.map((src, idx) => (
            <div
              key={`${src}-${idx}`}
              className="hero-bg-image-pan"
              style={{
                backgroundImage: `url("${src}")`,
                opacity: idx === activeIndex ? 1 : 0,
                transition: 'opacity 1.1s ease-in-out',
              }}
            />
          ))
        : null}

      {mode === 'aurora' && (
        <>
          <div className="hero-aurora-blob hero-aurora-blob-1" />
          <div className="hero-aurora-blob hero-aurora-blob-2" />
          <div className="hero-aurora-blob hero-aurora-blob-3" />
        </>
      )}

      {mode === 'particles' && (
        <div className="hero-particles">
          <span className="hero-particle p1" />
          <span className="hero-particle p2" />
          <span className="hero-particle p3" />
          <span className="hero-particle p4" />
          <span className="hero-particle p5" />
          <span className="hero-particle p6" />
        </div>
      )}

      {holidayItems && (
        <div className="hero-holiday-layer">
          {holidayItems.map((item, idx) => (
            <span
              key={idx}
              className={`hero-holiday-item ${
                mode === 'national_day' ? 'hero-holiday-float' : 'hero-holiday-fall'
              }`}
              style={{
                left: item.left,
                animationDelay: item.delay,
                animationDuration: item.duration,
              }}
            >
              {renderHolidayToken(item.token, item.size)}
            </span>
          ))}
        </div>
      )}

      <div
        className="hero-bg-overlay"
        style={{
          background: `rgba(15, 23, 42, ${overlayOpacity})`,
        }}
      />
    </div>
  );
}
