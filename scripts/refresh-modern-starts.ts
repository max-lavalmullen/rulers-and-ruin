// Run with npx vite-node scripts/refresh-modern-starts.ts. The game only reads the snapshot.
// World Development Indicators, CC BY 4.0. Indicator links and transformations in docs/2026-playtest.md.
import { writeFile } from 'node:fs/promises';
import {
  CORE_COUNTRY_FLAGS,
  MODERN_2026_COUNTRY_LIST,
  ISO_TO_2026_COUNTRY_FULL,
} from '../src/data/modernCountries2026';

async function indicator(code: string, period = '2023') {
  const url =
    'https://api.worldbank.org/v2/country/all/indicator/' +
    code +
    '?date=' +
    period +
    '&format=json&per_page=' +
    (period === '2023' ? 400 : 3000);
  const response = await fetch(url);
  if (!response.ok) throw new Error('Cannot fetch ' + code);
  const [meta, observations] = await response.json();
  if (meta.pages !== 1) throw new Error('Incomplete ' + code);
  const latest = new Map<string, { value: number; year: number }>();
  for (const row of observations) {
    if (row.value === null || row.indicator.id !== code) continue;
    const iso = row.country.id;
    if ((latest.get(iso)?.year ?? 0) < Number(row.date))
      latest.set(iso, { value: Math.round(row.value * 10) / 10, year: Number(row.date) });
  }
  return latest;
}
const net = await indicator('IT.NET.USER.ZS');
const power = await indicator('EG.ELC.ACCS.ZS');
const literacy = await indicator('SE.ADT.LITR.ZS', '2015:2023');
const countries = {
  ...CORE_COUNTRY_FLAGS,
  ...Object.fromEntries(MODERN_2026_COUNTRY_LIST.map((c) => [c.id, c])),
};
const rows = [];
for (const id of [...new Set(Object.values(ISO_TO_2026_COUNTRY_FULL))].sort()) {
  const iso = countries[id]?.iso2;
  if (!iso) throw Error(id);
  const education = literacy.get(iso);
  const row = {
    iso,
    internet: net.get(iso)?.value,
    electricity: power.get(iso)?.value,
    literacy: education?.value,
    year: education?.year,
  };
  rows.push('  ' + JSON.stringify(id) + ': ' + JSON.stringify(row));
}
await writeFile('src/data/modernIndicators.json', '{\n' + rows.join(',\n') + '\n}\n');
