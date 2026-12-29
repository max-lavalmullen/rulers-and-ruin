# 2026 campaign playtest

Start a **fresh 2026 campaign**. Old campaigns keep their saved countries, buildings, technologies and fleets. New starting conditions only apply at world creation. Keep existing cloud saves separate from the preview.

## Two openings to compare

**United States** starts with carrier groups, frontier models, two online data center levels and three launchpad levels. Pick a national priority in Economy for the next 365 days. Research grants speed up the race but take 8% of monthly receipts. Public works speeds up construction. Try to finish six districts before January 2028 while beating rivals to a world first. Houston has power and researchers, so a data center there can bring a third level online.

**Niger** starts with two regions. A technical campus in Niamey trains workers and adds power and lab capacity. Irrigation in Agadez improves the local food balance and doubles the district's resource bonus in desert terrain. Complete one district before the review. Research Global Fiber, then build a data center at a site with power and a lab. Watch the budget before committing to another construction project.

Starting technology, literacy, military weights, money and production are game balance assumptions. They are adjustable in the scenario and simulation code. These values should not be read as demographic or fiscal statistics.

## What to watch

- **Economy** shows monthly public services, national priorities, space and AI spending. Every region has one permanent district. Before completion you can cancel for a 50% refund. Occupation suspends work.
- **Army** shows the share of supply needs met. All your formations in a location share capacity. Armor and spearhead orders increase demand. Compare one concentrated force with two forces on separate routes. Roads, airports, terminals and mobilization increase capacity. Supply shortages slow movement and planning, weaken combat and reduce reinforcement.
- **Tech** shows four races. The first country to finish a milestone gets an extra 12 prestige and 6 stability. Each data center level requires matching power and labs in that region. Losing a required site pauses research. The Institutions tab shows population coverage and the cost to embrace.
- **Space** opens a roadmap before the map unlocks. Research Reusable Heavy Lift, operate a launchpad and complete Orbital Colonization. Commission a colony ship after Lunar Bases, send it to Luna and settle. Expansion beyond Luna in the solar system needs Mars Starship Fleet. Build a shipyard on a colony to produce ships there.
- **AGI** requires three online data center levels and Proto-AGI research. Activate the core and review decisions every 90 days. Progress stops at 34% without Artificial General Intelligence and 69% without Recursive Self-Improvement. Victory requires the Singularity Core, recursive ascent, 100% progress, 250 compute, 40 alignment and a Dyson Collector Ring on a colony beyond Earth orbit. Launch the final decision manually.

## Scope

The new competition covers research and investment. The existing space map and singularity remain player-centered. AI rivals do not conduct independent space campaigns. The supply model measures local transport capacity and coexists with carried rations. It does not trace continuous rail or convoy routes.

Run `npm test -- tests/modern-strategy.test.ts` for opening and progression checks. The late-game fixtures in `tests/qa-future-space.test.ts` isolate the advanced combat and victory rules.
