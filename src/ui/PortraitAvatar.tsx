// ============================================================================
// Procedural Cute Chibi Ruler & Minister Portrait Generator
// Deterministic SVG characters seeded by portraitSeed, culture, rank & mood
// ============================================================================

import React from 'react';
import type { CountryRank, EstateId } from '../shared/types';

export type PortraitMood = 'happy' | 'neutral' | 'worried' | 'stern';

export interface PortraitAvatarProps {
  seed: number;
  size?: number;
  rank?: CountryRank;
  estateId?: EstateId;
  cultureId?: string;
  religionId?: string;
  mood?: PortraitMood;
  bgColor?: string;
  className?: string;
}

function hashSeed(seed: number, salt: number): number {
  let x = (Math.imul(seed | 0, 1597334677) ^ Math.imul(salt | 0, 3812015801)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d) >>> 0;
  x ^= x >>> 15;
  return x >>> 0;
}

function pick<T>(arr: readonly T[], seed: number, salt: number): T {
  return arr[hashSeed(seed, salt) % arr.length];
}

const SKIN_TONES = ['#ffe5cc', '#fcd8b4', '#f3c497', '#dfaa7b', '#c68d60'] as const;
const HAIR_COLORS = ['#4a3121', '#6e4728', '#b87a3d', '#dfb55c', '#2c2523', '#8c3b2b', '#b5b0a8'] as const;
const CLOAK_COLORS = ['#c75c5c', '#4e7cc2', '#4f9e66', '#9167b8', '#d98a38', '#3f9996', '#b55b7a'] as const;
const BG_PASTELS = ['#fdecc8', '#e6f2d9', '#dceef7', '#f7e1dc', '#ece2f7', '#f7ebd2'] as const;

const INK = '#4a3525';

