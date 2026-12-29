// ============================================================================
// EU5 Situations Panel — Black Death Tracker, Hundred Years' War,
// Rise of the Turks, Western Schism, Italian Wars & Reformation
// ============================================================================

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flame,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { FlagShield, ResourceIcon } from '../CuteIcons';
import { formatPop } from '../formatters';

export const SituationsPanel: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const sendCommand = useGameStore((s) => s.sendCommand);
  const setMapMode = useGameStore((s) => s.setMapMode);
  const focusLocation = useGameStore((s) => s.focusLocation);

  if (!snapshot) return null;
  const player = snapshot.countries[snapshot.playerCountryId];
  if (!player) return null;

  const situations = Object.values(snapshot.situations).sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    if (a.resolved !== b.resolved) return a.resolved ? 1 : -1;
    return a.startYear - b.startYear;
  });

  return (
    <div className="space-y-3 text-xs">
      <div className="parchment-card flex items-center justify-between px-3 py-2 text-[11px] font-semibold text-[#5e4430]">
        <span>
          Historic Situations reshape the Old World across the 500-year campaign.
        </span>
      </div>

      {situations.map((sit) => {
        const isBlackDeath = sit.id === 'black_death';
        const scoreEntries = sit.scoreByCountry
          ? Object.entries(sit.scoreByCountry).sort((a, b) => b[1] - a[1])
          : [];

        return (
          <div
            key={sit.id}
            className={`parchment-card space-y-2.5 p-3 ${
              sit.active
                ? isBlackDeath
                  ? 'border-2 border-[#7b3fa8] bg-[#f8effc]'
                  : 'border-2 border-[#d97757] bg-[#fff5eb]'
                : sit.resolved
                  ? 'opacity-75'
                  : ''
            }`}
          >
            {/* Title & Status Pill */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                {isBlackDeath ? (
                  <ResourceIcon type="disease" size={22} />
                ) : sit.active ? (
                  <Flame className="h-5 w-5 text-[#d95d52]" />
                ) : sit.resolved ? (
                  <CheckCircle2 className="h-5 w-5 text-[#4f9e66]" />
                ) : (
                  <Clock className="h-5 w-5 text-[#8c6747]" />
                )}
                <div>
                  <div className="font-display text-sm font-bold text-[#4a3525]">
                    {sit.name}
                  </div>
                  <div className="text-[10px] font-bold text-[#755841]">
                    Era {sit.startYear}
                    {sit.endYear ? `–${sit.endYear}` : '+'}
                  </div>
                </div>
              </div>

              <span
                className={`rounded-lg border px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                  sit.active
                    ? 'border-[#9c3228] bg-[#d95d52] text-white'
                    : sit.resolved
                      ? 'border-[#3c8753] bg-[#eaf8ee] text-[#2c6b3d]'
                      : 'border-[#cbb28b] bg-[#f4e4c1] text-[#755841]'
                }`}
              >
                {sit.active ? 'Active' : sit.resolved ? 'Resolved' : 'Upcoming'}
              </span>
            </div>

            <p className="text-[11px] leading-relaxed font-semibold text-[#5e4430]">
              {sit.description}
            </p>

            {/* Intensity Bar & Black Death Stats */}
            {sit.active && (
              <div className="space-y-1.5 rounded-xl border border-[#cbb28b] bg-[#fffdf5] p-2">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#d97757]" />
                    Situation Intensity
                  </span>
                  <span>{Math.round(sit.intensity)}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full border border-[#4a3525] bg-[#f4e4c1]">
                  <div
                    className={`h-full transition-all ${
                      isBlackDeath ? 'bg-[#8f4eb5]' : 'bg-[#d95d52]'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(4, sit.intensity))}%` }}
                  />
                </div>

                {isBlackDeath && (
                  <div className="flex items-center justify-between pt-1 text-[11px] font-bold text-[#5d2f85]">
                    <span>
                      Infected: {sit.affectedLocationIds.length} locations · Deaths:{' '}
                      {formatPop(sit.deathsTotal ?? 0)}
                    </span>
                    <button
                      onClick={() => setMapMode('disease')}
                      className="rounded-lg border border-[#7b3fa8] bg-[#f3e8fc] px-2 py-0.5 text-[10px] hover:bg-[#e5cff7]"
                    >
                      Disease Map
                    </button>
                  </div>
                )}

                {sit.affectedLocationIds.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {sit.affectedLocationIds.slice(0, 5).map((lid) => {
                      const loc = snapshot.locations[lid];
                      if (!loc) return null;
                      return (
                        <button
                          key={lid}
                          onClick={() => focusLocation(lid)}
                          className="inline-flex items-center gap-0.5 rounded-md border border-[#cbb28b] bg-[#fdf3dc] px-1.5 py-0.5 text-[10px] font-bold text-[#4a3525] hover:border-[#4a3525]"
                        >
                          <MapPin className="h-2.5 w-2.5" />
                          {loc.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Struggle Score Meter (e.g., Hundred Years' War) */}
            {scoreEntries.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-[#cbb28b] bg-[#fffdf5] p-2">
                <div className="text-[10px] font-extrabold uppercase text-[#755841]">
                  Struggle Standing
                </div>
                {scoreEntries.map(([cid, score]) => {
                  const c = snapshot.countries[cid];
                  return (
                    <div key={cid} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="flex items-center gap-1.5">
                          {c && <FlagShield flag={c.flag} flagSpec={c.flagSpec} iso2={c.iso2} size={16} />}
                          {c?.name ?? cid}
                        </span>
                        <span>{Math.round(score)} pts</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#f4e4c1]">
                        <div
                          className="h-full"
                          style={{
                            width: `${Math.min(100, Math.max(5, score))}%`,
                            backgroundColor: c?.color ?? '#e5a93c',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Response Actions (Quarantine, Hospitals, War Effort, etc.) */}
            {sit.active && sit.availableActions.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-[#755841]">
                  <ShieldAlert className="h-3 w-3" />
                  Royal Responses
                </div>
                {sit.availableActions.map((act) => {
                  const canAfford = player.treasury >= act.costDucats;
                  return (
                    <button
                      key={act.id}
                      disabled={!canAfford}
                      onClick={() =>
                        sendCommand({
                          type: 'SITUATION_ACTION',
                          situationId: sit.id,
                          actionId: act.id,
                        })
                      }
                      className="storybook-btn flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
                    >
                      <div className="min-w-0">
                        <div className="font-display text-xs font-bold">
                          {act.label}
                        </div>
                        <div className="text-[10px] font-semibold text-[#755841]">
                          {act.effectSummary || act.description}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg bg-[#fce3a4] px-2 py-0.5 font-display text-[11px] font-bold text-[#3d2410]">
                        {act.costDucats > 0 ? `${act.costDucats}d` : 'Free'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Situation Chronicle Log */}
            {sit.log.length > 0 && (
              <div className="space-y-0.5 rounded-xl bg-[#fdf3dc] px-2.5 py-1.5 text-[10px] font-semibold text-[#5e4430]">
                {sit.log.slice(-3).map((entry, idx) => (
                  <div key={idx}>• {entry}</div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
