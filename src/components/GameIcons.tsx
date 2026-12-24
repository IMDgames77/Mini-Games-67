import React from 'react';
import { type ShopCategory, type SoccerEmoteIconId } from '../game/rules';

interface IconProps {
  className?: string;
}

export const CoinIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#ffb300" stroke="#784200" strokeWidth="1.8" />
    <circle cx="12" cy="12" r="6.8" fill="#ffd54f" />
    <rect x="10.7" y="7.5" width="2.6" height="9" rx="1.2" fill="#b26a00" />
  </svg>
);

export const GemIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <polygon points="7,4 17,4 22,10 12,21 2,10" fill="#e040fb" stroke="#4a148c" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="7,4 17,4 14.5,10 9.5,10" fill="#f48fb1" />
    <polygon points="9.5,10 14.5,10 12,21" fill="#ab47bc" />
  </svg>
);

export const StarIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <polygon
      points="12,2 15,8.5 22,9.3 16.8,14 18.2,21 12,17.5 5.8,21 7.2,14 2,9.3 9,8.5"
      fill="#ffd54f"
      stroke="#7a4f00"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

export const ShopCartIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path
      d="M3 6 H8 L11 20 H25 L28 10 H9.5"
      fill="none"
      stroke="#ffe082"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M10.5 11.5 H26.5 L24.5 18.5 H11.8 Z" fill="#ffb300" opacity="0.9" />
    <line x1="15" y1="11.5" x2="15.5" y2="18.5" stroke="#5d3000" strokeWidth="1.5" />
    <line x1="20.5" y1="11.5" x2="20" y2="18.5" stroke="#5d3000" strokeWidth="1.5" />
    <circle cx="13" cy="24.5" r="2.6" fill="#4cc9f0" stroke="#0d152a" strokeWidth="1.5" />
    <circle cx="23.5" cy="24.5" r="2.6" fill="#4cc9f0" stroke="#0d152a" strokeWidth="1.5" />
    <circle cx="23" cy="6.5" r="3" fill="#ff5252" stroke="#ffffff" strokeWidth="1.2" />
  </svg>
);

export const CheckeredFlagIcon: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <line x1="6" y1="5" x2="10" y2="28" stroke="#cfd8dc" strokeWidth="2.6" strokeLinecap="round" />
    <g transform="rotate(-12 16 12)">
      <rect x="8" y="6" width="18" height="12" rx="1.5" fill="#ffffff" stroke="#111827" strokeWidth="1.6" />
      <rect x="8" y="6" width="4.5" height="4" fill="#111827" />
      <rect x="17" y="6" width="4.5" height="4" fill="#111827" />
      <rect x="12.5" y="10" width="4.5" height="4" fill="#111827" />
      <rect x="21.5" y="10" width="4.5" height="4" fill="#111827" />
      <rect x="8" y="14" width="4.5" height="4" fill="#111827" />
      <rect x="17" y="14" width="4.5" height="4" fill="#111827" />
    </g>
  </svg>
);

export const RacerAvatarBadge: React.FC<{ color: string; isPlayer?: boolean; className?: string }> = ({
  color,
  isPlayer = false,
  className = 'w-8 h-8',
}) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <rect
      x="2"
      y="2"
      width="36"
      height="36"
      rx="9"
      fill={color}
      stroke={isPlayer ? '#ffd54f' : '#ffffff'}
      strokeWidth={isPlayer ? 3 : 1.8}
    />
    <ellipse cx="14.5" cy="18" rx="3" ry="3.8" fill="#ffffff" />
    <ellipse cx="25.5" cy="18" rx="3" ry="3.8" fill="#ffffff" />
    <circle cx="15" cy="18.2" r="1.5" fill="#111827" />
    <circle cx="25" cy="18.2" r="1.5" fill="#111827" />
    <path d="M13 26 Q20 31 27 26" fill="none" stroke="#111827" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const GoogleLogoIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

