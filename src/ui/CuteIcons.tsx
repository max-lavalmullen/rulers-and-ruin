// ============================================================================
// Cute Storybook Illustrated SVG Icons
// Flags, 8 Pop Classes, 5 Estates, 24 RGO/Market Goods, Resources & MapModes
// ============================================================================

import React from 'react';
import type {
  CountryFlag,
  EstateId,
  FlagEmblem,
  FlagSpec,
  MapMode,
  PopClass,
} from '../shared/types';
import { RealFlagSVG } from './RealFlags';

const INK = '#4a3525';

// ----------------------------------------------------------------------------
// 1. Heraldic Cute Flag Shield
// ----------------------------------------------------------------------------
function renderEmblem(emblem: FlagEmblem, color: string) {
  switch (emblem) {
    case 'lion':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.2" strokeLinejoin="round">
          <circle cx="16" cy="12" r="4.2" />
          <circle cx="12.8" cy="9.2" r="1.4" />
          <circle cx="19.2" cy="9.2" r="1.4" />
          <path d="M12 16.5 C12 14, 20 14, 20 16.5 L20.5 23 L17.5 23 L17.5 20 L14.5 20 L14.5 23 L11.5 23 Z" />
          <circle cx="14.7" cy="11.6" r="0.6" fill={INK} stroke="none" />
          <circle cx="17.3" cy="11.6" r="0.6" fill={INK} stroke="none" />
        </g>
      );
    case 'eagle':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.2" strokeLinejoin="round">
          <path d="M16 8 L18.5 11 L24 10 L21.5 15 L23 18 L18 17.5 L19 23 L16 21 L13 23 L14 17.5 L9 18 L10.5 15 L8 10 L13.5 11 Z" />
          <circle cx="16" cy="10.5" r="0.7" fill={INK} stroke="none" />
        </g>
      );
    case 'fleur':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.2" strokeLinejoin="round">
          <path d="M16 7 C18.5 11, 18.5 15, 16 18 C13.5 15, 13.5 11, 16 7 Z" />
          <path d="M16 17 C12 13, 8.5 14, 10 18.5 C11.5 20, 14 18.5, 16 18 Z" />
          <path d="M16 17 C20 13, 23.5 14, 22 18.5 C20.5 20, 18 18.5, 16 18 Z" />
          <rect x="11.5" y="17.5" width="9" height="2.2" rx="1" />
          <path d="M14.2 19.7 L17.8 19.7 L16 24 Z" />
        </g>
      );
    case 'crescent':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.2" strokeLinejoin="round">
          <path d="M19 9.5 A6.8 6.8 0 1 0 19 21.5 A5.2 5.2 0 1 1 19 9.5 Z" />
          <polygon points="20.5,12.5 21.3,14.5 23.4,14.6 21.8,15.9 22.3,18 20.5,16.8 18.7,18 19.2,15.9 17.6,14.6 19.7,14.5" />
        </g>
      );
    case 'cross':
      return (
        <path
          d="M14 8 H18 V13.5 H23.5 V17.5 H18 V24 H14 V17.5 H8.5 V13.5 H14 Z"
          fill={color}
          stroke={INK}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      );
    case 'castle':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.2" strokeLinejoin="round">
          <path d="M10 23 V13 H12.5 V15 H14.5 V11 H17.5 V15 H19.5 V13 H22 V23 Z" />
          <path d="M14.3 23 V19.5 A1.7 1.7 0 0 1 17.7 19.5 V23 Z" fill={INK} stroke="none" />
        </g>
      );
    case 'crown':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.2" strokeLinejoin="round">
          <path d="M9 20 L8 12 L12.5 15 L16 10 L19.5 15 L24 12 L23 20 Z" />
          <rect x="9" y="20" width="14" height="2.6" rx="1" />
        </g>
      );
    case 'ship':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.2" strokeLinejoin="round">
          <path d="M9 18.5 H23 L20.5 22.8 H11.5 Z" />
          <path d="M15.5 9 V18.5" stroke={INK} strokeWidth="1.6" />
          <path d="M16 9.5 C21 11.5, 21 15.5, 16 17 Z" />
          <path d="M15 11.5 C11.5 13, 11.5 15.5, 15 16.5 Z" />
        </g>
      );
    case 'star':
      return (
        <polygon
          points="16,7.5 18.4,13 24.2,13.5 19.8,17.2 21.1,23 16,19.8 10.9,23 12.2,17.2 7.8,13.5 13.6,13"
          fill={color}
          stroke={INK}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      );
    case 'sun':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.2">
          <circle cx="16" cy="15.5" r="4.5" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x1 = 16 + Math.cos(rad) * 5.8;
            const y1 = 15.5 + Math.sin(rad) * 5.8;
            const x2 = 16 + Math.cos(rad) * 8.2;
            const y2 = 15.5 + Math.sin(rad) * 8.2;
            return (
              <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="2" strokeLinecap="round" />
            );
          })}
        </g>
      );
    case 'bear':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.2" strokeLinejoin="round">
          <circle cx="11.5" cy="10.5" r="2.2" />
          <circle cx="20.5" cy="10.5" r="2.2" />
          <circle cx="16" cy="15.5" r="5.8" />
          <ellipse cx="16" cy="17.2" rx="2.6" ry="1.9" fill="#fff3dc" stroke="none" />
          <circle cx="14.2" cy="14.2" r="0.8" fill={INK} stroke="none" />
          <circle cx="17.8" cy="14.2" r="0.8" fill={INK} stroke="none" />
          <circle cx="16" cy="16.5" r="0.9" fill={INK} stroke="none" />
        </g>
      );
    case 'horse':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.2" strokeLinejoin="round">
          <path d="M12 22 V15 L14 10 L17 8.5 L21 11 L20 13.5 L17.5 13 L18 16 L21 18 V22 H18.5 V19 H14.5 V22 Z" />
          <circle cx="17.2" cy="10.6" r="0.6" fill={INK} stroke="none" />
        </g>
      );
    case 'keys':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.2" strokeLinecap="round">
          <line x1="10" y1="22" x2="21" y2="11" stroke={color} strokeWidth="2.4" />
          <line x1="22" y1="22" x2="11" y2="11" stroke={color} strokeWidth="2.4" />
          <circle cx="10.5" cy="21.5" r="2.6" />
          <circle cx="21.5" cy="21.5" r="2.6" />
        </g>
      );
    case 'rose':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.1">
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle
                key={deg}
                cx={16 + Math.cos(rad) * 3.8}
                cy={15.5 + Math.sin(rad) * 3.8}
                r="3.2"
              />
            );
          })}
          <circle cx="16" cy="15.5" r="2.5" fill="#f7cf6d" />
        </g>
      );
    case 'dragon':
      return (
        <g fill={color} stroke={INK} strokeWidth="1.2" strokeLinejoin="round">
          <path d="M10 19 C9 13, 14 9, 19 10 C22 10.5, 22 14, 19 15 C22 16, 21 21, 16 22 C13 22.5, 11 21, 10 19 Z" />
          <path d="M13 11 L10 8 L14 9.5 Z" />
          <circle cx="18.2" cy="12" r="0.7" fill={INK} stroke="none" />
        </g>
      );
  }
}

