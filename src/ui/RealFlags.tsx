// ============================================================================
// Razor-Sharp Offline Vector National Flags (170+ Sovereign Nations)
// Bespoke SVGs for major/iconic flags + complete 14-layout FlagSpec renderer
// ============================================================================

import React from 'react';
import type { FlagSpec } from '../shared/types';

const INK = '#4a3525';

function renderBespokeIsoFlag(iso: string): React.ReactNode | null {
  switch (iso) {
    case 'US':
      return (
        <g>
          <rect width="36" height="24" fill="#ffffff" />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect key={i} x="0" y={(i * 24) / 13} width="36" height={24 / 13 + 0.1} fill="#b22234" />
          ))}
          <rect x="0" y="0" width="15.5" height={(7 * 24) / 13} fill="#3c3b6e" />
          {[2.2, 5.2, 8.2, 11.2, 13.8].map((x) =>
            [2, 5.5, 9, 11.4].map((y) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="0.65" fill="#ffffff" />
            ))
          )}
          {[3.7, 6.7, 9.7, 12.5].map((x) =>
            [3.7, 7.2, 10.2].map((y) => (
              <circle key={`b-${x}-${y}`} cx={x} cy={y} r="0.6" fill="#ffffff" />
            ))
          )}
        </g>
      );
    case 'GB':
      return (
        <g>
          <rect width="36" height="24" fill="#012169" />
          <line x1="0" y1="0" x2="36" y2="24" stroke="#ffffff" strokeWidth="5" />
          <line x1="36" y1="0" x2="0" y2="24" stroke="#ffffff" strokeWidth="5" />
          <line x1="0" y1="0" x2="36" y2="24" stroke="#c8102e" strokeWidth="2.2" />
          <line x1="36" y1="0" x2="0" y2="24" stroke="#c8102e" strokeWidth="2.2" />
          <rect x="14.5" y="0" width="7" height="24" fill="#ffffff" />
          <rect x="0" y="8.5" width="36" height="7" fill="#ffffff" />
          <rect x="16" y="0" width="4" height="24" fill="#c8102e" />
          <rect x="0" y="10" width="36" height="4" fill="#c8102e" />
        </g>
      );
    case 'FR':
      return (
        <g>
          <rect x="0" y="0" width="12" height="24" fill="#002395" />
          <rect x="12" y="0" width="12" height="24" fill="#ffffff" />
          <rect x="24" y="0" width="12" height="24" fill="#ed2939" />
        </g>
      );
    case 'IS':
      return (
        <g>
          <rect width="36" height="24" fill="#02529c" />
          <rect x="10" y="0" width="6" height="24" fill="#ffffff" />
          <rect x="0" y="9" width="36" height="6" fill="#ffffff" />
          <rect x="11.5" y="0" width="3" height="24" fill="#dc1e35" />
          <rect x="0" y="10.5" width="36" height="3" fill="#dc1e35" />
        </g>
      );
    case 'FI':
      return (
        <g>
          <rect width="36" height="24" fill="#ffffff" />
          <rect x="10.5" y="0" width="5.5" height="24" fill="#003580" />
          <rect x="0" y="9.25" width="36" height="5.5" fill="#003580" />
        </g>
      );
    case 'SE':
      return (
        <g>
          <rect width="36" height="24" fill="#006aa7" />
          <rect x="10.5" y="0" width="4.8" height="24" fill="#fecc00" />
          <rect x="0" y="9.6" width="36" height="4.8" fill="#fecc00" />
        </g>
      );
    case 'NO':
      return (
        <g>
          <rect width="36" height="24" fill="#ba0c2f" />
          <rect x="10" y="0" width="6" height="24" fill="#ffffff" />
          <rect x="0" y="9" width="36" height="6" fill="#ffffff" />
          <rect x="11.5" y="0" width="3" height="24" fill="#00205b" />
          <rect x="0" y="10.5" width="36" height="3" fill="#00205b" />
        </g>
      );
    case 'DK':
      return (
        <g>
          <rect width="36" height="24" fill="#c8102e" />
          <rect x="11" y="0" width="4" height="24" fill="#ffffff" />
          <rect x="0" y="10" width="36" height="4" fill="#ffffff" />
        </g>
      );
    case 'IL':
      return (
        <g>
          <rect width="36" height="24" fill="#ffffff" />
          <rect x="0" y="2.5" width="36" height="3.2" fill="#0038b8" />
          <rect x="0" y="18.3" width="36" height="3.2" fill="#0038b8" />
          <polygon points="18,7.3 21.8,14.2 14.2,14.2" fill="none" stroke="#0038b8" strokeWidth="1.2" />
          <polygon points="18,16.7 21.8,9.8 14.2,9.8" fill="none" stroke="#0038b8" strokeWidth="1.2" />
        </g>
      );
    case 'CN':
      return (
        <g>
          <rect width="36" height="24" fill="#de2910" />
          <polygon points="6.5,3.5 7.5,6.5 10.6,6.5 8.1,8.3 9,11.2 6.5,9.4 4,11.2 4.9,8.3 2.4,6.5 5.5,6.5" fill="#ffde00" />
          <circle cx="12.5" cy="3.8" r="1.05" fill="#ffde00" />
          <circle cx="14.3" cy="6.2" r="1.05" fill="#ffde00" />
          <circle cx="14.2" cy="9.2" r="1.05" fill="#ffde00" />
          <circle cx="12.3" cy="11.5" r="1.05" fill="#ffde00" />
        </g>
      );
    case 'TW':
      return (
        <g>
          <rect width="36" height="24" fill="#fe0000" />
          <rect x="0" y="0" width="18" height="12" fill="#000095" />
          <circle cx="9" cy="6" r="3.4" fill="#ffffff" />
          <circle cx="9" cy="6" r="2.2" fill="#000095" />
          <circle cx="9" cy="6" r="1.8" fill="#ffffff" />
        </g>
      );
    case 'JP':
      return (
        <g>
          <rect width="36" height="24" fill="#ffffff" />
          <circle cx="18" cy="12" r="6.4" fill="#bc002d" />
        </g>
      );
    case 'KR':
      return (
        <g>
          <rect width="36" height="24" fill="#ffffff" />
          <circle cx="18" cy="12" r="5.4" fill="#0047a0" />
          <path d="M12.6 12 A5.4 5.4 0 0 1 23.4 12 A2.7 2.7 0 0 1 18 12 A2.7 2.7 0 0 0 12.6 12 Z" fill="#cd2e3a" />
          <g stroke="#111" strokeWidth="1.2">
            <line x1="6" y1="5" x2="10" y2="8" />
            <line x1="26" y1="8" x2="30" y2="5" />
            <line x1="6" y1="19" x2="10" y2="16" />
            <line x1="26" y1="16" x2="30" y2="19" />
          </g>
        </g>
      );
    case 'KP':
      return (
        <g>
          <rect width="36" height="24" fill="#024fa2" />
          <rect x="0" y="4.5" width="36" height="15" fill="#ffffff" />
          <rect x="0" y="5.6" width="36" height="12.8" fill="#ed1c27" />
          <circle cx="12" cy="12" r="4.5" fill="#ffffff" />
          <polygon points="12,8.4 13,11 15.6,11 13.5,12.6 14.3,15.2 12,13.6 9.7,15.2 10.5,12.6 8.4,11 11,11" fill="#ed1c27" />
        </g>
      );
    case 'IN':
      return (
        <g>
          <rect x="0" y="0" width="36" height="8" fill="#ff9933" />
          <rect x="0" y="8" width="36" height="8" fill="#ffffff" />
          <rect x="0" y="16" width="36" height="8" fill="#138808" />
          <circle cx="18" cy="12" r="3.1" fill="none" stroke="#000080" strokeWidth="1.1" />
          <circle cx="18" cy="12" r="0.8" fill="#000080" />
        </g>
      );
    case 'PK':
      return (
        <g>
          <rect width="36" height="24" fill="#01411c" />
          <rect x="0" y="0" width="9.5" height="24" fill="#ffffff" />
          <path d="M24.5 7.5 A5.8 5.8 0 1 0 24.5 16.8 A4.6 4.6 0 1 1 24.5 7.5 Z" fill="#ffffff" />
          <circle cx="25.2" cy="10.2" r="1.4" fill="#ffffff" />
        </g>
      );
    case 'IR':
      return (
        <g>
          <rect x="0" y="0" width="36" height="8" fill="#239f40" />
          <rect x="0" y="8" width="36" height="8" fill="#ffffff" />
          <rect x="0" y="16" width="36" height="8" fill="#da0000" />
          <circle cx="18" cy="12" r="2.6" fill="none" stroke="#da0000" strokeWidth="1.2" />
          <line x1="18" y1="9.3" x2="18" y2="14.7" stroke="#da0000" strokeWidth="1.2" />
        </g>
      );
    case 'TR':
      return (
        <g>
          <rect width="36" height="24" fill="#e30a17" />
          <circle cx="15" cy="12" r="5.6" fill="#ffffff" />
          <circle cx="16.5" cy="12" r="4.5" fill="#e30a17" />
          <polygon points="22.8,9.5 23.6,11.3 25.5,11.5 24,12.7 24.5,14.5 22.8,13.5 21.2,14.5 21.6,12.7 20.2,11.5 22,11.3" fill="#ffffff" />
        </g>
      );
    case 'SA':
      return (
        <g>
          <rect width="36" height="24" fill="#006c35" />
          <rect x="7" y="8" width="22" height="3.2" rx="1.4" fill="#ffffff" opacity="0.92" />
          <line x1="9" y1="15.5" x2="27" y2="15.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
    case 'BR':
      return (
        <g>
          <rect width="36" height="24" fill="#009c3b" />
          <polygon points="18,3 32,12 18,21 4,12" fill="#ffdf00" />
          <circle cx="18" cy="12" r="4.6" fill="#002776" />
          <path d="M13.6 11.4 Q18 9.8 22.4 12.6" fill="none" stroke="#ffffff" strokeWidth="1.1" />
        </g>
      );
    case 'CA':
      return (
        <g>
          <rect x="0" y="0" width="9" height="24" fill="#ff0000" />
          <rect x="9" y="0" width="18" height="24" fill="#ffffff" />
          <rect x="27" y="0" width="9" height="24" fill="#ff0000" />
          <path d="M18 5.5 L19.8 9.5 L23 8.5 L21.4 12.2 L23.5 13.4 L19 14.8 L19.4 17.8 L16.6 17.8 L17 14.8 L12.5 13.4 L14.6 12.2 L13 8.5 L16.2 9.5 Z" fill="#ff0000" />
        </g>
      );
    case 'MX':
      return (
        <g>
          <rect x="0" y="0" width="12" height="24" fill="#006847" />
          <rect x="12" y="0" width="12" height="24" fill="#ffffff" />
          <rect x="24" y="0" width="12" height="24" fill="#ce1126" />
          <circle cx="18" cy="12" r="2.7" fill="#7c502b" />
          <circle cx="18" cy="13.2" r="1.4" fill="#3b8244" />
        </g>
      );
    case 'AR':
      return (
        <g>
          <rect x="0" y="0" width="36" height="8" fill="#74acdf" />
          <rect x="0" y="8" width="36" height="8" fill="#ffffff" />
          <rect x="0" y="16" width="36" height="8" fill="#74acdf" />
          <circle cx="18" cy="12" r="2.6" fill="#f6b40e" stroke="#996500" strokeWidth="0.6" />
        </g>
      );
    case 'AU':
    case 'NZ':
      return (
        <g>
          <rect width="36" height="24" fill="#00008b" />
          {/* Mini Union Jack Canton */}
          <g transform="scale(0.5)">
            <rect width="36" height="24" fill="#012169" />
            <line x1="0" y1="0" x2="36" y2="24" stroke="#ffffff" strokeWidth="5" />
            <line x1="36" y1="0" x2="0" y2="24" stroke="#ffffff" strokeWidth="5" />
            <rect x="14.5" y="0" width="7" height="24" fill="#ffffff" />
            <rect x="0" y="8.5" width="36" height="7" fill="#ffffff" />
            <rect x="16" y="0" width="4" height="24" fill="#c8102e" />
            <rect x="0" y="10" width="36" height="4" fill="#c8102e" />
          </g>
          {iso === 'AU' ? (
            <g fill="#ffffff">
              <circle cx="9" cy="18" r="2.1" />
              <circle cx="27" cy="6" r="1.2" />
              <circle cx="24" cy="11" r="1.2" />
              <circle cx="30" cy="11.5" r="1.2" />
              <circle cx="27" cy="18.5" r="1.3" />
            </g>
          ) : (
            <g fill="#cc142b" stroke="#ffffff" strokeWidth="0.6">
              <circle cx="27" cy="6" r="1.4" />
              <circle cx="24" cy="11.5" r="1.4" />
              <circle cx="30" cy="11.5" r="1.4" />
              <circle cx="27" cy="18.5" r="1.5" />
            </g>
          )}
        </g>
      );
    case 'CU':
      return (
        <g>
          <rect width="36" height="24" fill="#ffffff" />
          <rect x="0" y="0" width="36" height="4.8" fill="#002a8f" />
          <rect x="0" y="9.6" width="36" height="4.8" fill="#002a8f" />
          <rect x="0" y="19.2" width="36" height="4.8" fill="#002a8f" />
          <polygon points="0,0 16,12 0,24" fill="#cf142b" />
          <polygon points="5.6,9.2 6.4,11.2 8.5,11.3 6.9,12.5 7.4,14.5 5.6,13.4 3.8,14.5 4.3,12.5 2.7,11.3 4.8,11.2" fill="#ffffff" />
        </g>
      );
    case 'ZA':
      return (
        <g>
          <rect x="0" y="0" width="36" height="12" fill="#e03c31" />
          <rect x="0" y="12" width="36" height="12" fill="#001489" />
          <polyline points="0,2 14,12 0,22" fill="none" stroke="#ffffff" strokeWidth="6.5" />
          <line x1="14" y1="12" x2="36" y2="12" stroke="#ffffff" strokeWidth="6.5" />
          <polyline points="0,2 14,12 0,22" fill="none" stroke="#007749" strokeWidth="4.2" />
          <line x1="14" y1="12" x2="36" y2="12" stroke="#007749" strokeWidth="4.2" />
          <polygon points="0,5 10,12 0,19" fill="#ffb81c" />
          <polygon points="0,7 7.5,12 0,17" fill="#000000" />
        </g>
      );
    case 'CH':
      return (
        <g>
          <rect width="36" height="24" fill="#d52b1e" />
          <rect x="15.5" y="5" width="5" height="14" fill="#ffffff" />
          <rect x="11" y="9.5" width="14" height="5" fill="#ffffff" />
        </g>
      );
    case 'GR':
      return (
        <g>
          <rect width="36" height="24" fill="#ffffff" />
          {[0, 2, 4, 6, 8].map((i) => (
            <rect key={i} x="0" y={(i * 24) / 9} width="36" height={24 / 9 + 0.1} fill="#0d5eaf" />
          ))}
          <rect x="0" y="0" width="14" height="13.4" fill="#0d5eaf" />
          <rect x="5.5" y="0" width="3" height="13.4" fill="#ffffff" />
          <rect x="0" y="5.2" width="14" height="3" fill="#ffffff" />
        </g>
      );
    case 'VN':
      return (
        <g>
          <rect width="36" height="24" fill="#da251d" />
          <polygon points="18,5.5 19.8,10.5 25,10.6 20.8,13.6 22.3,18.6 18,15.6 13.7,18.6 15.2,13.6 11,10.6 16.2,10.5" fill="#ffff00" />
        </g>
      );
    case 'TH':
      return (
        <g>
          <rect x="0" y="0" width="36" height="4" fill="#a51931" />
          <rect x="0" y="4" width="36" height="4" fill="#f4f5f8" />
          <rect x="0" y="8" width="36" height="8" fill="#2d2a4a" />
          <rect x="0" y="16" width="36" height="4" fill="#f4f5f8" />
          <rect x="0" y="20" width="36" height="4" fill="#a51931" />
        </g>
      );
    case 'UA':
      return (
        <g>
          <rect x="0" y="0" width="36" height="12" fill="#005bbb" />
          <rect x="0" y="12" width="36" height="12" fill="#ffd500" />
        </g>
      );
    case 'RU':
      return (
        <g>
          <rect x="0" y="0" width="36" height="8" fill="#ffffff" />
          <rect x="0" y="8" width="36" height="8" fill="#0039a6" />
          <rect x="0" y="16" width="36" height="8" fill="#d52b1e" />
        </g>
      );
    case 'DE':
      return (
        <g>
          <rect x="0" y="0" width="36" height="8" fill="#111111" />
          <rect x="0" y="8" width="36" height="8" fill="#dd0000" />
          <rect x="0" y="16" width="36" height="8" fill="#ffce00" />
        </g>
      );
    case 'IT':
      return (
        <g>
          <rect x="0" y="0" width="12" height="24" fill="#009246" />
          <rect x="12" y="0" width="12" height="24" fill="#ffffff" />
          <rect x="24" y="0" width="12" height="24" fill="#ce2b37" />
        </g>
      );
    case 'ES':
      return (
        <g>
          <rect x="0" y="0" width="36" height="6" fill="#aa151b" />
          <rect x="0" y="6" width="36" height="12" fill="#f1bf00" />
          <rect x="0" y="18" width="36" height="6" fill="#aa151b" />
          <rect x="9.5" y="9" width="4.5" height="6" rx="1" fill="#aa151b" stroke="#6b3e15" strokeWidth="0.6" />
        </g>
      );
    case 'PT':
      return (
        <g>
          <rect x="0" y="0" width="14.5" height="24" fill="#006600" />
          <rect x="14.5" y="0" width="21.5" height="24" fill="#ff0000" />
          <circle cx="14.5" cy="12" r="4.2" fill="#ffff00" stroke="#996500" strokeWidth="0.6" />
          <rect x="12.7" y="10" width="3.6" height="4" rx="1" fill="#ff0000" />
        </g>
      );
    case 'PL':
      return (
        <g>
          <rect x="0" y="0" width="36" height="12" fill="#ffffff" />
          <rect x="0" y="12" width="36" height="12" fill="#dc143c" />
        </g>
      );
    case 'IE':
      return (
        <g>
          <rect x="0" y="0" width="12" height="24" fill="#169b62" />
          <rect x="12" y="0" width="12" height="24" fill="#ffffff" />
          <rect x="24" y="0" width="12" height="24" fill="#ff883e" />
        </g>
      );
    case 'NG':
      return (
        <g>
          <rect x="0" y="0" width="12" height="24" fill="#008751" />
          <rect x="12" y="0" width="12" height="24" fill="#ffffff" />
          <rect x="24" y="0" width="12" height="24" fill="#008751" />
        </g>
      );
    case 'EG':
      return (
        <g>
          <rect x="0" y="0" width="36" height="8" fill="#ce1126" />
          <rect x="0" y="8" width="36" height="8" fill="#ffffff" />
          <rect x="0" y="16" width="36" height="8" fill="#111111" />
          <circle cx="18" cy="12" r="2.2" fill="#c09300" />
        </g>
      );
    case 'CL':
      return (
        <g>
          <rect x="0" y="0" width="36" height="12" fill="#ffffff" />
          <rect x="0" y="12" width="36" height="12" fill="#d52b1e" />
          <rect x="0" y="0" width="12" height="12" fill="#0039a6" />
          <polygon points="6,3.2 6.8,5.4 9,5.5 7.2,6.8 7.8,8.9 6,7.6 4.2,8.9 4.8,6.8 3,5.5 5.2,5.4" fill="#ffffff" />
        </g>
      );
    case 'CZ':
      return (
        <g>
          <rect x="0" y="0" width="36" height="12" fill="#ffffff" />
          <rect x="0" y="12" width="36" height="12" fill="#d7141a" />
          <polygon points="0,0 16,12 0,24" fill="#11457e" />
        </g>
      );
    case 'PH':
      return (
        <g>
          <rect x="0" y="0" width="36" height="12" fill="#0038a8" />
          <rect x="0" y="12" width="36" height="12" fill="#ce1126" />
          <polygon points="0,0 15,12 0,24" fill="#ffffff" />
          <circle cx="5.2" cy="12" r="2.4" fill="#fcd116" />
        </g>
      );
    case 'LB':
      return (
        <g>
          <rect x="0" y="0" width="36" height="6" fill="#ee161f" />
          <rect x="0" y="6" width="36" height="12" fill="#ffffff" />
          <rect x="0" y="18" width="36" height="6" fill="#ee161f" />
          <polygon points="18,7.2 22,15.5 14,15.5" fill="#00a651" />
        </g>
      );
    case 'MN':
      return (
        <g>
          <rect x="0" y="0" width="12" height="24" fill="#da2032" />
          <rect x="12" y="0" width="12" height="24" fill="#0066b3" />
          <rect x="24" y="0" width="12" height="24" fill="#da2032" />
          <rect x="4.5" y="7" width="3" height="10" rx="1" fill="#ffd900" />
        </g>
      );
    default:
      return null;
  }
}