export const HeroArenaEmblem: React.FC<IconProps> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="heroBgGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#1b4bb8" />
        <stop offset="100%" stopColor="#0a1945" />
      </linearGradient>
      <linearGradient id="heroGoldGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffe57f" />
        <stop offset="100%" stopColor="#ff9800" />
      </linearGradient>
    </defs>
    <circle cx="32" cy="32" r="29" fill="url(#heroBgGrad)" stroke="#ffd54f" strokeWidth="3" />
    <path
      d="M21 13 L25 20 L32 10 L39 20 L43 13 L41 23 L23 23 Z"
      fill="url(#heroGoldGrad)"
      stroke="#6b3400"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M18 53 C19 43 25 40 32 40 C39 40 45 43 46 53 Z" fill="#1e293b" stroke="#ffffff" strokeWidth="1.8" />
    <circle cx="32" cy="31" r="12" fill="#1b2230" stroke="#ffffff" strokeWidth="1.8" />
    <rect x="22.5" y="27.5" width="19" height="7" rx="3.5" fill="#f5c9a6" />
    <circle cx="27.5" cy="31" r="2.2" fill="#111827" />
    <circle cx="36.5" cy="31" r="2.2" fill="#111827" />
    <circle cx="26.7" cy="30" r="0.8" fill="#ffffff" />
    <circle cx="35.7" cy="30" r="0.8" fill="#ffffff" />
  </svg>
);

export const BeanArenaEmblem = HeroArenaEmblem;

export const ModeEmblemIcon: React.FC<{ mode: 'HEADBALL' | 'LONEWOLF' | 'RACING'; className?: string }> = ({
  mode,
  className = 'w-9 h-9',
}) => {
  if (mode === 'HEADBALL') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="#ffffff" stroke="#1b263b" strokeWidth="2" />
        <polygon points="18,9 24,14 21.5,21 14.5,21 12,14" fill="#1b263b" />
        <line x1="18" y1="3" x2="18" y2="9" stroke="#1b263b" strokeWidth="2" />
        <line x1="24" y1="14" x2="32" y2="12" stroke="#1b263b" strokeWidth="2" />
        <line x1="12" y1="14" x2="4" y2="12" stroke="#1b263b" strokeWidth="2" />
        <line x1="21.5" y1="21" x2="27" y2="29" stroke="#1b263b" strokeWidth="2" />
        <line x1="14.5" y1="21" x2="9" y2="29" stroke="#1b263b" strokeWidth="2" />
      </svg>
    );
  }
  if (mode === 'LONEWOLF') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <circle cx="18" cy="18" r="12" fill="none" stroke="#ff5252" strokeWidth="2.5" />
        <circle cx="18" cy="18" r="3" fill="#ff5252" />
        <line x1="18" y1="2" x2="18" y2="10" stroke="#ffd54f" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="18" y1="26" x2="18" y2="34" stroke="#ffd54f" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="2" y1="18" x2="10" y2="18" stroke="#ffd54f" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="26" y1="18" x2="34" y2="18" stroke="#ffd54f" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <rect x="4" y="16" width="28" height="10" rx="4" fill="#ff9100" stroke="#ffffff" strokeWidth="1.8" />
      <rect x="11" y="10" width="13" height="7" rx="3" fill="#40c4ff" stroke="#ffffff" strokeWidth="1.6" />
      <circle cx="11" cy="27" r="4" fill="#1c2536" stroke="#ffd54f" strokeWidth="1.8" />
      <circle cx="25" cy="27" r="4" fill="#1c2536" stroke="#ffd54f" strokeWidth="1.8" />
    </svg>
  );
};

