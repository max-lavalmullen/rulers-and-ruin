// ============================================================================
// Recognizable World Leader & Cozy Chibi Portrait Generator (v4.1)
// 29 bespoke stylized SVG world leader likenesses + era-clean procedural fallback
// ============================================================================

import React from 'react';
import type { CountryRank, EstateId, GovernmentType } from '../shared/types';

export type PortraitMood = 'happy' | 'neutral' | 'worried' | 'stern';

export interface PortraitAvatarProps {
  seed: number;
  size?: number;
  rank?: CountryRank;
  estateId?: EstateId;
  cultureId?: string;
  religionId?: string;
  portraitKey?: string;
  rulerName?: string;
  governmentType?: GovernmentType;
  year?: number;
  mood?: PortraitMood;
  bgColor?: string;
  className?: string;
}

interface BespokePreset {
  skin: string;
  hair: string;
  hairHighlight?: string;
  eyeColor?: string;
  browColor?: string;
  jawWidth?: 'wide' | 'square' | 'narrow' | 'round';
  faceShape?: 'jowly' | 'round_full' | 'lean_taper' | 'square_british' | 'broad_mature' | 'default';
  eyeStyle?: 'squint' | 'almond' | 'bright' | 'hooded' | 'sharp' | 'round';
  noseStyle?: 'prominent' | 'broad' | 'sharp' | 'button';
  ageLines?: 'none' | 'subtle' | 'mature' | 'deep';
  mouthStyle?: 'pursed' | 'warm_smile' | 'confident_smirk' | 'firm' | 'neutral';
  earScale?: number;
  underEyeLight?: boolean;
  hairType:
    | 'trump_pompadour'
    | 'xi_swept'
    | 'putin_high'
    | 'macron_wavy'
    | 'starmer_silver'
    | 'merz_high'
    | 'netanyahu_part'
    | 'modi_silver'
    | 'sheinbaum_ponytail'
    | 'carney_part'
    | 'lula_silver'
    | 'zelenskyy_crop'
    | 'kim_highfade'
    | 'erdogan_silver'
    | 'mbs_ghutra'
    | 'pezeshkian_crop'
    | 'lai_part'
    | 'ishiba_neat'
    | 'meloni_waves'
    | 'stubb_side'
    | 'tomasdottir_waves'
    | 'milei_tousled'
    | 'ramaphosa_short'
    | 'tinubu_cap'
    | 'sisi_short'
    | 'sanchez_neat'
    | 'albanese_silver'
    | 'powdered_wig'
    | 'bicorne_dark';
  attire:
    | 'suit_tie'
    | 'suit_open'
    | 'blazer'
    | 'nehru_jacket'
    | 'olive_tactical'
    | 'zhongshan_tunic'
    | 'ghutra_bisht'
    | 'agbada_cap'
    | 'continental_coat'
    | 'imperial_coat';
  suitColor: string;
  tieColor?: string;
  lapelPin?: string;
  lapelPinStyle?: 'us_flag' | 'il_flag' | 'solid';
  beard?: 'none' | 'white_full' | 'short_grey' | 'dark_trim' | 'stubble' | 'mustache' | 'sideburns';
  glasses?: boolean;
  glassesStyle?: 'round' | 'rect_dark';
  browStyle?: 'squint' | 'stoic' | 'sharp' | 'warm';
  backdrop: string;
}

