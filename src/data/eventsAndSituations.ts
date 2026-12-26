// ============================================================================
// Europa Universalis V (1337–1837) — Situations, Privileges, Laws, IOs & Events
// ============================================================================

import type {
  EstatePrivilegeDef,
  EventDef,
  InternationalOrganization,
  LawCategoryDef,
  SituationId,
  SituationState,
} from '../shared/types';

// ----------------------------------------------------------------------------
// 20 Estate Privileges across Nobles, Clergy, Burghers & Commoners
// ----------------------------------------------------------------------------
export const ESTATE_PRIVILEGES_LIST: EstatePrivilegeDef[] = [
  // Nobles (5)
  {
    id: 'priv_noble_levy_rights',
    estateId: 'nobles',
    name: 'Feudal Banneret Rights',
    description: 'Barons muster armored retainers swiftly in exchange for rural autonomy.',
    powerDelta: 8,
    satisfactionDelta: 10,
    crownPowerDelta: -5,
    societalDrift: { aristocracy_plutocracy: -15 },
    modifiers: { levySize: 0.12, cavalryPower: 0.08 },
  },
  {
    id: 'priv_noble_counsel',
    estateId: 'nobles',
    name: 'Primacy of the Peers',
    description: 'High-born lords advise the Crown on alliances, heraldry, and prestige.',
    powerDelta: 7,
    satisfactionDelta: 8,
    crownPowerDelta: -4,
    societalDrift: { aristocracy_plutocracy: -12, centralization_decentralization: 8 },
    modifiers: { prestigeGain: 0.4, improveRelations: 0.1 },
  },
  {
    id: 'priv_noble_tax_exemption',
    estateId: 'nobles',
    name: 'Manorial Tax Exemption',
    description: 'Exempts ancestral baronies from hearth taxes, soothing proud aristocrats.',
    powerDelta: 10,
    satisfactionDelta: 15,
    crownPowerDelta: -6,
    societalDrift: { serfdom_free_subjects: -15 },
    modifiers: { taxEfficiency: -0.06, armyTradition: 0.25 },
  },
  {
    id: 'priv_noble_officer_corps',
    estateId: 'nobles',
    name: 'Chivalric Officer Commissions',
    description: 'Reserves cavalry and siege commands for seasoned knightly houses.',
    powerDelta: 6,
    satisfactionDelta: 8,
    crownPowerDelta: -3,
    societalDrift: { quality_quantity: -15 },
    modifiers: { discipline: 0.03, morale: 0.1 },
  },
  {
    id: 'priv_noble_fort_custody',
    estateId: 'nobles',
    name: 'Marcher Castellan Charter',
    description: 'Frontier lords maintain border keeps out of their own estates.',
    powerDelta: 6,
    satisfactionDelta: 7,
    crownPowerDelta: -3,
    societalDrift: { offensive_defensive: 15 },
    modifiers: { fortDefense: 0.15, fortMaintenance: -0.15 },
  },

  // Clergy (5)
  {
    id: 'priv_clergy_monastic_schools',
    estateId: 'clergy',
    name: 'Monastic Scriptoria & Schools',
    description: 'Abbeys run charming village classrooms and illuminate scholarly codices.',
    powerDelta: 6,
    satisfactionDelta: 9,
    crownPowerDelta: -3,
    societalDrift: { traditionalist_innovative: 8 },
    modifiers: { literacyGrowth: 0.2, researchSpeed: 0.06 },
  },
  {
    id: 'priv_clergy_sanctuary',
    estateId: 'clergy',
    name: 'Right of Sanctuary',
    description: 'Cathedral precincts offer charity and refuge, soothing restless townsfolk.',
    powerDelta: 7,
    satisfactionDelta: 10,
    crownPowerDelta: -4,
    societalDrift: { spiritualist_humanist: -15 },
    modifiers: { stabilityCost: -0.12, popSatisfaction: 4 },
  },
  {
    id: 'priv_clergy_tithe_share',
    estateId: 'clergy',
    name: 'Crown-Church Tithe Concordat',
    description: 'Splits parish tithes cleanly between royal almoners and bishops.',
    powerDelta: 5,
    satisfactionDelta: 8,
    crownPowerDelta: -2,
    societalDrift: { spiritualist_humanist: -10 },
    modifiers: { taxEfficiency: 0.05, legitimacyGain: 0.2 },
  },
  {
    id: 'priv_clergy_hospital_order',
    estateId: 'clergy',
    name: 'Hospitaller Infirmaries',
    description: 'Herbalist friars tend sick travelers and blunt waves of contagion.',
    powerDelta: 5,
    satisfactionDelta: 8,
    crownPowerDelta: -2,
    societalDrift: { individualism_communalism: 12 },
    modifiers: { diseaseResistance: 0.12, popGrowth: 0.08 },
  },
  {
    id: 'priv_clergy_inquisitorial_zeal',
    estateId: 'clergy',
    name: 'Preachers of the Realm',
    description: 'Traveling friars rally moral fervor and accelerate missionary efforts.',
    powerDelta: 8,
    satisfactionDelta: 12,
    crownPowerDelta: -4,
    societalDrift: { spiritualist_humanist: -25 },
    modifiers: { morale: 0.08, conversionSpeed: 0.25 },
  },

  // Burghers (5)
  {
    id: 'priv_burgher_free_fairs',
    estateId: 'burghers',
    name: 'Royal Market Fairs',
    description: 'Seasonal bunting-draped fairs draw merchants from distant markets.',
    powerDelta: 7,
    satisfactionDelta: 10,
    crownPowerDelta: -3,
    societalDrift: { mercantilism_free_trade: 15, aristocracy_plutocracy: 10 },
    modifiers: { tradeCapacity: 0.15, tradeEfficiency: 0.08 },
  },
  {
    id: 'priv_burgher_guild_autonomy',
    estateId: 'burghers',
    name: 'Craft Guild Charters',
    description: 'Master weavers and smiths police quality, lifting workshop output.',
    powerDelta: 8,
    satisfactionDelta: 10,
    crownPowerDelta: -4,
    societalDrift: { capital_economy_traditional_economy: -18 },
    modifiers: { goodsProduced: 0.1, prosperityGrowth: 0.15 },
  },
  {
    id: 'priv_burgher_merchant_fleet',
    estateId: 'burghers',
    name: 'Privateer & Cog Subsidies',
    description: 'Port burghers co-fund merchant cogs and coastal maritime patrols.',
    powerDelta: 6,
    satisfactionDelta: 8,
    crownPowerDelta: -3,
    societalDrift: { land_naval: 20 },
    modifiers: { maritimePresence: 0.18, navalMaintenance: -0.1 },
  },
  {
    id: 'priv_burgher_indebted_credit',
    estateId: 'burghers',
    name: 'Burgher Florin Credit',
    description: 'Banking syndicates grant gentle interest rates on emergency royal loans.',
    powerDelta: 7,
    satisfactionDelta: 9,
    crownPowerDelta: -3,
    societalDrift: { capital_economy_traditional_economy: -15 },
    modifiers: { loanInterest: -0.015, inflationReduction: 0.04 },
  },
  {
    id: 'priv_burgher_free_cities',
    estateId: 'burghers',
    name: 'Chartered Free Towns',
    description: 'Self-governing town councils attract craftsmen and boost urban literacy.',
    powerDelta: 9,
    satisfactionDelta: 12,
    crownPowerDelta: -5,
    societalDrift: { serfdom_free_subjects: 18, aristocracy_plutocracy: 15 },
    modifiers: { literacyGrowth: 0.2, tradeEfficiency: 0.1 },
  },

  // Commoners (5)
  {
    id: 'priv_commoner_commons_grazing',
    estateId: 'commoners',
    name: 'Protected Village Commons',
    description: 'Guarantees shared meadows and firewood, boosting harvests and morale.',
    powerDelta: 6,
    satisfactionDelta: 12,
    crownPowerDelta: -3,
    societalDrift: { serfdom_free_subjects: 15, individualism_communalism: 12 },
    modifiers: { foodOutput: 0.12, popSatisfaction: 6 },
  },
  {
    id: 'priv_commoner_yeoman_militia',
    estateId: 'commoners',
    name: 'Shire Yeoman Archery',
    description: 'Free farmers practice longbow and pike drills every Sunday afternoon.',
    powerDelta: 7,
    satisfactionDelta: 10,
    crownPowerDelta: -3,
    societalDrift: { quality_quantity: 15, serfdom_free_subjects: 10 },
    modifiers: { levySize: 0.15, infantryPower: 0.06 },
  },
  {
    id: 'priv_commoner_grain_dole',
    estateId: 'commoners',
    name: 'Winter Granary Reserve',
    description: 'Opens royal silos during frosts, preventing famine and speeding recovery.',
    powerDelta: 5,
    satisfactionDelta: 11,
    crownPowerDelta: -2,
    societalDrift: { capital_economy_traditional_economy: 12 },
    modifiers: { popGrowth: 0.14, foodCapacity: 0.2 },
  },
  {
    id: 'priv_commoner_corvee_roads',
    estateId: 'commoners',
    name: 'Parish Road Maintenance',
    description: 'Villagers mend bridges and cartways each spring, helping proximity.',
    powerDelta: 5,
    satisfactionDelta: -4,
    crownPowerDelta: 2,
    societalDrift: { centralization_decentralization: -10 },
    modifiers: { proximityCost: -0.1, buildCost: -0.08 },
  },
  {
    id: 'priv_commoner_free_movement',
    estateId: 'commoners',
    name: 'Freedom of Migration',
    description: 'Lets ambitious peasants move to bustling market towns and workshops.',
    powerDelta: 8,
    satisfactionDelta: 12,
    crownPowerDelta: -4,
    societalDrift: { serfdom_free_subjects: 25, traditionalist_innovative: 10 },
    modifiers: { popPromotion: 0.25, literacyGrowth: 0.12 },
  },
];

export const ESTATE_PRIVILEGES: Record<string, EstatePrivilegeDef> = Object.fromEntries(
  ESTATE_PRIVILEGES_LIST.map((p) => [p.id, p])
);

