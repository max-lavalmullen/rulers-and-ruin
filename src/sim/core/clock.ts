// ============================================================================
// EU5 Core Clock, Calendar & Deterministic RNG (Mulberry32)
// Exact calendar from April 1, 1337 to December 31, 1837
// ============================================================================

import {
  AGES,
  DAYS_IN_MONTH,
  END_YEAR,
  getSeasonForMonth,
} from '../../shared/constants';
import type {
  AgeId,
  GameDate,
  GameState,
  NotificationItem,
} from '../../shared/types';

export interface DayAdvanceResult {
  isNewMonth: boolean;
  isNewYear: boolean;
  reachedEnd: boolean;
}

/**
 * Deterministic Mulberry32 PRNG step mutating `state.rngState`.
 * Returns a float in [0, 1).
 */
export function nextRandom(state: GameState): number {
  let t = (state.rngState + 0x6d2b79f5) | 0;
  state.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Creates a closure bound to `state.rngState` suitable for passing into systems.
 */
export function createStateRng(state: GameState): () => number {
  return () => nextRandom(state);
}

/**
 * Standalone seeded Mulberry32 generator (for isolated calculations).
 */
export function createSeededRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Leap year helper for historical Gregorian/Julian-compatible calendar.
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month: number): number {
  const idx = ((month - 1) % 12 + 12) % 12;
  if (idx === 1 && isLeapYear(year)) return 29;
  return DAYS_IN_MONTH[idx] ?? 30;
}

export function dateToMonthIndex(date: GameDate): number {
  return date.year * 12 + (date.month - 1);
}

export function getAgeForYear(year: number): AgeId {
  for (let i = AGES.length - 1; i >= 0; i--) {
    const age = AGES[i];
    if (year >= age.startYear) {
      return age.id;
    }
  }
  return 'traditions';
}

/**
 * Advances `state.date` by exactly 1 day and updates `dayCount`, `season`,
 * and `currentAge`. Returns flags for monthly/yearly tick boundaries.
 */
export function advanceDay(state: GameState): DayAdvanceResult {
  if (state.date.year >= END_YEAR && state.date.month === 12 && state.date.day >= 31) {
    state.paused = true;
    return { isNewMonth: false, isNewYear: false, reachedEnd: true };
  }

  state.dayCount += 1;
  state.date.day += 1;

  let isNewMonth = false;
  let isNewYear = false;

  const maxDay = getDaysInMonth(state.date.year, state.date.month);
  if (state.date.day > maxDay) {
    state.date.day = 1;
    state.date.month += 1;
    isNewMonth = true;

    if (state.date.month > 12) {
      state.date.month = 1;
      state.date.year += 1;
      isNewYear = true;
    }
  }

  state.season = getSeasonForMonth(state.date.month);
  const nextAge = getAgeForYear(state.date.year);
  if (nextAge !== state.currentAge) {
    state.currentAge = nextAge;
    const meta = AGES.find((a) => a.id === nextAge);
    if (meta) {
      addNotification(state, {
        title: `A New Era: ${meta.name}`,
        body: meta.description,
        severity: 'good',
      });
    }
  }

  const reachedEnd =
    state.date.year >= END_YEAR && state.date.month === 12 && state.date.day >= 31;
  if (reachedEnd) {
    state.paused = true;
    addNotification(state, {
      title: 'Chronicle Complete (1837)',
      body: 'Five centuries of history have unfolded! Your realm stands inscribed in the annals of time.',
      severity: 'good',
    });
  }

  return { isNewMonth, isNewYear, reachedEnd };
}

/**
 * Utility to clamp numeric values safely (preventing NaN/Infinity propagation).
 */
export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

/**
 * Appends a notification to `state.notifications`, keeping the newest 40 entries.
 */
export function addNotification(
  state: GameState,
  input: Omit<NotificationItem, 'id' | 'date'>,
): void {
  const id = `notif_${state.dayCount}_${state.notifications.length}_${Math.floor(nextRandom(state) * 100000)}`;
  state.notifications.unshift({
    id,
    date: { ...state.date },
    ...input,
  });
  if (state.notifications.length > 40) {
    state.notifications.length = 40;
  }
}