export const FlagShield: React.FC<{
  flag: CountryFlag;
  flagSpec?: FlagSpec;
  iso2?: string;
  size?: number;
  className?: string;
}> = ({ flag, flagSpec, iso2, size = 32, className = '' }) => {
  const clipId = React.useId();

  // Render authentic real national vector flag for modern / flagSpec nations
  if (flagSpec?.useModernFlag || (flagSpec && flagSpec.layout !== 'historical')) {
    return (
      <RealFlagSVG
        iso2={iso2 ?? flagSpec.iso2}
        flagSpec={flagSpec}
        size={size}
        className={className}
      />
    );
  }

  const shieldPath = 'M4 4.5 C4 3, 5.2 2, 7 2 H25 C26.8 2, 28 3, 28 4.5 V16.5 C28 23.5, 21.5 28.5, 16 30.5 C10.5 28.5, 4 23.5, 4 16.5 Z';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={`shrink-0 drop-shadow-sm ${className}`}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={shieldPath} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="32" height="32" fill={flag.primaryColor} />
        {flag.pattern === 'bicolor_v' && (
          <rect x="16" y="0" width="16" height="32" fill={flag.secondaryColor} />
        )}
        {flag.pattern === 'bicolor_h' && (
          <rect x="0" y="16" width="32" height="16" fill={flag.secondaryColor} />
        )}
        {flag.pattern === 'quarters' && (
          <>
            <rect x="16" y="0" width="16" height="16" fill={flag.secondaryColor} />
            <rect x="0" y="16" width="16" height="16" fill={flag.secondaryColor} />
          </>
        )}
        {flag.pattern === 'stripe' && (
          <rect x="0" y="11" width="32" height="10" fill={flag.secondaryColor} />
        )}
        {flag.pattern === 'cross' && (
          <>
            <rect x="13" y="0" width="6" height="32" fill={flag.secondaryColor} />
            <rect x="0" y="13" width="32" height="6" fill={flag.secondaryColor} />
          </>
        )}
        {flag.pattern === 'saltire' && (
          <g stroke={flag.secondaryColor} strokeWidth="5.5">
            <line x1="2" y1="2" x2="30" y2="30" />
            <line x1="30" y1="2" x2="2" y2="30" />
          </g>
        )}
        {renderEmblem(flag.emblem, flag.accentColor)}
        {/* Cute top gloss highlight */}
        <path
          d="M5 4.5 C5 3.5, 6 3, 7 3 H25 C26 3, 27 3.5, 27 4.5 V10 C21 12.5, 11 12.5, 5 10 Z"
          fill="rgba(255,255,255,0.22)"
        />
      </g>
      <path d={shieldPath} fill="none" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
};