export const CosmeticCardArt: React.FC<{
  cat: ShopCategory;
  colorHex: number;
  className?: string;
}> = ({ cat, colorHex, className = 'w-14 h-14' }) => {
  const hex = `#${colorHex.toString(16).padStart(6, '0')}`;
  if (cat === 'sk') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path d="M16 54 C17 42 24 38 32 38 C40 38 47 42 48 54 Z" fill={hex} stroke="#ffffff" strokeWidth="2.2" />
        <circle cx="32" cy="24" r="13.5" fill="#f5c9a6" stroke="#ffffff" strokeWidth="2.2" />
        <path d="M19 22 C20 13 26 10 32 10 C38 10 44 13 45 22 C40 18 24 18 19 22 Z" fill={hex} />
        <circle cx="27" cy="25" r="2.5" fill="#111827" />
        <circle cx="37" cy="25" r="2.5" fill="#111827" />
        <circle cx="26.2" cy="24" r="0.9" fill="#ffffff" />
        <circle cx="36.2" cy="24" r="0.9" fill="#ffffff" />
        <path d="M28 31 Q32 34 36 31" fill="none" stroke="#8d4e3c" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (cat === 'hat') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path
          d="M14 40 L18 20 L27 29 L32 16 L37 29 L46 20 L50 40 Z"
          fill={hex}
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <rect x="14" y="40" width="36" height="7" rx="3" fill="#263238" stroke="#ffffff" strokeWidth="1.8" />
      </svg>
    );
  }
  if (cat === 'tr') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="20" cy="42" r="7" fill={hex} opacity="0.55" />
        <circle cx="32" cy="32" r="9" fill={hex} opacity="0.8" />
        <circle cx="44" cy="21" r="11" fill={hex} stroke="#ffffff" strokeWidth="2.2" />
      </svg>
    );
  }
  if (cat === 'em') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="18" r="8.5" fill="#f5c9a6" stroke="#ffffff" strokeWidth="2" />
        <path d="M22 31 L12 18" stroke={hex} strokeWidth="6" strokeLinecap="round" />
        <path d="M42 31 L52 18" stroke={hex} strokeWidth="6" strokeLinecap="round" />
        <rect x="22" y="27" width="20" height="17" rx="8" fill={hex} stroke="#ffffff" strokeWidth="2" />
        <path d="M26 44 L21 56" stroke="#1e293b" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M38 44 L44 56" stroke="#1e293b" strokeWidth="5.5" strokeLinecap="round" />
        <polygon points="14,10 15.5,13 19,13.5 16.5,16 17,19 14,17.5 11,19 11.5,16 9,13.5 12.5,13" fill="#ffd54f" />
        <polygon points="50,8 51.5,11 55,11.5 52.5,14 53,17 50,15.5 47,17 47.5,14 45,11.5 48.5,11" fill="#4dd0ff" />
      </svg>
    );
  }
  if (cat === 'kt') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <rect x="10" y="28" width="44" height="16" rx="6" fill={hex} stroke="#ffffff" strokeWidth="2.4" />
        <path d="M18 28 L24 18 L40 18 L44 28 Z" fill="#80d8ff" stroke="#ffffff" strokeWidth="2" />
        <circle cx="20" cy="46" r="7" fill="#1c2536" stroke="#ffd54f" strokeWidth="2.2" />
        <circle cx="44" cy="46" r="7" fill="#1c2536" stroke="#ffd54f" strokeWidth="2.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect x="10" y="25" width="34" height="11" rx="3" fill={hex} stroke="#ffffff" strokeWidth="2" />
      <rect x="44" y="28" width="12" height="5" rx="1.5" fill="#cfd8dc" />
      <rect x="18" y="36" width="8" height="12" rx="2" fill="#37474f" />
      <rect x="30" y="36" width="6" height="9" rx="1.5" fill="#263238" />
    </svg>
  );
};

// Pure Icon-Only Touch Control SVGs (Matching Reference Screenshots)

export const TouchArrowIcon: React.FC<{ dir: 'left' | 'right'; className?: string }> = ({
  dir,
  className = 'w-8 h-8',
}) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    {dir === 'left' ? (
      <path d="M22 6 L9 16 L22 26 Z" fill="#ffffff" stroke="rgba(0,0,0,0.3)" strokeWidth="1.4" strokeLinejoin="round" />
    ) : (
      <path d="M10 6 L23 16 L10 26 Z" fill="#ffffff" stroke="rgba(0,0,0,0.3)" strokeWidth="1.4" strokeLinejoin="round" />
    )}
  </svg>
);