export const PortraitAvatar: React.FC<PortraitAvatarProps> = ({
  seed,
  size = 56,
  rank,
  estateId,
  cultureId = '',
  religionId = '',
  mood = 'happy',
  bgColor,
  className = '',
}) => {
  const s = Math.abs(Math.round(seed)) || 1337;
  const isIslamic =
    religionId.includes('sunni') ||
    religionId.includes('shia') ||
    cultureId.includes('turk') ||
    cultureId.includes('arab') ||
    cultureId.includes('egypt') ||
    cultureId.includes('maghreb') ||
    cultureId.includes('persian');
  const isSteppe = cultureId.includes('tatar') || cultureId.includes('mongol') || cultureId.includes('russian');
  const isClergy = estateId === 'clergy';
  const isBurgher = estateId === 'burghers';

  const skinIdx = isIslamic
    ? 2 + (hashSeed(s, 1) % 3)
    : hashSeed(s, 1) % 3;
  const skin = SKIN_TONES[skinIdx % SKIN_TONES.length];
  const hair = isIslamic
    ? pick(['#2c2523', '#4a3121', '#5a3a24'] as const, s, 2)
    : pick(HAIR_COLORS, s, 2);
  const cloak = pick(CLOAK_COLORS, s, 3);
  const backdrop = bgColor ?? pick(BG_PASTELS, s, 4);
  const hasBeard = hashSeed(s, 5) % 100 < (isIslamic ? 68 : 44);
  const beardStyle = hashSeed(s, 6) % 3; // 0=full cozy, 1=mustache, 2=goatee
  const hairStyle = hashSeed(s, 7) % 3; // 0=fluffy bangs, 1=side sweep, 2=curls
  const hasGlasses = isBurgher || hashSeed(s, 8) % 100 < 12;

  const clipId = React.useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 overflow-hidden rounded-full border-2 border-[#4a3525] shadow-sm ${className}`}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="32" cy="32" r="31" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* Soft storybook backdrop */}
        <rect x="0" y="0" width="64" height="64" fill={backdrop} />
        <circle cx="32" cy="22" r="24" fill="rgba(255,255,255,0.38)" />

        {/* Back hair silhouette */}
        <ellipse cx="32" cy="34" rx="19" ry="18" fill={hair} stroke={INK} strokeWidth="2" />

        {/* Royal Cloak / Shoulders */}
        <path
          d="M10 64 C11 49, 20 45, 32 45 C44 45, 53 49, 54 64 Z"
          fill={cloak}
          stroke={INK}
          strokeWidth="2.2"
        />
        {/* Ermine / Gold Trim Collar */}
        <path
          d="M21 46.5 Q32 54 43 46.5 L40 53 Q32 57 24 53 Z"
          fill={rank === 'empire' || rank === 'kingdom' ? '#fffaf0' : '#f5d17a'}
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Little brooch */}
        <circle cx="32" cy="52" r="2.6" fill="#f7cf6d" stroke={INK} strokeWidth="1.4" />

        {/* Ears */}
        <circle cx="15.5" cy="35.5" r="3.6" fill={skin} stroke={INK} strokeWidth="1.8" />
        <circle cx="48.5" cy="35.5" r="3.6" fill={skin} stroke={INK} strokeWidth="1.8" />

        {/* Chibi Head */}
        <rect
          x="16.5"
          y="18"
          width="31"
          height="29"
          rx="14.5"
          fill={skin}
          stroke={INK}
          strokeWidth="2.2"
        />

        {/* Rosy Cheeks */}
        <ellipse cx="22.5" cy="37.5" rx="3.4" ry="2" fill="#f28d8d" opacity="0.55" />
        <ellipse cx="41.5" cy="37.5" rx="3.4" ry="2" fill="#f28d8d" opacity="0.55" />

        {/* Big Expressive Chibi Eyes */}
        <g>
          <ellipse cx="25.5" cy="33.5" rx="2.7" ry="3.3" fill={INK} />
          <circle cx="24.6" cy="32.2" r="1.1" fill="#ffffff" />
          <circle cx="26.3" cy="34.6" r="0.5" fill="#ffffff" />

          <ellipse cx="38.5" cy="33.5" rx="2.7" ry="3.3" fill={INK} />
          <circle cx="37.6" cy="32.2" r="1.1" fill="#ffffff" />
          <circle cx="39.3" cy="34.6" r="0.5" fill="#ffffff" />
        </g>

        {/* Eyebrows by mood */}
        {mood === 'stern' && (
          <g stroke={INK} strokeWidth="1.8" strokeLinecap="round">
            <line x1="22" y1="28.2" x2="28" y2="29.8" />
            <line x1="42" y1="28.2" x2="36" y2="29.8" />
          </g>
        )}
        {mood === 'worried' && (
          <g stroke={INK} strokeWidth="1.7" strokeLinecap="round">
            <line x1="22" y1="29.8" x2="28" y2="28" />
            <line x1="42" y1="29.8" x2="36" y2="28" />
          </g>
        )}
        {(mood === 'happy' || mood === 'neutral') && (
          <g stroke={INK} strokeWidth="1.5" strokeLinecap="round" fill="none">
            <path d="M22.5 28.5 Q25.5 27.2 28.2 28.5" />
            <path d="M35.8 28.5 Q38.5 27.2 41.5 28.5" />
          </g>
        )}

        {/* Cute Glasses (Burghers / Scholars) */}
        {hasGlasses && (
          <g fill="rgba(255,255,255,0.22)" stroke={INK} strokeWidth="1.4">
            <circle cx="25.5" cy="33.5" r="4.4" />
            <circle cx="38.5" cy="33.5" r="4.4" />
            <line x1="29.9" y1="33.5" x2="34.1" y2="33.5" />
          </g>
        )}

        {/* Beard / Mustache */}
        {hasBeard && beardStyle === 0 && (
          <path
            d="M19 37 C19 46.5, 25 49, 32 49 C39 49, 45 46.5, 45 37 C42 40.5, 37.5 41.5, 32 41.5 C26.5 41.5, 22 40.5, 19 37 Z"
            fill={hair}
            stroke={INK}
            strokeWidth="1.6"
          />
        )}
        {hasBeard && beardStyle === 1 && (
          <path
            d="M24 39.5 Q28 37 32 39.2 Q36 37 40 39.5 Q36 42 32 40.5 Q28 42 24 39.5 Z"
            fill={hair}
            stroke={INK}
            strokeWidth="1.3"
          />
        )}
        {hasBeard && beardStyle === 2 && (
          <path
            d="M27.5 42 C28.5 47.5, 35.5 47.5, 36.5 42 Z"
            fill={hair}
            stroke={INK}
            strokeWidth="1.4"
          />
        )}

        {/* Mouth Expression */}
        {mood === 'happy' && (
          <path d="M28.5 40 Q32 43.2 35.5 40" fill="none" stroke={INK} strokeWidth="1.7" strokeLinecap="round" />
        )}
        {mood === 'neutral' && (
          <line x1="29" y1="40.8" x2="35" y2="40.8" stroke={INK} strokeWidth="1.7" strokeLinecap="round" />
        )}
        {mood === 'worried' && (
          <path d="M29 42 Q32 39.5 35 42" fill="none" stroke={INK} strokeWidth="1.7" strokeLinecap="round" />
        )}
        {mood === 'stern' && (
          <path d="M28.5 41.5 Q32 40 35.5 41.5" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
        )}

        {/* Front Hair / Bangs */}
        {hairStyle === 0 && (
          <path
            d="M16 28 C17 17, 47 17, 48 28 C44 23, 39 25, 36 22 C33 26, 27 25, 24 22 C21 25, 18 25, 16 28 Z"
            fill={hair}
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        )}
        {hairStyle === 1 && (
          <path
            d="M16 29 C16 17, 47 16, 48 28 C42 22, 26 22, 16 29 Z"
            fill={hair}
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        )}
        {hairStyle === 2 && (
          <g fill={hair} stroke={INK} strokeWidth="1.6">
            <circle cx="21" cy="22" r="5" />
            <circle cx="28" cy="20" r="5.5" />
            <circle cx="36" cy="20" r="5.5" />
            <circle cx="43" cy="22" r="5" />
          </g>
        )}

        {/* Headgear by Culture / Religion / Rank / Estate */}
        {isClergy ? (
          // Cute Clergy Mitre
          <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
            <path d="M20 21 L24 6 L32 10 L40 6 L44 21 Z" fill="#fffaf0" />
            <path d="M20 18.5 H44" stroke="#e5a93c" strokeWidth="2.8" />
            <path d="M32 10 V17 M29.5 13.5 H34.5" stroke="#c75c5c" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        ) : isIslamic ? (
          // Cozy Silk Turban + Jewel
          <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
            <ellipse cx="32" cy="17.5" rx="16.5" ry="8.5" fill="#fffaf0" />
            <path d="M18 17 C24 12, 40 12, 46 17" fill="none" stroke="#d9c6a5" strokeWidth="2" />
            <path d="M21 13 C27 17, 37 17, 43 13" fill="none" stroke="#d9c6a5" strokeWidth="2" />
            <circle cx="32" cy="16.5" r="3.2" fill="#e5a93c" />
            <circle cx="32" cy="16.5" r="1.4" fill="#d95d52" stroke="none" />
          </g>
        ) : isSteppe ? (
          // Cozy Fur-trimmed Cap
          <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
            <path d="M18 20 C19 10, 45 10, 46 20 Z" fill="#b84a48" />
            <rect x="16" y="17.5" width="32" height="5.5" rx="2.7" fill="#d9c19e" />
            <circle cx="32" cy="14" r="2.2" fill="#f7cf6d" />
          </g>
        ) : rank === 'empire' || rank === 'kingdom' ? (
          // Royal / Imperial Golden Crown
          <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
            {rank === 'empire' && (
              <path d="M20 18 C22 7, 42 7, 44 18" fill="#c75c5c" />
            )}
            <path d="M19 20 L17 10 L24 14.5 L32 7.5 L40 14.5 L47 10 L45 20 Z" fill="#f7cf6d" />
            <rect x="19" y="18.5" width="26" height="3.8" rx="1.4" fill="#e5a93c" />
            <circle cx="32" cy="16" r="1.8" fill="#d95d52" stroke="none" />
            <circle cx="25" cy="17" r="1.3" fill="#4c9cc4" stroke="none" />
            <circle cx="39" cy="17" r="1.3" fill="#4f9e66" stroke="none" />
          </g>
        ) : isBurgher ? (
          // Cozy Merchant Beret
          <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
            <path d="M15 21 C16 11, 47 9, 49 19 C43 22, 22 22, 15 21 Z" fill="#3f9996" />
            <circle cx="44" cy="15" r="2.4" fill="#f7cf6d" />
          </g>
        ) : rank === 'duchy' || estateId === 'nobles' ? (
          // Noble Coronet / Plumed Hat
          <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
            <path d="M20 20 L19 12.5 L25.5 16 L32 10.5 L38.5 16 L45 12.5 L44 20 Z" fill="#f2c45a" />
            <circle cx="25.5" cy="12" r="1.6" fill="#fffaf0" />
            <circle cx="32" cy="9.5" r="1.8" fill="#fffaf0" />
            <circle cx="38.5" cy="12" r="1.6" fill="#fffaf0" />
          </g>
        ) : null}
      </g>
    </svg>
  );
};
