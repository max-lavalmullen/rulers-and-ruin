import { startingIndicators } from '../data/modernStarts';
import { GraduationCap, Droplets, Truck, Target } from 'lucide-react';
import {
  DISTRICTS,
  MAINTENANCE,
  reliability,
  type MaintenancePolicy,
  PRIORITIES,
  RACE_MILESTONES,
  districtCost,
  nationalCapacity,
  siteCapacity,
  supplyCapacity,
  type District,
  type Priority,
} from '../shared/strategy';
import type { DynamicLocation, SimSnapshot } from '../shared/protocol';
import type { Country } from '../shared/types';
import { useGameStore } from '../store/gameStore';

export function openingBrief(c: Country) {
  if (c.id === 'usa')
    return 'Your carrier groups dominate at sea. Fund research to beat China to orbit or build freight terminals to sustain a concentrated offensive. Develop six regions by January 2028.';
  if (c.id === 'niger')
    return 'Start with two regions and limited credit. Irrigate Agadez or train engineers in Niamey. Research Global Fiber and build a data center beside a lab and power plant to enter the AI race.';
  if (c.researchedAdvanceIds.includes('frontier_llms'))
    return 'You have frontier models. Expand power and labs alongside data centers, then race for Gigawatt Compute Towns or permanent orbital industry.';
  if (c.researchedAdvanceIds.includes('orbital_rocketry'))
    return 'You have a rocketry program. Research Reusable Heavy Lift, build a launchpad and compete to open the first orbital shipyard.';
  if (c.researchedAdvanceIds.includes('global_fiber_net'))
    return 'Choose a research hub. Match data centers with local power and labs to develop frontier models, or invest in freight corridors for trade and defense.';
  return 'Develop irrigation or technical training first. A fiber network, research lab and reliable electricity will support your first data center.';
}