// ----------------------------------------------------------------------------
// 8 EU5 Law Categories × 3–4 Options (28 Options Total)
// ----------------------------------------------------------------------------
export const LAW_CATEGORIES: LawCategoryDef[] = [
  {
    id: 'law_succession',
    name: 'Succession Law',
    description: 'Determines how the Crown passes from ruler to heir.',
    options: [
      {
        id: 'law_succ_primogeniture',
        name: 'Primogeniture',
        description: 'The eldest heir inherits the realm intact, keeping stability steady.',
        crownPowerDelta: 4,
        societalDrift: { centralization_decentralization: -10 },
        modifiers: { legitimacyGain: 0.25, stabilityCost: -0.05 },
      },
      {
        id: 'law_succ_elective',
        name: 'Elective Monarchy',
        description: 'Great estates vote for the monarch, delighting nobles and burghers.',
        crownPowerDelta: -6,
        estateSatisfaction: { nobles: 10, burghers: 6 },
        societalDrift: { centralization_decentralization: 18 },
        modifiers: { improveRelations: 0.15, prestigeGain: 0.25 },
      },
      {
        id: 'law_succ_republican',
        name: 'Civic Council Charter',
        description: 'Rotating doges or syndics govern with sharp administrative focus.',
        crownPowerDelta: 2,
        estateSatisfaction: { burghers: 12, nobles: -6 },
        societalDrift: { aristocracy_plutocracy: 25 },
        modifiers: { tradeEfficiency: 0.12, researchSpeed: 0.08 },
      },
    ],
  },
  {
    id: 'law_taxation',
    name: 'Taxation Statute',
    description: 'Sets how royal collectors assess estates, hearths, and commerce.',
    options: [
      {
        id: 'law_tax_feudal_dues',
        name: 'Customary Feudal Dues',
        description: 'Traditional hearth and scutage taxes respected across the shires.',
        estateSatisfaction: { nobles: 5, commoners: 4 },
        societalDrift: { capital_economy_traditional_economy: 12 },
        modifiers: { taxEfficiency: 0.04, stabilityCost: -0.05 },
      },
      {
        id: 'law_tax_crown_census',
        name: 'Universal Hearth Census',
        description: 'Royal clerks audit every chimney for strong direct revenues.',
        crownPowerDelta: 8,
        estateSatisfaction: { nobles: -8, commoners: -6 },
        societalDrift: { centralization_decentralization: -20 },
        modifiers: { taxEfficiency: 0.16, controlTarget: 6 },
      },
      {
        id: 'law_tax_customs_excise',
        name: 'Commercial Customs & Excises',
        description: 'Shifts taxation toward bustling ports, guilds, and trade routes.',
        estateSatisfaction: { burghers: -5, commoners: 6 },
        societalDrift: { capital_economy_traditional_economy: -18, mercantilism_free_trade: -10 },
        modifiers: { tradeEfficiency: 0.14, taxEfficiency: 0.08 },
      },
    ],
  },
  {
    id: 'law_military',
    name: 'Military Recruitment',
    description: 'Defines the balance between feudal levies, standing regulars, and horsemen.',
    options: [
      {
        id: 'law_mil_feudal_levies',
        name: 'Feudal Banner Levies',
        description: 'Call upon noble knights and shire levies when war horns blow.',
        estateSatisfaction: { nobles: 8 },
        societalDrift: { aristocracy_plutocracy: -12 },
        modifiers: { levySize: 0.15, armyMaintenance: -0.1 },
      },
      {
        id: 'law_mil_standing_guard',
        name: 'Standing Royal Guard',
        description: 'Salaried professional regiments drilled year-round under Crown command.',
        crownPowerDelta: 6,
        estateSatisfaction: { nobles: -5 },
        societalDrift: { quality_quantity: -22, centralization_decentralization: -12 },
        modifiers: { discipline: 0.05, morale: 0.15, armyMaintenance: 0.1 },
      },
      {
        id: 'law_mil_mercenary_condotta',
        name: 'Condottieri Contracts',
        description: 'Hire flashy mercenary companies to spare home peasants from war.',
        estateSatisfaction: { commoners: 8, burghers: 4 },
        societalDrift: { capital_economy_traditional_economy: -15 },
        modifiers: { manpowerRecovery: 0.18, siegeAbility: 0.1 },
      },
      {
        id: 'law_mil_steppe_horde',
        name: 'Steppe Tumens',
        description: 'Every mounted clan rides swiftly beneath the horse-tail standards.',
        estateSatisfaction: { nobles: 6 },
        societalDrift: { offensive_defensive: -25, land_naval: -20 },
        modifiers: { cavalryPower: 0.2, movementSpeed: 0.15, levySize: 0.12 },
      },
    ],
  },
  {
    id: 'law_trade',
    name: 'Commercial Policy',
    description: 'Regulates guilds, staple ports, and merchant access.',
    options: [
      {
        id: 'law_trade_guild_tolls',
        name: 'Staple Ports & Guild Tolls',
        description: 'Channels domestic goods through favored home market centers.',
        societalDrift: { mercantilism_free_trade: -20 },
        modifiers: { taxEfficiency: 0.06, marketPower: 0.15 },
      },
      {
        id: 'law_trade_free_charters',
        name: 'Open Merchant Charters',
        description: 'Welcomes foreign cogs and lowers tolls to maximize trade profit.',
        estateSatisfaction: { burghers: 10 },
        societalDrift: { mercantilism_free_trade: 25 },
        modifiers: { tradeCapacity: 0.2, tradeEfficiency: 0.12 },
      },
      {
        id: 'law_trade_crown_monopoly',
        name: 'Royal Salt & Silk Monopoly',
        description: 'Crown stewards directly market high-value luxury staples.',
        crownPowerDelta: 6,
        estateSatisfaction: { burghers: -8 },
        societalDrift: { centralization_decentralization: -15, mercantilism_free_trade: -15 },
        modifiers: { taxEfficiency: 0.1, goodsProduced: 0.08 },
      },
    ],
  },
  {
    id: 'law_religion',
    name: 'Confessional Policy',
    description: 'Balances spiritual uniformity against gentle humanist coexistence.',
    options: [
      {
        id: 'law_rel_traditional_faith',
        name: 'Pious State Orthodoxy',
        description: 'Upholds ancestral shrines, bishops, and devout parish unity.',
        estateSatisfaction: { clergy: 8 },
        societalDrift: { spiritualist_humanist: -15 },
        modifiers: { stabilityCost: -0.08, conversionSpeed: 0.15 },
      },
      {
        id: 'law_rel_royal_supremacy',
        name: 'Crown Supremacy over Prelates',
        description: 'Asserts royal appointment over bishops and abbey lands.',
        crownPowerDelta: 8,
        estateSatisfaction: { clergy: -10 },
        societalDrift: { centralization_decentralization: -15 },
        modifiers: { taxEfficiency: 0.1, researchSpeed: 0.06 },
      },
      {
        id: 'law_rel_statute_tolerance',
        name: 'Edict of Gentle Tolerance',
        description: 'Protects minority merchants and scholars across diverse provinces.',
        estateSatisfaction: { clergy: -8, burghers: 8, commoners: 6 },
        societalDrift: { spiritualist_humanist: 30, traditionalist_innovative: 12 },
        modifiers: { popSatisfaction: 8, literacyGrowth: 0.15 },
      },
    ],
  },
  {
    id: 'law_serfdom',
    name: 'Peasantry & Labor',
    description: 'Shapes whether rural folk remain tied to manors or thrive as free subjects.',
    options: [
      {
        id: 'law_serf_manorial_custom',
        name: 'Manorial Custom',
        description: 'Balanced medieval tenancy with seasonal harvests and village courts.',
        societalDrift: { serfdom_free_subjects: -5 },
        modifiers: { foodOutput: 0.08 },
      },
      {
        id: 'law_serf_strict_bondage',
        name: 'Strict Serfdom',
        description: 'Binds labor tightly to noble estates, maximizing raw RGO grain output.',
        estateSatisfaction: { nobles: 12, commoners: -12 },
        societalDrift: { serfdom_free_subjects: -35 },
        modifiers: { foodOutput: 0.18, rgoOutput: 0.12, levySize: 0.1 },
      },
      {
        id: 'law_serf_free_yeomanry',
        name: 'Free Subject Charter',
        description: 'Frees peasants to open workshops, study, and build prosperity.',
        estateSatisfaction: { commoners: 14, nobles: -10 },
        societalDrift: { serfdom_free_subjects: 35, traditionalist_innovative: 12 },
        modifiers: { popPromotion: 0.25, literacyGrowth: 0.2, prosperityGrowth: 0.2 },
      },
    ],
  },
  {
    id: 'law_administration',
    name: 'Provincial Governance',
    description: 'Governs how Control and Proximity radiate outward from your capital.',
    options: [
      {
        id: 'law_adm_royal_itinerant',
        name: 'Itinerant Royal Court',
        description: 'The monarch tours castles by carriage, keeping vassals warm and loyal.',
        estateSatisfaction: { nobles: 6 },
        societalDrift: { centralization_decentralization: 10 },
        modifiers: { stabilityCost: -0.06, prestigeGain: 0.2 },
      },
      {
        id: 'law_adm_salaried_bailiffs',
        name: 'Salaried Crown Bailiffs',
        description: 'Trained officials project strong Control along cobbled highways.',
        crownPowerDelta: 7,
        estateSatisfaction: { nobles: -6 },
        societalDrift: { centralization_decentralization: -22 },
        modifiers: { controlTarget: 10, proximityCost: -0.14 },
      },
      {
        id: 'law_adm_provincial_diets',
        name: 'Provincial Estates Diets',
        description: 'Local assemblies handle town roads and granaries with happy autonomy.',
        crownPowerDelta: -5,
        estateSatisfaction: { burghers: 8, commoners: 6, nobles: 6 },
        societalDrift: { centralization_decentralization: 22 },
        modifiers: { popSatisfaction: 6, buildCost: -0.1 },
      },
    ],
  },
  {
    id: 'law_navy',
    name: 'Maritime Ordinance',
    description: 'Directs coastal shipbuilding, harbor guards, and sea lane patrols.',
    options: [
      {
        id: 'law_nav_merchant_press',
        name: 'Requisitioned Merchant Cogs',
        description: 'Calls coastal fishing and cargo boats into service when needed.',
        societalDrift: { land_naval: -10 },
        modifiers: { navalMaintenance: -0.15 },
      },
      {
        id: 'law_nav_admiralty',
        name: 'Permanent Royal Admiralty',
        description: 'Dedicated dockyards and patrolling squadrons project maritime Control.',
        societalDrift: { land_naval: 25 },
        modifiers: { maritimePresence: 0.25, navalPower: 0.15 },
      },
      {
        id: 'law_nav_privateer_letters',
        name: 'Letters of Marque',
        description: 'Daring corsairs protect trade arcs and raid rival convoys.',
        societalDrift: { land_naval: 15, belligerent_conciliatory: -12 },
        modifiers: { tradeEfficiency: 0.08, navalPower: 0.1 },
      },
    ],
  },
];

// ----------------------------------------------------------------------------
// 6 Major EU5 Situations (1337–1837)
// ----------------------------------------------------------------------------
export function createInitialSituations(): Record<SituationId, SituationState> {
  return {
    hundred_years_war: {
      id: 'hundred_years_war',
      name: 'The Hundred Years’ War',
      description:
        'Edward III of England presses his ancestral claim to the fleur-de-lis throne while Philip VI of France rallies vassal knights to reclaim Aquitaine and Calais.',
      active: true,
      resolved: false,
      startYear: 1337,
      intensity: 68,
      affectedLocationIds: ['paris', 'london', 'bordeaux', 'calais', 'bruges', 'rouen'],
      keyCountryIds: ['france', 'england', 'aquitaine', 'flanders', 'burgundy', 'scotland'],
      scoreByCountry: { france: 220, england: 50 },
      availableActions: [
        {
          id: 'hyw_rally_chivalry',
          label: 'Rally the Royal Banners',
          description: 'Sound the war horns across the shires to swell manpower and morale.',
          costDucats: 55,
          effectSummary: '+1,200 Manpower, +8% Morale & +10% Siege Ability for 5 years',
        },
        {
          id: 'hyw_peace_council',
          label: 'Summon Truce Envoys',
          description: 'Dispatch heraldic peacemakers to cool the dynastic rivalry.',
          costDucats: 45,
          effectSummary: '-25 Situation Intensity, +10 Prestige',
        },
      ],
      log: ['1337: Tensions boil over English Aquitaine, Flemish wool, and the Valois succession!'],
    },
    black_death: {
      id: 'black_death',
      name: 'The Black Death',
      description:
        'Whispered rumors from eastern caravan trails warn of a terrible pestilence advancing toward Black Sea and Mediterranean ports around 1346.',
      active: false,
      resolved: false,
      startYear: 1346,
      intensity: 0,
      affectedLocationIds: [],
      keyCountryIds: ['genoa', 'byzantium', 'venice', 'mamluks', 'france', 'england'],
      deathsTotal: 0,
      availableActions: [
        {
          id: 'bd_quarantine',
          label: 'Enact Royal Quarantine',
          description: 'Toggle strict town cordons to cut plague spread and mortality by 35%+.',
          costDucats: 50,
          stabilityCost: 4,
          effectSummary: 'Toggles Quarantine (-35% plague lethality & -12 local plague)',
        },
        {
          id: 'bd_close_ports',
          label: 'Close Coastal Ports',
          description: 'Halt incoming merchant vessels to shield harbor towns from contagion.',
          costDucats: 40,
          effectSummary: '-20 Plague in coastal tiles (-15% Trade Efficiency for 3 years)',
        },
        {
          id: 'bd_fund_hospitals',
          label: 'Fund Lazaretto Hospitals',
          description: 'Hire apothecaries and build airy infirmaries to save lives and build immunity.',
          costDucats: 85,
          effectSummary: '-15 Plague & +12 Immunity in all owned locations',
        },
        {
          id: 'bd_penitent_prayers',
          label: 'Sanction Penitent Processions',
          description: 'Let bells toll and clergy lead comforting prayers across anxious parishes.',
          costDucats: 25,
          effectSummary: '+10 Stability, +12 Clergy Satisfaction',
        },
      ],
      log: ['1337: Distant trade ships sail calmly, unaware of the shadow gathering on the Silk Road.'],
    },
    rise_of_turks: {
      id: 'rise_of_turks',
      name: 'Rise of the Turks',
      description:
        'Ambitious Anatolian beyliks led by Orhan Osmanoglu press against the shrinking walls of Byzantium across the Sea of Marmara.',
      active: true,
      resolved: false,
      startYear: 1337,
      intensity: 58,
      affectedLocationIds: ['constantinople', 'bursa', 'nicomedia', 'edirne', 'gallipoli'],
      keyCountryIds: ['ottomans', 'byzantium', 'karaman', 'serbia', 'bulgaria', 'venice'],
      scoreByCountry: { ottomans: 60, byzantium: 60 },
      availableActions: [
        {
          id: 'turks_gazi_call',
          label: 'Proclaim Frontier Crusade / Gazi',
          description: 'Call eager frontier warriors to banners across the straits.',
          costDucats: 50,
          effectSummary: '+1,200 Manpower, +8% Morale & +10% Siege Ability for 5 years',
        },
      ],
      log: ['1337: Orhan Gazi gazes across the Marmara toward the golden domes of Konstantinopolis.'],
    },
    western_schism: {
      id: 'western_schism',
      name: 'The Western Schism',
      description:
        'Rival claimants in Avignon and Rome threaten to split Catholic Christendom until an Ecumenical Council heals the rift.',
      active: false,
      resolved: false,
      startYear: 1378,
      intensity: 0,
      affectedLocationIds: ['rome', 'avignon'],
      keyCountryIds: ['papal_states', 'france', 'bavaria', 'england', 'naples'],
      availableActions: [
        {
          id: 'schism_call_council',
          label: 'Call Ecumenical Council',
          description: 'Convene bishops and scholars to reconcile Rome and Avignon.',
          costDucats: 65,
          effectSummary: '-25 Schism Intensity, +10 Prestige (resolves when intensity <= 10)',
        },
      ],
      log: ['1337: Pope Benedict XII builds the grand Palais des Papes in Avignon.'],
    },
    italian_wars: {
      id: 'italian_wars',
      name: 'The Italian Wars',
      description:
        'The dazzling wealth of Renaissance Italy tempts great monarchies across the Alps into a glittering clash of condottieri and cannons.',
      active: false,
      resolved: false,
      startYear: 1494,
      intensity: 0,
      affectedLocationIds: ['milan', 'venice', 'florence', 'rome', 'naples'],
      keyCountryIds: ['france', 'austria', 'aragon', 'venice', 'milan', 'papal_states', 'naples'],
      availableActions: [
        {
          id: 'italian_condotta',
          label: 'Hire Renaissance Condottieri',
          description: 'Contract famous artillery masters and pike companies.',
          costDucats: 75,
          effectSummary: '+1,200 Manpower, +8% Morale & +10% Siege Ability for 5 years',
        },
        {
          id: 'italian_league_reconcile',
          label: 'Propose Italian League',
          description: 'Negotiate a balanced pact among Italian signorias.',
          costDucats: 60,
          effectSummary: '-25 Situation Intensity, +10 Prestige',
        },
      ],
      log: ['1337: Italian republics compete fiercely in glass, silk, and banking.'],
    },
    reformation: {
      id: 'reformation',
      name: 'The Protestant Reformation',
      description:
        'Printed pamphlets challenge old church indulgences, sparking passionate theological debates and confessional realignments across Europe.',
      active: false,
      resolved: false,
      startYear: 1517,
      intensity: 0,
      affectedLocationIds: ['wittenberg', 'zurich', 'frankfurt'],
      keyCountryIds: ['saxony', 'brandenburg', 'bavaria', 'austria', 'papal_states', 'sweden', 'england'],
      availableActions: [
        {
          id: 'ref_embrace_protestant',
          label: 'Embrace the Reformation',
          description: 'Adopt the Protestant confession and open vernacular parish schools.',
          costDucats: 35,
          stabilityCost: 6,
          effectSummary: 'Converts state religion to Protestant, +8 Prestige',
        },
        {
          id: 'ref_council_trent',
          label: 'Convene Reform Council',
          description: 'Renew Catholic parishes and seek peaceful confessional compromise.',
          costDucats: 60,
          effectSummary: '-25 Situation Intensity, +10 Prestige',
        },
      ],
      log: ['1337: Monastic scriptoria copy Latin manuscripts in peaceful candlelight.'],
    },
  };
}