// ----------------------------------------------------------------------------
// 2. Cute SVG Icons for All 8 EU5 Pop Classes
// ----------------------------------------------------------------------------
export const PopClassIcon: React.FC<{
  popClass: PopClass;
  size?: number;
  className?: string;
}> = ({ popClass, size = 24, className = '' }) => {
  const face = (
    <>
      <circle cx="12" cy="14" r="5.5" fill="#ffe1c4" stroke={INK} strokeWidth="1.5" />
      <circle cx="10.2" cy="13.8" r="0.85" fill={INK} />
      <circle cx="13.8" cy="13.8" r="0.85" fill={INK} />
      <circle cx="8.8" cy="15.2" r="0.9" fill="#f39c9c" opacity="0.65" />
      <circle cx="15.2" cy="15.2" r="0.9" fill="#f39c9c" opacity="0.65" />
      <path d="M10.7 16.2 Q12 17.3 13.3 16.2" fill="none" stroke={INK} strokeWidth="1.1" strokeLinecap="round" />
    </>
  );

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      {popClass === 'nobles' && (
        <>
          <path d="M5.5 22 C6 18, 18 18, 18.5 22 Z" fill="#c75c5c" stroke={INK} strokeWidth="1.5" />
          {face}
          <path d="M7.5 10 L7 5 L10 7.5 L12 4 L14 7.5 L17 5 L16.5 10 Z" fill="#f7cf6d" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
        </>
      )}
      {popClass === 'clergy' && (
        <>
          <path d="M5 22 C5.5 17.5, 18.5 17.5, 19 22 Z" fill="#9167b8" stroke={INK} strokeWidth="1.5" />
          <path d="M6.5 13 C6.5 6.5, 17.5 6.5, 17.5 13 C17.5 17, 15.5 19.5, 12 19.5 C8.5 19.5, 6.5 17, 6.5 13 Z" fill="#7c52a3" stroke={INK} strokeWidth="1.5" />
          {face}
          <path d="M12 5.5 V8.5 M10.6 7 H13.4" stroke="#f7cf6d" strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}
      {popClass === 'burghers' && (
        <>
          <path d="M5.5 22 C6 18, 18 18, 18.5 22 Z" fill="#3f9996" stroke={INK} strokeWidth="1.5" />
          {face}
          {/* Cute glasses */}
          <circle cx="10.2" cy="13.8" r="1.7" fill="none" stroke={INK} strokeWidth="1" />
          <circle cx="13.8" cy="13.8" r="1.7" fill="none" stroke={INK} strokeWidth="1" />
          <line x1="11.9" y1="13.8" x2="12.1" y2="13.8" stroke={INK} strokeWidth="1" />
          {/* Merchant beret */}
          <path d="M6.5 10 C7 6, 17.5 5.5, 18 9.5 C15 10.5, 9 10.5, 6.5 10 Z" fill="#2e7a78" stroke={INK} strokeWidth="1.4" />
        </>
      )}
      {popClass === 'peasants' && (
        <>
          <path d="M5.5 22 C6 18, 18 18, 18.5 22 Z" fill="#7ab85c" stroke={INK} strokeWidth="1.5" />
          {face}
          {/* Straw hat */}
          <ellipse cx="12" cy="9.6" rx="8.5" ry="2.2" fill="#f0c869" stroke={INK} strokeWidth="1.4" />
          <path d="M8 9.5 C8.5 5.5, 15.5 5.5, 16 9.5 Z" fill="#e5b34b" stroke={INK} strokeWidth="1.4" />
        </>
      )}
      {popClass === 'laborers' && (
        <>
          <path d="M5.5 22 C6 18, 18 18, 18.5 22 Z" fill="#c4834b" stroke={INK} strokeWidth="1.5" />
          {face}
          {/* Bandana / work cap */}
          <path d="M6.8 11.5 C7.5 6.8, 16.5 6.8, 17.2 11.5 Z" fill="#9c6134" stroke={INK} strokeWidth="1.4" />
          <path d="M6.5 11.2 H17.5" stroke="#f0c869" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {popClass === 'soldiers' && (
        <>
          <path d="M5.5 22 C6 18, 18 18, 18.5 22 Z" fill="#d4635c" stroke={INK} strokeWidth="1.5" />
          {face}
          {/* Cute steel helmet + plume */}
          <path d="M6.2 12 C6.5 6.2, 17.5 6.2, 17.8 12 Z" fill="#a8b5bd" stroke={INK} strokeWidth="1.5" />
          <path d="M12 6.5 C12 3.5, 16.5 3.5, 15.5 7" fill="#d95d52" stroke={INK} strokeWidth="1.2" />
        </>
      )}
      {popClass === 'tribesmen' && (
        <>
          <path d="M5.5 22 C6 18, 18 18, 18.5 22 Z" fill="#b8945e" stroke={INK} strokeWidth="1.5" />
          {face}
          {/* Fur cap */}
          <path d="M6.5 11 C7 6, 17 6, 17.5 11 Z" fill="#8f6740" stroke={INK} strokeWidth="1.4" />
          <ellipse cx="12" cy="10.5" rx="6.2" ry="1.8" fill="#d6b485" stroke={INK} strokeWidth="1.3" />
        </>
      )}
      {popClass === 'slaves' && (
        <>
          <path d="M5.5 22 C6 18, 18 18, 18.5 22 Z" fill="#8c837a" stroke={INK} strokeWidth="1.5" />
          {face}
          <path d="M7.5 11 C8.5 7.5, 15.5 7.5, 16.5 11" fill="#6b5645" stroke={INK} strokeWidth="1.4" />
        </>
      )}
    </svg>
  );
};

// ----------------------------------------------------------------------------
// 3. Estate Icons (5 Estates)
// ----------------------------------------------------------------------------
export const EstateIcon: React.FC<{
  estateId: EstateId;
  size?: number;
  className?: string;
}> = ({ estateId, size = 22, className = '' }) => {
  if (estateId === 'crown') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
        <path d="M4 17 L3 8 L8.5 12 L12 5 L15.5 12 L21 8 L20 17 Z" fill="#f7cf6d" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="4" y="17" width="16" height="3.2" rx="1.2" fill="#e5a93c" stroke={INK} strokeWidth="1.8" />
        <circle cx="12" cy="13.5" r="1.4" fill="#d95d52" />
      </svg>
    );
  }
  const map: Record<Exclude<EstateId, 'crown'>, PopClass> = {
    nobles: 'nobles',
    clergy: 'clergy',
    burghers: 'burghers',
    commoners: 'peasants',
  };
  return <PopClassIcon popClass={map[estateId]} size={size} className={className} />;
};

