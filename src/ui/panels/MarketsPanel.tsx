// ============================================================================
// Markets & Trade Panel — Market Selector, Live Goods Supply/Demand/Prices,
// Food Balance & Interactive Trade Route Manager with Profit Preview
// ============================================================================

import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Minus,
  Sparkles,
  Store,
  Trash2,
} from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { GoodIcon } from '../CuteIcons';
import { formatDucats } from '../formatters';

export const MarketsPanel: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const worldStatic = useGameStore((s) => s.worldStatic);
  const sendCommand = useGameStore((s) => s.sendCommand);
  const focusLocation = useGameStore((s) => s.focusLocation);

  const markets = useMemo(() => {
    if (!snapshot) return [];
    return Object.values(snapshot.markets);
  }, [snapshot]);

  const [selectedMarketId, setSelectedMarketId] = useState<string>('');
  const [toMarketId, setToMarketId] = useState<string>('');
  const [tradeGoodId, setTradeGoodId] = useState<string>('cloth');
  const [tradeVolume, setTradeVolume] = useState<number>(3);

  if (!snapshot || !worldStatic) return null;
  const player = snapshot.countries[snapshot.playerCountryId];
  if (!player) return null;

  const capitalMarketId = snapshot.locations[player.capitalLocationId]?.marketId;
  const activeMarket =
    markets.find((m) => m.id === selectedMarketId) ??
    markets.find((m) => m.id === capitalMarketId) ??
    markets[0];

  const destinationMarket =
    markets.find((m) => m.id === toMarketId && m.id !== activeMarket?.id) ??
    markets.find((m) => m.id !== activeMarket?.id) ??
    activeMarket;

  const goodsList = Object.values(worldStatic.goods);
  const myRoutes = snapshot.tradeRoutes.filter(
    (r) => r.ownerCountryId === player.id
  );

  const myCapacity = activeMarket
    ? activeMarket.tradeCapacityByCountry[player.id] ?? 0
    : 0;

  // Live estimated profit preview
  const fromPrice = activeMarket?.goodsPrices[tradeGoodId] ?? 1;
  const toPrice = destinationMarket?.goodsPrices[tradeGoodId] ?? 1;
  const estimatedProfit = (toPrice - fromPrice) * tradeVolume * 0.85;

  return (
    <div className="space-y-3 text-xs">
      {/* Market Selector Pills */}
      <div className="parchment-card p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
            <Store className="h-4 w-4 text-[#d98a38]" />
            Old World Markets ({markets.length})
          </span>
          {activeMarket && (
            <button
              onClick={() => focusLocation(activeMarket.centerLocationId)}
              className="text-[10px] font-extrabold text-[#2c668a] hover:underline"
            >
              Center Map
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {markets.map((m) => {
            const active = activeMarket?.id === m.id;
            const isHome = m.id === capitalMarketId;
            return (
              <button
                key={m.id}
                onClick={() => setSelectedMarketId(m.id)}
                className={`flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-bold transition ${
                  active
                    ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410]'
                    : 'border-[#e3cfa6] bg-[#fffdf5] text-[#5e4430] hover:border-[#4a3525]'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full border border-[#4a3525]"
                  style={{ backgroundColor: m.color }}
                />
                {m.name}
                {isHome && ' ★'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Market Summary & Food */}
      {activeMarket && (
        <div className="grid grid-cols-3 gap-2">
          <div className="parchment-card p-2">
            <div className="text-[10px] font-bold text-[#755841]">Your Capacity</div>
            <div className="font-display text-sm font-bold text-[#2c668a]">
              {myCapacity.toFixed(1)}
            </div>
          </div>
          <div className="parchment-card p-2">
            <div className="text-[10px] font-bold text-[#755841]">Food Price</div>
            <div className="font-display text-sm font-bold text-[#4a3525]">
              {activeMarket.foodPrice.toFixed(2)} d
            </div>
          </div>
          <div className="parchment-card p-2">
            <div className="text-[10px] font-bold text-[#755841]">Food Balance</div>
            <div
              className={`font-display text-sm font-bold ${
                activeMarket.foodBalance >= 0 ? 'text-[#3c8753]' : 'text-[#cc4b41]'
              }`}
            >
              {activeMarket.foodBalance >= 0 ? '+' : ''}
              {activeMarket.foodBalance.toFixed(1)}
            </div>
          </div>
        </div>
      )}

      {/* Trade Route Manager */}
      {activeMarket && destinationMarket && (
        <div className="parchment-card space-y-2.5 p-3">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-bold text-[#4a3525]">
              Merchant Trade Routes ({myRoutes.length})
            </span>
            <button
              onClick={() => sendCommand({ type: 'AUTO_OPTIMIZE_TRADE' })}
              className="storybook-btn storybook-btn-emerald px-2.5 py-1 text-[11px]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Auto-Optimize
            </button>
          </div>

          {/* Create New Route Form */}
          <div className="space-y-2 rounded-xl border border-[#cbb28b] bg-[#fdf3dc] p-2.5">
            <div className="text-[10px] font-extrabold uppercase text-[#755841]">
              Open New Route (From {activeMarket.name})
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={destinationMarket.id}
                onChange={(e) => setToMarketId(e.target.value)}
                className="rounded-lg border-2 border-[#cbb28b] bg-[#fffdf5] px-2 py-1 text-[11px] font-bold"
              >
                {markets
                  .filter((m) => m.id !== activeMarket.id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      To: {m.name}
                    </option>
                  ))}
              </select>
              <select
                value={tradeGoodId}
                onChange={(e) => setTradeGoodId(e.target.value)}
                className="rounded-lg border-2 border-[#cbb28b] bg-[#fffdf5] px-2 py-1 text-[11px] font-bold"
              >
                {goodsList.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold">
                <span>Vol: {tradeVolume}</span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={tradeVolume}
                  onChange={(e) => setTradeVolume(Number(e.target.value))}
                  className="w-20 accent-[#e5a93c]"
                />
              </div>
              <div className="text-[11px] font-bold">
                Est:{' '}
                <span
                  className={
                    estimatedProfit >= 0 ? 'text-[#3c8753]' : 'text-[#cc4b41]'
                  }
                >
                  {formatDucats(estimatedProfit, true)} d/mo
                </span>
              </div>
              <button
                disabled={activeMarket.id === destinationMarket.id}
                onClick={() =>
                  sendCommand({
                    type: 'CREATE_TRADE_ROUTE',
                    fromMarketId: activeMarket.id,
                    toMarketId: destinationMarket.id,
                    goodId: tradeGoodId,
                    volume: tradeVolume,
                  })
                }
                className="storybook-btn storybook-btn-gold px-2.5 py-1 text-[11px]"
              >
                Launch
              </button>
            </div>
          </div>

          {/* Active Routes List */}
          {myRoutes.length === 0 ? (
            <div className="py-2 text-center text-[11px] font-semibold text-[#755841]">
              No active trade routes yet. Launch one or click Auto-Optimize!
            </div>
          ) : (
            <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
              {myRoutes.map((route) => {
                const fromM = snapshot.markets[route.fromMarketId];
                const toM = snapshot.markets[route.toMarketId];
                const g = worldStatic.goods[route.goodId];
                return (
                  <div
                    key={route.id}
                    className="flex items-center justify-between rounded-xl border border-[#e3cfa6] bg-[#fffdf5] px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GoodIcon goodId={route.goodId} color={g?.color} size={20} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 truncate font-bold text-[#4a3525]">
                          <span>{fromM?.name ?? route.fromMarketId}</span>
                          <ArrowRight className="h-3 w-3 shrink-0 text-[#8c6747]" />
                          <span>{toM?.name ?? route.toMarketId}</span>
                        </div>
                        <div className="text-[10px] text-[#755841]">
                          {g?.name ?? route.goodId} · Vol {route.volume.toFixed(1)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-display text-xs font-bold ${
                          route.profitPerMonth >= 0
                            ? 'text-[#3c8753]'
                            : 'text-[#cc4b41]'
                        }`}
                      >
                        {formatDucats(route.profitPerMonth, true)}d
                      </span>
                      <button
                        onClick={() =>
                          sendCommand({ type: 'CANCEL_TRADE_ROUTE', routeId: route.id })
                        }
                        className="rounded-lg border border-[#d95d52] bg-[#fdebe8] p-1 text-[#9c3228]"
                        title="Cancel Trade Route"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Live Goods Supply / Demand / Price Table */}
      {activeMarket && (
        <div className="parchment-card overflow-hidden">
          <div className="border-b border-[#e3cfa6] bg-[#fdf3dc] px-3 py-1.5 font-display text-xs font-bold text-[#4a3525]">
            {activeMarket.name} Market Prices ({goodsList.length} Goods)
          </div>
          <div className="max-h-64 divide-y divide-[#f0e2c4] overflow-y-auto">
            {goodsList.map((g) => {
              const supply = activeMarket.goodsSupply[g.id] ?? 0;
              const demand = activeMarket.goodsDemand[g.id] ?? 0;
              const price = activeMarket.goodsPrices[g.id] ?? g.basePrice;
              const prev = activeMarket.previousPrices[g.id] ?? price;
              const delta = price - prev;

              return (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 hover:bg-[#fdf8ea]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <GoodIcon goodId={g.id} color={g.color} size={20} />
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#4a3525]">{g.name}</div>
                      <div className="text-[10px] font-semibold text-[#755841]">
                        Sup {supply.toFixed(1)} · Dem {demand.toFixed(1)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-display text-xs font-bold text-[#4a3525]">
                      {price.toFixed(2)} d
                    </span>
                    <span
                      className={`inline-flex items-center rounded-md px-1 py-0.5 text-[9px] font-extrabold ${
                        delta > 0.02
                          ? 'bg-[#fdebe8] text-[#a83228]'
                          : delta < -0.02
                            ? 'bg-[#eaf8ee] text-[#2c6b3d]'
                            : 'bg-[#f4e4c1] text-[#755841]'
                      }`}
                    >
                      {delta > 0.02 ? (
                        <ArrowUpRight className="h-3 w-3" />
                      ) : delta < -0.02 ? (
                        <ArrowDownRight className="h-3 w-3" />
                      ) : (
                        <Minus className="h-2.5 w-2.5" />
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