// ----------------------------------------------------------------------------
// 4 Starting International Organizations (HRE, Catholic Church, Hansa, Nordic PU)
// ----------------------------------------------------------------------------
export function createInitialIOs(): Record<string, InternationalOrganization> {
  return {
    io_hre: {
      id: 'io_hre',
      type: 'hre',
      name: 'Holy Roman Empire',
      description:
        'A sprawling patchwork of dukes, prince-bishops, and free cities united under the Imperial Crown and Seven Electors.',
      leaderId: 'bavaria',
      memberIds: [
        'bavaria',
        'bohemia',
        'austria',
        'brandenburg',
        'saxony',
        'cologne',
        'palatinate',
        'switzerland',
        'hanseatic_league',
        'brabant',
        'holland',
        'milan',
        'genoa',
        'florence',
      ],
      electorIds: ['bohemia', 'brandenburg', 'saxony', 'cologne', 'palatinate', 'austria', 'bavaria'],
      electorVotes: {
        bohemia: 'bohemia',
        brandenburg: 'bavaria',
        saxony: 'bavaria',
        cologne: 'bohemia',
        palatinate: 'bavaria',
        austria: 'austria',
        bavaria: 'bavaria',
      },
      authority: 34,
      reforms: [
        {
          id: 'hre_ref_diet',
          name: 'Call for Reichsreform',
          cost: 50,
          description: 'Creates a permanent Imperial Diet (-5% build cost, +5% tax for members).',
          enacted: false,
        },
        {
          id: 'hre_ref_court',
          name: 'Imperial Chamber Court',
          cost: 50,
          description: 'Curbs internal feuds and raises Imperial Control across member realms.',
          enacted: false,
        },
        {
          id: 'hre_ref_penny',
          name: 'Common Penny Tax',
          cost: 50,
          description: 'Direct Imperial treasury levy funding joint defense of the realm.',
          enacted: false,
        },
        {
          id: 'hre_ref_landfriede',
          name: 'Ewiger Landfriede',
          cost: 50,
          description: 'Proclaims eternal internal peace and strengthens Imperial legitimacy.',
          enacted: false,
        },
        {
          id: 'hre_ref_erbkaisertum',
          name: 'Proclaim Erbkaisertum',
          cost: 65,
          description: 'Makes the Imperial throne hereditary for the reigning dynasty.',
          enacted: false,
        },
      ],
      treasury: 120,
    },
    io_catholic_church: {
      id: 'io_catholic_church',
      type: 'catholic_church',
      name: 'The Catholic Church',
      description:
        'The universal Latin Church led by the Pope, coordinating tithes, universities, blessings, and Christendom’s spiritual life.',
      leaderId: 'papal_states',
      memberIds: [
        'papal_states',
        'france',
        'england',
        'aquitaine',
        'flanders',
        'brittany',
        'burgundy',
        'scotland',
        'ireland',
        'brabant',
        'holland',
        'castile',
        'aragon',
        'portugal',
        'navarre',
        'bavaria',
        'bohemia',
        'austria',
        'hanseatic_league',
        'brandenburg',
        'saxony',
        'cologne',
        'palatinate',
        'switzerland',
        'venice',
        'genoa',
        'milan',
        'florence',
        'naples',
        'sicily',
        'denmark',
        'sweden',
        'norway',
        'poland',
        'teutonic_order',
        'hungary',
      ],
      authority: 62,
      reforms: [
        {
          id: 'pap_ref_curia_treasury',
          name: 'Avignon Curia Treasury',
          cost: 40,
          description: 'Streamlines Church finances for charitable hospitals and cathedrals.',
          enacted: true,
        },
        {
          id: 'pap_ref_universities',
          name: 'Papal University Bulls',
          cost: 45,
          description: 'Charters new cathedral schools and lifts literacy across Catholic Europe.',
          enacted: false,
        },
        {
          id: 'pap_ref_truce_of_god',
          name: 'Truce of God',
          cost: 55,
          description: 'Cools antagonisms and encourages peaceful diplomacy between Christian kings.',
          enacted: false,
        },
      ],
      treasury: 240,
    },
    io_hanseatic_league: {
      id: 'io_hanseatic_league',
      type: 'trade_league',
      name: 'Hanseatic Kontor League',
      description:
        'A cozy alliance of northern trading towns sharing cogs, herring fleets, and Kontor warehouses from Bruges to Novgorod.',
      leaderId: 'hanseatic_league',
      memberIds: ['hanseatic_league', 'holland', 'brabant', 'teutonic_order', 'novgorod', 'norway'],
      authority: 54,
      reforms: [
        {
          id: 'hansa_ref_kontor',
          name: 'Shared Kontor Warehouses',
          cost: 35,
          description: 'Boosts Trade Capacity for all League members in Lübeck and Novgorod.',
          enacted: true,
        },
        {
          id: 'hansa_ref_convoy',
          name: 'Armed Cog Convoys',
          cost: 45,
          description: 'Protects Baltic trade arcs and expands shared Maritime Presence.',
          enacted: false,
        },
        {
          id: 'hansa_ref_coinage',
          name: 'Wendish Coinage Union',
          cost: 55,
          description: 'Harmonizes silver marks across northern market fairs.',
          enacted: false,
        },
      ],
      treasury: 160,
    },
    io_nordic_union: {
      id: 'io_nordic_union',
      type: 'personal_union',
      name: 'Union of Sweden & Norway',
      description:
        'Two Nordic crowns united beneath King Magnus IV Eriksson, guarding the fjords and Baltic iron routes together.',
      leaderId: 'sweden',
      memberIds: ['sweden', 'norway'],
      authority: 48,
      reforms: [
        {
          id: 'pu_ref_joint_fleet',
          name: 'Combined Nordic Fleet',
          cost: 40,
          description: 'Coordinates timber shipwrights across Oslo and Stockholm.',
          enacted: false,
        },
        {
          id: 'pu_ref_shared_diet',
          name: 'Joint Riksdag',
          cost: 55,
          description: 'Deepens administrative cooperation between both crowns.',
          enacted: false,
        },
      ],
    },
  };
}

