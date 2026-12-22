// ============================================================================
// UI Formatting & Display Helpers
// ============================================================================

export function formatPop(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${(n / 1_000).toFixed(1)}k`;
  if (abs >= 1_000) return `${(n / 1_000).toFixed(2)}k`;
  return Math.round(n).toLocaleString();
}

export function formatDucats(n: number, signed = false): string {
  if (!Number.isFinite(n)) return '0.0';
  const prefix = signed && n > 0.005 ? '+' : '';
  if (Math.abs(n) >= 10_000) {
    return `${prefix}${(n / 1000).toFixed(1)}k`;
  }
  return `${prefix}${n.toFixed(1)}`;
}

export function formatSigned(n: number, decimals = 0): string {
  if (!Number.isFinite(n)) return '0';
  const rounded = decimals === 0 ? Math.round(n) : Number(n.toFixed(decimals));
  const prefix = rounded > 0 ? '+' : '';
  return `${prefix}${rounded}`;
}

export function formatPercent(n: number, decimals = 0): string {
  if (!Number.isFinite(n)) return '0%';
  return `${n.toFixed(decimals)}%`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function formatModifierKey(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

export function formatModifierValue(key: string, value: number): string {
  const isPercent =
    Math.abs(value) < 2 &&
    !key.toLowerCase().includes('level') &&
    !key.toLowerCase().includes('slot') &&
    !key.toLowerCase().includes('diplomat') &&
    !key.toLowerCase().includes('dice') &&
    !key.toLowerCase().includes('capacity');

  if (isPercent && value !== 0) {
    const pct = Math.round(value * 100);
    return `${pct > 0 ? '+' : ''}${pct}%`;
  }
  const v = Number.isInteger(value) ? value : Number(value.toFixed(2));
  return `${v > 0 ? '+' : ''}${v}`;
}

export function getArmyStrength(regiments: Array<{ strength: number }>): number {
  let total = 0;
  for (const r of regiments) total += r.strength;
  return Math.round(total);
}

export function getArmyMaxStrength(regiments: Array<{ maxStrength: number }>): number {
  let total = 0;
  for (const r of regiments) total += r.maxStrength;
  return Math.round(total);
}

export function getShipCount(ships: Array<{ count: number }>): number {
  let total = 0;
  for (const s of ships) total += s.count;
  return total;
}

export function titleCase(str: string): string {
  return str
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
