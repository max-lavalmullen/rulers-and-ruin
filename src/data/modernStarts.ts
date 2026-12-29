import indicators from './modernIndicators.json';

interface IndicatorRow {
  iso: string;
  internet?: number;
  electricity?: number;
  literacy?: number;
  year?: number;
}

export function startingIndicators(id: string): IndicatorRow | undefined {
  return (indicators as Record<string, IndicatorRow>)[id];
}

// Scenario balance, not a statistical ranking. These advantages are applied once.
// After the opening, every country uses the same research and construction rules.
const frontier = new Set(['usa', 'china', 'great_britain', 'france']);
const carrierGroups = new Set([...frontier, 'india']);
const launch = new Set(['usa', 'china']);
const spaceIndustry = new Set([
  'usa',
  'china',
  'russia',
  'india',
  'japan',
  'france',
  'great_britain',
  'germany',
  'italy',
  'israel',
  'south_korea',
  'iran',
  'north_korea',
  'ukraine',
  'new_zealand',
]);
const industrial = new Set([
  ...spaceIndustry,
  'canada',
  'mexico',
  'brazil',
  'australia',
  'taiwan',
  'singapore',
  'poland',
  'spain',
  'portugal',
  'netherlands',
  'belgium',
  'sweden',
  'finland',
  'denmark',
  'norway',
  'switzerland',
  'austria',
  'czechia',
  'turkey',
  'uae',
  'saudi_arabia',
  'ireland',
  'argentina',
  'south_africa',
  'malaysia',
  'indonesia',
]);
const infrastructureGap = new Set([
  'niger',
  'chad',
  'mali',
  'burkina_faso',
  'south_sudan',
  'central_african_republic',
  'afghanistan',
  'somalia',
  'yemen',
  'sudan',
  'sierra_leone',
  'guinea',
  'liberia',
]);

export function modernStart(id: string) {
  const row = startingIndicators(id);
  const connected = row?.internet;
  const grid = row?.electricity;
  // National access constrains initial networks. Sector expertise is a separate scenario input.
  const rebuilding =
    (connected ?? 100) < 30 ||
    (grid ?? 100) < 50 ||
    ((connected == null || grid == null) && infrastructureGap.has(id));
  const advanced = !rebuilding && industrial.has(id) && (connected ?? 100) >= 55 && (grid ?? 100) >= 80;
  return {
    rebuilding,
    advanced,
    literacyOffset: row?.literacy != null ? row.literacy - 82 : rebuilding ? -42 : advanced ? 3 : -8,
    advances: [
      ...(!rebuilding ? ['global_fiber_net'] : []),
      ...(advanced ? ['automated_logistics', 'autonomous_drones'] : []),
      ...(carrierGroups.has(id) ? ['aircraft_carriers'] : []),
      ...(spaceIndustry.has(id) ? ['orbital_rocketry'] : []),
      ...(frontier.has(id) ? ['frontier_llms'] : []),
      ...(launch.has(id) ? ['reusable_rockets'] : []),
    ],
  };
}
