// ============================================================================
// Europa Universalis V (1337–1837) — 12 Institutions & 6-Age Advance Trees
// ============================================================================

import type { AdvanceDef, InstitutionDef } from '../shared/types';

// ----------------------------------------------------------------------------
// 12 Authentic EU5 Institutions across 6 Ages
// ----------------------------------------------------------------------------
export const INSTITUTIONS_LIST: InstitutionDef[] = [
  // Age of Traditions (1337)
  {
    id: 'feudalism',
    name: 'Feudalism',
    ageId: 'traditions',
    spawnYear: 1337,
    originLocationId: 'paris',
    description: 'Vassal oaths, manorial dues, and knightly banner levies bind medieval realms.',
    bonuses: { levySize: 0.1, nobleSatisfaction: 5 },
    icon: 'castle',
  },
  {
    id: 'legalism',
    name: 'Legalism',
    ageId: 'traditions',
    spawnYear: 1337,
    originLocationId: 'rome',
    description: 'Codified charters and Roman jurisprudence strengthen royal courts and taxes.',
    bonuses: { controlTarget: 6, taxEfficiency: 0.06 },
    icon: 'scale',
  },
  {
    id: 'meritocracy',
    name: 'Meritocracy',
    ageId: 'traditions',
    spawnYear: 1337,
    originLocationId: 'cairo',
    description: 'Trained scribes and salaried officials manage distant provinces efficiently.',
    bonuses: { cabinetEfficiency: 0.12, stabilityCost: -0.08 },
    icon: 'award',
  },
  {
    id: 'banking',
    name: 'Banking',
    ageId: 'traditions',
    spawnYear: 1337,
    originLocationId: 'florence',
    description: 'Bills of exchange, florin vaults, and double-entry ledgers lubricate commerce.',
    bonuses: { tradeEfficiency: 0.1, loanInterest: -0.01 },
    icon: 'coins',
  },

  // Age of Renaissance (1437)
  {
    id: 'renaissance',
    name: 'Renaissance',
    ageId: 'renaissance',
    spawnYear: 1437,
    originLocationId: 'florence',
    description: 'Classical learning, civic humanism, and radiant studio art blossom in Italy.',
    bonuses: { researchSpeed: 0.12, literacyGrowth: 0.15, prestigeGain: 0.5 },
    icon: 'palette',
  },
  {
    id: 'professional_armies',
    name: 'Professional Armies',
    ageId: 'renaissance',
    spawnYear: 1450,
    originLocationId: 'paris',
    description: 'Salaried compagnies d’ordonnance replace seasonal peasant levies.',
    bonuses: { discipline: 0.05, manpowerRecovery: 0.12 },
    icon: 'swords',
  },

  // Age of Discovery (1537)
  {
    id: 'pike_and_shot',
    name: 'Pike & Shot',
    ageId: 'discovery',
    spawnYear: 1537,
    originLocationId: 'toledo',
    description: 'Coordinated tercios of pikemen and arquebusiers dominate European battlefields.',
    bonuses: { infantryPower: 0.12, morale: 0.25 },
    icon: 'shield',
  },
  {
    id: 'printing_press',
    name: 'Printing Press',
    ageId: 'discovery',
    spawnYear: 1540,
    originLocationId: 'frankfurt',
    description: 'Mechanical presses carry pamphlets, Bibles, and maps into every market town.',
    bonuses: { literacyGrowth: 0.3, researchSpeed: 0.15 },
    icon: 'book-open',
  },
  {
    id: 'new_world',
    name: 'New World Trade',
    ageId: 'discovery',
    spawnYear: 1550,
    originLocationId: 'sevilla',
    description: 'Oceanic caravels connect Old World markets to distant Atlantic wealth.',
    bonuses: { tradeCapacity: 0.2, navalPower: 0.15 },
    icon: 'compass',
  },

  // Age of Reformation (1637)
  {
    id: 'global_trade',
    name: 'Global Trade',
    ageId: 'reformation',
    spawnYear: 1637,
    originLocationId: 'london',
    description: 'Chartered merchant companies weave sea lanes into a single commercial web.',
    bonuses: { tradeEfficiency: 0.18, tradeCapacity: 0.25 },
    icon: 'globe',
  },

  // Age of Absolutism (1737)
  {
    id: 'manufactories',
    name: 'Manufactories',
    ageId: 'absolutism',
    spawnYear: 1737,
    originLocationId: 'antwerp',
    description: 'Water-powered workshops centralize spinning, smelting, and precision crafts.',
    bonuses: { goodsProduced: 0.18, taxEfficiency: 0.1 },
    icon: 'factory',
  },

  // Age of Revolutions (1789)
  {
    id: 'enlightenment',
    name: 'Enlightenment',
    ageId: 'revolutions',
    spawnYear: 1789,
    originLocationId: 'paris',
    description: 'Salons, encyclopedias, and constitutional thought remake state and society.',
    bonuses: { researchSpeed: 0.2, popSatisfaction: 6 },
    icon: 'sun',
  },
];