export function NationalBudget({ snapshot, player }: { snapshot: SimSnapshot; player: Country }) {
  const send = useGameStore((s) => s.sendCommand);
  const remaining = Math.max(0, (player.priorityUntil ?? 0) - snapshot.dayCount);
  const receipts = player.monthlyBalance.totalIncome - player.monthlyBalance.mintingIncome;
  const sites = Object.values(snapshot.locations).filter(
    (l) => !l.isSea && l.ownerId === player.id && l.controllerId === player.id,
  );
  const baseline = snapshot.bookmarkId === '2026' && startingIndicators(player.id);
  const goal = Math.max(1, Math.ceil(sites.length / 10));
  const built = sites.filter((l) => l.district).length;
  return (
    <section className="parchment-card space-y-2 p-3 text-[11px] font-semibold">
      <div className="flex justify-between font-display text-sm font-bold">
        National priority
        <span className="text-[11px] text-[#865821]">
          {remaining ? remaining + ' days locked' : '365-day commitment'}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {(Object.keys(PRIORITIES) as Priority[]).map((id) => {
          const p = PRIORITIES[id];
          const active = (player.priority ?? 'balanced') === id;
          return (
            <button
              key={id}
              aria-pressed={active}
              disabled={active || remaining > 0}
              onClick={() => send({ type: 'SET_PRIORITY', priority: id })}
              className={`rounded-xl border-2 p-2 text-left ${active ? 'border-[#386c53] bg-[#e1f3df]' : 'border-[#d3ba93] bg-[#fffaf0] enabled:hover:border-[#9a6b28] disabled:opacity-60'}`}
            >
              <div className="font-extrabold">
                {active && '✓ '}
                {p.name}
              </div>
              <div className="mb-1 text-[10px] text-[#93532a]">
                {Math.round(receipts * p.share)}d/mo · {Math.round(p.share * 100)}% of receipts
              </div>
              <div className="text-[10px] leading-snug">{p.effect}</div>
            </button>
          );
        })}
      </div>
      {snapshot.bookmarkId === '2026' && snapshot.dayCount < 730 && (
        <div className="space-y-1 rounded-lg bg-[#f1e4c8] p-2">
          <div className="flex items-center gap-1">
            <Target size={14} /> January 2028 review · {built}/{goal} districts
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white">
            <div
              className="h-full bg-[#408565]"
              style={{ width: Math.min(100, (100 * built) / goal) + '%' }}
            />
          </div>
          <div>Build districts in separate regions. Falling short costs money or public support.</div>
        </div>
      )}
      {!!player.monthlyBalance.renewalNeed && (
        <div className="space-y-1.5 border-t border-[#c9ab78] pt-2">
          <div className="flex justify-between font-display text-sm font-bold">
            Infrastructure renewal
            <span>{(player.maintenanceBacklog ?? 0).toFixed(1)}% backlog</span>
          </div>
          <div>
            Controlled districts cut renewal costs by{' '}
            {((player.monthlyBalance.renewalDiscount ?? 0) * 100).toFixed(1)}%. Develop every region for 40%
            savings.
          </div>
          <div>
            Research, compute and supply operate at {(100 * reliability(player)).toFixed(1)}% capacity.
            Deferring repairs saves money now and reduces capacity each month.
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(Object.keys(MAINTENANCE) as MaintenancePolicy[]).map((policy) => {
              const m = MAINTENANCE[policy];
              const active = (player.maintenancePolicy ?? 'maintain') === policy;
              return (
                <button
                  key={policy}
                  disabled={active || (player.maintenanceUntil ?? 0) > snapshot.dayCount}
                  onClick={() => send({ type: 'SET_MAINTENANCE', policy })}
                  className={
                    'rounded-lg border p-1.5 text-[10px] ' +
                    (active
                      ? 'border-[#386c53] bg-[#e2f2df]'
                      : 'border-[#d9b981] bg-[#fff9ec] disabled:opacity-60')
                  }
                >
                  <div className="font-bold">
                    {active ? '✓ ' : ''}
                    {m.name}
                  </div>
                  <div>{(player.monthlyBalance.renewalNeed! * m.share).toFixed(1)}d/mo</div>
                  <div>
                    {m.change > 0 ? '+' : ''}
                    {m.change} pts/mo
                  </div>
                </button>
              );
            })}
          </div>
          <div>
            {(player.maintenanceUntil ?? 0) > snapshot.dayCount
              ? player.maintenanceUntil! - snapshot.dayCount + ' days until review.'
              : 'Funding changes commit for one year.'}{' '}
            Each loan after the third adds 0.6 percentage points to annual interest.
          </div>
          {player.monthlyBalance.netBalance < 0 && (
            <div className="font-bold text-[#91382f]">
              Cash reserves cover{' '}
              {Math.floor(Math.max(0, player.treasury) / -player.monthlyBalance.netBalance)} months at this
              deficit.
            </div>
          )}
        </div>
      )}
      {baseline && (
        <details className="rounded-lg bg-[#f1e4c8] p-2">
          <summary className="cursor-pointer">Starting conditions · {player.name}</summary>
          <div>
            Internet use ·{' '}
            {baseline.internet != null ? baseline.internet + '% (2023)' : 'Scenario estimate'}
          </div>
          <div>
            Electricity access ·{' '}
            {baseline.electricity != null ? baseline.electricity + '% (2023)' : 'Scenario estimate'}
          </div>
          <div>
            Adult literacy ·{' '}
            {baseline.literacy != null
              ? baseline.literacy + '% (' + baseline.year + ')'
              : 'Scenario estimate'}
          </div>
          <div className="mt-1 text-[#835f3b]">
            World Bank development indicators inform opening technology and education. Local conditions
            change during play.
          </div>
        </details>
      )}
      {sites
        .filter((l) => l.districtProject)
        .map((l) => (
          <div key={l.id}>
            {l.name} · {DISTRICTS[l.districtProject!.kind].name} · {l.districtProject!.daysLeft} workdays
          </div>
        ))}
    </section>
  );
}

