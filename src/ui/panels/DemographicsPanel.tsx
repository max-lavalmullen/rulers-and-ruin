// ============================================================================
// Demographics Panel — Realm-wide Pop Breakdown by 8 Social Classes,
// Cultures, Religions & Literacy Overview
// ============================================================================

import React, { useMemo } from 'react';
import { BookOpen, Globe2, Sparkles, Users } from 'lucide-react';
import { POP_CLASS_LIST, POP_CLASSES, getGovernmentDef } from '../../shared/constants';
import type { PopClass } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { PopClassIcon } from '../CuteIcons';
import { formatPop } from '../formatters';

export const DemographicsPanel: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const worldStatic = useGameStore((s) => s.worldStatic);

  const stats = useMemo(() => {
    if (!snapshot) return null;
    const playerId = snapshot.playerCountryId;
    const owned = Object.values(snapshot.locations).filter(
      (l) => l.ownerId === playerId && !l.isSea
    );

    const byClass: Record<
      PopClass,
      { size: number; employed: number; litWeighted: number; satWeighted: number }
    > = {
      nobles: { size: 0, employed: 0, litWeighted: 0, satWeighted: 0 },
      clergy: { size: 0, employed: 0, litWeighted: 0, satWeighted: 0 },
      burghers: { size: 0, employed: 0, litWeighted: 0, satWeighted: 0 },
      peasants: { size: 0, employed: 0, litWeighted: 0, satWeighted: 0 },
      laborers: { size: 0, employed: 0, litWeighted: 0, satWeighted: 0 },
      soldiers: { size: 0, employed: 0, litWeighted: 0, satWeighted: 0 },
      tribesmen: { size: 0, employed: 0, litWeighted: 0, satWeighted: 0 },
      slaves: { size: 0, employed: 0, litWeighted: 0, satWeighted: 0 },
    };

    const byCulture: Record<string, number> = {};
    const byReligion: Record<string, number> = {};
    let totalPop = 0;
    let totalLit = 0;
    let totalSat = 0;

    for (const loc of owned) {
      for (const pop of loc.pops) {
        if (pop.size <= 0) continue;
        totalPop += pop.size;
        totalLit += pop.literacy * pop.size;
        totalSat += pop.satisfaction * pop.size;

        const c = byClass[pop.popClass];
        c.size += pop.size;
        c.employed += pop.employed;
        c.litWeighted += pop.literacy * pop.size;
        c.satWeighted += pop.satisfaction * pop.size;

        byCulture[pop.cultureId] = (byCulture[pop.cultureId] ?? 0) + pop.size;
        byReligion[pop.religionId] = (byReligion[pop.religionId] ?? 0) + pop.size;
      }
    }

    const cultures = Object.entries(byCulture).sort((a, b) => b[1] - a[1]);
    const religions = Object.entries(byReligion).sort((a, b) => b[1] - a[1]);

    return {
      locationCount: owned.length,
      totalPop,
      avgLit: totalPop > 0 ? totalLit / totalPop : 0,
      avgSat: totalPop > 0 ? totalSat / totalPop : 0,
      byClass,
      cultures,
      religions,
    };
  }, [snapshot]);

  if (!snapshot || !worldStatic || !stats) return null;
  const player = snapshot.countries[snapshot.playerCountryId];
  if (!player) return null;
  const gov = getGovernmentDef(player.governmentType);

  return (
    <div className="space-y-3 text-xs">
      {/* Realm Summary Cards */}
      <div className="grid grid-cols-3 gap-2">
        <div className="parchment-card p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-bold text-[#755841]">
            <Users className="h-3.5 w-3.5 text-[#5f9e64]" />
            Total Pops
          </div>
          <div className="font-display text-base font-bold text-[#4a3525]">
            {formatPop(stats.totalPop)}
          </div>
          <div className="text-[10px] font-semibold text-[#755841]">
            {stats.locationCount} locations
          </div>
        </div>
        <div className="parchment-card p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-bold text-[#755841]">
            <BookOpen className="h-3.5 w-3.5 text-[#4c9cc4]" />
            Literacy
          </div>
          <div className="font-display text-base font-bold text-[#2c668a]">
            {stats.avgLit.toFixed(1)}%
          </div>
          <div className="text-[10px] font-semibold text-[#755841]">
            Drives research
          </div>
        </div>
        <div className="parchment-card p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-bold text-[#755841]">
            <Sparkles className="h-3.5 w-3.5 text-[#e5a93c]" />
            Happiness
          </div>
          <div className="font-display text-base font-bold text-[#3c8753]">
            {Math.round(stats.avgSat)}%
          </div>
          <div className="text-[10px] font-semibold text-[#755841]">
            Avg Control {Math.round(player.averageControl)}%
          </div>
        </div>
      </div>

      {/* 8 Social Classes */}
      <div className="parchment-card space-y-2 p-3">
        <div className="font-display text-sm font-bold text-[#4a3525]">
          8 Social Classes
        </div>

        {/* Visual Stacked Ribbon */}
        <div className="flex h-3.5 w-full overflow-hidden rounded-full border-2 border-[#4a3525] bg-[#f4e4c1]">
          {POP_CLASS_LIST.map((cls) => {
            const count = stats.byClass[cls].size;
            if (count <= 0 || stats.totalPop <= 0) return null;
            return (
              <div
                key={cls}
                style={{
                  width: `${(count / stats.totalPop) * 100}%`,
                  backgroundColor: POP_CLASSES[cls].color,
                }}
                title={`${gov.popLabels[cls]}: ${formatPop(count)}`}
              />
            );
          })}
        </div>

        <div className="space-y-1.5">
          {POP_CLASS_LIST.map((cls) => {
            const c = stats.byClass[cls];
            const meta = POP_CLASSES[cls];
            const share = stats.totalPop > 0 ? (c.size / stats.totalPop) * 100 : 0;
            const lit = c.size > 0 ? c.litWeighted / c.size : 0;
            const sat = c.size > 0 ? c.satWeighted / c.size : 0;

            return (
              <div
                key={cls}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#e3cfa6] bg-[#fffdf5] px-2.5 py-1.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PopClassIcon popClass={cls} size={24} />
                  <div className="min-w-0">
                    <div className="font-bold text-[#4a3525]">
                      {gov.popLabels[cls]}{' '}
                      <span className="text-[10px] text-[#755841]">
                        ({share.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="text-[10px] font-semibold text-[#755841]">
                      Lit {Math.round(lit)}% · Sat {Math.round(sat)}%
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-display text-xs font-bold text-[#4a3525]">
                    {formatPop(c.size)}
                  </div>
                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#f4e4c1]">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.min(100, share)}%`,
                        backgroundColor: meta.color,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cultures & Religions */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="parchment-card space-y-1.5 p-3">
          <div className="flex items-center gap-1.5 font-display text-xs font-bold text-[#4a3525]">
            <Globe2 className="h-3.5 w-3.5 text-[#5b8ec9]" />
            Cultures ({stats.cultures.length})
          </div>
          {stats.cultures.slice(0, 8).map(([cid, count]) => {
            const def = worldStatic.cultures[cid];
            const pct = stats.totalPop > 0 ? (count / stats.totalPop) * 100 : 0;
            const isPrimary = cid === player.primaryCultureId;
            return (
              <div key={cid} className="space-y-0.5 text-[11px]">
                <div className="flex justify-between font-bold">
                  <span className="truncate">
                    {def?.name ?? cid}
                    {isPrimary ? ' ★' : ''}
                  </span>
                  <span>{pct.toFixed(0)}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#f4e4c1]">
                  <div
                    className="h-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: def?.color ?? '#5b8ec9',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="parchment-card space-y-1.5 p-3">
          <div className="flex items-center gap-1.5 font-display text-xs font-bold text-[#4a3525]">
            <Sparkles className="h-3.5 w-3.5 text-[#9c6ec4]" />
            Religions ({stats.religions.length})
          </div>
          {stats.religions.slice(0, 8).map(([rid, count]) => {
            const def = worldStatic.religions[rid];
            const pct = stats.totalPop > 0 ? (count / stats.totalPop) * 100 : 0;
            const isState = rid === player.religionId;
            return (
              <div key={rid} className="space-y-0.5 text-[11px]">
                <div className="flex justify-between font-bold">
                  <span className="truncate">
                    {def?.name ?? rid}
                    {isState ? ' ★' : ''}
                  </span>
                  <span>{pct.toFixed(0)}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#f4e4c1]">
                  <div
                    className="h-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: def?.color ?? '#9c6ec4',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