function renderEmblemOverlay(emblem: string | undefined, accent: string): React.ReactNode {
  if (!emblem) return null;
  switch (emblem) {
    case 'star':
      return (
        <polygon
          points="18,7 19.5,10.8 23.5,11 20.3,13.4 21.4,17.2 18,14.9 14.6,17.2 15.7,13.4 12.5,11 16.5,10.8"
          fill={accent}
        />
      );
    case 'crescent':
      return (
        <g fill={accent}>
          <circle cx="17" cy="12" r="4.8" />
          <circle cx="18.6" cy="12" r="3.8" fill="rgba(0,0,0,0.35)" />
        </g>
      );
    case 'sun':
    case 'circle':
    case 'disc':
      return <circle cx="18" cy="12" r="4.6" fill={accent} />;
    case 'cross':
      return (
        <g fill={accent}>
          <rect x="16.5" y="7" width="3" height="10" />
          <rect x="13" y="10.5" width="10" height="3" />
        </g>
      );
    case 'diamond':
      return <polygon points="18,6 26,12 18,18 10,12" fill={accent} />;
    default:
      return <circle cx="18" cy="12" r="3.2" fill={accent} opacity="0.9" />;
  }
}

function renderSpecLayout(spec: FlagSpec): React.ReactNode {
  const c0 = spec.colors[0] ?? '#3b6ea5';
  const c1 = spec.colors[1] ?? '#ffffff';
  const c2 = spec.colors[2] ?? '#d94c4c';
  const c3 = spec.colors[3] ?? '#f7cf6d';

  switch (spec.layout) {
    case 'tricolor_v':
      return (
        <g>
          <rect x="0" y="0" width="12" height="24" fill={c0} />
          <rect x="12" y="0" width="12" height="24" fill={c1} />
          <rect x="24" y="0" width="12" height="24" fill={c2} />
          {renderEmblemOverlay(spec.emblem, c3)}
        </g>
      );
    case 'tricolor_h':
      return (
        <g>
          <rect x="0" y="0" width="36" height="8" fill={c0} />
          <rect x="0" y="8" width="36" height="8" fill={c1} />
          <rect x="0" y="16" width="36" height="8" fill={c2} />
          {renderEmblemOverlay(spec.emblem, c3)}
        </g>
      );
    case 'bicolor_h':
      return (
        <g>
          <rect x="0" y="0" width="36" height="12" fill={c0} />
          <rect x="0" y="12" width="36" height="12" fill={c1} />
          {renderEmblemOverlay(spec.emblem, c2)}
        </g>
      );
    case 'bicolor_v':
      return (
        <g>
          <rect x="0" y="0" width="18" height="24" fill={c0} />
          <rect x="18" y="0" width="18" height="24" fill={c1} />
          {renderEmblemOverlay(spec.emblem, c2)}
        </g>
      );
    case 'nordic_cross':
      return (
        <g>
          <rect width="36" height="24" fill={c0} />
          <rect x="10" y="0" width="5.5" height="24" fill={c1} />
          <rect x="0" y="9.25" width="36" height="5.5" fill={c1} />
          {spec.colors[2] && (
            <>
              <rect x="11.4" y="0" width="2.7" height="24" fill={c2} />
              <rect x="0" y="10.65" width="36" height="2.7" fill={c2} />
            </>
          )}
        </g>
      );
    case 'canton_stripes':
      return (
        <g>
          <rect width="36" height="24" fill={c1} />
          {[0, 2, 4, 6, 8].map((i) => (
            <rect key={i} x="0" y={(i * 24) / 9} width="36" height={24 / 9 + 0.1} fill={c0} />
          ))}
          <rect x="0" y="0" width="15" height="13.5" fill={c2} />
          <circle cx="7.5" cy="6.8" r="2.8" fill={c3} />
        </g>
      );
    case 'union_jack':
      return renderBespokeIsoFlag('GB');
    case 'chevron':
      return (
        <g>
          <rect x="0" y="0" width="36" height="8" fill={c0} />
          <rect x="0" y="8" width="36" height="8" fill={c1} />
          <rect x="0" y="16" width="36" height="8" fill={c2} />
          <polygon points="0,0 15,12 0,24" fill={c3} />
        </g>
      );
    case 'saltire':
      return (
        <g>
          <rect width="36" height="24" fill={c0} />
          <line x1="0" y1="0" x2="36" y2="24" stroke={c1} strokeWidth="5" />
          <line x1="36" y1="0" x2="0" y2="24" stroke={c1} strokeWidth="5" />
        </g>
      );
    case 'triband_center':
      return (
        <g>
          <rect x="0" y="0" width="36" height="6" fill={c0} />
          <rect x="0" y="6" width="36" height="12" fill={c1} />
          <rect x="0" y="18" width="36" height="6" fill={c0} />
          {renderEmblemOverlay(spec.emblem, c2)}
        </g>
      );
    case 'y_pall':
      return (
        <g>
          <rect x="0" y="0" width="36" height="12" fill={c0} />
          <rect x="0" y="12" width="36" height="12" fill={c2} />
          <polyline points="0,2 14,12 0,22" fill="none" stroke={c1} strokeWidth="5" />
          <line x1="14" y1="12" x2="36" y2="12" stroke={c1} strokeWidth="5" />
          <polygon points="0,5 9.5,12 0,19" fill={c3} />
        </g>
      );
    case 'diagonal':
      return (
        <g>
          <rect width="36" height="24" fill={c0} />
          <polygon points="0,24 36,0 36,24" fill={c2} />
          <line x1="0" y1="24" x2="36" y2="0" stroke={c1} strokeWidth="5" />
        </g>
      );
    case 'solid_emblem':
    default:
      return (
        <g>
          <rect width="36" height="24" fill={c0} />
          {renderEmblemOverlay(spec.emblem ?? 'circle', c1)}
        </g>
      );
  }
}

export const RealFlagSVG: React.FC<{
  iso2?: string;
  flagSpec?: FlagSpec;
  size?: number;
  className?: string;
}> = ({ iso2, flagSpec, size = 32, className = '' }) => {
  const clipId = React.useId();
  const code = (iso2 ?? flagSpec?.iso2 ?? '').toUpperCase();
  const width = Math.round(size * 1.18);
  const height = Math.round(size * 0.82);

  const bespoke = code ? renderBespokeIsoFlag(code) : null;
  const content = bespoke ?? (flagSpec ? renderSpecLayout(flagSpec) : (
    <rect width="36" height="24" fill="#d9b37c" />
  ));

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 36 24"
      className={`shrink-0 drop-shadow-xs ${className}`}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="1" y="1" width="34" height="22" rx="3.5" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {content}
        {/* Subtle cozy top sheen */}
        <rect x="1" y="1" width="34" height="7" fill="rgba(255,255,255,0.14)" />
      </g>
      <rect
        x="1"
        y="1"
        width="34"
        height="22"
        rx="3.5"
        fill="none"
        stroke={INK}
        strokeWidth="2"
      />
    </svg>
  );
};