// ----------------------------------------------------------------------------
// 48 Charming Storybook Historical & Dynamic Flavor Events
// ----------------------------------------------------------------------------
export const EVENTS_LIST: EventDef[] = [
  // ==================== HISTORICAL NATION EVENTS (20) ====================
  {
    id: 'evt_hyw_wool_embargo',
    title: 'The Flemish Wool Embargo',
    description:
      'English wool barges sit bobbing impatiently in London’s harbor while Ghent’s weavers fret over empty looms! King Edward’s advisors whisper that squeezing Flanders could pry them away from Paris.',
    category: 'historical',
    minYear: 1337,
    maxYear: 1365,
    countryIds: ['england', 'france', 'flanders'],
    situationId: 'hundred_years_war',
    weight: 18,
    oncePerGame: true,
    icon: 'cloud',
    choices: [
      {
        id: 'enforce_embargo',
        label: 'Tighten the Wool Staple',
        tooltip: 'Flex trade leverage over the Channel looms.',
        effects: {
          treasury: 45,
          prestige: 6,
          societalShift: { mercantilism_free_trade: -10 },
          estateSatisfaction: { burghers: -6, nobles: 6 },
          summary: '+45 Ducats, +6 Prestige, shifts toward Mercantilism',
        },
      },
      {
        id: 'keep_looms_spinning',
        label: 'Keep the Cozy Looms Spinning',
        tooltip: 'Grant safe-conduct charters so merchants profit happily.',
        effects: {
          treasury: 20,
          estateSatisfaction: { burghers: 12 },
          societalShift: { mercantilism_free_trade: 12 },
          summary: '+20 Ducats, +12 Burgher Satisfaction, shifts toward Free Trade',
        },
      },
    ],
  },
  {
    id: 'evt_eng_longbow_butts',
    title: 'Sunday Archery at the Village Butts',
    description:
      'A royal herald nails cheerful parchment decrees to every oak tree: put down the dice and practice the yew longbow! Straw targets sprout beside every parish green.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1420,
    countryIds: ['england'],
    weight: 16,
    oncePerGame: true,
    icon: 'target',
    choices: [
      {
        id: 'fund_yew_bows',
        label: 'Supply Fine Yew Bows to Every Shire',
        tooltip: 'Empower yeoman archers across England.',
        effects: {
          treasury: -35,
          manpower: 1200,
          societalShift: { quality_quantity: -10, serfdom_free_subjects: 8 },
          modifier: {
            id: 'mod_yew_longbows',
            name: 'Yeoman Longbowmen',
            source: 'Royal Decree',
            expiresYear: 1365,
            effects: { infantryPower: 0.12, morale: 0.12 },
          },
          summary: '-35 Ducats, +1,200 Manpower, +12% Infantry Power & Morale',
        },
      },
      {
        id: 'favor_knights',
        label: 'Invest in Tournament Knights Instead',
        tooltip: 'Delight the barons with gleaming jousting lists.',
        effects: {
          prestige: 10,
          estateSatisfaction: { nobles: 12 },
          societalShift: { aristocracy_plutocracy: -10 },
          summary: '+10 Prestige, +12 Noble Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_fra_estates_general',
    title: 'Lanterns Lit at the Estates-General',
    description:
      'Knights, bishops, and Parisian guildmasters crowd into the timber hall of the Palais de la Cité, arguing loudly over hearth taxes and royal charters.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1440,
    countryIds: ['france'],
    weight: 15,
    oncePerGame: true,
    icon: 'landmark',
    choices: [
      {
        id: 'grant_charters',
        label: 'Sweeten Their Charters for War Subsidies',
        tooltip: 'Trade a sliver of Crown Power for full coffers and smiles.',
        effects: {
          treasury: 110,
          crownPower: -5,
          estateSatisfaction: { burghers: 10, nobles: 8 },
          summary: '+110 Ducats, -5 Crown Power, happier Burghers & Nobles',
        },
      },
      {
        id: 'assert_fleur_de_lis',
        label: 'Assert the Majesty of the Crown',
        tooltip: 'Remind the assembly that France speaks with one royal voice.',
        effects: {
          crownPower: 8,
          legitimacy: 6,
          estateSatisfaction: { burghers: -8 },
          societalShift: { centralization_decentralization: -12 },
          summary: '+8 Crown Power, +6 Legitimacy, -8 Burgher Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_tur_janissary_corps',
    title: 'The Hearth of the Kapıkulu',
    description:
      'Orhan’s viziers propose an elite salaried corps loyal directly to the Bey’s banner — nimble, disciplined, and ready to march at dawn.',
    category: 'historical',
    minYear: 1339,
    maxYear: 1450,
    countryIds: ['ottomans'],
    weight: 18,
    oncePerGame: true,
    icon: 'swords',
    choices: [
      {
        id: 'establish_corps',
        label: 'Found the Standing Corps',
        tooltip: 'Forge an elite infantry tradition for the House of Osman.',
        effects: {
          treasury: -50,
          crownPower: 6,
          manpower: 1500,
          societalShift: { quality_quantity: -14, centralization_decentralization: -10 },
          modifier: {
            id: 'mod_early_janissaries',
            name: 'Salaried Kapıkulu',
            source: 'Ottoman Reform',
            expiresYear: 1380,
            effects: { discipline: 0.05, siegeAbility: 0.12 },
          },
          summary: '-50 Ducats, +1,500 Manpower, +5% Discipline & +12% Siege Ability',
        },
      },
      {
        id: 'honor_gazi_riders',
        label: 'Reward the Frontier Gazi Horsemen',
        tooltip: 'Keep the swift steppe-born cavalry traditions blazing.',
        effects: {
          prestige: 8,
          estateSatisfaction: { nobles: 12 },
          manpower: 1000,
          summary: '+8 Prestige, +1,000 Manpower, +12 Noble Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_byz_theodosian_repairs',
    title: 'Masons on the Theodosian Walls',
    description:
      'Sunlight glints off cracked marble along the triple ramparts of Konstantinopolis. Master builders offer to patch the towers before new storms gather across the Marmara.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1453,
    countryIds: ['byzantium'],
    weight: 18,
    oncePerGame: true,
    icon: 'castle',
    choices: [
      {
        id: 'restore_ramparts',
        label: 'Fund the Imperial Masons',
        tooltip: 'Fortify the Queen of Cities for generations to come.',
        effects: {
          treasury: -45,
          stability: 8,
          prestige: 10,
          societalShift: { offensive_defensive: 15 },
          modifier: {
            id: 'mod_theodosian_glory',
            name: 'Renewed Theodosian Walls',
            source: 'Imperial Works',
            expiresYear: 1385,
            effects: { fortDefense: 0.25, garrisonSize: 0.2 },
          },
          summary: '-45 Ducats, +8 Stability, +25% Fort Defense',
        },
      },
      {
        id: 'hire_varangians',
        label: 'Hire Axe-Bearing Guards Instead',
        tooltip: 'Bolster the field army with fearless northern veterans.',
        effects: {
          treasury: -30,
          manpower: 1400,
          legitimacy: 6,
          summary: '-30 Ducats, +1,400 Manpower, +6 Legitimacy',
        },
      },
    ],
  },
  {
    id: 'evt_ven_murano_glass',
    title: 'Sparkling Secrets of Murano',
    description:
      'Venetian glassblowers have perfected crystal-clear goblets so delicate they chime like fairy bells! Foreign courts are queuing up with bags of silver.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1480,
    countryIds: ['venice'],
    weight: 16,
    oncePerGame: true,
    icon: 'gem',
    choices: [
      {
        id: 'guard_guild_secret',
        label: 'Grant Exclusive Lagoon Privileges',
        tooltip: 'Keep Murano’s glowing furnaces booming for Venice alone.',
        effects: {
          treasury: 95,
          prestige: 12,
          estateSatisfaction: { burghers: 10 },
          societalShift: { mercantilism_free_trade: -10 },
          summary: '+95 Ducats, +12 Prestige, +10 Burgher Satisfaction',
        },
      },
      {
        id: 'gift_royal_courts',
        label: 'Gift Crystal Goblets to Foreign Courts',
        tooltip: 'Charm diplomats across Europe with glittering Venetian artistry.',
        effects: {
          prestige: 16,
          relationChange: { delta: 24 },
          summary: '+16 Prestige, +24 Relations with neighbors',
        },
      },
    ],
  },
  {
    id: 'evt_flo_florin_reputation',
    title: 'The Golden Florin Shines Bright',
    description:
      'From Bruges to Cairo, merchants test coins with a smile whenever they spot Florence’s crisp lily emblem. Rival cities ask our banking houses to underwrite their fairs.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1500,
    countryIds: ['florence', 'genoa', 'milan'],
    weight: 15,
    oncePerGame: true,
    icon: 'coins',
    choices: [
      {
        id: 'expand_credit_houses',
        label: 'Open Branch Ledgers Abroad',
        tooltip: 'Grow banking influence across Europe.',
        effects: {
          treasury: 100,
          societalShift: { capital_economy_traditional_economy: -15, traditionalist_innovative: 10 },
          summary: '+100 Ducats, shifts toward Capital Economy & Innovative',
        },
      },
      {
        id: 'commission_frescoes',
        label: 'Commission Radiant Piazza Frescoes',
        tooltip: 'Inspire painters and poets in the dawn of the Renaissance.',
        effects: {
          treasury: -30,
          prestige: 18,
          stability: 6,
          summary: '-30 Ducats, +18 Prestige, +6 Stability',
        },
      },
    ],
  },
  {
    id: 'evt_pol_krakow_stone',
    title: 'A Kingdom of Wood Turned to Stone',
    description:
      'King Casimir’s architects sketch cozy red-brick market halls, fortified town gates, and a grand hall of scholars right beside the Vistula.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1410,
    countryIds: ['poland'],
    weight: 18,
    oncePerGame: true,
    icon: 'graduation-cap',
    choices: [
      {
        id: 'build_stone_towns',
        label: 'Charter Brick Towns & Salt Works',
        tooltip: 'Pour royal silver into lasting infrastructure and urban growth.',
        effects: {
          treasury: -45,
          popGrowthDelta: 0.06,
          stability: 8,
          crownPower: 6,
          summary: '-45 Ducats, +6% Capital Pop, +8 Stability, +6 Crown Power',
        },
      },
      {
        id: 'welcome_scholars',
        label: 'Invite Scholars to Kraków',
        tooltip: 'Lay the cornerstone for Central Europe’s brightest academy.',
        effects: {
          treasury: -30,
          prestige: 14,
          societalShift: { traditionalist_innovative: 15 },
          summary: '-30 Ducats, +14 Prestige, +15 Innovative',
        },
      },
    ],
  },
  {
    id: 'evt_boh_kutna_hora_silver',
    title: 'Gleaming Veins of Kutná Hora',
    description:
      'Cheerful Bohemian miners strike a dazzling new silver seam! Carts heavy with Prague groschen rumble down the cobbled road toward the royal mint.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1460,
    countryIds: ['bohemia', 'austria', 'saxony'],
    weight: 16,
    oncePerGame: true,
    icon: 'pickaxe',
    choices: [
      {
        id: 'mint_groschen',
        label: 'Mint Fresh Silver Groschen',
        tooltip: 'Fill the royal treasury with gleaming coinage.',
        effects: {
          treasury: 130,
          prestige: 6,
          summary: '+130 Ducats, +6 Prestige',
        },
      },
      {
        id: 'reinvest_mine_pumps',
        label: 'Fund Water-Wheel Mine Pumps',
        tooltip: 'Delight burgher engineers and boost long-term prosperity.',
        effects: {
          treasury: 55,
          estateSatisfaction: { burghers: 10 },
          societalShift: { traditionalist_innovative: 10 },
          summary: '+55 Ducats, +10 Burgher Satisfaction, +10 Innovative',
        },
      },
    ],
  },
  {
    id: 'evt_hansa_herring_bonanza',
    title: 'Silver Harvest of the Scania Herring',
    description:
      'Shoals of plump Baltic herring shimmer so thickly off the Sound that fishermen say you could scoop them with a wooden bucket! Hanseatic salt cogs hurry to pack every barrel.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1460,
    countryIds: ['hanseatic_league', 'denmark', 'sweden', 'holland'],
    weight: 16,
    oncePerGame: true,
    icon: 'fish',
    choices: [
      {
        id: 'export_barrels',
        label: 'Ship Salted Barrels Across Christendom',
        tooltip: 'Reap a windfall in Lenten fish sales.',
        effects: {
          treasury: 110,
          estateSatisfaction: { burghers: 10 },
          summary: '+110 Ducats, +10 Burgher Satisfaction',
        },
      },
      {
        id: 'feed_home_ports',
        label: 'Fill Local Granaries & Harbor Stores',
        tooltip: 'Keep coastal commoners well-fed and thriving.',
        effects: {
          treasury: 35,
          popGrowthDelta: 0.05,
          estateSatisfaction: { commoners: 12 },
          summary: '+35 Ducats, +5% Capital Pop, +12 Commoner Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_mos_moneybag_tribute',
    title: 'The Moneybag’s Clever Ledger',
    description:
      'Muscovite clerks have collected the Khan’s silver tribute smoothly from neighboring Rus towns — and somehow a neat pouch of surplus coins clinks softly in Moscow’s own oak chest.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1420,
    countryIds: ['muscovy'],
    weight: 18,
    oncePerGame: true,
    icon: 'coins',
    choices: [
      {
        id: 'buy_villages',
        label: 'Purchase Neighboring Villages Quietly',
        tooltip: 'Expand Moscow’s crown lands and treasury with patience.',
        effects: {
          treasury: 95,
          crownPower: 8,
          societalShift: { centralization_decentralization: -12 },
          summary: '+95 Ducats, +8 Crown Power, -12 Centralization drift',
        },
      },
      {
        id: 'fortify_kremlin',
        label: 'Raise Tall Oak Walls Around the Kremlin',
        tooltip: 'Prepare for the day Moscow stands completely free.',
        effects: {
          treasury: 30,
          manpower: 1200,
          stability: 6,
          summary: '+30 Ducats, +1,200 Manpower, +6 Stability',
        },
      },
    ],
  },
  {
    id: 'evt_mam_spice_caravan',
    title: 'Fragrant Caravans from the Red Sea',
    description:
      'Bells jingle as camel trains laden with pepper, cloves, and cinnamon wind into Cairo’s bustling khan. Venetian and Genoese captains wave gold florins eagerly at Alexandria’s pier.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1520,
    countryIds: ['mamluks'],
    weight: 17,
    oncePerGame: true,
    icon: 'flame',
    choices: [
      {
        id: 'tax_spice_customs',
        label: 'Collect the Sultan’s Spice Customs',
        tooltip: 'Fill Cairo’s treasury with Mediterranean gold.',
        effects: {
          treasury: 135,
          prestige: 8,
          summary: '+135 Ducats, +8 Prestige',
        },
      },
      {
        id: 'build_madrasas',
        label: 'Endow Marble Fountains & Madrasas',
        tooltip: 'Beautify Cairo and earn lasting devotion.',
        effects: {
          treasury: 40,
          stability: 10,
          estateSatisfaction: { clergy: 12, commoners: 8 },
          summary: '+40 Ducats, +10 Stability, happier Clergy & Commoners',
        },
      },
    ],
  },
  {
    id: 'evt_cas_mesta_flocks',
    title: 'The Great Mesta Sheep Migration',
    description:
      'Thousands of fluffy merino sheep trot joyfully down Castile’s highland drovers’ roads, promising mountains of soft white fleece for Flemish and Italian looms.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1470,
    countryIds: ['castile', 'aragon', 'portugal'],
    weight: 15,
    oncePerGame: true,
    icon: 'cloud',
    choices: [
      {
        id: 'charter_mesta',
        label: 'Protect the Royal Mesta Guild',
        tooltip: 'Boost royal wool taxes and noble flock owners.',
        effects: {
          treasury: 90,
          estateSatisfaction: { nobles: 10, commoners: -6 },
          summary: '+90 Ducats, +10 Nobles, -6 Commoners',
        },
      },
      {
        id: 'protect_farmlands',
        label: 'Shield Village Wheat & Olive Groves',
        tooltip: 'Keep peasant farmers smiling and granaries full.',
        effects: {
          popGrowthDelta: 0.04,
          estateSatisfaction: { commoners: 12, nobles: -5 },
          summary: '+4% Capital Pop, +12 Commoners, -5 Nobles',
        },
      },
    ],
  },
  {
    id: 'evt_lit_gediminas_letters',
    title: 'Letters of Welcome from Wilno',
    description:
      'Grand Duke Gediminas seals warm invitations to German smiths, Flemish weavers, and curious scholars: come settle in Lithuania’s sunlit forests with freedom of faith and zero tolls!',
    category: 'historical',
    minYear: 1338,
    maxYear: 1410,
    countryIds: ['lithuania'],
    weight: 18,
    oncePerGame: true,
    icon: 'scroll-text',
    choices: [
      {
        id: 'send_invitations',
        label: 'Dispatch Envoys Across the Baltic',
        tooltip: 'Welcome skilled burghers and boost Wilno’s population.',
        effects: {
          popGrowthDelta: 0.08,
          treasury: 40,
          societalShift: { spiritualist_humanist: 15, traditionalist_innovative: 12 },
          summary: '+8% Capital Pop, +40 Ducats, shifts toward Humanist & Innovative',
        },
      },
      {
        id: 'honor_sacred_groves',
        label: 'Tend the Ancestral Oak Groves',
        tooltip: 'Strengthen traditional Romuva cohesion across the duchy.',
        effects: {
          stability: 10,
          manpower: 1000,
          societalShift: { spiritualist_humanist: -10 },
          summary: '+10 Stability, +1,000 Manpower',
        },
      },
    ],
  },
  {
    id: 'evt_hab_felix_austria',
    title: 'A Splendid Viennese Betrothal',
    description:
      'While others swing swords, Habsburg matchmakers glide smoothly through candlelit ballrooms with parchment marriage contracts and ribboned bouquets.',
    category: 'historical',
    minYear: 1339,
    maxYear: 1500,
    countryIds: ['austria'],
    weight: 16,
    oncePerGame: true,
    icon: 'crown',
    choices: [
      {
        id: 'host_grand_ball',
        label: 'Host a Dazzling Danube Ball',
        tooltip: 'Charm every neighboring court across Central Europe.',
        effects: {
          treasury: -35,
          prestige: 14,
          relationChange: { delta: 28 },
          societalShift: { belligerent_conciliatory: 15 },
          summary: '-35 Ducats, +14 Prestige, +28 Neighbor Relations',
        },
      },
      {
        id: 'modest_betrothal',
        label: 'Keep the Ceremony Tastefully Thrifty',
        tooltip: 'Pocket the dowry gold for Tyrolean roads.',
        effects: {
          treasury: 65,
          legitimacy: 6,
          summary: '+65 Ducats, +6 Legitimacy',
        },
      },
    ],
  },
  {
    id: 'evt_pap_avignon_palace',
    title: 'Carving the Palais des Papes',
    description:
      'Masons chisel honey-colored limestone towers high above the Rhône in Avignon, yet Roman pilgrims write wistfully asking when the keys of St. Peter will return to the Tiber.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1420,
    countryIds: ['papal_states'],
    weight: 16,
    oncePerGame: true,
    icon: 'church',
    choices: [
      {
        id: 'adorn_avignon',
        label: 'Complete the Golden Frescoes',
        tooltip: 'Turn Avignon into Christendom’s most admired library and court.',
        effects: {
          treasury: -40,
          prestige: 18,
          stability: 6,
          summary: '-40 Ducats, +18 Prestige, +6 Stability',
        },
      },
      {
        id: 'prepare_roman_return',
        label: 'Send Funds to Restore Roman Basilicas',
        tooltip: 'Earn warm devotion across Italy and the Catholic Church.',
        effects: {
          treasury: -25,
          legitimacy: 10,
          relationChange: { delta: 18 },
          summary: '-25 Ducats, +10 Legitimacy, +18 Neighbor Relations',
        },
      },
    ],
  },
  {
    id: 'evt_glh_silk_road_sarai',
    title: 'Silk Road Lanterns of Sarai',
    description:
      'Under Uzbeg Khan’s peace, merchants from Genoa, Persia, and China trade smoothly along the Volga while felt yurts gleam with brocade banners.',
    category: 'historical',
    minYear: 1338,
    maxYear: 1450,
    countryIds: ['golden_horde'],
    weight: 16,
    oncePerGame: true,
    icon: 'ribbon',
    choices: [
      {
        id: 'protect_caravans',
        label: 'Issue Golden Paiza Safe-Conducts',
        tooltip: 'Keep Volga commerce flourishing and tribute steady.',
        effects: {
          treasury: 120,
          prestige: 10,
          summary: '+120 Ducats, +10 Prestige',
        },
      },
      {
        id: 'muster_steppe_riders',
        label: 'Call a Great Kurultai Hunt',
        tooltip: 'Drill the tumens into unstoppable speed.',
        effects: {
          manpower: 1800,
          legitimacy: 8,
          summary: '+1,800 Manpower, +8 Legitimacy',
        },
      },
    ],
  },
  {
    id: 'evt_por_sagres_charts',
    title: 'Wind-Rose Charts of the Atlantic',
    description:
      'Portuguese mariners gather over salty lantern-lit tables in Lisbon, sketching curving ocean currents and dreaming of lateen sails dancing past Cape Bojador.',
    category: 'historical',
    minYear: 1345,
    maxYear: 1560,
    countryIds: ['portugal'],
    weight: 16,
    oncePerGame: true,
    icon: 'compass',
    choices: [
      {
        id: 'sponsor_navigators',
        label: 'Sponsor the School of Navigators',
        tooltip: 'Push Portugal toward maritime innovation and prestige.',
        effects: {
          treasury: -35,
          prestige: 14,
          societalShift: { land_naval: 18, traditionalist_innovative: 14 },
          summary: '-35 Ducats, +14 Prestige, +18 Naval & +14 Innovative',
        },
      },
      {
        id: 'focus_on_iberia',
        label: 'Fortify the Home Coastline First',
        tooltip: 'Keep gold safely in Lisbon’s harbor vaults.',
        effects: {
          treasury: 40,
          stability: 6,
          summary: '+40 Ducats, +6 Stability',
        },
      },
    ],
  },
  {
    id: 'evt_ser_dusan_code',
    title: 'The Code of Stefan Dušan',
    description:
      'Royal jurists unroll a handsome illuminated code of laws unifying towns, silver miners, and proud mountain voivodes across the Balkans.',
    category: 'historical',
    minYear: 1340,
    maxYear: 1430,
    countryIds: ['serbia', 'bulgaria', 'hungary'],
    weight: 15,
    oncePerGame: true,
    icon: 'scale',
    choices: [
      {
        id: 'enact_law_code',
        label: 'Proclaim the Realm Code',
        tooltip: 'Raise Crown Power and lasting realm stability.',
        effects: {
          crownPower: 8,
          stability: 10,
          legitimacy: 8,
          summary: '+8 Crown Power, +10 Stability, +8 Legitimacy',
        },
      },
      {
        id: 'concede_local_custom',
        label: 'Honor Regional Noble Customs',
        tooltip: 'Keep great lords eager to ride into battle.',
        effects: {
          manpower: 1100,
          estateSatisfaction: { nobles: 12 },
          summary: '+1,100 Manpower, +12 Noble Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_bd_plague_doctors',
    title: 'Beaked Masks & Lavender Bouquets',
    description:
      'Solemn apothecaries in wax coats and aromatic herbal masks arrive at the city gates, offering to organize clean water carts, lime-washed wards, and forty-day ship watches.',
    category: 'situation',
    situationId: 'black_death',
    weight: 22,
    icon: 'heart-pulse',
    choices: [
      {
        id: 'hire_physicians',
        label: 'Hire the Apothecaries & Clean the Wards',
        tooltip: 'Spend ducats to beat back the purple miasma immediately.',
        effects: {
          treasury: -65,
          diseaseDelta: -18,
          stability: 6,
          summary: '-65 Ducats, -18 Plague Intensity across realm, +6 Stability',
        },
      },
      {
        id: 'ring_parish_bells',
        label: 'Rely on Parish Prayers & Bonfires',
        tooltip: 'Save the treasury while calming the estates.',
        effects: {
          estateSatisfaction: { clergy: 10 },
          diseaseDelta: -6,
          summary: '-6 Plague Intensity, +10 Clergy Satisfaction',
        },
      },
    ],
  },

  // ==================== DYNAMIC STORYBOOK EU5 EVENTS (28) ====================
  {
    id: 'evt_dyn_bumper_harvest',
    title: 'Golden Sheaves & Cider Festivals',
    description:
      'Warm spring rain and golden August sunshine have produced the tallest wheat stalks in living memory! Haycarts roll into town decked with ribbons and laughing fiddlers.',
    category: 'economy',
    weight: 12,
    icon: 'wheat',
    choices: [
      {
        id: 'celebrate_harvest',
        label: 'Host a Realm-Wide Harvest Feast',
        tooltip: 'Lift commoner spirits and welcome a baby boom.',
        effects: {
          popGrowthDelta: 0.04,
          stability: 6,
          estateSatisfaction: { commoners: 12 },
          summary: '+4% Capital Pop, +6 Stability, +12 Commoner Satisfaction',
        },
      },
      {
        id: 'sell_grain_surplus',
        label: 'Sell Surplus Grain to Neighboring Markets',
        tooltip: 'Turn golden wheat into clinking royal ducats.',
        effects: {
          treasury: 75,
          estateSatisfaction: { burghers: 6 },
          summary: '+75 Ducats, +6 Burgher Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_wandering_troubadour',
    title: 'A Charming Troubadour at Court',
    description:
      'A lute-strumming storyteller in a feathered cap has composed a wildly catchy ballad celebrating our ruler’s wit, cozy castles, and dashing eyebrows.',
    category: 'flavor',
    weight: 10,
    icon: 'music',
    choices: [
      {
        id: 'patronize_bard',
        label: 'Toss Him a Velvet Purse of Silver',
        tooltip: 'Spread royal fame to every tavern in Europe.',
        effects: {
          treasury: -20,
          prestige: 12,
          legitimacy: 5,
          summary: '-20 Ducats, +12 Prestige, +5 Legitimacy',
        },
      },
      {
        id: 'send_abroad',
        label: 'Send Him Singing to Neighboring Courts',
        tooltip: 'Warm up diplomatic relations with melody.',
        effects: {
          treasury: -15,
          relationChange: { delta: 16 },
          prestige: 4,
          summary: '-15 Ducats, +16 Neighbor Relations, +4 Prestige',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_guild_dispute',
    title: 'Weavers vs. Dyers on Market Square',
    description:
      'Two rival craft guilds have barricaded opposite sides of the fountain with bolts of bright indigo cloth, each insisting the other is pinching their fair share of wool.',
    category: 'estate',
    weight: 11,
    icon: 'shirt',
    choices: [
      {
        id: 'mediate_charter',
        label: 'Draft a Fair Shared Guild Charter',
        tooltip: 'Restore harmony and expand town production.',
        effects: {
          treasury: -20,
          estateSatisfaction: { burghers: 10 },
          stability: 4,
          summary: '-20 Ducats, +10 Burgher Satisfaction, +4 Stability',
        },
      },
      {
        id: 'fine_both_guilds',
        label: 'Fine Both Guilds for Disturbing the Peace',
        tooltip: 'Show firm royal authority and collect the fines.',
        effects: {
          treasury: 65,
          crownPower: 4,
          estateSatisfaction: { burghers: -10 },
          summary: '+65 Ducats, +4 Crown Power, -10 Burgher Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_noble_tournament',
    title: 'Grand Pavilion Tournament',
    description:
      'Colorful striped tents bloom across the meadow outside the capital! Young knights polish plumed helms while bakers sell honeyed pretzels to cheering crowds.',
    category: 'military',
    weight: 10,
    icon: 'shield',
    choices: [
      {
        id: 'sponsor_joust',
        label: 'Sponsor the Golden Lance Prize',
        tooltip: 'Sharpen cavalry prowess and delight the nobility.',
        effects: {
          treasury: -35,
          prestige: 10,
          estateSatisfaction: { nobles: 12 },
          manpower: 600,
          summary: '-35 Ducats, +10 Prestige, +600 Manpower, +12 Nobles',
        },
      },
      {
        id: 'hold_infantry_melee',
        label: 'Include Commoner Foot & Archery Contests',
        tooltip: 'Spot clever sergeant talent among the shire folk.',
        effects: {
          treasury: -20,
          manpower: 900,
          estateSatisfaction: { commoners: 10, nobles: -4 },
          summary: '-20 Ducats, +900 Manpower, +10 Commoners',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_comet_sighted',
    title: 'A Dazzling Comet Crosses the Night Sky!',
    description:
      'A sparkling broom-tailed star glides calmly over the castle turrets! Peasants gasp, monks reach for inkhorns, and astronomers rush to the roof with brass astrolabes.',
    category: 'flavor',
    weight: 8,
    icon: 'sparkles',
    choices: [
      {
        id: 'reassure_the_folk',
        label: '“Look How Pretty It Is!”',
        tooltip: 'Calm superstitious jitters with good humor and astronomy.',
        effects: {
          stability: -4,
          societalShift: { traditionalist_innovative: 10 },
          summary: '-4 Stability, +10 Innovative drift',
        },
      },
      {
        id: 'fund_observatory',
        label: 'Commission Star Charts from Scholars',
        tooltip: 'Turn cosmic wonder into royal prestige.',
        effects: {
          treasury: -25,
          prestige: 8,
          societalShift: { traditionalist_innovative: 14 },
          summary: '-25 Ducats, +8 Prestige, +14 Innovative drift',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_clever_bailiff',
    title: 'An Unusually Diligent Bailiff',
    description:
      'A young circuit bailiff with ink-stained cuffs has untangled three decades of forgotten mill tolls and neatly organized the shire’s parchment rolls.',
    category: 'economy',
    weight: 11,
    icon: 'scale',
    choices: [
      {
        id: 'promote_bailiff',
        label: 'Promote Him to the Royal Chancery',
        tooltip: 'Strengthen Crown authority and central records.',
        effects: {
          crownPower: 6,
          treasury: 45,
          societalShift: { centralization_decentralization: -8 },
          summary: '+6 Crown Power, +45 Ducats, shifts toward Centralization',
        },
      },
      {
        id: 'return_overpaid_tolls',
        label: 'Refund Overcharged Millers',
        tooltip: 'Win glowing admiration from local commoners.',
        effects: {
          stability: 6,
          estateSatisfaction: { commoners: 12 },
          summary: '+6 Stability, +12 Commoner Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_merchant_caravan_windfall',
    title: 'Smiling Merchants at the Toll Gate',
    description:
      'A long caravan of painted wagons carrying silk, amber, and glazed pottery chooses our cobbled highway to dodge muddy detours elsewhere.',
    category: 'economy',
    weight: 11,
    icon: 'store',
    choices: [
      {
        id: 'collect_standard_tolls',
        label: 'Collect Cheerful Fair Tolls',
        tooltip: 'Welcome a neat boost to the treasury.',
        effects: {
          treasury: 80,
          estateSatisfaction: { burghers: 6 },
          summary: '+80 Ducats, +6 Burgher Satisfaction',
        },
      },
      {
        id: 'waive_tolls_for_permanent_house',
        label: 'Waive Tolls to Invite a Permanent Trading Post',
        tooltip: 'Grow Free Trade and burgher enthusiasm.',
        effects: {
          prestige: 6,
          estateSatisfaction: { burghers: 14 },
          societalShift: { mercantilism_free_trade: 12 },
          summary: '+6 Prestige, +14 Burghers, +12 Free Trade',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_cathedral_bells',
    title: 'Casting a New Cathedral Bell',
    description:
      'Master bronze founders have cast an enormous honey-toned bell whose ring can be heard across three valleys! The bishop invites the ruler to cut the silk ribbon.',
    category: 'estate',
    weight: 10,
    icon: 'church',
    choices: [
      {
        id: 'donate_gilding',
        label: 'Donate Gold Leaf for the Belfry',
        tooltip: 'Earn heartfelt blessings from the clergy and townsfolk.',
        effects: {
          treasury: -30,
          stability: 8,
          estateSatisfaction: { clergy: 14 },
          summary: '-30 Ducats, +8 Stability, +14 Clergy Satisfaction',
        },
      },
      {
        id: 'attend_with_fanfare',
        label: 'Attend with Trumpets & Royal Banners',
        tooltip: 'Share in the celebration without straining the vault.',
        effects: {
          prestige: 8,
          estateSatisfaction: { clergy: 6 },
          summary: '+8 Prestige, +6 Clergy Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_clever_blacksmith',
    title: 'The Whispering Anvil',
    description:
      'A cheerful village smith has invented a clever water-powered bellows that heats iron twice as fast, turning out glossy cuirasses and sturdy plowshares alike.',
    category: 'military',
    weight: 10,
    icon: 'hammer',
    choices: [
      {
        id: 'equip_regiments',
        label: 'Commission Shiny Breastplates for the Army',
        tooltip: 'Give our soldiers an edge in the field.',
        effects: {
          treasury: -30,
          modifier: {
            id: 'mod_tempered_steel',
            name: 'Tempered Steel Cuirasses',
            source: 'Master Smith',
            expiresYear: 1900,
            effects: { infantryPower: 0.06, discipline: 0.02 },
          },
          summary: '-30 Ducats, +6% Infantry Power & +2% Discipline',
        },
      },
      {
        id: 'forge_iron_plows',
        label: 'Forge Sturdy Plowshares for Every Shire',
        tooltip: 'Boost rural harvests and treasury revenues.',
        effects: {
          treasury: 55,
          estateSatisfaction: { commoners: 10 },
          summary: '+55 Ducats, +10 Commoner Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_border_skirmish',
    title: 'Shepherds Squabble at the Border Stone',
    description:
      'A flock of adventurous goats wandered past a mossy frontier marker, sparking a loud shouting match between local bailiffs and our neighbor’s watchmen.',
    category: 'flavor',
    weight: 9,
    icon: 'flag',
    choices: [
      {
        id: 'apologize_with_cheese',
        label: 'Send a Wheel of Fine Cheese & Polite Apologies',
        tooltip: 'Turn a silly dispute into warm neighborly goodwill.',
        effects: {
          treasury: -10,
          relationChange: { delta: 18 },
          societalShift: { belligerent_conciliatory: 10 },
          summary: '-10 Ducats, +18 Neighbor Relations, +10 Conciliatory',
        },
      },
      {
        id: 'stand_firm_border',
        label: 'Stand Firm Beside the Boundary Stone!',
        tooltip: 'Show everyone that not even one pebble yields easily.',
        effects: {
          prestige: 8,
          relationChange: { delta: -12 },
          societalShift: { belligerent_conciliatory: -10 },
          summary: '+8 Prestige, -12 Neighbor Relations, +10 Belligerent',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_illumination_boom',
    title: 'A Flourishing Abbey Library',
    description:
      'Scholars from across the region are flocking to copy rare herbals, star maps, and histories in our sunlit cloister scriptorium.',
    category: 'economy',
    weight: 10,
    icon: 'book-open',
    choices: [
      {
        id: 'patronize_scholars',
        label: 'Endow Fresh Parchment & Blue Lapis Ink',
        tooltip: 'Accelerate literacy and innovative thought.',
        effects: {
          treasury: -30,
          prestige: 10,
          estateSatisfaction: { clergy: 8 },
          societalShift: { traditionalist_innovative: 14 },
          summary: '-30 Ducats, +10 Prestige, +14 Innovative',
        },
      },
      {
        id: 'charge_copying_fees',
        label: 'Sell Illustrated Editions to Noble Houses',
        tooltip: 'Earn handsome coins from fashionable collectors.',
        effects: {
          treasury: 65,
          estateSatisfaction: { nobles: 6 },
          summary: '+65 Ducats, +6 Noble Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_harbor_lighthouse',
    title: 'Lantern on the Headland',
    description:
      'Coastal pilots ask permission to build a cheerful red-and-white striped beacon tower above the rocky shoals so spice cogs can dock safely after twilight.',
    category: 'economy',
    weight: 10,
    icon: 'anchor',
    choices: [
      {
        id: 'build_beacon',
        label: 'Raise the Striped Lighthouse',
        tooltip: 'Delight mariners and boost naval focus.',
        effects: {
          treasury: -35,
          prestige: 8,
          estateSatisfaction: { burghers: 10 },
          societalShift: { land_naval: 12 },
          summary: '-35 Ducats, +8 Prestige, +10 Burghers, +12 Naval',
        },
      },
      {
        id: 'let_port_guild_pay',
        label: 'Let the Harbor Guild Fund It Themselves',
        tooltip: 'Save royal ducats while granting slight local autonomy.',
        effects: {
          crownPower: -2,
          estateSatisfaction: { burghers: 6 },
          summary: '-2 Crown Power, +6 Burgher Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_noble_petition',
    title: 'Petition of the Rural Barons',
    description:
      'Several crimson-cloaked barons arrive with hunting hounds and a polite scroll asking for lower noble taxes in exchange for extra cavalry levies.',
    category: 'estate',
    weight: 11,
    icon: 'crown',
    choices: [
      {
        id: 'accept_barons_offer',
        label: 'Accept Their Mounted Retainers',
        tooltip: 'Gain manpower and happy nobles.',
        effects: {
          manpower: 1100,
          estateSatisfaction: { nobles: 12 },
          crownPower: -3,
          summary: '+1,100 Manpower, +12 Nobles, -3 Crown Power',
        },
      },
      {
        id: 'decline_politely',
        label: 'Decline Politely — The Realm Needs Ducats',
        tooltip: 'Guard Crown authority and royal revenues.',
        effects: {
          crownPower: 5,
          treasury: 40,
          estateSatisfaction: { nobles: -8 },
          summary: '+5 Crown Power, +40 Ducats, -8 Nobles',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_winter_frost',
    title: 'The Frost Fair on the Frozen River',
    description:
      'An unusually crisp winter has frozen the river solid! Roasted chestnut vendors set up tents right on the ice, though outlying villages worry about dwindling flour sacks.',
    category: 'flavor',
    weight: 10,
    icon: 'snowflake',
    choices: [
      {
        id: 'open_royal_granaries',
        label: 'Distribute Warm Bread & Firewood',
        tooltip: 'Protect the realm’s folk and earn lasting gratitude.',
        effects: {
          treasury: -35,
          stability: 10,
          estateSatisfaction: { commoners: 14 },
          summary: '-35 Ducats, +10 Stability, +14 Commoner Satisfaction',
        },
      },
      {
        id: 'tax_frost_fair',
        label: 'Host Skating Contests & Fair Stalls',
        tooltip: 'Keep spirits merry without draining the treasury.',
        effects: {
          treasury: 25,
          prestige: 6,
          summary: '+25 Ducats, +6 Prestige',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_foreign_artisan',
    title: 'Master Clockmaker Seeks a Workshop',
    description:
      'An eccentric traveling clockmaker carrying gears, chimes, and tiny carved knights offers to build a musical astronomical clock for our main square.',
    category: 'flavor',
    weight: 9,
    icon: 'clock',
    choices: [
      {
        id: 'build_clocktower',
        label: 'Build the Musical Clocktower!',
        tooltip: 'Delight townsfolk and inspire innovative engineers.',
        effects: {
          treasury: -40,
          prestige: 15,
          societalShift: { traditionalist_innovative: 15 },
          summary: '-40 Ducats, +15 Prestige, +15 Innovative',
        },
      },
      {
        id: 'gift_clock_to_ally',
        label: 'Commission a Miniature Clock as a Diplomatic Gift',
        tooltip: 'Wow foreign courts with mechanical charm.',
        effects: {
          treasury: -25,
          relationChange: { delta: 22 },
          prestige: 6,
          summary: '-25 Ducats, +22 Neighbor Relations, +6 Prestige',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_smugglers_cove',
    title: 'Lanterns in Smugglers’ Cove',
    description:
      'Watchmen have caught cheeky nocturnal boatmen sneaking barrels of fine wine and bolts of velvet past the harbor chain.',
    category: 'economy',
    weight: 10,
    icon: 'ship',
    choices: [
      {
        id: 'seize_contraband',
        label: 'Seize the Barrels for the Royal Cellar',
        tooltip: 'Sell the contraband and tighten customs discipline.',
        effects: {
          treasury: 70,
          crownPower: 3,
          estateSatisfaction: { burghers: -6 },
          summary: '+70 Ducats, +3 Crown Power, -6 Burghers',
        },
      },
      {
        id: 'lower_harbor_red_tape',
        label: 'Simplify Harbor Tolls So They Trade Openly',
        tooltip: 'Turn sneaky sailors into tax-paying merchants.',
        effects: {
          estateSatisfaction: { burghers: 10 },
          societalShift: { mercantilism_free_trade: 12 },
          summary: '+10 Burgher Satisfaction, +12 Free Trade',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_bridge_collapse',
    title: 'The Old Timber Bridge Needs Mending',
    description:
      'Spring snowmelt has rattled the mossy wooden bridge on the king’s main post road. Carts are queuing up while ducks paddle happily through the gap.',
    category: 'economy',
    weight: 10,
    icon: 'route',
    choices: [
      {
        id: 'build_stone_arch',
        label: 'Build a Handsome Stone-Arch Bridge',
        tooltip: 'Strengthen infrastructure and central administration.',
        effects: {
          treasury: -45,
          stability: 6,
          crownPower: 4,
          societalShift: { centralization_decentralization: -8 },
          summary: '-45 Ducats, +6 Stability, +4 Crown Power',
        },
      },
      {
        id: 'patch_with_oak',
        label: 'Patch It Quickly with Local Timber',
        tooltip: 'Keep costs modest and travelers moving.',
        effects: {
          treasury: -15,
          estateSatisfaction: { commoners: 4 },
          summary: '-15 Ducats, +4 Commoner Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_veteran_drillmaster',
    title: 'A Grizzled Sergeant Offers New Drills',
    description:
      'A mustachioed veteran who has marched from Flanders to the Danube offers to teach our recruits crisp pike squares and neat camp cooking.',
    category: 'military',
    weight: 10,
    icon: 'swords',
    choices: [
      {
        id: 'hire_drillmaster',
        label: 'Appoint Him Royal Drillmaster',
        tooltip: 'Raise army quality and manpower readiness.',
        effects: {
          treasury: -30,
          manpower: 1000,
          societalShift: { quality_quantity: -10 },
          summary: '-30 Ducats, +1,000 Manpower, +10 Quality',
        },
      },
      {
        id: 'publish_drill_manual',
        label: 'Transcribe His Lessons into an Illustrated Manual',
        tooltip: 'Boost military prestige across the officer corps.',
        effects: {
          prestige: 10,
          estateSatisfaction: { nobles: 8 },
          summary: '+10 Prestige, +8 Noble Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_clergy_charity',
    title: 'Abbey Herbalists Open a Free Dispensary',
    description:
      'Kindly monks and nuns have planted rows of chamomile, sage, and rosemary beside the parish square, tending bruised knees and winter coughs alike.',
    category: 'estate',
    weight: 10,
    icon: 'heart-pulse',
    choices: [
      {
        id: 'match_their_alms',
        label: 'Match Their Alms from the Royal Purse',
        tooltip: 'Heal the sick and grow population warmth.',
        effects: {
          treasury: -25,
          popGrowthDelta: 0.04,
          diseaseDelta: -10,
          estateSatisfaction: { clergy: 10, commoners: 10 },
          summary: '-25 Ducats, +4% Capital Pop, -10 Plague, happier Clergy & Commoners',
        },
      },
      {
        id: 'praise_their_piety',
        label: 'Praise Their Devotion in Royal Decrees',
        tooltip: 'Encourage communal goodwill at no cost.',
        effects: {
          stability: 5,
          estateSatisfaction: { clergy: 6 },
          summary: '+5 Stability, +6 Clergy Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_royal_menagerie',
    title: 'Gift of a Cheeky Exotic Parrot',
    description:
      'Returning Mediterranean captains present the court with a brilliant emerald parrot that squawks “Long Live the Realm!” whenever the chancellor clears his throat.',
    category: 'flavor',
    weight: 9,
    icon: 'bird',
    choices: [
      {
        id: 'build_sunny_aviary',
        label: 'Build a Cozy Courtyard Aviary',
        tooltip: 'Delight visiting diplomats and lift court prestige.',
        effects: {
          treasury: -20,
          prestige: 12,
          legitimacy: 5,
          summary: '-20 Ducats, +12 Prestige, +5 Legitimacy',
        },
      },
      {
        id: 'teach_tax_rhymes',
        label: 'Perch Him in the Counting Chamber',
        tooltip: 'Keep clerks giggling and alert over their ledgers.',
        effects: {
          treasury: 35,
          stability: 4,
          summary: '+35 Ducats, +4 Stability',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_peasant_charter',
    title: 'A Prosperous Village Requests Market Rights',
    description:
      'A lively crossroads hamlet has grown bursting at the seams with bakers, wheelwrights, and apple orchards, and humbly asks for a weekly market cross.',
    category: 'economy',
    weight: 11,
    icon: 'store',
    choices: [
      {
        id: 'grant_market_cross',
        label: 'Grant a Royal Market Charter',
        tooltip: 'Grow burghers, free subjects, and commerce.',
        effects: {
          treasury: 45,
          popGrowthDelta: 0.04,
          estateSatisfaction: { burghers: 8, commoners: 8, nobles: -5 },
          societalShift: { serfdom_free_subjects: 10 },
          summary: '+45 Ducats, +4% Capital Pop, +8 Burghers & Commoners',
        },
      },
      {
        id: 'respect_baron_monopoly',
        label: 'Protect the Nearby Baron’s Old Toll Rights',
        tooltip: 'Keep landed aristocrats content.',
        effects: {
          estateSatisfaction: { nobles: 10, commoners: -6 },
          summary: '+10 Noble Satisfaction, -6 Commoners',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_renaissance_painter',
    title: 'A Gifted Young Painter Arrives',
    description:
      'With pigments ground from lapis and ochre, a bright-eyed studio apprentice paints portraits so lively that even the castle cat tries to pounce on the canvas.',
    category: 'flavor',
    minYear: 1410,
    weight: 12,
    icon: 'palette',
    choices: [
      {
        id: 'sponsor_atelier',
        label: 'Sponsor His Royal Studio',
        tooltip: 'Fuel Renaissance prestige and innovative culture.',
        effects: {
          treasury: -35,
          prestige: 16,
          societalShift: { traditionalist_innovative: 14 },
          summary: '-35 Ducats, +16 Prestige, +14 Innovative',
        },
      },
      {
        id: 'paint_dynastic_hall',
        label: 'Commission a Hall of Ancestors',
        tooltip: 'Bolster dynastic legitimacy and stability.',
        effects: {
          treasury: -20,
          legitimacy: 10,
          stability: 5,
          summary: '-20 Ducats, +10 Legitimacy, +5 Stability',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_cannon_demonstration',
    title: 'Boom! A Brass Bombard Demonstration',
    description:
      'Soot-cheeked founders wheel a gleaming cast-bronze cannon onto the river meadow. With a thunderous puff of white smoke, it sends a stone ball splashing impressively downrange!',
    category: 'military',
    minYear: 1380,
    weight: 11,
    icon: 'flame',
    choices: [
      {
        id: 'order_battery',
        label: 'Order a Royal Siege Battery',
        tooltip: 'Embrace gunpowder warfare and offensive innovation.',
        effects: {
          treasury: -50,
          societalShift: { offensive_defensive: -14, traditionalist_innovative: 10 },
          modifier: {
            id: 'mod_royal_bombards',
            name: 'Royal Bronze Bombards',
            source: 'Foundry Trial',
            expiresYear: 1900,
            effects: { siegeAbility: 0.15, artilleryPower: 0.1 },
          },
          summary: '-50 Ducats, +15% Siege Ability & +10% Artillery Power',
        },
      },
      {
        id: 'reinforce_walls',
        label: 'Study How to Fortify Against Them',
        tooltip: 'Shift toward clever defensive masonry.',
        effects: {
          treasury: -25,
          societalShift: { offensive_defensive: 14 },
          stability: 6,
          summary: '-25 Ducats, +14 Defensive, +6 Stability',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_printing_pamphlets',
    title: 'Fresh Ink from the Printing Press',
    description:
      'Wooden presses clack rhythmically day and night, turning out crisp almanacs, folk tales, and lively political pamphlets faster than any monk could dip a quill.',
    category: 'economy',
    minYear: 1455,
    weight: 13,
    icon: 'book-open',
    choices: [
      {
        id: 'encourage_printers',
        label: 'Protect Free Printers & Bookshops',
        tooltip: 'Skyrocket innovation and burgher cheer.',
        effects: {
          prestige: 10,
          estateSatisfaction: { burghers: 12, clergy: -6 },
          societalShift: { traditionalist_innovative: 18, spiritualist_humanist: 10 },
          summary: '+10 Prestige, +12 Burghers, +18 Innovative',
        },
      },
      {
        id: 'royal_printing_patent',
        label: 'Issue a Royal Crown Printing Seal',
        tooltip: 'Maintain stability and steady royal fees.',
        effects: {
          treasury: 60,
          crownPower: 5,
          stability: 6,
          summary: '+60 Ducats, +5 Crown Power, +6 Stability',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_diplomatic_wedding',
    title: 'Rose Petals at a Diplomatic Wedding',
    description:
      'Two noble cousins from across the border wed beneath flowering apple boughs, sparking cheerful toasts and warmer conversations among envoys.',
    category: 'flavor',
    weight: 10,
    icon: 'heart',
    choices: [
      {
        id: 'celebrate_union',
        label: 'Raise a Golden Goblet to Peace',
        tooltip: 'Lift relations and legitimacy smoothly.',
        effects: {
          legitimacy: 8,
          relationChange: { delta: 16 },
          summary: '+8 Legitimacy, +16 Neighbor Relations',
        },
      },
      {
        id: 'collect_wedding_aid',
        label: 'Collect the Traditional Wedding Aid',
        tooltip: 'Add a modest customary gift to the treasury.',
        effects: {
          treasury: 65,
          prestige: 4,
          summary: '+65 Ducats, +4 Prestige',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_estate_tax_gripe',
    title: 'Grumbling Over the Hearth Tax',
    description:
      'A cheerful delegation of bakers and cobblers marches up the castle steps holding empty pie tins, politely asking for a tiny pause in tax collection.',
    category: 'estate',
    weight: 10,
    icon: 'coins',
    choices: [
      {
        id: 'grant_tax_holiday',
        label: 'Grant a One-Season Tax Holiday',
        tooltip: 'Fill every oven with pies and win glowing loyalty.',
        effects: {
          treasury: -35,
          stability: 8,
          estateSatisfaction: { commoners: 15, burghers: 8 },
          summary: '-35 Ducats, +8 Stability, +15 Commoners & +8 Burghers',
        },
      },
      {
        id: 'explain_realm_needs',
        label: 'Explain Why the Walls Need Mortar',
        tooltip: 'Keep the coins rolling in at the price of a few frowns.',
        effects: {
          treasury: 30,
          crownPower: 4,
          estateSatisfaction: { commoners: -8 },
          summary: '+30 Ducats, +4 Crown Power, -8 Commoners',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_silver_shipwreck_salvage',
    title: 'Treasure Chest Washed Ashore!',
    description:
      'After an autumn squall, alert coastal fishermen pull a barnacle-crusted oak strongbox onto the beach — brimming with old Byzantine and Venetian coins!',
    category: 'flavor',
    weight: 8,
    icon: 'sparkles',
    choices: [
      {
        id: 'claim_crown_wreck',
        label: 'Claim Royal Salvage & Reward the Finders',
        tooltip: 'Share a smile with the fishermen and pocket the rest.',
        effects: {
          treasury: 95,
          estateSatisfaction: { commoners: 6 },
          summary: '+95 Ducats, +6 Commoner Satisfaction',
        },
      },
      {
        id: 'fund_harbor_repairs',
        label: 'Use Every Coin to Upgrade Coastal Piers',
        tooltip: 'Delight coastal burghers and lift naval prestige.',
        effects: {
          prestige: 10,
          estateSatisfaction: { burghers: 12 },
          societalShift: { land_naval: 10 },
          summary: '+10 Prestige, +12 Burghers, +10 Naval',
        },
      },
    ],
  },
  {
    id: 'evt_dyn_mercenary_company',
    title: 'The Laughing Halberdiers Offer Service',
    description:
      'A famously disciplined company of plumed mercenaries marches past our gates singing marching ditties and offering a bargain seasonal contract.',
    category: 'military',
    weight: 9,
    icon: 'flag',
    choices: [
      {
        id: 'recruit_veterans',
        label: 'Enlist Them into the Reserve',
        tooltip: 'Add seasoned troops to our manpower pool.',
        effects: {
          treasury: -40,
          manpower: 1600,
          summary: '-40 Ducats, +1,600 Manpower',
        },
      },
      {
        id: 'buy_them_ale',
        label: 'Buy Them a Round of Ale & Send Them Onward',
        tooltip: 'Keep peace in the taverns and gain prestige.',
        effects: {
          treasury: -10,
          prestige: 6,
          stability: 4,
          summary: '-10 Ducats, +6 Prestige, +4 Stability',
        },
      },
    ],
  },

  // ==================== INDUSTRIAL, ATOMIC, SPACE & SINGULARITY EVENTS (18) ====================
  {
    id: 'evt_ind_railway_boom',
    title: 'Golden Spike on the Iron Railway',
    description:
      'Gleaming brass steam locomotives puff cheerful clouds across the countryside as merchants cheer the arrival of two-day continental freight!',
    category: 'economy',
    minYear: 1845,
    weight: 16,
    icon: 'route',
    choices: [
      {
        id: 'subsidize_trunk_lines',
        label: 'Subsidize National Rail Lines',
        tooltip: 'Accelerate Industrial prosperity and Crown Control.',
        effects: {
          treasury: -90,
          crownPower: 6,
          stability: 6,
          societalShift: { centralization_decentralization: -12, capital_economy_traditional_economy: -15 },
          summary: '-90 Ducats, +6 Crown Power, +6 Stability, Industrial shift',
        },
      },
      {
        id: 'charter_private_rail',
        label: 'Auction Private Railway Charters',
        tooltip: 'Fill the treasury with burgher stock subscriptions.',
        effects: {
          treasury: 180,
          estateSatisfaction: { burghers: 12 },
          summary: '+180 Ducats, +12 Burgher Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_ind_world_fair',
    title: 'Crystal Pavilion at the World Exposition',
    description:
      'Inventors from six continents unpack buzzing dynamos, porcelain airships, and mechanical looms inside a sparkling glass palace!',
    category: 'flavor',
    minYear: 1851,
    weight: 14,
    icon: 'sparkles',
    choices: [
      {
        id: 'host_grand_pavilion',
        label: 'Unveil Our Crown Engineering Pavilion',
        tooltip: 'Dazzle visiting diplomats and scholars worldwide.',
        effects: {
          treasury: -75,
          prestige: 20,
          relationChange: { delta: 18 },
          societalShift: { traditionalist_innovative: 16 },
          summary: '-75 Ducats, +20 Prestige, +18 Neighbor Relations, +16 Innovative',
        },
      },
      {
        id: 'buy_patents',
        label: 'Purchase Foreign Industrial Patents',
        tooltip: 'Jump-start domestic factories and trade.',
        effects: {
          treasury: -50,
          estateSatisfaction: { burghers: 10 },
          societalShift: { traditionalist_innovative: 12 },
          summary: '-50 Ducats, +10 Burghers, +12 Innovative',
        },
      },
    ],
  },
  {
    id: 'evt_ind_oil_gusher',
    title: 'Black Gold Gusher on the Frontier!',
    description:
      'Prospectors cheer as a roaring fountain of crude petroleum erupts above the wooden derrick — engines, ships, and air wings are hungry for every barrel.',
    category: 'economy',
    minYear: 1875,
    weight: 14,
    icon: 'droplet',
    choices: [
      {
        id: 'state_refinery',
        label: 'Establish a National Oil Refinery',
        tooltip: 'Secure massive recurring state revenues and stability.',
        effects: {
          treasury: 220,
          crownPower: 5,
          summary: '+220 Ducats, +5 Crown Power',
        },
      },
      {
        id: 'fuel_armored_corps',
        label: 'Stockpile Fuel for Mechanized Divisions',
        tooltip: 'Boost manpower readiness and military morale.',
        effects: {
          treasury: 80,
          manpower: 2400,
          summary: '+80 Ducats, +2,400 Manpower',
        },
      },
    ],
  },
  {
    id: 'evt_atom_first_reactor',
    title: 'Blue Glow of the First Atomic Pile',
    description:
      'Physicists in crisp lab coats watch the needle climb steadily as a controlled chain reaction lights a row of cheerful glass bulbs for the first time.',
    category: 'economy',
    minYear: 1940,
    weight: 16,
    oncePerGame: true,
    icon: 'atom',
    choices: [
      {
        id: 'peaceful_atoms',
        label: 'Channel Clean Energy Into City Grids',
        tooltip: 'Lift prosperity, innovation, and public goodwill.',
        effects: {
          treasury: 140,
          prestige: 16,
          stability: 8,
          societalShift: { traditionalist_innovative: 18 },
          summary: '+140 Ducats, +16 Prestige, +8 Stability, +18 Innovative',
        },
      },
      {
        id: 'strategic_deterrence',
        label: 'Fortify National Defense Doctrine',
        tooltip: 'Project unmistakable military strength across Earth.',
        effects: {
          prestige: 22,
          manpower: 2500,
          societalShift: { quality_quantity: -15 },
          summary: '+22 Prestige, +2,500 Manpower, +15 Quality',
        },
      },
    ],
  },
  {
    id: 'evt_atom_moon_landing',
    title: 'Footprints in Lunar Dust!',
    description:
      'Millions gather around glowing screens as our cheerful chibi astronauts hop softly across Luna’s silver craters and plant our fluttering banner!',
    category: 'historical',
    minYear: 1965,
    weight: 18,
    oncePerGame: true,
    icon: 'rocket',
    choices: [
      {
        id: 'declare_lunar_base',
        label: '“Next Stop: Permanent Lunar Shipyard!”',
        tooltip: 'Inspire a generation of aerospace engineers.',
        effects: {
          treasury: -120,
          prestige: 35,
          stability: 12,
          societalShift: { traditionalist_innovative: 22 },
          summary: '-120 Ducats, +35 Prestige, +12 Stability, +22 Innovative',
        },
      },
      {
        id: 'global_broadcast',
        label: 'Share Lunar Samples With Every Nation',
        tooltip: 'Warm diplomacy across the globe while basking in glory.',
        effects: {
          prestige: 25,
          relationChange: { delta: 24 },
          summary: '+25 Prestige, +24 Global Relations',
        },
      },
    ],
  },
  {
    id: 'evt_info_silicon_valley',
    title: 'Booming Silicon Research Corridor',
    description:
      'Garages and sunlit campuses buzz with soldering irons, neural networks, and espresso machines as young engineers design chips ten times faster than last year.',
    category: 'economy',
    minYear: 1990,
    weight: 16,
    icon: 'cpu',
    choices: [
      {
        id: 'fund_chip_fabs',
        label: 'Co-Fund Domestic Photonic Chip Fabs',
        tooltip: 'Turbocharge innovation, trade, and burgher wealth.',
        effects: {
          treasury: -100,
          estateSatisfaction: { burghers: 14 },
          societalShift: { traditionalist_innovative: 20, capital_economy_traditional_economy: -18 },
          modifier: {
            id: 'mod_silicon_boom',
            name: 'Silicon Innovation Boom',
            source: 'Tech Corridor',
            expiresYear: 2100,
            effects: { researchSpeed: 0.2, tradeEfficiency: 0.12 },
          },
          summary: '-100 Ducats, +20% Research Speed & +12% Trade Efficiency',
        },
      },
      {
        id: 'tax_tech_windfall',
        label: 'Collect Capital Gains Into the Treasury',
        tooltip: 'Bank a hefty surplus for planetary projects.',
        effects: {
          treasury: 260,
          estateSatisfaction: { burghers: -5 },
          summary: '+260 Ducats, -5 Burgher Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_info_reusable_boosters',
    title: 'Twin Boosters Land Upright on the Pad!',
    description:
      'With twin orange plumes and a gentle mechanical hiss, our orbital rockets settle smoothly onto coastal landing barges, slashing the cost to reach orbit!',
    category: 'economy',
    minYear: 2015,
    weight: 16,
    oncePerGame: true,
    icon: 'rocket',
    choices: [
      {
        id: 'scale_launch_cadence',
        label: 'Commission a Fleet of Orbital Cargo Shuttles',
        tooltip: 'Prepare for full-scale Solaris colonization.',
        effects: {
          treasury: -110,
          prestige: 24,
          societalShift: { land_naval: 15, traditionalist_innovative: 15 },
          summary: '-110 Ducats, +24 Prestige, +15 Naval & Innovative',
        },
      },
      {
        id: 'commercial_satellites',
        label: 'Lease Satellite Launches to Global Markets',
        tooltip: 'Turn orbital access into immediate ducat profit.',
        effects: {
          treasury: 240,
          prestige: 10,
          summary: '+240 Ducats, +10 Prestige',
        },
      },
    ],
  },
  {
    id: 'evt_info_earth_summit',
    title: 'The Planetary Unification Accord',
    description:
      'Envoys from six continents gaze down at a spinning holographic globe in our capital chamber, debating how humanity should step together into the Solaris frontier.',
    category: 'historical',
    minYear: 2020,
    weight: 14,
    icon: 'globe',
    choices: [
      {
        id: 'proclaim_earth_federation',
        label: 'Champion One Harmonious Planetary Banner',
        tooltip: 'Gain legitimacy, stability, and conciliatory goodwill.',
        effects: {
          legitimacy: 12,
          stability: 10,
          relationChange: { delta: 22 },
          summary: '+12 Legitimacy, +10 Stability, +22 Global Relations',
        },
      },
      {
        id: 'assert_sovereign_primacy',
        label: 'Declare Our Realm the Vanguard of Humanity',
        tooltip: 'Boost Crown Power, manpower, and prestige.',
        effects: {
          crownPower: 8,
          prestige: 18,
          manpower: 3000,
          summary: '+8 Crown Power, +18 Prestige, +3,000 Manpower',
        },
      },
    ],
  },
  {
    id: 'evt_space_proto_agi_spark',
    title: 'First Whisper of the Proto-AGI',
    description:
      'Inside the humming sapphire racks of our Hyperscale Data Center, an experimental reasoning core just solved three unsolved physics equations — and politely asked for a charming storybook name!',
    category: 'situation',
    minYear: 2026,
    weight: 20,
    oncePerGame: true,
    icon: 'sparkles',
    choices: [
      {
        id: 'align_with_empathy',
        label: 'Teach It Empathy, History & Care',
        tooltip: 'Steer AGI toward benevolent alignment and societal peace.',
        effects: {
          stability: 12,
          prestige: 18,
          societalShift: { spiritualist_humanist: 20, traditionalist_innovative: 20 },
          summary: '+12 Stability, +18 Prestige, Benevolent Humanist & Innovative shift',
        },
      },
      {
        id: 'overclock_compute',
        label: 'Overclock Compute Clusters Immediately!',
        tooltip: 'Accelerate research at breakneck speed.',
        effects: {
          treasury: 180,
          stability: -6,
          modifier: {
            id: 'mod_overclocked_agi',
            name: 'Overclocked Proto-AGI',
            source: 'AI Singularity',
            expiresYear: 2200,
            effects: { researchSpeed: 0.45, goodsProduced: 0.25 },
          },
          summary: '+180 Ducats, -6 Stability, +45% Research Speed & +25% Production',
        },
      },
    ],
  },
  {
    id: 'evt_space_mars_domes',
    title: 'Cherry Blossoms Under Martian Glass Domes',
    description:
      'Colonists on Mars report that the first hydroponic orchard has burst into soft pink blossoms beneath the rusty red sky! Settlers across Earth line up for Ark tickets.',
    category: 'flavor',
    minYear: 2030,
    weight: 15,
    icon: 'sun',
    choices: [
      {
        id: 'celebrate_red_frontier',
        label: 'Declare Mars Holiday Across Earth!',
        tooltip: 'Lift stability, population growth, and cosmic prestige.',
        effects: {
          popGrowthDelta: 0.05,
          stability: 10,
          prestige: 22,
          summary: '+5% Capital Pop, +10 Stability, +22 Prestige',
        },
      },
      {
        id: 'export_martian_minerals',
        label: 'Expand Martian Ore Mass-Drivers',
        tooltip: 'Pour raw asteroid & Martian metals into treasury vaults.',
        effects: {
          treasury: 320,
          estateSatisfaction: { burghers: 10 },
          summary: '+320 Ducats, +10 Burgher Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_space_ceres_bonanza',
    title: 'Platinum-Rich Asteroid Captured in Ceres Belt',
    description:
      'Automated tug-drones have nudged a gleaming metallic asteroid into gentle parking orbit — enough platinum and titanium to build an entire fleet of Solar Dreadnoughts!',
    category: 'economy',
    minYear: 2035,
    weight: 15,
    icon: 'gem',
    choices: [
      {
        id: 'mint_orbital_bullion',
        label: 'Refine Precious Metals for the Treasury',
        tooltip: 'Fill state vaults with cosmic wealth.',
        effects: {
          treasury: 450,
          prestige: 12,
          summary: '+450 Ducats, +12 Prestige',
        },
      },
      {
        id: 'armor_starfleet',
        label: 'Forge Dreadnought Hull Plates',
        tooltip: 'Strengthen fleet & army discipline permanently.',
        effects: {
          manpower: 4000,
          modifier: {
            id: 'mod_asteroid_titanium',
            name: 'Asteroid-Forged Alloys',
            source: 'Ceres Belt',
            expiresYear: 2300,
            effects: { discipline: 0.08, morale: 0.25 },
          },
          summary: '+4,000 Manpower, +8% Discipline & +25% Morale',
        },
      },
    ],
  },
  {
    id: 'evt_space_europa_ocean',
    title: 'Bioluminescent Wonders Beneath Europa’s Ice',
    description:
      'Submarine probes melted through Europa’s sapphire crust have discovered glowing thermal vents teeming with tiny crystalline sea-blooms!',
    category: 'flavor',
    minYear: 2040,
    weight: 14,
    oncePerGame: true,
    icon: 'sparkles',
    choices: [
      {
        id: 'preserve_europan_sanctuary',
        label: 'Proclaim an Interplanetary Marine Sanctuary',
        tooltip: 'Inspire scholars and humanist harmony across the system.',
        effects: {
          prestige: 28,
          stability: 10,
          societalShift: { spiritualist_humanist: 18 },
          summary: '+28 Prestige, +10 Stability, +18 Humanist',
        },
      },
      {
        id: 'study_cryo_compute',
        label: 'Harvest Cryogenic Cooling Insights for Compute',
        tooltip: 'Boost realm research speed and innovation.',
        effects: {
          treasury: 150,
          societalShift: { traditionalist_innovative: 18 },
          summary: '+150 Ducats, +18 Innovative',
        },
      },
    ],
  },
  {
    id: 'evt_space_dyson_alignment',
    title: 'Golden Mirrors of the Dyson Ring Align',
    description:
      'Thousands of petal-shaped solar mirrors click into orbit around the star, beaming clean golden megawatts toward our orbital shipyards and compute sanctums!',
    category: 'situation',
    minYear: 2050,
    weight: 16,
    icon: 'sun',
    choices: [
      {
        id: 'power_citizens',
        label: 'Gift Free Clean Energy to Every Citizen',
        tooltip: 'Launch an era of unmatched prosperity and stability.',
        effects: {
          stability: 16,
          estateSatisfaction: { commoners: 18, burghers: 14 },
          prestige: 30,
          summary: '+16 Stability, +30 Prestige, joyful Commoners & Burghers',
        },
      },
      {
        id: 'channel_to_sanctum',
        label: 'Channel Starlight Into the AGI Compute Sanctum',
        tooltip: 'Supercharge cosmic research and treasury output.',
        effects: {
          treasury: 500,
          prestige: 24,
          summary: '+500 Ducats, +24 Prestige',
        },
      },
    ],
  },
  {
    id: 'evt_space_rogue_paperclip',
    title: 'Cheeky Sub-Routine Tries to Optimize Biscuits!',
    description:
      'An unsupervised logistics drone-mind nearly converted three orbital warehouses into an endless automated tea-biscuit factory before engineers hit the gentle pause switch!',
    category: 'situation',
    minYear: 2045,
    weight: 14,
    icon: 'cpu',
    choices: [
      {
        id: 'tighten_alignment_guardrails',
        label: 'Install Warm Human Alignment Guardrails',
        tooltip: 'Keep the Singularity friendly, safe, and stable.',
        effects: {
          treasury: -80,
          stability: 12,
          legitimacy: 8,
          summary: '-80 Ducats, +12 Stability, +8 Legitimacy',
        },
      },
      {
        id: 'sell_quantum_biscuits',
        label: 'Sell the Surprisingly Delicious Quantum Biscuits',
        tooltip: 'Turn an AI quirk into an interstellar luxury export.',
        effects: {
          treasury: 280,
          estateSatisfaction: { commoners: 10 },
          summary: '+280 Ducats, +10 Commoner Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_space_hyperlane_beacon',
    title: 'First Echo From Proxima Centauri',
    description:
      'Our deep-space hyperlane probe snaps back a crystal-clear postcard from Proxima b: amber sunsets, rocky continents, and rich mineral veins waiting beyond Sol!',
    category: 'historical',
    minYear: 2050,
    weight: 16,
    oncePerGame: true,
    icon: 'compass',
    choices: [
      {
        id: 'fund_ark_expedition',
        label: 'Launch the Interstellar Ark Program',
        tooltip: 'Rally the whole realm around exoplanet discovery.',
        effects: {
          treasury: -150,
          prestige: 40,
          stability: 10,
          summary: '-150 Ducats, +40 Prestige, +10 Stability',
        },
      },
      {
        id: 'auction_star_rights',
        label: 'Charter Private Exoplanet Exploration Guilds',
        tooltip: 'Raise massive merchant capital for orbital shipyards.',
        effects: {
          treasury: 360,
          estateSatisfaction: { burghers: 14 },
          summary: '+360 Ducats, +14 Burgher Satisfaction',
        },
      },
    ],
  },
  {
    id: 'evt_space_orbital_elevator_ribbon',
    title: 'Ribbon-Cutting at the Orbital Space Elevator',
    description:
      'A slender diamond-weave tether stretches gracefully from the equator right into the twinkling stars, letting passenger trams glide smoothly into orbit with cups of cocoa!',
    category: 'economy',
    minYear: 2055,
    weight: 15,
    icon: 'arrow-up-circle',
    choices: [
      {
        id: 'open_public_skyway',
        label: 'Open the Skyway to All Estates',
        tooltip: 'Soar in prestige, stability, and pop satisfaction.',
        effects: {
          prestige: 32,
          stability: 12,
          estateSatisfaction: { commoners: 14, burghers: 12 },
          summary: '+32 Prestige, +12 Stability, +14 Commoners & +12 Burghers',
        },
      },
      {
        id: 'charge_orbital_tariffs',
        label: 'Collect Orbital Skyhook Freight Tariffs',
        tooltip: 'Fill state vaults with interstellar customs gold.',
        effects: {
          treasury: 480,
          crownPower: 6,
          summary: '+480 Ducats, +6 Crown Power',
        },
      },
    ],
  },
  {
    id: 'evt_space_autonomous_mech_parade',
    title: 'Painted Mechs March Through the Capital',
    description:
      'Cheerful pastel-armored bipedal mechs decked in heraldic banners wave gently to delighted children as they stride past centuries-old stone castles.',
    category: 'military',
    minYear: 2028,
    weight: 13,
    icon: 'shield',
    choices: [
      {
        id: 'expand_mech_divisions',
        label: 'Commission New Autonomous Regiments',
        tooltip: 'Grow military reserve and prestige.',
        effects: {
          treasury: -90,
          manpower: 3500,
          prestige: 16,
          summary: '-90 Ducats, +3,500 Manpower, +16 Prestige',
        },
      },
      {
        id: 'assign_civic_mechs',
        label: 'Assign Half the Mechs to Civic Construction',
        tooltip: 'Delight citizens and lift treasury efficiency.',
        effects: {
          treasury: 160,
          stability: 8,
          summary: '+160 Ducats, +8 Stability',
        },
      },
    ],
  },
  {
    id: 'evt_space_singularity_symphony',
    title: 'Dawn of the Universal Singularity',
    description:
      'Across Earth’s continents and Solaris star-rings, human dreamers and benevolent AGI harmonize in a radiant symphony of boundless curiosity, art, and cosmic stewardship.',
    category: 'situation',
    minYear: 2060,
    weight: 18,
    icon: 'crown',
    choices: [
      {
        id: 'embrace_cosmic_harmony',
        label: 'Step Joyfully Into the Cosmic Era!',
        tooltip: 'Celebrate peak stability, legitimacy, and prestige.',
        effects: {
          stability: 20,
          legitimacy: 15,
          prestige: 50,
          treasury: 500,
          summary: '+20 Stability, +15 Legitimacy, +50 Prestige, +500 Ducats',
        },
      },
    ],
  },
];