// ----------------------------------------------------------------------------
// 4. Cute SVG Icons for 24 EU5 Goods
// ----------------------------------------------------------------------------
export const GoodIcon: React.FC<{
  goodId: string;
  color?: string;
  size?: number;
  className?: string;
}> = ({ goodId, color = '#e5a93c', size = 22, className = '' }) => {
  const id = goodId.toLowerCase();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      {id === 'wheat' || id === 'grain' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20 V6" stroke="#b57b1d" strokeWidth="1.8" />
          <ellipse cx="9.2" cy="14" rx="2.5" ry="1.4" transform="rotate(-35 9.2 14)" fill="#f4ca5c" />
          <ellipse cx="14.8" cy="14" rx="2.5" ry="1.4" transform="rotate(35 14.8 14)" fill="#f4ca5c" />
          <ellipse cx="9.2" cy="10" rx="2.5" ry="1.4" transform="rotate(-35 9.2 10)" fill="#f4ca5c" />
          <ellipse cx="14.8" cy="10" rx="2.5" ry="1.4" transform="rotate(35 14.8 10)" fill="#f4ca5c" />
          <ellipse cx="12" cy="6.2" rx="1.8" ry="2.4" fill="#f7d87c" />
        </g>
      ) : id === 'livestock' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <ellipse cx="12" cy="14" rx="7" ry="5" fill="#fffaf0" />
          <circle cx="8" cy="13" r="3" fill="#fffaf0" />
          <circle cx="7" cy="12.5" r="0.7" fill={INK} stroke="none" />
          <circle cx="14" cy="13" r="2" fill="#8f6740" stroke="none" />
          <line x1="9" y1="18.5" x2="9" y2="21" />
          <line x1="15" y1="18.5" x2="15" y2="21" />
        </g>
      ) : id === 'fish' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M4 12 C7 7, 14 7, 17.5 12 C14 17, 7 17, 4 12 Z" fill="#6cc0dc" />
          <polygon points="16.5,12 21,8 21,16" fill="#4f9fc2" />
          <circle cx="8.5" cy="11.2" r="1" fill={INK} stroke="none" />
        </g>
      ) : id === 'wool' ? (
        <g fill="#fff8eb" stroke={INK} strokeWidth="1.4">
          <circle cx="9" cy="12" r="4" />
          <circle cx="15" cy="12" r="4" />
          <circle cx="12" cy="9" r="4" />
          <circle cx="12" cy="15" r="4" />
        </g>
      ) : id === 'cloth' || id === 'fine_cloth' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <rect x="5" y="7" width="14" height="10" rx="3" fill={id === 'fine_cloth' ? '#9c6bc2' : '#d96b63'} />
          <path d="M9 7 V17 M15 7 V17" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
          {id === 'fine_cloth' && <circle cx="12" cy="12" r="2" fill="#f7cf6d" />}
        </g>
      ) : id === 'timber' || id === 'lumber' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <rect x="4" y="9" width="14" height="6" rx="2.5" fill="#a86e42" />
          <ellipse cx="18" cy="12" rx="2.2" ry="3" fill="#e8c391" />
          <rect x="6" y="13.5" width="13" height="5" rx="2.2" fill="#8f5b34" />
          <ellipse cx="19" cy="16" rx="1.8" ry="2.5" fill="#e8c391" />
        </g>
      ) : id === 'naval_supplies' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5 V19" strokeWidth="2.2" />
          <circle cx="12" cy="6" r="2.2" fill="#e5a93c" />
          <path d="M6 15 C6 19, 18 19, 18 15" fill="none" strokeWidth="2" />
          <line x1="8" y1="10" x2="16" y2="10" strokeWidth="1.8" />
        </g>
      ) : id === 'iron' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <polygon points="5,16 8,9 16,9 19,16" fill="#8a96a3" />
          <polygon points="8,9 16,9 14.5,12.5 9.5,12.5" fill="#b7c2cc" />
        </g>
      ) : id === 'tools' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <line x1="6" y1="18" x2="15" y2="9" stroke="#a86e42" strokeWidth="2.6" />
          <rect x="11" y="5" width="7" height="4" rx="1" transform="rotate(45 14.5 7)" fill="#96a3b0" />
        </g>
      ) : id === 'weaponry' || id === 'weapons' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 18 L18 6" stroke="#b5c2cc" strokeWidth="2.6" />
          <path d="M18 18 L6 6" stroke="#b5c2cc" strokeWidth="2.6" />
          <circle cx="6.5" cy="17.5" r="1.8" fill="#e5a93c" />
          <circle cx="17.5" cy="17.5" r="1.8" fill="#e5a93c" />
        </g>
      ) : id === 'gold' || id === 'silver' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <polygon points="4,17 7,10 17,10 20,17" fill={id === 'gold' ? '#f7cf6d' : '#dce3e8'} />
          <polygon points="7,10 17,10 15.5,13 8.5,13" fill={id === 'gold' ? '#ffe9a6' : '#f4f7fa'} />
          <path d="M12 5 L12.8 7 L14.8 7.5 L12.8 8 L12 10 L11.2 8 L9.2 7.5 L11.2 7 Z" fill="#fff" stroke="none" />
        </g>
      ) : id === 'salt' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <polygon points="12,5 19,16 12,19 5,16" fill="#f7fbff" />
          <polygon points="12,5 19,16 12,12" fill="#dceaf5" />
        </g>
      ) : id === 'wine' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M8 5 H16 V10 C16 13, 14 14.5, 12 14.5 C10 14.5, 8 13, 8 10 Z" fill="#a83b5c" />
          <line x1="12" y1="14.5" x2="12" y2="19.5" />
          <line x1="8.5" y1="19.5" x2="15.5" y2="19.5" strokeLinecap="round" />
        </g>
      ) : id === 'olives' ? (
        <g stroke={INK} strokeWidth="1.4">
          <path d="M6 8 Q12 6 18 11" fill="none" stroke="#5b8a42" strokeWidth="1.6" />
          <ellipse cx="10" cy="14" rx="2.8" ry="3.6" fill="#7fa84c" />
          <ellipse cx="15" cy="15" rx="2.6" ry="3.4" fill="#628738" />
        </g>
      ) : id === 'spices' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M5 13 H19 C19 18, 16 20, 12 20 C8 20, 5 18, 5 13 Z" fill="#c77738" />
          <path d="M7 13 C8 8, 16 8, 17 13 Z" fill="#e89a38" />
          <circle cx="12" cy="9.5" r="1.4" fill="#d95d52" stroke="none" />
        </g>
      ) : id === 'silk' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M6 16 C8 8, 16 16, 18 8" fill="none" stroke="#e56b8c" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M6 16 C8 8, 16 16, 18 8" fill="none" stroke="#f7b2c4" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      ) : id === 'fur' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M7 6 L10 8 H14 L17 6 L19 11 L17 19 L12 17 L7 19 L5 11 Z" fill="#a87951" />
          <ellipse cx="12" cy="12.5" rx="3" ry="3.5" fill="#c99b71" stroke="none" />
        </g>
      ) : id === 'horses' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M8 19 V12 L11 7 L15 6 L19 9.5 L17.5 12 L15 11.5 L15.5 15 L17 19 Z" fill="#b87748" />
          <circle cx="14.5" cy="8.8" r="0.8" fill={INK} stroke="none" />
        </g>
      ) : id === 'stone' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <polygon points="5,17 7,10 13,8 19,12 18,18" fill="#aba49c" />
          <polygon points="7,10 13,8 14,13 8,14" fill="#cfcac2" />
        </g>
      ) : id === 'paper' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <rect x="6" y="4.5" width="12" height="15" rx="2" fill="#fffdf5" />
          <line x1="9" y1="9" x2="15" y2="9" stroke="#a88c6c" />
          <line x1="9" y1="12.5" x2="15" y2="12.5" stroke="#a88c6c" />
          <line x1="9" y1="16" x2="13" y2="16" stroke="#a88c6c" />
        </g>
      ) : id === 'books' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M4.5 7 C7 6, 10 6.5, 12 8 C14 6.5, 17 6, 19.5 7 V18 C17 17, 14 17.5, 12 19 C10 17.5, 7 17, 4.5 18 Z" fill="#fff8e7" />
          <line x1="12" y1="8" x2="12" y2="19" />
          <path d="M4.5 18 H19.5" stroke="#c75c5c" strokeWidth="2" />
        </g>
      ) : id === 'glass' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M10 4 H14 V8 L18 15 C18.5 17.5, 16.5 19.5, 12 19.5 C7.5 19.5, 5.5 17.5, 6 15 L10 8 Z" fill="#bfe8f7" />
          <path d="M9.5 13 C10.5 12, 13.5 12, 14.5 13" stroke="#ffffff" strokeWidth="1.5" fill="none" />
        </g>
      ) : id === 'coal' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <polygon points="5,17 7,9 14,7 19,11 18,18 10,19" fill="#464b54" />
          <polygon points="7,9 14,7 13,13 8,14" fill="#6b7380" />
        </g>
      ) : id === 'oil' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M12 4 C16 10, 18.5 12.5, 18.5 15.5 A6.5 6.5 0 0 1 5.5 15.5 C5.5 12.5, 8 10, 12 4 Z" fill="#2f3542" />
          <path d="M9.5 14.5 A2.5 2.5 0 0 0 11 17" fill="none" stroke="#8592a6" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      ) : id === 'steel' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <rect x="4" y="7" width="16" height="3.5" rx="1" fill="#9fb0c2" />
          <rect x="9.5" y="10.5" width="5" height="5" fill="#7c8fa3" />
          <rect x="4" y="15.5" width="16" height="3.5" rx="1" fill="#9fb0c2" />
        </g>
      ) : id === 'electronics' ? (
        <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
          <rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="#4f9e66" />
          <rect x="9.5" y="9.5" width="5" height="5" rx="1" fill="#f7cf6d" />
          <path d="M9 4 V6.5 M15 4 V6.5 M9 17.5 V20 M15 17.5 V20 M4 9 H6.5 M4 15 H6.5 M17.5 9 H20 M17.5 15 H20" stroke={INK} strokeWidth="1.4" />
        </g>
      ) : id === 'uranium' ? (
        <g stroke={INK} strokeWidth="1.4">
          <circle cx="12" cy="12" r="8" fill="#a8e858" />
          <circle cx="12" cy="12" r="2.2" fill={INK} />
          <path d="M12 6 L14.5 9.8 H9.5 Z M7 15 L10 13 L8.5 17.2 Z M17 15 L14 13 L15.5 17.2 Z" fill={INK} stroke="none" />
        </g>
      ) : id === 'fusion_fuel' || id === 'quantum_cores' ? (
        <g stroke={INK} strokeWidth="1.3">
          <ellipse cx="12" cy="12" rx="8" ry="3.5" fill="none" stroke="#62c4f5" strokeWidth="1.8" transform="rotate(35 12 12)" />
          <ellipse cx="12" cy="12" rx="8" ry="3.5" fill="none" stroke="#a67bf5" strokeWidth="1.8" transform="rotate(-35 12 12)" />
          <circle cx="12" cy="12" r="3" fill={id === 'quantum_cores' ? '#c580ff' : '#6ce5ff'} />
        </g>
      ) : (
        <g stroke={INK} strokeWidth="1.5">
          <circle cx="12" cy="12" r="7.5" fill={color} />
          <circle cx="10" cy="10" r="2" fill="rgba(255,255,255,0.45)" stroke="none" />
        </g>
      )}
    </svg>
  );
};