export const SoccerKickIcon: React.FC<{ variant: 'forward' | 'lob'; className?: string }> = ({
  variant,
  className = 'w-9 h-9',
}) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    {/* Glossy white arcade cleat silhouette */}
    <path
      d="M7 18 L14 14 L18 22 L25 23 C27 23.5 28 26 26 28 L12 28 C9 28 7 25 7 18 Z"
      fill="#ffffff"
      stroke="#240e02"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Action arrow */}
    {variant === 'forward' ? (
      <path d="M23 14 H31 V10 L37 16.5 L31 23 V19 H23 Z" fill="#ffffff" stroke="#240e02" strokeWidth="1.3" strokeLinejoin="round" />
    ) : (
      <path d="M24 23 V14 H20 L27 6 L34 14 H30 V23 Z" fill="#ffffff" stroke="#240e02" strokeWidth="1.3" strokeLinejoin="round" />
    )}
  </svg>
);

export const SoccerJumpIcon: React.FC<IconProps> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path
      d="M11 19 C15 11 24 10 29 18 L32 23 L26 25 L22 19 L14 25 Z"
      fill="#ffffff"
      stroke="#240e02"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path d="M9 30 Q20 23 31 30" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 3" />
    <path d="M18 11 L22 6 L26 11" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const SoccerSuperIcon: React.FC<IconProps> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    {/* Blazing layered comet flames behind soccer ball */}
    <path
      d="M34 8 C26 10 20 12 14 16 L18 19 L11 25 C19 25 27 21 34 14 C31 12 32 10 34 8 Z"
      fill="#ff6d00"
      stroke="#7c2d12"
      strokeWidth="1"
      strokeLinejoin="round"
    />
    <path
      d="M32 10 C25 12 19 14 15 18 L20 20 L15 24 C21 23 27 19 32 14 Z"
      fill="#ffea00"
    />
    <path d="M27 7 L34 7 L29 13" fill="#aeea00" />
    <circle cx="32" cy="18" r="1.4" fill="#fff59d" />
    <circle cx="24" cy="8" r="1.2" fill="#fff59d" />
    {/* Crisp soccer ball */}
    <circle cx="15" cy="24" r="8.2" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
    <polygon points="15,19.2 18.6,21.8 17.2,26.2 12.8,26.2 11.4,21.8" fill="#0f172a" />
    <line x1="15" y1="16" x2="15" y2="19.2" stroke="#0f172a" strokeWidth="1.4" />
    <line x1="18.6" y1="21.8" x2="22.4" y2="20.6" stroke="#0f172a" strokeWidth="1.4" />
    <line x1="11.4" y1="21.8" x2="7.6" y2="20.6" stroke="#0f172a" strokeWidth="1.4" />
  </svg>
);

export const FpsFireIcon: React.FC<IconProps> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <g transform="rotate(-38 20 20)">
      <path d="M10 15 H24 C29 15 33 17.5 33 20 C33 22.5 29 25 24 25 H10 Z" fill="#ffffff" />
      <rect x="6" y="15.5" width="3" height="9" rx="1" fill="#ffffff" opacity="0.85" />
    </g>
    <path d="M8 29 L13 24 M6 24 L11 21" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
  </svg>
);

export const FpsScopeIcon: React.FC<IconProps> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="10" fill="none" stroke="#ffffff" strokeWidth="2.2" />
    <circle cx="16" cy="16" r="2.2" fill="#ffffff" />
    <line x1="16" y1="3" x2="16" y2="9" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
    <line x1="16" y1="23" x2="16" y2="29" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
    <line x1="3" y1="16" x2="9" y2="16" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
    <line x1="23" y1="16" x2="29" y2="16" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const FpsReloadIcon: React.FC<IconProps> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    {[9, 16, 23].map((x) => (
      <g key={x}>
        <rect x={x - 2} y="12" width="4" height="12" rx="1" fill="#ffffff" />
        <path d={`M${x - 2} 12 L${x} 7 L${x + 2} 12 Z`} fill="#ffffff" />
      </g>
    ))}
  </svg>
);