const BESPOKE_PORTRAITS: Record<string, BespokePreset> = {
  trump: {
    skin: '#f0b27a',
    hair: '#ecc34b',
    hairHighlight: '#fae588',
    eyeColor: '#2d6396',
    browColor: '#cfa63c',
    jawWidth: 'wide',
    faceShape: 'jowly',
    eyeStyle: 'squint',
    noseStyle: 'prominent',
    ageLines: 'deep',
    mouthStyle: 'pursed',
    underEyeLight: true,
    hairType: 'trump_pompadour',
    attire: 'suit_tie',
    suitColor: '#172947',
    tieColor: '#d92121',
    lapelPin: '#e84343',
    lapelPinStyle: 'us_flag',
    beard: 'none',
    browStyle: 'squint',
    backdrop: '#d6e7f7',
  },
  xi: {
    skin: '#f2cfa9',
    hair: '#1a1a1f',
    hairHighlight: '#3d404d',
    eyeColor: '#241d1a',
    browColor: '#241f1e',
    jawWidth: 'round',
    faceShape: 'round_full',
    eyeStyle: 'almond',
    noseStyle: 'broad',
    ageLines: 'mature',
    mouthStyle: 'warm_smile',
    hairType: 'xi_swept',
    attire: 'suit_tie',
    suitColor: '#212630',
    tieColor: '#c92020',
    beard: 'none',
    browStyle: 'stoic',
    backdrop: '#f7dfd9',
  },
  putin: {
    skin: '#fae0c8',
    hair: '#bfb29f',
    eyeColor: '#4d7aa3',
    jawWidth: 'square',
    faceShape: 'square_british',
    eyeStyle: 'hooded',
    noseStyle: 'sharp',
    ageLines: 'mature',
    mouthStyle: 'firm',
    hairType: 'putin_high',
    attire: 'suit_tie',
    suitColor: '#202736',
    tieColor: '#7d2036',
    beard: 'none',
    browStyle: 'sharp',
    backdrop: '#dde7f2',
  },
  macron: {
    skin: '#fadac0',
    hair: '#543927',
    hairHighlight: '#7c5840',
    eyeColor: '#2a6bb0',
    browColor: '#4a3222',
    jawWidth: 'narrow',
    faceShape: 'lean_taper',
    eyeStyle: 'bright',
    noseStyle: 'sharp',
    ageLines: 'none',
    mouthStyle: 'confident_smirk',
    hairType: 'macron_wavy',
    attire: 'suit_tie',
    suitColor: '#152238',
    tieColor: '#1d3566',
    beard: 'none',
    browStyle: 'warm',
    backdrop: '#d9e9f7',
  },
  starmer: {
    skin: '#f8d8be',
    hair: '#a3a5ab',
    hairHighlight: '#dcdfe6',
    eyeColor: '#3a4f66',
    browColor: '#5c5b59',
    jawWidth: 'square',
    faceShape: 'square_british',
    eyeStyle: 'hooded',
    noseStyle: 'prominent',
    ageLines: 'mature',
    mouthStyle: 'firm',
    hairType: 'starmer_silver',
    attire: 'suit_tie',
    suitColor: '#1c2536',
    tieColor: '#bd1e35',
    glasses: true,
    glassesStyle: 'rect_dark',
    beard: 'none',
    browStyle: 'stoic',
    backdrop: '#e1e8f5',
  },
  merz: {
    skin: '#fbe0c8',
    hair: '#a6a4a0',
    jawWidth: 'narrow',
    faceShape: 'lean_taper',
    noseStyle: 'sharp',
    ageLines: 'mature',
    mouthStyle: 'firm',
    hairType: 'merz_high',
    attire: 'suit_tie',
    suitColor: '#232c3b',
    tieColor: '#2c5a94',
    glasses: true,
    glassesStyle: 'rect_dark',
    beard: 'none',
    browStyle: 'sharp',
    backdrop: '#f5ebd1',
  },
  netanyahu: {
    skin: '#f0c7a3',
    hair: '#b9bec7',
    hairHighlight: '#e4e8f0',
    eyeColor: '#3d3028',
    browColor: '#3a2d26',
    jawWidth: 'wide',
    faceShape: 'broad_mature',
    eyeStyle: 'sharp',
    noseStyle: 'prominent',
    ageLines: 'deep',
    mouthStyle: 'firm',
    earScale: 1.28,
    hairType: 'netanyahu_part',
    attire: 'suit_tie',
    suitColor: '#172847',
    tieColor: '#1864cc',
    lapelPin: '#1e6cd4',
    lapelPinStyle: 'il_flag',
    beard: 'none',
    browStyle: 'sharp',
    backdrop: '#d8ecf7',
  },
  modi: {
    skin: '#d99e70',
    hair: '#ebe9e4',
    jawWidth: 'round',
    hairType: 'modi_silver',
    attire: 'nehru_jacket',
    suitColor: '#e89635',
    beard: 'white_full',
    glasses: true,
    browStyle: 'warm',
    backdrop: '#fdeac4',
  },
  sheinbaum: {
    skin: '#efc59d',
    hair: '#261e1c',
    jawWidth: 'narrow',
    hairType: 'sheinbaum_ponytail',
    attire: 'blazer',
    suitColor: '#7a2236',
    beard: 'none',
    browStyle: 'warm',
    backdrop: '#e3f2d5',
  },
  carney: {
    skin: '#fbe0c8',
    hair: '#b5b8bd',
    jawWidth: 'square',
    hairType: 'carney_part',
    attire: 'suit_tie',
    suitColor: '#1e2f4a',
    tieColor: '#c92e2e',
    lapelPin: '#d93636',
    beard: 'none',
    browStyle: 'warm',
    backdrop: '#f7dfd9',
  },
  lula: {
    skin: '#ddac82',
    hair: '#dedcd6',
    jawWidth: 'round',
    hairType: 'lula_silver',
    attire: 'suit_tie',
    suitColor: '#263242',
    tieColor: '#27804d',
    beard: 'white_full',
    browStyle: 'warm',
    backdrop: '#e3f2d5',
  },
  zelenskyy: {
    skin: '#f4d1b2',
    hair: '#382b24',
    jawWidth: 'square',
    hairType: 'zelenskyy_crop',
    attire: 'olive_tactical',
    suitColor: '#50613e',
    beard: 'dark_trim',
    browStyle: 'stoic',
    backdrop: '#d8ecf7',
  },
  kim: {
    skin: '#f6d6b8',
    hair: '#1a191b',
    jawWidth: 'round',
    hairType: 'kim_highfade',
    attire: 'zhongshan_tunic',
    suitColor: '#222429',
    beard: 'none',
    browStyle: 'stoic',
    backdrop: '#f7dfd9',
  },
  erdogan: {
    skin: '#e9bd96',
    hair: '#96948f',
    jawWidth: 'square',
    hairType: 'erdogan_silver',
    attire: 'suit_tie',
    suitColor: '#212f48',
    tieColor: '#c22f2f',
    beard: 'mustache',
    browStyle: 'sharp',
    backdrop: '#f7dfd9',
  },
  mbs: {
    skin: '#dba375',
    hair: '#221c1a',
    jawWidth: 'square',
    hairType: 'mbs_ghutra',
    attire: 'ghutra_bisht',
    suitColor: '#292522',
    beard: 'dark_trim',
    browStyle: 'stoic',
    backdrop: '#e3f2d5',
  },
  pezeshkian: {
    skin: '#dfaa7f',
    hair: '#d1cfc9',
    jawWidth: 'narrow',
    hairType: 'pezeshkian_crop',
    attire: 'suit_open',
    suitColor: '#2b323d',
    beard: 'short_grey',
    browStyle: 'stoic',
    backdrop: '#eae0f7',
  },
  lai: {
    skin: '#f3d1b0',
    hair: '#282527',
    jawWidth: 'narrow',
    hairType: 'lai_part',
    attire: 'suit_tie',
    suitColor: '#20314f',
    tieColor: '#563985',
    beard: 'none',
    browStyle: 'warm',
    backdrop: '#d8ecf7',
  },
  ishiba: {
    skin: '#f3d2b2',
    hair: '#474443',
    jawWidth: 'round',
    hairType: 'ishiba_neat',
    attire: 'suit_tie',
    suitColor: '#242c3b',
    tieColor: '#2d5c94',
    beard: 'none',
    browStyle: 'stoic',
    backdrop: '#f7dfd9',
  },
  meloni: {
    skin: '#fce2cc',
    hair: '#ebcc6e',
    eyeColor: '#3d739e',
    jawWidth: 'narrow',
    hairType: 'meloni_waves',
    attire: 'blazer',
    suitColor: '#223a63',
    beard: 'none',
    browStyle: 'sharp',
    backdrop: '#e3f2d5',
  },
  stubb: {
    skin: '#fde2cb',
    hair: '#877052',
    eyeColor: '#3a72a3',
    jawWidth: 'square',
    hairType: 'stubb_side',
    attire: 'suit_tie',
    suitColor: '#1d345c',
    tieColor: '#2968b8',
    beard: 'none',
    browStyle: 'warm',
    backdrop: '#d8ecf7',
  },
  tomasdottir: {
    skin: '#fde3cd',
    hair: '#ddb35d',
    eyeColor: '#3a72a3',
    jawWidth: 'narrow',
    hairType: 'tomasdottir_waves',
    attire: 'blazer',
    suitColor: '#285887',
    beard: 'none',
    browStyle: 'warm',
    backdrop: '#d8ecf7',
  },
  milei: {
    skin: '#f6d4b6',
    hair: '#4a3525',
    eyeColor: '#3e6f99',
    jawWidth: 'square',
    hairType: 'milei_tousled',
    attire: 'suit_tie',
    suitColor: '#1f2530',
    tieColor: '#2a5ca8',
    beard: 'sideburns',
    browStyle: 'sharp',
    backdrop: '#d8ecf7',
  },
  ramaphosa: {
    skin: '#9c6844',
    hair: '#2b2523',
    jawWidth: 'round',
    hairType: 'ramaphosa_short',
    attire: 'suit_tie',
    suitColor: '#232e42',
    tieColor: '#d9a438',
    beard: 'none',
    browStyle: 'warm',
    backdrop: '#e3f2d5',
  },
  tinubu: {
    skin: '#8f5b38',
    hair: '#302b28',
    jawWidth: 'round',
    hairType: 'tinubu_cap',
    attire: 'agbada_cap',
    suitColor: '#1d6b43',
    glasses: true,
    beard: 'none',
    browStyle: 'stoic',
    backdrop: '#e3f2d5',
  },
  sisi: {
    skin: '#d9a479',
    hair: '#a6a4a0',
    jawWidth: 'square',
    hairType: 'sisi_short',
    attire: 'suit_tie',
    suitColor: '#1f2a3d',
    tieColor: '#9c2c2c',
    beard: 'none',
    browStyle: 'stoic',
    backdrop: '#f5ebd1',
  },
  sanchez: {
    skin: '#f2c9a5',
    hair: '#382e29',
    jawWidth: 'square',
    hairType: 'sanchez_neat',
    attire: 'suit_tie',
    suitColor: '#1e2c45',
    tieColor: '#b82a2a',
    beard: 'none',
    browStyle: 'warm',
    backdrop: '#fdeac4',
  },
  albanese: {
    skin: '#fbe0c8',
    hair: '#b2b4b8',
    jawWidth: 'round',
    hairType: 'albanese_silver',
    attire: 'suit_tie',
    suitColor: '#1e2f4a',
    tieColor: '#2e64ad',
    glasses: true,
    beard: 'none',
    browStyle: 'warm',
    backdrop: '#d8ecf7',
  },
  washington: {
    skin: '#fbe0c8',
    hair: '#ece9e2',
    jawWidth: 'square',
    hairType: 'powdered_wig',
    attire: 'continental_coat',
    suitColor: '#1f355c',
    beard: 'none',
    browStyle: 'stoic',
    backdrop: '#fdeac4',
  },
  napoleon: {
    skin: '#fbe0c8',
    hair: '#4a3525',
    jawWidth: 'narrow',
    hairType: 'bicorne_dark',
    attire: 'imperial_coat',
    suitColor: '#1d3258',
    beard: 'none',
    browStyle: 'sharp',
    backdrop: '#d8ecf7',
  },
};