// ----------------------------------------------------------------------------
// 5. Resource Icons (TopBar & Cards)
// ----------------------------------------------------------------------------
export type ResourceIconType =
  | 'ducats'
  | 'stability'
  | 'legitimacy'
  | 'crown'
  | 'prestige'
  | 'manpower'
  | 'levies'
  | 'sailors'
  | 'diplomats'
  | 'antagonism'
  | 'research'
  | 'food'
  | 'control'
  | 'fort'
  | 'road'
  | 'disease';

export const ResourceIcon: React.FC<{
  type: ResourceIconType;
  size?: number;
  className?: string;
}> = ({ type, size = 18, className = '' }) => {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      {type === 'ducats' && (
        <g stroke={INK} strokeWidth="1.6">
          <circle cx="12" cy="12" r="8.5" fill="#f7cf6d" />
          <circle cx="12" cy="12" r="5.8" fill="#e5a93c" strokeWidth="1" />
          <text x="12" y="15.5" textAnchor="middle" fontSize="9" fontWeight="800" fill={INK} stroke="none">D</text>
        </g>
      )}
      {type === 'stability' && (
        <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          <line x1="12" y1="4" x2="12" y2="20" strokeWidth="2" />
          <line x1="6" y1="8" x2="18" y2="8" strokeWidth="1.8" />
          <path d="M4.5 14 L6.5 8 L8.5 14 Z" fill="#6cc0dc" />
          <path d="M15.5 14 L17.5 8 L19.5 14 Z" fill="#6cc0dc" />
          <line x1="8" y1="20" x2="16" y2="20" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {type === 'legitimacy' && (
        <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          <path d="M12 3 L19 7 V13 C19 17.5, 15.5 20.2, 12 21.5 C8.5 20.2, 5 17.5, 5 13 V7 Z" fill="#f5d17a" />
          <path d="M8.5 13 L11 15.5 L16 9.5" fill="none" stroke="#4f9e66" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {type === 'crown' && (
        <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
          <path d="M4 17 L3 8 L8.5 12 L12 5 L15.5 12 L21 8 L20 17 Z" fill="#f7cf6d" />
          <rect x="4" y="17" width="16" height="3" rx="1" fill="#e5a93c" />
        </g>
      )}
      {type === 'prestige' && (
        <polygon
          points="12,3 14.8,8.8 21,9.6 16.4,14 17.5,20.2 12,17.2 6.5,20.2 7.6,14 3,9.6 9.2,8.8"
          fill="#f7cf6d"
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      )}
      {type === 'manpower' && (
        <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          <path d="M6 19 C6 14.5, 18 14.5, 18 19 Z" fill="#d95d52" />
          <circle cx="12" cy="10" r="4.2" fill="#ffe1c4" />
          <path d="M7.8 9.5 C8.2 5, 15.8 5, 16.2 9.5 Z" fill="#a8b5bd" />
        </g>
      )}
      {type === 'levies' && (
        <g stroke={INK} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="7" y1="20" x2="7" y2="5" strokeWidth="2" />
          <path d="M7 5 L18 8.5 L7 12 Z" fill="#e07a5f" />
          <circle cx="16.5" cy="16.5" r="3.5" fill="#f7cf6d" />
        </g>
      )}
      {type === 'sailors' && (
        <g stroke={INK} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="6" r="2.2" fill="#6cc0dc" />
          <line x1="12" y1="8.2" x2="12" y2="19.5" />
          <line x1="8" y1="11.5" x2="16" y2="11.5" />
          <path d="M6 15.5 C6 20, 18 20, 18 15.5" fill="none" />
        </g>
      )}
      {type === 'diplomats' && (
        <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          <rect x="4" y="6" width="16" height="12" rx="2.5" fill="#fffdf5" />
          <path d="M4.5 7 L12 13 L19.5 7" fill="none" />
          <circle cx="12" cy="13.5" r="2.2" fill="#d95d52" />
        </g>
      )}
      {type === 'antagonism' && (
        <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          <path d="M12 4 C15 8, 19 10, 18 15.5 C17.5 19, 15 20.5, 12 20.5 C9 20.5, 6.5 19, 6 15.5 C5 10, 9 8, 12 4 Z" fill="#ec7c70" />
          <path d="M12 10.5 C13.5 13, 15 14, 14.5 17 C14 18.5, 10 18.5, 9.5 17 C9 14, 10.5 13, 12 10.5 Z" fill="#f7cf6d" stroke="none" />
        </g>
      )}
      {type === 'research' && (
        <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          <circle cx="12" cy="10" r="5.8" fill="#fff2a6" />
          <rect x="9.5" y="16" width="5" height="3.5" rx="1" fill="#b7c2cc" />
          <path d="M10 10 Q12 7.5 14 10" fill="none" stroke="#e5a93c" strokeWidth="1.6" />
        </g>
      )}
      {type === 'food' && <GoodIcon goodId="wheat" size={24} />}
      {type === 'control' && (
        <g stroke={INK} strokeWidth="1.5">
          <circle cx="12" cy="12" r="8" fill="#74c489" />
          <circle cx="12" cy="12" r="4" fill="#fff8e7" />
          <circle cx="12" cy="12" r="1.5" fill={INK} stroke="none" />
        </g>
      )}
      {type === 'fort' && (
        <path
          d="M5 20 V9 H8.5 V11.5 H10.5 V7 H13.5 V11.5 H15.5 V9 H19 V20 Z"
          fill="#aba49c"
          stroke={INK}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {type === 'road' && (
        <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          <path d="M7 20 L10 5 H14 L17 20 Z" fill="#cfb992" />
          <line x1="12" y1="8" x2="12" y2="11" stroke="#fffdf5" strokeWidth="1.6" />
          <line x1="12" y1="14" x2="12" y2="17" stroke="#fffdf5" strokeWidth="1.6" />
        </g>
      )}
      {type === 'disease' && (
        <g stroke={INK} strokeWidth="1.5">
          <circle cx="12" cy="12" r="5.5" fill="#9b6bc2" />
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <g key={deg}>
                <line
                  x1={12 + Math.cos(rad) * 5.5}
                  y1={12 + Math.sin(rad) * 5.5}
                  x2={12 + Math.cos(rad) * 8.5}
                  y2={12 + Math.sin(rad) * 8.5}
                />
                <circle
                  cx={12 + Math.cos(rad) * 9}
                  cy={12 + Math.sin(rad) * 9}
                  r="1.3"
                  fill="#c59be6"
                />
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
};

// ----------------------------------------------------------------------------
// 6. MapMode Icons (12 Map Modes)
// ----------------------------------------------------------------------------
export const MapModeIcon: React.FC<{
  mode: MapMode;
  size?: number;
  className?: string;
}> = ({ mode, size = 18, className = '' }) => {
  switch (mode) {
    case 'political':
      return <ResourceIcon type="crown" size={size} className={className} />;
    case 'terrain':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
          <polygon points="3,19 10,6 17,19" fill="#7ab85c" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="10,19 16,9 21,19" fill="#5f9e64" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="8.2,9.3 10,6 11.8,9.3" fill="#fffdf5" stroke="none" />
        </svg>
      );
    case 'markets':
      return <ResourceIcon type="ducats" size={size} className={className} />;
    case 'control':
      return <ResourceIcon type="control" size={size} className={className} />;
    case 'population':
      return <PopClassIcon popClass="peasants" size={size} className={className} />;
    case 'religion':
      return <PopClassIcon popClass="clergy" size={size} className={className} />;
    case 'culture':
      return <PopClassIcon popClass="burghers" size={size} className={className} />;
    case 'diplomacy':
      return <ResourceIcon type="diplomats" size={size} className={className} />;
    case 'goods':
      return <GoodIcon goodId="tools" size={size} className={className} />;
    case 'food':
      return <GoodIcon goodId="wheat" size={size} className={className} />;
    case 'forts':
      return <ResourceIcon type="fort" size={size} className={className} />;
    case 'disease':
      return <ResourceIcon type="disease" size={size} className={className} />;
    case 'colonization':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
          <path d="M4 19 L12 6 L20 19 Z" fill="#f5d17a" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M10 19 L12 13 L14 19 Z" fill="#755841" stroke="none" />
          <line x1="12" y1="6" x2="12" y2="3" stroke={INK} strokeWidth="1.5" />
          <path d="M12 3 L16 4.5 L12 6 Z" fill="#53b89a" stroke={INK} strokeWidth="1" />
        </svg>
      );
    case 'institutions':
      return <ResourceIcon type="research" size={size} className={className} />;
    case 'prosperity':
      return <ResourceIcon type="prestige" size={size} className={className} />;
    case 'maritime':
      return <ResourceIcon type="sailors" size={size} className={className} />;
    case 'great_powers':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
          <path d="M6 5 H18 V10 C18 13.5, 15.3 16, 12 16 C8.7 16, 6 13.5, 6 10 Z" fill="#f7cf6d" stroke={INK} strokeWidth="1.5" />
          <path d="M9 16 H15 L14 20 H10 Z" fill="#e5a93c" stroke={INK} strokeWidth="1.5" />
          <line x1="7.5" y1="20" x2="16.5" y2="20" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'space':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
          <circle cx="12" cy="12" r="5.5" fill="#8b6be8" stroke={INK} strokeWidth="1.5" />
          <ellipse cx="12" cy="12" rx="10" ry="3.2" fill="none" stroke="#f7cf6d" strokeWidth="1.8" transform="rotate(-22 12 12)" />
          <circle cx="10.2" cy="10.2" r="1.4" fill="rgba(255,255,255,0.45)" stroke="none" />
        </svg>
      );
  }
};