export const FpsSwapIcon: React.FC<IconProps> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M6 12 H24 L20 8" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M26 20 H8 L12 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const FpsJumpIcon: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M8 16 L16 8 L24 16" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M8 24 L16 16 L24 24" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const KartNitroIcon: React.FC<IconProps> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path
      d="M21 5 C26 12 31 18 28 27 C26 32 22 35 17 35 C12 35 9 30 11 23 C12 19 15 16 15 12 C17 14 19 11 21 5 Z"
      fill="#ffeb3b"
      stroke="#bf360c"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M20 15 C23 20 25 24 23 29 C21 32 18 32 16 29 C14 26 16 22 20 15 Z"
      fill="#ff5722"
    />
  </svg>
);

export const KartDriftIcon: React.FC<IconProps> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M7 24 C10 15 16 11 26 10" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
    <path d="M12 26 C14 19 19 16 26 16" fill="none" stroke="#80d8ff" strokeWidth="2.4" strokeLinecap="round" />
    <polygon points="22,6 28,10 22,14" fill="#ffd54f" />
  </svg>
);

export const KartHornIcon: React.FC<IconProps> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M6 13 H12 L21 7 V25 L12 19 H6 Z" fill="#ffffff" stroke="#111827" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M24 12 C26.5 14 26.5 18 24 20" fill="none" stroke="#ffd54f" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const KartBombIcon: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <path d="M23 9 C25 6 28 5 30 6" fill="none" stroke="#a1887f" strokeWidth="2.4" strokeLinecap="round" />
    <polygon points="30,3 31.5,5.5 34,6 31.5,7.5 31,10 29,8 26.5,8.5 28.5,6" fill="#ffeb3b" stroke="#ff3d00" strokeWidth="0.9" />
    <rect x="19" y="8" width="6" height="4" rx="1.2" transform="rotate(28 22 10)" fill="#455a64" stroke="#0d152a" strokeWidth="1.2" />
    <circle cx="16.5" cy="20.5" r="10.5" fill="#1c2536" stroke="#081229" strokeWidth="2" />
    <ellipse cx="13" cy="16" rx="2.8" ry="1.8" transform="rotate(-25 13 16)" fill="rgba(255,255,255,0.28)" />
    <circle cx="14" cy="20" r="1.8" fill="#ffffff" />
    <circle cx="19.5" cy="20" r="1.8" fill="#ffffff" />
    <path d="M13.5 24.5 H19.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const SoccerEmoteIcon: React.FC<{ id: SoccerEmoteIconId; className?: string }> = ({
  id,
  className = 'w-5 h-5',
}) => {
  switch (id) {
    case 'fire':
      // Flaming rocket soccer shot badge
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M32 6 C23 8 17 11 11 16 L16 18 L8 25 C17 25 25 21 32 13 C29 11 30 8 32 6 Z"
            fill="#ff5722"
            stroke="#5c1300"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M29 9 C22 11 16 14 12 18 L17 20 L12 24 C18 23 24 19 29 14 Z" fill="#ffd54f" />
          <circle cx="12.5" cy="24" r="7.5" fill="#ffffff" stroke="#081229" strokeWidth="1.8" />
          <polygon points="12.5,19.8 15.6,22.1 14.4,25.8 10.6,25.8 9.4,22.1" fill="#0f172a" />
          <circle cx="29" cy="18" r="1.4" fill="#fff59d" />
          <circle cx="23" cy="7" r="1.2" fill="#ffca28" />
        </svg>
      );
    case 'clap':
      // Championship golden star-trophy burst
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M11 8 H25 V16 C25 20.5 21.8 23.8 18 23.8 C14.2 23.8 11 20.5 11 16 Z"
            fill="#ffd54f"
            stroke="#6b3400"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M11 10 H6.5 C6 15 8.2 18 11.2 18" fill="none" stroke="#ffb300" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M25 10 H29.5 C30 15 27.8 18 24.8 18" fill="none" stroke="#ffb300" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="16" y="23.5" width="4" height="4.5" fill="#ffb300" />
          <rect x="11.5" y="27.5" width="13" height="3.5" rx="1.4" fill="#081229" stroke="#ffd54f" strokeWidth="1.2" />
          <polygon points="18,10.5 19.6,13.6 23,14.1 20.5,16.5 21.1,19.8 18,18.2 14.9,19.8 15.5,16.5 13,14.1 16.4,13.6" fill="#fff8e1" />
        </svg>
      );
    case 'laugh':
      // Playful arcade wink-grin bean badge
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle cx="18" cy="18" r="13.5" fill="#38bdf8" stroke="#081229" strokeWidth="2" />
          <circle cx="18" cy="18" r="10.8" fill="#67e8f9" opacity="0.45" />
          <path d="M10.5 14.5 Q13 11.5 15.5 14.5" fill="none" stroke="#081229" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="23.5" cy="14" r="2.1" fill="#081229" />
          <path d="M11.5 19.5 C13.5 26 22.5 26 24.5 19.5 Z" fill="#ffffff" stroke="#081229" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M28.5 8 C30.5 11 31.5 13 30 15 C28.8 16.2 27 15 27.5 13 C27.8 11.5 28 10 28.5 8 Z" fill="#bae6fd" stroke="#0284c7" strokeWidth="1" />
        </svg>
      );
    case 'shield':
      // Tactical emerald goalie fortress shield
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M18 4 L30 9 V18 C30 25 24.8 30 18 32.5 C11.2 30 6 25 6 18 V9 Z"
            fill="#10b981"
            stroke="#062e1e"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M18 7 L27 10.8 V17.8 C27 23.2 23 27.2 18 29.4 Z" fill="#34d399" />
          <circle cx="18" cy="18" r="5" fill="#ffffff" stroke="#062e1e" strokeWidth="1.4" />
          <polygon points="18,15.1 20.4,16.9 19.5,19.7 16.5,19.7 15.6,16.9" fill="#062e1e" />
        </svg>
      );
    case 'freeze':
      // Crystal frost ice-spike burst
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <polygon
            points="18,3 21.5,12 31,9 24.5,18 31,27 21.5,24 18,33 14.5,24 5,27 11.5,18 5,9 14.5,12"
            fill="#7dd3fc"
            stroke="#0369a1"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <polygon points="18,9 20.8,15 27,18 20.8,21 18,27 15.2,21 9,18 15.2,15" fill="#e0f2fe" />
          <circle cx="18" cy="18" r="2.6" fill="#0284c7" />
        </svg>
      );
    case 'angry':
      // Comic heated rivalry steam/bolt badge
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle cx="18" cy="19" r="12.5" fill="#ef4444" stroke="#450a0a" strokeWidth="2" />
          <path d="M10.5 13 L16.2 16" stroke="#450a0a" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M25.5 13 L19.8 16" stroke="#450a0a" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="13.2" cy="18" r="1.9" fill="#ffffff" />
          <circle cx="22.8" cy="18" r="1.9" fill="#ffffff" />
          <path d="M12.5 24.5 Q18 21 23.5 24.5" fill="none" stroke="#fef08a" strokeWidth="2.3" strokeLinecap="round" />
          <polygon points="27,4 24,10 28.5,10 25,15 31.5,8.5 27.5,8.5" fill="#ffd54f" stroke="#450a0a" strokeWidth="0.9" />
        </svg>
      );
    case 'cheer':
    default:
      // Championship golden crown & sparkles
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M5 26 L8 12 L14.5 18 L18 8 L21.5 18 L28 12 L31 26 Z"
            fill="#ffd54f"
            stroke="#5c2d00"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect x="6" y="26" width="24" height="4" rx="1.5" fill="#ff9800" stroke="#5c2d00" strokeWidth="1.4" />
          <circle cx="18" cy="7" r="2.2" fill="#38bdf8" stroke="#081229" strokeWidth="1" />
          <circle cx="7.8" cy="11" r="1.8" fill="#fb7185" />
          <circle cx="28.2" cy="11" r="1.8" fill="#4ade80" />
        </svg>
      );
  }
};
