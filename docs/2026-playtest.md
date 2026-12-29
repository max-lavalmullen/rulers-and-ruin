# 2026 campaign playtest

Start a **fresh 2026 campaign**. Old campaigns keep their saved countries, buildings, technologies and fleets. New starting conditions only apply at world creation. Keep existing cloud saves separate from the preview.

## Two openings to compare

**United States** starts with carrier groups, frontier models, two online data center levels and three launchpad levels. Pick a national priority in Economy for the next 365 days. Research grants speed up the race but take 8% of monthly receipts. Public works speeds up construction. Try to finish six districts before January 2028 while beating rivals to a world first. Houston has power and researchers, so a data center there can bring a third level online.

**Niger** starts with two regions. A technical campus in Niamey trains workers and adds power and lab capacity. Irrigation in Agadez improves the local food balance and doubles the district's resource bonus in desert terrain. Complete one district before the review. Research Global Fiber, then build a data center at a site with power and a lab. Watch the budget before committing to another construction project.

Open **Economy → Starting conditions** to see which national indicators informed the opening. After 2028, compare a sustained research push with switching back to a balanced budget once your labs are established.

## What to watch

- **Economy** shows monthly public services, national priorities, space and AI spending. Every region has one permanent district. Before completion you can cancel for a 50% refund. Occupation suspends work.
- **Army** shows the share of supply needs met. All your formations in a location share capacity. Armor and spearhead orders increase demand. Compare one concentrated force with two forces on separate routes. Roads, airports, terminals and mobilization increase capacity. Supply shortages slow movement and planning, weaken combat and reduce reinforcement.
- **Tech** shows four races. The first country to finish a milestone gets an extra 12 prestige and 6 stability. Each data center level requires matching power and labs in that region. Losing a required site pauses research. The Institutions tab shows population coverage and the cost to embrace.
- **Space** opens a roadmap before the map unlocks. Research Reusable Heavy Lift, operate a launchpad and complete Orbital Colonization. Commission a colony ship after Lunar Bases, send it to Luna and settle. Expansion beyond Luna in the solar system needs Mars Starship Fleet. Build a shipyard on a colony to produce ships there.
- **AGI** requires three online data center levels and Proto-AGI research. Activate the core and review decisions every 90 days. Progress stops at 34% without Artificial General Intelligence and 69% without Recursive Self-Improvement. Victory requires the Singularity Core, recursive ascent, 100% progress, 250 compute, 40 alignment and a Dyson Collector Ring on a colony beyond Earth orbit. Launch the final decision manually.

## After the first review

**Infrastructure renewal** starts in 2028 and rises through 2037. Completed districts under your control reduce the national bill by up to 40% at full coverage. Deferring repairs costs 40% of routine upkeep and adds two backlog points a month. Routine funding removes half a point a month. Overhauls cost 150% and remove four points. Each backlog point costs half a percent of supply throughput, research and compute. Policy changes lock for 365 days. Colony support grows with population, distance tier and structures. Each loan beyond the third adds 0.6 percentage points to the annual rate on outstanding debt.

**Supply corridors** appear under each formation in Army. Expand the route to see the capital, intervening regions and destination. Armies share throughput on each link. The planner prefers land, allows allied territory and military access, and can deliver to a hostile front but cannot pass through it. Sea routes need unused naval transport capacity. Enemy blockades close sea zones. Cut-off armies receive up to 15% local supply. The model pools free transports nationally and uses regional roads and freight terminals. It does not simulate individual trains or convoy schedules.

**Rival programs** appear in Space even while your country is working toward launch. Each country can open its own Earth station. Rival expeditions spend treasury and minerals, carry escorts against defenses, found colonies, build shipyards and construct collectors. After settling, the AI waits three years before its next expedition. It favors routes of three hops or fewer from its yards until it researches advanced navigation. The first colony can go to a rival. Research Mars Starship Fleet to open alternative settlement sites. Neutral ships can share orbits. Earth orbit represents your station, while other colonies have exclusive ownership. The singularity is still a player-led program.

## Scenario data

The bundled snapshot covers 167 country IDs. World Bank World Development Indicators, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), retrieved December 29, 2026, rounded to one decimal. The game makes no runtime data requests.

- [Internet use](https://data.worldbank.org/indicator/IT.NET.USER.ZS) from ITU, 2023, available for 151 starts.
- [Electricity access](https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS), 2023, available for 164 starts.
- [Adult literacy](https://data.worldbank.org/indicator/SE.ADT.LITR.ZS) from UNESCO UIS, latest observation from 2015 through 2023, available for 107 starts.

Internet use below 30% or electricity access below 50% delays initial fiber deployment. Industrial clusters also check the 55% internet and 80% power thresholds where available. Literacy adjusts the education of population groups, so displayed local rates vary. Missing data falls back to scenario settings. These thresholds and sector specializations, starting forces, fiscal parameters and population scale are design choices. To regenerate the snapshot run `npx vite-node scripts/refresh-modern-starts.ts` and review changes before committing.

## Verification

Run `npm test -- tests/modern-strategy.test.ts tests/strategic-depth.test.ts` for the campaign checks. Run `npm run test:multiplayer` with Java 25 or newer to start isolated Auth and Firestore emulators under the demo project. This separate test exercises two signed-in SDK clients, room membership, country selection, game start, guest command delivery and simulation, host heartbeat, host transfer and departure. It does not exercise third-party login, reconnect or continuous synchronization of two live browser games. Both hosting sites use the same cloud project, so keep your main saves separate.
