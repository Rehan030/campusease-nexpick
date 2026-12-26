import React from 'react';

export function PolyBackground() {
  return (
    <svg className="poly-bg" viewBox="0 0 1440 900" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <polygon points="0,0 480,0 260,340" fill="#d81b60" opacity="0.65" />
      <polygon points="480,0 980,0 720,410" fill="#ec407a" opacity="0.55" />
      <polygon points="980,0 1440,0 1180,380" fill="#8e24aa" opacity="0.45" />
      <polygon points="0,0 260,340 0,680" fill="#ad1457" opacity="0.7" />
      <polygon points="480,0 720,410 260,340" fill="#e91e63" opacity="0.6" />
      <polygon points="980,0 1180,380 720,410" fill="#9c27b0" opacity="0.4" />
      <polygon points="1440,0 1440,560 1180,380" fill="#6a1b9a" opacity="0.55" />
      <polygon points="260,340 720,410 420,900" fill="#880e4f" opacity="0.6" />
      <polygon points="0,680 260,340 420,900 0,900" fill="#6a1b6d" opacity="0.75" />
      <polygon points="720,410 1180,380 960,900" fill="#ad1457" opacity="0.5" />
      <polygon points="720,410 960,900 420,900" fill="#c2185b" opacity="0.55" />
      <polygon points="1180,380 1440,560 1440,900 960,900" fill="#5b185e" opacity="0.7" />
    </svg>
  );
}

export default function NexPickLogo({ size = 46, showText = false }) {
  return (
    <div className="d-inline-flex align-items-center justify-content-center gap-2">
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="4" width="56" height="56" rx="16" fill="white" fillOpacity="0.18" stroke="white" strokeWidth="2.5" />
        <path d="M20 44V20L36 44V20" stroke="white" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M41 31L46 36L54 24" stroke="#ffd54f" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {showText && (
        <span className="text-white fw-bold" style={{ fontSize: '2.3rem', letterSpacing: '-0.5px' }}>
          NexPick
        </span>
      )}
    </div>
  );
}