function resolvePortraitKey(portraitKey?: string, rulerName?: string): string | undefined {
  if (portraitKey) {
    const k = portraitKey.toLowerCase();
    if (BESPOKE_PORTRAITS[k]) return k;
  }
  if (!rulerName) return undefined;
  const lower = rulerName.toLowerCase();
  const matchers: Array<[string, string]> = [
    ['trump', 'trump'],
    ['xi jinping', 'xi'],
    ['putin', 'putin'],
    ['macron', 'macron'],
    ['starmer', 'starmer'],
    ['merz', 'merz'],
    ['netanyahu', 'netanyahu'],
    ['modi', 'modi'],
    ['sheinbaum', 'sheinbaum'],
    ['carney', 'carney'],
    ['lula', 'lula'],
    ['zelensky', 'zelenskyy'],
    ['kim jong', 'kim'],
    ['erdoğan', 'erdogan'],
    ['erdogan', 'erdogan'],
    ['bin salman', 'mbs'],
    ['pezeshkian', 'pezeshkian'],
    ['lai ching', 'lai'],
    ['ishiba', 'ishiba'],
    ['meloni', 'meloni'],
    ['stubb', 'stubb'],
    ['tómasdóttir', 'tomasdottir'],
    ['tomasdottir', 'tomasdottir'],
    ['milei', 'milei'],
    ['ramaphosa', 'ramaphosa'],
    ['tinubu', 'tinubu'],
    ['el-sisi', 'sisi'],
    ['sisi', 'sisi'],
    ['sánchez', 'sanchez'],
    ['sanchez', 'sanchez'],
    ['albanese', 'albanese'],
    ['washington', 'washington'],
    ['napoleon', 'napoleon'],
  ];
  for (const [needle, key] of matchers) {
    if (lower.includes(needle)) return key;
  }
  return undefined;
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

const SKIN_TONES = ['#ffe5cc', '#fcd8b4', '#f3c497', '#dfaa7b', '#c68d60', '#9c6844'] as const;
const HAIR_COLORS = ['#4a3121', '#6e4728', '#b87a3d', '#dfb55c', '#2c2523', '#8c3b2b', '#b5b0a8'] as const;
const CLOAK_COLORS = ['#c75c5c', '#4e7cc2', '#4f9e66', '#9167b8', '#d98a38', '#3f9996', '#b55b7a'] as const;
const SUIT_COLORS = ['#1f3354', '#262d3a', '#2b3b4e', '#362e3d', '#243c52'] as const;
const TIE_COLORS = ['#c93232', '#2c62a8', '#2e7d52', '#c78c28', '#7a3e7a'] as const;
const BG_PASTELS = ['#fdecc8', '#e6f2d9', '#dceef7', '#f7e1dc', '#ece2f7', '#f7ebd2'] as const;

const INK = '#4a3525';

function isModernNonMonarch(gov?: GovernmentType, year?: number): boolean {
  if (
    gov === 'presidential_republic' ||
    gov === 'parliamentary_republic' ||
    gov === 'one_party_state' ||
    gov === 'theocratic_republic' ||
    gov === 'technocracy'
  ) {
    return true;
  }
  if (year !== undefined && year >= 1900) return true;
  return false;
}

export const PortraitAvatar: React.FC<PortraitAvatarProps> = ({
  seed,
  size = 56,
  rank,
  estateId,
  cultureId = '',
  religionId = '',
  portraitKey,
  rulerName,
  governmentType,
  year,
  mood = 'happy',
  bgColor,
  className = '',
}) => {
  const s = Math.abs(Math.round(seed)) || 1337;
  const clipId = React.useId();

  const resolvedKey = resolvePortraitKey(portraitKey, rulerName);
  const preset = resolvedKey ? BESPOKE_PORTRAITS[resolvedKey] : undefined;

  if (preset) {
    const backdrop = bgColor ?? preset.backdrop;
    const headX = preset.jawWidth === 'wide' ? 15 : preset.jawWidth === 'narrow' ? 18 : 16.5;
    const headW = preset.jawWidth === 'wide' ? 34 : preset.jawWidth === 'narrow' ? 28 : 31;
    const headRx = preset.jawWidth === 'square' ? 11.5 : preset.jawWidth === 'round' ? 15 : 13.5;
    const eyeFill = preset.eyeColor ?? INK;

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
          <rect width="64" height="64" fill={backdrop} />
          <circle cx="32" cy="22" r="24" fill="rgba(255,255,255,0.44)" />

          {/* Back hair silhouettes */}
          {(preset.hairType === 'meloni_waves' || preset.hairType === 'tomasdottir_waves') && (
            <ellipse cx="32" cy="38" rx="21" ry="19" fill={preset.hair} stroke={INK} strokeWidth="2" />
          )}
          {preset.hairType === 'sheinbaum_ponytail' && (
            <>
              <circle cx="49" cy="36" r="7.5" fill={preset.hair} stroke={INK} strokeWidth="1.8" />
              <ellipse cx="32" cy="33" rx="18" ry="16" fill={preset.hair} stroke={INK} strokeWidth="1.8" />
            </>
          )}
          {preset.hairType === 'milei_tousled' && (
            <g fill={preset.hair} stroke={INK} strokeWidth="1.7">
              <circle cx="15" cy="28" r="6.5" />
              <circle cx="49" cy="28" r="6.5" />
              <circle cx="17" cy="37" r="5" />
              <circle cx="47" cy="37" r="5" />
            </g>
          )}
          {preset.hairType === 'powdered_wig' && (
            <g fill={preset.hair} stroke={INK} strokeWidth="1.8">
              <circle cx="15" cy="34" r="6" />
              <circle cx="49" cy="34" r="6" />
              <circle cx="16" cy="40" r="5" />
              <circle cx="48" cy="40" r="5" />
            </g>
          )}

          {/* Shoulders & Modern Attire */}
          <path
            d="M9 64 C10 49, 19 45, 32 45 C45 45, 54 49, 55 64 Z"
            fill={preset.suitColor}
            stroke={INK}
            strokeWidth="2.2"
          />
          {preset.attire === 'suit_tie' && (
            <>
              <polygon points="24.5,45.5 39.5,45.5 32,60" fill="#ffffff" stroke={INK} strokeWidth="1.3" />
              <polygon
                points="29.8,46.8 34.2,46.8 35.4,60 32,63 28.6,60"
                fill={preset.tieColor ?? '#c93232'}
                stroke={INK}
                strokeWidth="1.1"
              />
              {preset.lapelPin && preset.lapelPinStyle === 'us_flag' ? (
                <g>
                  <rect x="38.2" y="51.2" width="5.4" height="3.4" rx="0.6" fill="#ffffff" stroke={INK} strokeWidth="0.6" />
                  <rect x="38.2" y="51.2" width="2.4" height="1.8" fill="#1e3c78" />
                  <line x1="40.6" y1="51.9" x2="43.5" y2="51.9" stroke="#d92121" strokeWidth="0.65" />
                  <line x1="38.4" y1="53.1" x2="43.5" y2="53.1" stroke="#d92121" strokeWidth="0.65" />
                  <line x1="38.4" y1="54.1" x2="43.5" y2="54.1" stroke="#d92121" strokeWidth="0.65" />
                </g>
              ) : preset.lapelPin && preset.lapelPinStyle === 'il_flag' ? (
                <g>
                  <rect x="38.2" y="51.2" width="5.2" height="3.4" rx="0.6" fill="#ffffff" stroke={INK} strokeWidth="0.6" />
                  <line x1="38.4" y1="51.9" x2="43.2" y2="51.9" stroke="#1864cc" strokeWidth="0.7" />
                  <line x1="38.4" y1="53.9" x2="43.2" y2="53.9" stroke="#1864cc" strokeWidth="0.7" />
                  <circle cx="40.8" cy="52.9" r="0.7" fill="#1864cc" />
                </g>
              ) : preset.lapelPin ? (
                <rect x="38.5" y="51.5" width="4.5" height="3" rx="0.8" fill={preset.lapelPin} stroke="#fff" strokeWidth="0.6" />
              ) : null}
            </>
          )}
          {preset.attire === 'suit_open' && (
            <polygon points="26,45.5 38,45.5 32,57" fill="#edf2f7" stroke={INK} strokeWidth="1.3" />
          )}
          {preset.attire === 'blazer' && (
            <polygon points="25,45.5 39,45.5 32,59" fill="#fffaf2" stroke={INK} strokeWidth="1.3" />
          )}
          {preset.attire === 'nehru_jacket' && (
            <>
              <rect x="26.5" y="45.5" width="11" height="18.5" fill="#fff6e0" stroke={INK} strokeWidth="1.2" />
              <path d="M26.5 46 V64 M37.5 46 V64" stroke="#b56c1d" strokeWidth="2" />
            </>
          )}
          {preset.attire === 'olive_tactical' && (
            <path d="M25 46.5 Q32 51 39 46.5" fill="none" stroke="#3c4a2f" strokeWidth="2.4" />
          )}
          {preset.attire === 'zhongshan_tunic' && (
            <>
              <line x1="32" y1="46" x2="32" y2="64" stroke="#3c404a" strokeWidth="1.6" />
              <circle cx="32" cy="52" r="1.2" fill="#5e6573" />
              <circle cx="32" cy="57" r="1.2" fill="#5e6573" />
            </>
          )}
          {preset.attire === 'agbada_cap' && (
            <path d="M22 47 L32 58 L42 47" fill="none" stroke="#f7cf6d" strokeWidth="2.4" />
          )}
          {preset.attire === 'continental_coat' && (
            <>
              <polygon points="26,46 38,46 32,59" fill="#fffdf5" stroke={INK} strokeWidth="1.2" />
              <circle cx="24" cy="54" r="1.5" fill="#f7cf6d" />
              <circle cx="40" cy="54" r="1.5" fill="#f7cf6d" />
            </>
          )}
          {preset.attire === 'imperial_coat' && (
            <>
              <polygon points="26,46 38,46 32,58" fill="#ffffff" stroke={INK} strokeWidth="1.2" />
              <rect x="13" y="48" width="7" height="3.2" rx="1.2" fill="#f7cf6d" stroke={INK} strokeWidth="1.2" />
              <rect x="44" y="48" width="7" height="3.2" rx="1.2" fill="#f7cf6d" stroke={INK} strokeWidth="1.2" />
            </>
          )}

          {/* Neck & Custom Ears / Head Silhouette */}
          <rect
            x="27.5"
            y="43.5"
            width="9"
            height="6"
            rx="3"
            fill={preset.skin}
            stroke={INK}
            strokeWidth="1.4"
          />
          <ellipse
            cx={headX - 0.8}
            cy="34.8"
            rx={3.2 * (preset.earScale ?? 1)}
            ry={3.8 * (preset.earScale ?? 1)}
            fill={preset.skin}
            stroke={INK}
            strokeWidth="1.7"
          />
          <ellipse
            cx={headX + headW + 0.8}
            cy="34.8"
            rx={3.2 * (preset.earScale ?? 1)}
            ry={3.8 * (preset.earScale ?? 1)}
            fill={preset.skin}
            stroke={INK}
            strokeWidth="1.7"
          />

          {/* Bespoke Anatomical Face Contours */}
          {preset.faceShape === 'jowly' ? (
            <path
              d="M15.5 29 C15.5 18.5, 22.5 16.8, 32 16.8 C41.5 16.8, 48.5 18.5, 48.5 29 C48.5 34.5, 49.4 40.5, 45.8 44.6 C42.8 47.4, 37.5 48.2, 32 48.2 C26.5 48.2, 21.2 47.4, 18.2 44.6 C14.6 40.5, 15.5 34.5, 15.5 29 Z"
              fill={preset.skin}
              stroke={INK}
              strokeWidth="2.1"
            />
          ) : preset.faceShape === 'round_full' ? (
            <path
              d="M15.5 29 C15.5 17.5, 22.5 16, 32 16 C41.5 16, 48.5 17.5, 48.5 29 C48.8 39.2, 43.2 47.6, 32 47.8 C20.8 47.6, 15.2 39.2, 15.5 29 Z"
              fill={preset.skin}
              stroke={INK}
              strokeWidth="2.1"
            />
          ) : preset.faceShape === 'lean_taper' ? (
            <path
              d="M18.2 28.5 C18.2 19, 23.8 17.5, 32 17.5 C40.2 17.5, 45.8 19, 45.8 28.5 C45.8 35.8, 43.6 41.2, 39.2 44.8 C36.5 47, 34.2 47.8, 32 47.8 C29.8 47.8, 27.5 47, 24.8 44.8 C20.4 41.2, 18.2 35.8, 18.2 28.5 Z"
              fill={preset.skin}
              stroke={INK}
              strokeWidth="2.1"
            />
          ) : preset.faceShape === 'square_british' ? (
            <path
              d="M16.6 28 C16.6 18.5, 22.5 17.2, 32 17.2 C41.5 17.2, 47.4 18.5, 47.4 28 L47 39.5 C46.8 44, 42.5 46.8, 37.5 47.4 L26.5 47.4 C21.5 46.8, 17.2 44, 17 39.5 Z"
              fill={preset.skin}
              stroke={INK}
              strokeWidth="2.1"
            />
          ) : preset.faceShape === 'broad_mature' ? (
            <path
              d="M15.6 28 C15.6 17.2, 22.5 15.8, 32 15.8 C41.5 15.8, 48.4 17.2, 48.4 28 C48.4 36.2, 47.2 42.5, 43.2 45.8 C39.8 47.6, 35.8 48, 32 48 C28.2 48, 24.2 47.6, 20.8 45.8 C16.8 42.5, 15.6 36.2, 15.6 28 Z"
              fill={preset.skin}
              stroke={INK}
              strokeWidth="2.1"
            />
          ) : (
            <rect
              x={headX}
              y="18"
              width={headW}
              height="29"
              rx={headRx}
              fill={preset.skin}
              stroke={INK}
              strokeWidth="2.2"
            />
          )}

          {/* Pale under-eye contrast (e.g., Trump) */}
          {preset.underEyeLight && (
            <>
              <ellipse cx="25.2" cy="34.2" rx="4.6" ry="2.6" fill="#fbe2c8" opacity="0.68" />
              <ellipse cx="38.8" cy="34.2" rx="4.6" ry="2.6" fill="#fbe2c8" opacity="0.68" />
            </>
          )}

          {/* Subtle Cheek Tint */}
          <ellipse
            cx="22"
            cy="37.8"
            rx="2.9"
            ry="1.5"
            fill="#e57d7d"
            opacity={preset.ageLines === 'deep' || preset.ageLines === 'mature' ? 0.24 : 0.34}
          />
          <ellipse
            cx="42"
            cy="37.8"
            rx="2.9"
            ry="1.5"
            fill="#e57d7d"
            opacity={preset.ageLines === 'deep' || preset.ageLines === 'mature' ? 0.24 : 0.34}
          />

          {/* Age / Cheekbone & Nasolabial Contour Lines */}
          {(preset.ageLines === 'mature' || preset.ageLines === 'deep') && (
            <g stroke="#b88560" strokeWidth="1" strokeLinecap="round" fill="none" opacity="0.62">
              <path d="M24.2 38.6 Q22.8 41.2 24.4 43.2" />
              <path d="M39.8 38.6 Q41.2 41.2 39.6 43.2" />
              {preset.ageLines === 'deep' && (
                <>
                  <path d="M25.5 24.8 Q32 23.8 38.5 24.8" opacity="0.55" />
                  <path d="M22.2 35.6 Q25.2 36.8 28 35.6" opacity="0.45" />
                  <path d="M36 35.6 Q38.8 36.8 41.8 35.6" opacity="0.45" />
                </>
              )}
            </g>
          )}

          {/* Distinct Expressive Eyes */}
          {preset.eyeStyle === 'squint' ? (
            <g>
              <ellipse cx="25.2" cy="33.2" rx="3.2" ry="1.8" fill="#ffffff" stroke={INK} strokeWidth="1.1" />
              <circle cx="25.4" cy="33.2" r="1.45" fill={eyeFill} />
              <circle cx="24.8" cy="32.7" r="0.55" fill="#ffffff" />
              <path d="M21.8 32.1 Q25.2 31.1 28.6 32.3" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />

              <ellipse cx="38.8" cy="33.2" rx="3.2" ry="1.8" fill="#ffffff" stroke={INK} strokeWidth="1.1" />
              <circle cx="38.6" cy="33.2" r="1.45" fill={eyeFill} />
              <circle cx="38.0" cy="32.7" r="0.55" fill="#ffffff" />
              <path d="M35.4 32.3 Q38.8 31.1 42.2 32.1" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
            </g>
          ) : preset.eyeStyle === 'almond' ? (
            <g>
              <path d="M21.8 33.4 Q25.2 31.2 28.6 33.4 Q25.2 35.0 21.8 33.4 Z" fill="#ffffff" stroke={INK} strokeWidth="1.15" />
              <circle cx="25.3" cy="33.3" r="1.4" fill={eyeFill} />
              <circle cx="24.8" cy="32.8" r="0.5" fill="#ffffff" />
              <path d="M35.4 33.4 Q38.8 31.2 42.2 33.4 Q38.8 35.0 35.4 33.4 Z" fill="#ffffff" stroke={INK} strokeWidth="1.15" />
              <circle cx="38.7" cy="33.3" r="1.4" fill={eyeFill} />
              <circle cx="38.2" cy="32.8" r="0.5" fill="#ffffff" />
              {/* Warm outer smile crinkles */}
              <path d="M20.5 33.8 L19.2 34.4 M43.5 33.8 L44.8 34.4" stroke="#b88560" strokeWidth="0.9" strokeLinecap="round" />
            </g>
          ) : preset.eyeStyle === 'bright' ? (
            <g>
              <ellipse cx="25.6" cy="33.2" rx="3.1" ry="2.4" fill="#ffffff" stroke={INK} strokeWidth="1.15" />
              <circle cx="25.7" cy="33.2" r="1.75" fill={eyeFill} />
              <circle cx="25.7" cy="33.2" r="0.85" fill="#182230" />
              <circle cx="25.0" cy="32.4" r="0.65" fill="#ffffff" />
              <ellipse cx="38.4" cy="33.2" rx="3.1" ry="2.4" fill="#ffffff" stroke={INK} strokeWidth="1.15" />
              <circle cx="38.3" cy="33.2" r="1.75" fill={eyeFill} />
              <circle cx="38.3" cy="33.2" r="0.85" fill="#182230" />
              <circle cx="37.6" cy="32.4" r="0.65" fill="#ffffff" />
            </g>
          ) : preset.eyeStyle === 'hooded' || preset.eyeStyle === 'sharp' ? (
            <g>
              <ellipse cx="25.4" cy="33.5" rx="3.0" ry="2.0" fill="#ffffff" stroke={INK} strokeWidth="1.1" />
              <circle cx="25.5" cy="33.5" r="1.5" fill={eyeFill} />
              <circle cx="24.9" cy="32.9" r="0.55" fill="#ffffff" />
              <path d="M22.2 31.8 Q25.4 31.2 28.4 32.1" fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
              <ellipse cx="38.6" cy="33.5" rx="3.0" ry="2.0" fill="#ffffff" stroke={INK} strokeWidth="1.1" />
              <circle cx="38.5" cy="33.5" r="1.5" fill={eyeFill} />
              <circle cx="37.9" cy="32.9" r="0.55" fill="#ffffff" />
              <path d="M35.6 32.1 Q38.6 31.2 41.8 31.8" fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
            </g>
          ) : (
            <>
              <ellipse cx="25.5" cy="33.5" rx="2.6" ry={preset.browStyle === 'squint' ? 2.3 : 2.9} fill={eyeFill} />
              <circle cx="24.6" cy="32.4" r="0.95" fill="#ffffff" />
              <ellipse cx="38.5" cy="33.5" rx="2.6" ry={preset.browStyle === 'squint' ? 2.3 : 2.9} fill={eyeFill} />
              <circle cx="37.6" cy="32.4" r="0.95" fill="#ffffff" />
            </>
          )}

          {/* Nose Bridge & Tip */}
          <g fill="none" stroke="#a67350" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
            {preset.noseStyle === 'broad' ? (
              <path d="M32 33.2 L32 37.2 M29.4 37.5 Q32 39.2 34.6 37.5" />
            ) : preset.noseStyle === 'sharp' ? (
              <path d="M32.2 32.2 L31.2 37.4 L33.6 37.7" />
            ) : preset.noseStyle === 'prominent' ? (
              <path d="M31.6 32.4 L30.8 37.2 Q32 38.7 34.1 37.4" />
            ) : (
              <path d="M30.6 37.2 Q32 38.4 33.4 37.2" opacity="0.78" />
            )}
          </g>

          {/* Distinct Brows */}
          <g
            stroke={preset.browColor ?? INK}
            strokeWidth={preset.hairType === 'netanyahu_part' ? 2.15 : 1.75}
            strokeLinecap="round"
            fill="none"
          >
            {preset.browStyle === 'squint' ? (
              <>
                <path d="M21.2 29.4 Q24.8 27.9 28.8 30.0" />
                <path d="M42.8 29.4 Q39.2 27.9 35.2 30.0" />
              </>
            ) : preset.browStyle === 'sharp' || mood === 'stern' ? (
              <>
                <path d="M21.5 29.0 Q25.2 27.8 28.8 29.8" />
                <path d="M42.5 29.0 Q38.8 27.8 35.2 29.8" />
              </>
            ) : preset.browStyle === 'stoic' ? (
              <>
                <line x1="21.8" y1="29.0" x2="28.6" y2="29.1" />
                <line x1="35.4" y1="29.1" x2="42.2" y2="29.0" />
              </>
            ) : (
              <>
                <path d="M22.0 28.8 Q25.5 27.4 28.6 28.8" />
                <path d="M35.4 28.8 Q38.5 27.4 42.0 28.8" />
              </>
            )}
          </g>

          {/* Glasses (Modern Dark Rectangular for Starmer/Merz, Round for Modi) */}
          {preset.glasses &&
            (preset.glassesStyle === 'rect_dark' ? (
              <g fill="rgba(230,242,255,0.22)" stroke="#232933" strokeWidth="1.65">
                <rect x="20.4" y="30.6" width="9.6" height="5.6" rx="1.5" />
                <rect x="34.0" y="30.6" width="9.6" height="5.6" rx="1.5" />
                <line x1="30.0" y1="32.8" x2="34.0" y2="32.8" />
                <line x1="17.4" y1="32.4" x2="20.4" y2="32.4" strokeWidth="1.35" />
                <line x1="43.6" y1="32.4" x2="46.6" y2="32.4" strokeWidth="1.35" />
              </g>
            ) : (
              <g fill="rgba(255,255,255,0.22)" stroke={INK} strokeWidth="1.45">
                <circle cx="25.5" cy="33.5" r="4.4" />
                <circle cx="38.5" cy="33.5" r="4.4" />
                <line x1="29.9" y1="33.5" x2="34.1" y2="33.5" />
              </g>
            ))}

          {/* Facial Hair */}
          {preset.beard === 'white_full' && (
            <path
              d="M18.2 36.2 C18.2 47.2, 25 49.8, 32 49.8 C39 49.8, 45.8 47.2, 45.8 36.2 C42 40.5, 37.5 41.6, 32 41.6 C26.5 41.6, 22 40.5, 18.2 36.2 Z"
              fill="#f0eee9"
              stroke={INK}
              strokeWidth="1.5"
            />
          )}
          {preset.beard === 'short_grey' && (
            <path
              d="M19.5 37.5 C20 46, 25.5 48.2, 32 48.2 C38.5 48.2, 44 46, 44.5 37.5 C41 40.8, 37 41.8, 32 41.8 C27 41.8, 23 40.8, 19.5 37.5 Z"
              fill="#b0aea8"
              stroke={INK}
              strokeWidth="1.3"
            />
          )}
          {preset.beard === 'dark_trim' && (
            <path
              d="M19.5 37.5 C20 45.8, 25.5 48, 32 48 C38.5 48, 44 45.8, 44.5 37.5 C41 40.8, 37 41.8, 32 41.8 C27 41.8, 23 40.8, 19.5 37.5 Z"
              fill="#2f2622"
              stroke={INK}
              strokeWidth="1.2"
            />
          )}
          {preset.beard === 'mustache' && (
            <path
              d="M25.2 39.2 Q32 37 38.8 39.2 Q32 41 25.2 39.2 Z"
              fill="#787570"
              stroke={INK}
              strokeWidth="1"
            />
          )}
          {preset.beard === 'sideburns' && (
            <g fill={preset.hair} stroke={INK} strokeWidth="1">
              <rect x="16.5" y="33" width="3.5" height="9" rx="1.5" />
              <rect x="44" y="33" width="3.5" height="9" rx="1.5" />
            </g>
          )}

          {/* Mouth */}
          {mood === 'worried' ? (
            <path d="M28.8 42.4 Q32 40.4 35.2 42.4" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
          ) : preset.mouthStyle === 'pursed' ? (
            <g>
              <path d="M28.6 42.1 Q32 40.6 35.4 42.1" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
              <path d="M30.2 43.3 Q32 44.0 33.8 43.3" fill="none" stroke="#b07356" strokeWidth="1.15" strokeLinecap="round" />
            </g>
          ) : preset.mouthStyle === 'warm_smile' ? (
            <path d="M27.6 41.4 Q32 44.0 36.4 41.4" fill="none" stroke={INK} strokeWidth="1.65" strokeLinecap="round" />
          ) : preset.mouthStyle === 'confident_smirk' ? (
            <path d="M28.4 41.8 Q32.4 43.4 36.2 40.8" fill="none" stroke={INK} strokeWidth="1.65" strokeLinecap="round" />
          ) : preset.mouthStyle === 'firm' || mood === 'stern' ? (
            <path d="M27.8 42.0 Q32 41.6 36.2 42.0" fill="none" stroke={INK} strokeWidth="1.75" strokeLinecap="round" />
          ) : (
            <path d="M28.5 41.2 Q32 43.6 35.5 41.2" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
          )}

          {/* Signature Bespoke Hair Silhouettes (100% distinct per major leader!) */}
          {preset.hairType === 'trump_pompadour' && (
            <g>
              {/* Side golden sweeps */}
              <path
                d="M14.2 31.5 C13.6 25, 15.5 20.5, 18.5 22 L17.4 30.8 Z"
                fill={preset.hair}
                stroke={INK}
                strokeWidth="1.5"
              />
              <path
                d="M49.8 31.5 C50.4 25, 48.5 20.5, 45.5 22 L46.6 30.8 Z"
                fill={preset.hair}
                stroke={INK}
                strokeWidth="1.5"
              />
              {/* Iconic tall asymmetric golden comb-over wave overhanging brow */}
              <path
                d="M13.2 26.5 C12.4 13.8, 22 7.4, 36.8 9.2 C47.5 10.6, 52.8 17.5, 49.4 25.4 C46.8 23.2, 42.5 19.6, 34 19.4 C26 19.2, 20.4 23.8, 16.5 26.6 C14.8 27.6, 13.5 27.4, 13.2 26.5 Z"
                fill={preset.hair}
                stroke={INK}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              {/* Swept golden highlight waves */}
              <path
                d="M19 16.5 C26 12.2, 37 12.2, 45.5 16.8"
                fill="none"
                stroke={preset.hairHighlight ?? '#fae588'}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M22.5 19.2 C29.5 16.2, 38 16.2, 43.8 19.4"
                fill="none"
                stroke="#d6a52f"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </g>
          )}
          {preset.hairType === 'xi_swept' && (
            <g>
              {/* Slicked-back jet-black crown with higher rounded forehead & neat tapered sides */}
              <path
                d="M15.0 30.5 C14.6 21.5, 16.5 12.8, 32 12.5 C47.5 12.8, 49.4 21.5, 49.0 30.5 L46.8 30.2 C46.8 24.5, 44.2 20.5, 38.2 19.6 C34.2 19.0, 29.8 19.0, 25.8 19.6 C19.8 20.5, 17.2 24.5, 17.2 30.2 Z"
                fill={preset.hair}
                stroke={INK}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              {/* Neat slicked-back sheen strokes */}
              <path
                d="M23.5 15.2 Q32 13.8 40.5 15.2"
                fill="none"
                stroke={preset.hairHighlight ?? '#3d404d'}
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <path
                d="M25.5 17.6 Q32 16.6 38.5 17.6"
                fill="none"
                stroke={preset.hairHighlight ?? '#3d404d'}
                strokeWidth="1.1"
                strokeLinecap="round"
              />
            </g>
          )}
          {(preset.hairType === 'putin_high' || preset.hairType === 'merz_high') && (
            <path
              d="M16.5 29 C17 21, 22 19, 25 22.5 M47.5 29 C47 21, 42 19, 39 22.5"
              fill="none"
              stroke={preset.hair}
              strokeWidth="3.6"
              strokeLinecap="round"
            />
          )}
          {preset.hairType === 'macron_wavy' && (
            <g>
              {/* Voluminous wavy chestnut hair rising from left side-part */}
              <path
                d="M16.4 31.2 C15.2 23.2, 16.6 15.2, 23.4 13.2 C25.2 11.4, 34.5 10.6, 42.6 14.0 C47.6 16.2, 48.6 23.2, 47.2 31.2 L44.8 29.6 C44.6 24.4, 41.8 21.6, 36.8 20.6 C32.4 19.8, 27.6 21.6, 23.8 22.8 C21.2 23.6, 19.6 26.2, 19.2 29.8 Z"
                fill={preset.hair}
                stroke={INK}
                strokeWidth="1.85"
                strokeLinejoin="round"
              />
              {/* Sculpted French side-part & wave texture */}
              <path
                d="M23.5 15.2 C28.5 13.4, 35.5 13.8, 41.5 17.2"
                fill="none"
                stroke={preset.hairHighlight ?? '#7c5840'}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M25.5 18.6 C30.5 17.0, 36.5 17.2, 42.0 19.8"
                fill="none"
                stroke={preset.hairHighlight ?? '#7c5840'}
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </g>
          )}
          {preset.hairType === 'starmer_silver' && (
            <g>
              {/* Short neatly tapered sides */}
              <path
                d="M15.8 30.8 C15.4 25.5, 16.2 21.8, 18.6 20.8 L18.2 30.2 Z"
                fill="#7f8288"
                stroke={INK}
                strokeWidth="1.4"
              />
              <path
                d="M48.2 30.8 C48.6 25.5, 47.8 21.8, 45.4 20.8 L45.8 30.2 Z"
                fill="#7f8288"
                stroke={INK}
                strokeWidth="1.4"
              />
              {/* Unmistakable tall brushed-up silver-grey quiff/pomp */}
              <path
                d="M17.2 24.5 C16.6 15.6, 20.2 9.4, 31.8 8.8 C42.8 8.4, 47.4 13.8, 46.8 24.5 C43.2 20.4, 37.8 19.2, 32 19.2 C26.2 19.2, 20.8 20.4, 17.2 24.5 Z"
                fill={preset.hair}
                stroke={INK}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              {/* Brushed-up silver texture */}
              <path
                d="M23 14.8 Q32 11.4 41 14.4"
                fill="none"
                stroke={preset.hairHighlight ?? '#dcdfe6'}
                strokeWidth="2.0"
                strokeLinecap="round"
              />
              <path
                d="M25.5 17.4 Q32 15.2 39 17.2"
                fill="none"
                stroke={preset.hairHighlight ?? '#dcdfe6'}
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </g>
          )}
          {preset.hairType === 'netanyahu_part' && (
            <g>
              {/* Silver side hair below receding temples */}
              <path
                d="M14.6 31.5 C14.2 25.5, 15.4 22.5, 17.6 22.8 L17.2 31.0 Z"
                fill={preset.hair}
                stroke={INK}
                strokeWidth="1.45"
              />
              <path
                d="M49.4 31.5 C49.8 25.5, 48.6 22.5, 46.4 22.8 L46.8 31.0 Z"
                fill={preset.hair}
                stroke={INK}
                strokeWidth="1.45"
              />
              {/* Unmistakable high receding forehead + dramatic silver comb-over wave across top */}
              <path
                d="M17.2 23.8 C16.8 18.0, 20.8 11.4, 33.4 11.0 C44.2 10.8, 48.6 16.0, 47.4 24.2 C44.4 21.8, 41.2 18.6, 35.0 18.2 C28.2 17.8, 24.4 21.2, 21.8 20.6 C19.8 20.0, 18.4 22.0, 17.2 23.8 Z"
                fill={preset.hair}
                stroke={INK}
                strokeWidth="1.85"
                strokeLinejoin="round"
              />
              {/* Dramatic side-part comb-over sheen */}
              <path
                d="M21.5 16.8 C27.5 13.6, 36.5 13.4, 44.5 17.4"
                fill="none"
                stroke={preset.hairHighlight ?? '#e4e8f0'}
                strokeWidth="1.9"
                strokeLinecap="round"
              />
              <line x1="21.2" y1="19.8" x2="23.4" y2="15.4" stroke="#808794" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          )}
          {(preset.hairType === 'carney_part' ||
            preset.hairType === 'stubb_side' ||
            preset.hairType === 'albanese_silver') && (
            <g>
              <path
                d="M15.8 28.5 C16.0 15.2, 26.5 12.2, 36.5 13.4 C45.2 14.5, 48.4 20.5, 48.2 28.5 C43.2 22.0, 34.5 20.2, 25.5 21.6 C21.2 22.2, 18.2 24.8, 15.8 28.5 Z"
                fill={preset.hair}
                stroke={INK}
                strokeWidth="1.8"
              />
              <path d="M23 17.4 Q33 15.2 42 18.2" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          )}
          {(preset.hairType === 'erdogan_silver' ||
            preset.hairType === 'lai_part' ||
            preset.hairType === 'ishiba_neat' ||
            preset.hairType === 'sanchez_neat') && (
            <path
              d="M15.8 28.2 C16.2 16.0, 47.8 16.0, 48.2 28.2 C42.8 22.2, 33.0 19.6, 26.5 21.2 C21.5 22.4, 18.5 24.5, 15.8 28.2 Z"
              fill={preset.hair}
              stroke={INK}
              strokeWidth="1.8"
            />
          )}
          {(preset.hairType === 'modi_silver' || preset.hairType === 'lula_silver') && (
            <path
              d="M15.5 27.5 C16.5 15, 47.5 15, 48.5 27.5 C43 21.5, 21 21.5, 15.5 27.5 Z"
              fill={preset.hair}
              stroke={INK}
              strokeWidth="1.8"
            />
          )}
          {preset.hairType === 'kim_highfade' && (
            <path
              d="M18.5 26.5 L16.5 13.5 H47.5 L45.5 26.5 C41.5 20.5, 22.5 20.5, 18.5 26.5 Z"
              fill={preset.hair}
              stroke={INK}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
          )}
          {(preset.hairType === 'zelenskyy_crop' ||
            preset.hairType === 'pezeshkian_crop' ||
            preset.hairType === 'ramaphosa_short' ||
            preset.hairType === 'sisi_short') && (
            <path
              d="M16.5 27 C17.5 18, 46.5 18, 47.5 27 C43 22, 21 22, 16.5 27 Z"
              fill={preset.hair}
              stroke={INK}
              strokeWidth="1.7"
            />
          )}
          {preset.hairType === 'milei_tousled' && (
            <path
              d="M14 28 C14 14, 50 14, 50 28 C45 22, 41 25, 37 21 C33 26, 27 24, 23 21 C19 25, 16 25, 14 28 Z"
              fill={preset.hair}
              stroke={INK}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
          )}
          {(preset.hairType === 'meloni_waves' ||
            preset.hairType === 'tomasdottir_waves' ||
            preset.hairType === 'sheinbaum_ponytail') && (
            <path
              d="M15.5 29 C16 15.5, 48 15.5, 48.5 29 C43 22, 34 21, 29 24 C24 21, 19 24, 15.5 29 Z"
              fill={preset.hair}
              stroke={INK}
              strokeWidth="1.8"
            />
          )}
          {preset.hairType === 'tinubu_cap' && (
            <g stroke={INK} strokeWidth="1.7">
              <path d="M17 25 L19 13 H45 L47 25 Z" fill="#1d6b43" />
              <path d="M23 18 Q32 21 41 18" fill="none" stroke="#f7cf6d" strokeWidth="1.8" />
            </g>
          )}
          {preset.hairType === 'mbs_ghutra' && (
            <g>
              <path
                d="M13.5 23 C13.5 10.5, 50.5 10.5, 50.5 23 L52.5 47 L46 47 L45 25 C38 22, 26 22, 19 25 L18 47 L11.5 47 Z"
                fill="#fffaf5"
                stroke={INK}
                strokeWidth="1.7"
              />
              <path d="M18 17 H46 M17 20 H47" stroke="#c73232" strokeWidth="1.4" strokeDasharray="3 2" />
              <rect x="17" y="13.2" width="30" height="4.2" rx="2.1" fill="#1a1716" stroke={INK} strokeWidth="1.3" />
            </g>
          )}
          {preset.hairType === 'powdered_wig' && (
            <path
              d="M16 27 C17 16, 47 16, 48 27 C42 21, 22 21, 16 27 Z"
              fill={preset.hair}
              stroke={INK}
              strokeWidth="1.8"
            />
          )}
          {preset.hairType === 'bicorne_dark' && (
            <g>
              <path
                d="M16 27 C17 19, 47 19, 48 27 C42 22, 22 22, 16 27 Z"
                fill={preset.hair}
                stroke={INK}
                strokeWidth="1.6"
              />
              <path
                d="M10 21 C16 10, 48 10, 54 21 C44 23, 20 23, 10 21 Z"
                fill="#1f2633"
                stroke={INK}
                strokeWidth="1.8"
              />
              <circle cx="32" cy="17" r="2.6" fill="#2c62a8" stroke="#ffffff" strokeWidth="1" />
            </g>
          )}
        </g>
      </svg>
    );
  }

  // Procedural fallback (modern tailored suit & tie for modern eras; heraldic medieval attire for pre-1900!)
  const modernMode = isModernNonMonarch(governmentType, year);
  const isIslamic =
    religionId.includes('sunni') ||
    religionId.includes('shia') ||
    cultureId.includes('turk') ||
    cultureId.includes('arab') ||
    cultureId.includes('egypt') ||
    cultureId.includes('maghreb') ||
    cultureId.includes('persian');
  const isSteppe =
    !modernMode &&
    (cultureId.includes('tatar') || cultureId.includes('mongol') || cultureId.includes('russian'));
  const isClergy = estateId === 'clergy' && !modernMode;
  const isBurgher = estateId === 'burghers' && !modernMode;

  const skinIdx = isIslamic ? 2 + (hashSeed(s, 1) % 3) : hashSeed(s, 1) % 4;
  const skin = SKIN_TONES[skinIdx % SKIN_TONES.length];
  const hair = isIslamic
    ? pick(['#2c2523', '#4a3121', '#5a3a24'] as const, s, 2)
    : pick(HAIR_COLORS, s, 2);
  const cloak = modernMode ? pick(SUIT_COLORS, s, 3) : pick(CLOAK_COLORS, s, 3);
  const tieColor = pick(TIE_COLORS, s, 11);
  const backdrop = bgColor ?? pick(BG_PASTELS, s, 4);
  const hasBeard = hashSeed(s, 5) % 100 < (modernMode ? 22 : isIslamic ? 68 : 44);
  const beardStyle = hashSeed(s, 6) % 3;
  const hairStyle = hashSeed(s, 7) % 3;
  const hasGlasses = isBurgher || hashSeed(s, 8) % 100 < (modernMode ? 24 : 12);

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
        <rect x="0" y="0" width="64" height="64" fill={backdrop} />
        <circle cx="32" cy="22" r="24" fill="rgba(255,255,255,0.38)" />
        <ellipse cx="32" cy="34" rx="19" ry="18" fill={hair} stroke={INK} strokeWidth="2" />

        <path
          d="M10 64 C11 49, 20 45, 32 45 C44 45, 53 49, 54 64 Z"
          fill={cloak}
          stroke={INK}
          strokeWidth="2.2"
        />
        {modernMode ? (
          <>
            <polygon points="25,45.5 39,45.5 32,59" fill="#ffffff" stroke={INK} strokeWidth="1.3" />
            <polygon points="30,47 34,47 35,58 32,61 29,58" fill={tieColor} stroke={INK} strokeWidth="1.1" />
          </>
        ) : (
          <>
            <path
              d="M21 46.5 Q32 54 43 46.5 L40 53 Q32 57 24 53 Z"
              fill={rank === 'empire' || rank === 'kingdom' ? '#fffaf0' : '#f5d17a'}
              stroke={INK}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="52" r="2.6" fill="#f7cf6d" stroke={INK} strokeWidth="1.4" />
          </>
        )}

        <circle cx="15.5" cy="35.5" r="3.6" fill={skin} stroke={INK} strokeWidth="1.8" />
        <circle cx="48.5" cy="35.5" r="3.6" fill={skin} stroke={INK} strokeWidth="1.8" />
        <rect x="16.5" y="18" width="31" height="29" rx="14.5" fill={skin} stroke={INK} strokeWidth="2.2" />

        <ellipse cx="22.5" cy="37.5" rx="3.4" ry="2" fill="#f28d8d" opacity="0.52" />
        <ellipse cx="41.5" cy="37.5" rx="3.4" ry="2" fill="#f28d8d" opacity="0.52" />

        <g>
          <ellipse cx="25.5" cy="33.5" rx="2.7" ry="3.3" fill={INK} />
          <circle cx="24.6" cy="32.2" r="1.1" fill="#ffffff" />
          <ellipse cx="38.5" cy="33.5" rx="2.7" ry="3.3" fill={INK} />
          <circle cx="37.6" cy="32.2" r="1.1" fill="#ffffff" />
        </g>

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

        {hasGlasses && (
          <g fill="rgba(255,255,255,0.22)" stroke={INK} strokeWidth="1.4">
            <circle cx="25.5" cy="33.5" r="4.4" />
            <circle cx="38.5" cy="33.5" r="4.4" />
            <line x1="29.9" y1="33.5" x2="34.1" y2="33.5" />
          </g>
        )}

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
          <path d="M27.5 42 C28.5 47.5, 35.5 47.5, 36.5 42 Z" fill={hair} stroke={INK} strokeWidth="1.4" />
        )}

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

        {!modernMode && (
          isClergy ? (
            <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
              <path d="M20 21 L24 6 L32 10 L40 6 L44 21 Z" fill="#fffaf0" />
              <path d="M20 18.5 H44" stroke="#e5a93c" strokeWidth="2.8" />
              <path d="M32 10 V17 M29.5 13.5 H34.5" stroke="#c75c5c" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          ) : isIslamic ? (
            <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
              <ellipse cx="32" cy="17.5" rx="16.5" ry="8.5" fill="#fffaf0" />
              <path d="M18 17 C24 12, 40 12, 46 17" fill="none" stroke="#d9c6a5" strokeWidth="2" />
              <circle cx="32" cy="16.5" r="3.2" fill="#e5a93c" />
              <circle cx="32" cy="16.5" r="1.4" fill="#d95d52" stroke="none" />
            </g>
          ) : isSteppe ? (
            <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
              <path d="M18 20 C19 10, 45 10, 46 20 Z" fill="#b84a48" />
              <rect x="16" y="17.5" width="32" height="5.5" rx="2.7" fill="#d9c19e" />
              <circle cx="32" cy="14" r="2.2" fill="#f7cf6d" />
            </g>
          ) : rank === 'empire' || rank === 'kingdom' ? (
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
            <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
              <path d="M15 21 C16 11, 47 9, 49 19 C43 22, 22 22, 15 21 Z" fill="#3f9996" />
              <circle cx="44" cy="15" r="2.4" fill="#f7cf6d" />
            </g>
          ) : rank === 'duchy' || estateId === 'nobles' ? (
            <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
              <path d="M20 20 L19 12.5 L25.5 16 L32 10.5 L38.5 16 L45 12.5 L44 20 Z" fill="#f2c45a" />
              <circle cx="25.5" cy="12" r="1.6" fill="#fffaf0" />
              <circle cx="32" cy="9.5" r="1.8" fill="#fffaf0" />
              <circle cx="38.5" cy="12" r="1.6" fill="#fffaf0" />
            </g>
          ) : null
        )}
      </g>
    </svg>
  );
};