export const INSTITUTIONS: Record<string, InstitutionDef> = Object.fromEntries(
  INSTITUTIONS_LIST.map((inst) => [inst.id, inst])
);

// ----------------------------------------------------------------------------
// Rich Age Advance Trees (Admin / Diplo / Military across all 6 EU5 Ages)
// ----------------------------------------------------------------------------
export const ADVANCES_LIST: AdvanceDef[] = [
  // ==================== AGE OF TRADITIONS (1337) ====================
  // Admin
  {
    id: 'feudal_taxation',
    name: 'Hearth Tax Rolls',
    ageId: 'traditions',
    track: 'admin',
    cost: 100,
    prerequisites: [],
    icon: 'coins',
    description: 'Organized parchment census rolls raise steady royal hearth revenues.',
    effects: { taxEfficiency: 0.1, crownPower: 4 },
  },
  {
    id: 'three_field_rotation',
    name: 'Three-Field Rotation',
    ageId: 'traditions',
    track: 'admin',
    cost: 110,
    prerequisites: ['feudal_taxation'],
    icon: 'wheat',
    description: 'Rotating autumn wheat, spring oats, and fallow fields multiplies harvests.',
    effects: { foodOutput: 0.15, popGrowth: 0.1 },
  },
  {
    id: 'double_entry_bookkeeping',
    name: 'Double-Entry Ledgers',
    ageId: 'traditions',
    track: 'admin',
    cost: 125,
    prerequisites: ['feudal_taxation'],
    requiredInstitutionId: 'banking',
    icon: 'calculator',
    description: 'Balanced debit and credit columns unlock Counting Houses and cleaner audits.',
    effects: { taxEfficiency: 0.08, tradeEfficiency: 0.08 },
    unlocksBuildingId: 'counting_house',
  },
  {
    id: 'royal_bailiffs',
    name: 'Circuit Bailiffs',
    ageId: 'traditions',
    track: 'admin',
    cost: 140,
    prerequisites: ['three_field_rotation'],
    icon: 'scale',
    description: 'Traveling judges extend Crown proximity deep into rural shires.',
    effects: { controlTarget: 8, proximityCost: -0.1 },
  },
  // Diplo
  {
    id: 'merchant_charters',
    name: 'Merchant Guild Charters',
    ageId: 'traditions',
    track: 'diplo',
    cost: 100,
    prerequisites: [],
    icon: 'store',
    description: 'Royal charters grant burghers safe passage at seasonal market fairs.',
    effects: { tradeCapacity: 0.15, burgherSatisfaction: 5 },
  },
  {
    id: 'cog_shipbuilding',
    name: 'Clinker-Built Cogs',
    ageId: 'traditions',
    track: 'diplo',
    cost: 115,
    prerequisites: ['merchant_charters'],
    icon: 'ship',
    description: 'Sturdy single-masted hulls carry bulky wool, wine, and timber safely.',
    effects: { maritimePresence: 0.15, navalMaintenance: -0.1 },
  },
  {
    id: 'heraldic_envoys',
    name: 'Heraldic Envoys',
    ageId: 'traditions',
    track: 'diplo',
    cost: 130,
    prerequisites: ['merchant_charters'],
    icon: 'feather',
    description: 'Ceremonial heralds smooth courtly diplomacy and calm wary neighbors.',
    effects: { improveRelations: 0.2, antagonismDecay: 0.15 },
  },
  // Military
  {
    id: 'feudal_levy_muster',
    name: 'Structured Levy Muster',
    ageId: 'traditions',
    track: 'mil',
    cost: 100,
    prerequisites: [],
    icon: 'shield',
    description: 'Clear muster horns gather shire levies swiftly with better rations.',
    effects: { levySize: 0.12, armySupply: 0.15 },
  },
  {
    id: 'longbow_and_crossbow',
    name: 'Yeoman Archery & Crossbows',
    ageId: 'traditions',
    track: 'mil',
    cost: 120,
    prerequisites: ['feudal_levy_muster'],
    icon: 'target',
    description: 'Disciplined missile volleys shatter charging knights before contact.',
    effects: { infantryPower: 0.1, morale: 0.15 },
  },
  {
    id: 'heavy_barding',
    name: 'Plate Barding & Lances',
    ageId: 'traditions',
    track: 'mil',
    cost: 135,
    prerequisites: ['feudal_levy_muster'],
    icon: 'swords',
    description: 'Articulated steel armor turns noble gendarmes into living battering rams.',
    effects: { cavalryPower: 0.15, armyTradition: 0.3 },
  },

  // ==================== AGE OF RENAISSANCE (1437) ====================
  // Admin
  {
    id: 'bills_of_exchange',
    name: 'Bills of Exchange',
    ageId: 'renaissance',
    track: 'admin',
    cost: 155,
    prerequisites: ['double_entry_bookkeeping'],
    requiredInstitutionId: 'banking',
    icon: 'banknote',
    description: 'Paper credit transfers unlock grand Merchant Banks across trade hubs.',
    effects: { tradeEfficiency: 0.12, loanInterest: -0.015 },
    unlocksBuildingId: 'bank',
  },
  {
    id: 'civic_humanism',
    name: 'Civic Humanism',
    ageId: 'renaissance',
    track: 'admin',
    cost: 165,
    prerequisites: ['royal_bailiffs'],
    requiredInstitutionId: 'renaissance',
    icon: 'graduation-cap',
    description: 'Studios and academies cultivate articulate diplomats and literate burghers.',
    effects: { researchSpeed: 0.12, literacyGrowth: 0.2 },
  },
  // Diplo
  {
    id: 'permanent_embassies',
    name: 'Resident Embassies',
    ageId: 'renaissance',
    track: 'diplo',
    cost: 155,
    prerequisites: ['heraldic_envoys'],
    requiredInstitutionId: 'renaissance',
    icon: 'scroll-text',
    description: 'Permanent ambassadors in rival capitals keep treaties fresh and spies nimble.',
    effects: { diplomats: 1, spyNetworkSpeed: 0.25 },
  },
  {
    id: 'caravel_rigging',
    name: 'Lateen Caravels',
    ageId: 'renaissance',
    track: 'diplo',
    cost: 160,
    prerequisites: ['cog_shipbuilding'],
    icon: 'compass',
    description: 'Agile triangular sails tack neatly against headwinds across open seas.',
    effects: { maritimePresence: 0.2, tradeRange: 0.25 },
  },
  // Military
  {
    id: 'gunpowder_artillery',
    name: 'Bronze Siege Bombards',
    ageId: 'renaissance',
    track: 'mil',
    cost: 165,
    prerequisites: ['longbow_and_crossbow'],
    icon: 'flame',
    description: 'Cast bronze cannons crack medieval curtain walls and unlock Grand Arsenals.',
    effects: { siegeAbility: 0.2, artilleryPower: 0.15 },
    unlocksBuildingId: 'arsenal',
  },
  {
    id: 'trace_italienne',
    name: 'Trace Italienne Bastions',
    ageId: 'renaissance',
    track: 'mil',
    cost: 175,
    prerequisites: ['gunpowder_artillery'],
    requiredInstitutionId: 'renaissance',
    icon: 'castle',
    description: 'Low-slung star forts deflect cannonballs and unlock Star Bastions.',
    effects: { fortDefense: 0.2, garrisonSize: 0.2 },
    unlocksBuildingId: 'bastion',
  },
  {
    id: 'standing_ordinance',
    name: 'Standing Ordinance Companies',
    ageId: 'renaissance',
    track: 'mil',
    cost: 170,
    prerequisites: ['heavy_barding'],
    requiredInstitutionId: 'professional_armies',
    icon: 'flag',
    description: 'Year-round salaried soldiers drill in winter and fight like veterans.',
    effects: { discipline: 0.05, manpowerRecovery: 0.15 },
  },

  // ==================== AGE OF DISCOVERY (1537) ====================
  // Admin
  {
    id: 'movable_type',
    name: 'Movable Type Printing',
    ageId: 'discovery',
    track: 'admin',
    cost: 185,
    prerequisites: ['civic_humanism'],
    requiredInstitutionId: 'printing_press',
    icon: 'book-open',
    description: 'Cast metal type unlocks Printing Presses and surges realm-wide literacy.',
    effects: { researchSpeed: 0.15, literacyGrowth: 0.3 },
    unlocksBuildingId: 'printing_press',
  },
  {
    id: 'crown_chancery',
    name: 'Central Crown Chancery',
    ageId: 'discovery',
    track: 'admin',
    cost: 195,
    prerequisites: ['bills_of_exchange'],
    icon: 'landmark',
    description: 'Standardized royal seals unify provincial law and boost Crown Power.',
    effects: { crownPower: 8, controlTarget: 10 },
  },
  // Diplo
  {
    id: 'chartered_ventures',
    name: 'Chartered Trading Companies',
    ageId: 'discovery',
    track: 'diplo',
    cost: 190,
    prerequisites: ['caravel_rigging'],
    requiredInstitutionId: 'new_world',
    icon: 'globe',
    description: 'Joint-stock merchant fleets channel spices and silver into home markets.',
    effects: { tradeCapacity: 0.25, tradeEfficiency: 0.15 },
  },
  // Military
  {
    id: 'tercio_squares',
    name: 'Tercio Pike Squares',
    ageId: 'discovery',
    track: 'mil',
    cost: 195,
    prerequisites: ['standing_ordinance'],
    requiredInstitutionId: 'pike_and_shot',
    icon: 'swords',
    description: 'Bristling walls of pikes shelter arquebusiers in unbreakable formations.',
    effects: { infantryPower: 0.15, morale: 0.25 },
  },

  // ==================== AGE OF REFORMATION (1637) ====================
  // Admin
  {
    id: 'confessional_schools',
    name: 'Parish Grammar Schools',
    ageId: 'reformation',
    track: 'admin',
    cost: 210,
    prerequisites: ['movable_type'],
    icon: 'school',
    description: 'Village schoolhouses teach children to read primers and keep accounts.',
    effects: { literacyGrowth: 0.35, stabilityCost: -0.1 },
  },
  // Diplo
  {
    id: 'westphalian_diplomacy',
    name: 'Balance of Power Congresses',
    ageId: 'reformation',
    track: 'diplo',
    cost: 215,
    prerequisites: ['permanent_embassies', 'chartered_ventures'],
    requiredInstitutionId: 'global_trade',
    icon: 'handshake',
    description: 'Multilateral treaties curb coalitions and lower diplomatic friction.',
    effects: { antagonismDecay: 0.25, diplomats: 1 },
  },
  // Military
  {
    id: 'linear_volley_fire',
    name: 'Linear Volley Fire',
    ageId: 'reformation',
    track: 'mil',
    cost: 220,
    prerequisites: ['tercio_squares'],
    icon: 'flame',
    description: 'Counter-marching musketeers maintain rolling clouds of coordinated fire.',
    effects: { discipline: 0.06, infantryPower: 0.14 },
  },

  // ==================== AGE OF ABSOLUTISM (1737) ====================
  // Admin
  {
    id: 'intendant_bureaucracy',
    name: 'Royal Intendants',
    ageId: 'absolutism',
    track: 'admin',
    cost: 235,
    prerequisites: ['crown_chancery', 'confessional_schools'],
    requiredInstitutionId: 'manufactories',
    icon: 'crown',
    description: 'Salaried crown commissioners bypass feudal bottlenecks nationwide.',
    effects: { controlTarget: 15, proximityCost: -0.18, crownPower: 10 },
  },
  // Diplo
  {
    id: 'mercantile_navigation',
    name: 'Navigation Acts',
    ageId: 'absolutism',
    track: 'diplo',
    cost: 230,
    prerequisites: ['westphalian_diplomacy'],
    icon: 'anchor',
    description: 'Protected shipping lanes secure maritime presence and home tariffs.',
    effects: { maritimePresence: 0.25, tradeEfficiency: 0.16 },
  },
  // Military
  {
    id: 'field_artillery_corps',
    name: 'Mobile Field Artillery',
    ageId: 'absolutism',
    track: 'mil',
    cost: 240,
    prerequisites: ['linear_volley_fire'],
    icon: 'target',
    description: 'Light brass field pieces gallop alongside infantry to turn battle flanks.',
    effects: { artilleryPower: 0.25, siegeAbility: 0.2 },
  },

  // ==================== AGE OF REVOLUTIONS (1789) ====================
  // Admin
  {
    id: 'constitutional_code',
    name: 'Enlightened Civil Code',
    ageId: 'revolutions',
    track: 'admin',
    cost: 250,
    prerequisites: ['intendant_bureaucracy'],
    requiredInstitutionId: 'enlightenment',
    icon: 'scale',
    description: 'Uniform civil statutes abolish tangled tolls and uplift every estate.',
    effects: { taxEfficiency: 0.15, popSatisfaction: 8, researchSpeed: 0.15 },
  },
  // Diplo
  {
    id: 'concert_of_nations',
    name: 'Concert of Nations',
    ageId: 'revolutions',
    track: 'diplo',
    cost: 245,
    prerequisites: ['mercantile_navigation'],
    requiredInstitutionId: 'enlightenment',
    icon: 'globe',
    description: 'Grand summits reshape entire borders with sweeping diplomatic leverage.',
    effects: { warScoreCost: -0.15, improveRelations: 0.25 },
  },
  // Military
  {
    id: 'corps_system',
    name: 'Combined-Arms Corps',
    ageId: 'revolutions',
    track: 'mil',
    cost: 255,
    prerequisites: ['field_artillery_corps'],
    requiredInstitutionId: 'enlightenment',
    icon: 'flag',
    description: 'Self-contained marching corps converge rapidly on decisive battlefields.',
    effects: { morale: 0.35, movementSpeed: 0.2, discipline: 0.06 },
  },
];

export const ADVANCES: Record<string, AdvanceDef> = Object.fromEntries(
  ADVANCES_LIST.map((a) => [a.id, a])
);