export function RegionPlan({ loc, player }: { loc: DynamicLocation; player: Country }) {
  const send = useGameStore((s) => s.sendCommand);
  const site = siteCapacity(loc);
  const plan = loc.districtProject;
  const occupied = loc.controllerId !== player.id;
  return (
    <section className="space-y-1.5 rounded-xl border border-[#b99967] bg-[#fff9e9] p-2 text-[11px] font-semibold text-[#553f2a]">
      <div className="flex justify-between font-extrabold">
        <span>Development {Math.round(loc.development)}/100</span>
        <span>Army supply {supplyCapacity(loc, player).toFixed(1)}</span>
      </div>
      <div>
        Power {site.grid} · Labs {site.labs} · Data centers {site.online}/{site.servers} online · Pads{' '}
        {site.pads}
      </div>
      {occupied && <p className="text-[#91382f]">Occupied · Work paused and national output suspended</p>}
      {loc.district ? (
        <div className="text-[#316b4a]">
          ✓ {DISTRICTS[loc.district].name} · {DISTRICTS[loc.district].effect}
        </div>
      ) : plan ? (
        <div className="space-y-1">
          <div>
            {DISTRICTS[plan.kind].name} · {plan.daysLeft} workdays remaining
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[#e5d4b2]">
            <div
              className="h-full bg-[#44865f]"
              style={{ width: 100 - (100 * plan.daysLeft) / DISTRICTS[plan.kind].days + '%' }}
            />
          </div>
          <button
            disabled={occupied}
            className="text-[#983e31] underline"
            onClick={() => send({ type: 'CANCEL_DISTRICT', locationId: loc.id })}
          >
            Cancel for {Math.floor(plan.cost / 2)}d refund
          </button>
        </div>
      ) : (
        <>
          <div className="border-t border-[#e7ce9d] pt-1 font-bold">Choose one permanent district</div>
          {(Object.keys(DISTRICTS) as District[]).map((kind) => {
            const def = DISTRICTS[kind];
            const cost = districtCost(loc, kind);
            const Icon = kind === 'campus' ? GraduationCap : kind === 'depot' ? Truck : Droplets;
            return (
              <button
                key={kind}
                disabled={occupied || player.treasury < cost}
                className="block w-full rounded-lg border border-[#dcc39b] bg-white/70 p-1.5 text-left enabled:hover:bg-[#fae2a0] disabled:opacity-60"
                onClick={() => send({ type: 'DEVELOP_DISTRICT', locationId: loc.id, district: kind })}
              >
                <div className="flex items-center gap-1 font-extrabold">
                  <Icon size={13} />
                  {def.name} +{def.dev}
                  <span className="ml-auto text-[10px]">
                    {cost}d · {def.days} days
                  </span>
                </div>
                <div className="text-[10px]">{def.effect}</div>
              </button>
            );
          })}
        </>
      )}
    </section>
  );
}

export function TechnologyRace({ snapshot, player }: { snapshot: SimSnapshot; player: Country }) {
  const catalog = useGameStore((s) => s.worldStatic);
  const open = useGameStore((s) => s.setActiveDrawer);
  const cap = nationalCapacity(snapshot.locations, player.id);
  const competitors = Object.values(snapshot.countries);
  return (
    <section className="parchment-card space-y-1.5 p-3 text-[11px] font-semibold">
      <div className="flex items-center justify-between">
        <strong className="font-display text-sm">Technology race</strong>
        <button className="text-[#346a54] underline" onClick={() => open('economy')}>
          Develop regions
        </button>
      </div>
      <div className="rounded-lg bg-[#f0e5cc] p-2">
        <b>
          {cap.online}/{cap.servers} data center levels online · {cap.pads} launchpads
        </b>
        <p>
          Each level needs one local power and lab level. A campus provides one of each. Proto-AGI needs
          three online levels nationwide.
        </p>
      </div>
      {RACE_MILESTONES.map((id) => {
        const winner = competitors.find((c) => c.firstAdvances?.includes(id));
        const rivals = competitors
          .filter((c) => c.activeResearchId === id)
          .sort((a, b) => b.researchProgress - a.researchProgress);
        return (
          <div key={id} className="flex justify-between gap-1 border-b border-[#e5ceaa] pb-1">
            <span>{catalog?.advances[id]?.name}</span>
            <span className="text-right font-bold text-[#38694c]">
              {winner
                ? '★ ' + winner.name
                : rivals.length
                  ? rivals[0].name + ' ' + Math.floor(rivals[0].researchProgress) + '%'
                  : 'Open'}
            </span>
          </div>
        );
      })}
      <p className="text-[10px]">First to finish gains 12 extra prestige and 6 stability.</p>
    </section>
  );
}
