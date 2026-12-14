import React, { memo, useMemo, useState } from 'react';
import ViewFrame from './ViewFrame';
import {
  IUCN_META,
  MASS_CLASSES,
  matchesBrush,
  wilsonCI,
} from '../utils/biology';

const ACTIVITIES = [
  { id: 'Diurnal', label: 'Day', startDeg: -90, endDeg: 30 },
  { id: 'Nocturnal', label: 'Night', startDeg: 30, endDeg: 150 },
  { id: 'Crepuscular / Cathemeral', label: 'Dawn/dusk or mixed', startDeg: 150, endDeg: 270 },
];

const DIETS = [
  { id: 'Herbivore', label: 'Herbivores', rInner: 46, rOuter: 86 },
  { id: 'Omnivore', label: 'Omnivores', rInner: 90, rOuter: 130 },
  { id: 'Carnivore', label: 'Carnivores', rInner: 134, rOuter: 174 },
];

const IUCN_ORDER = [
  { key: 'Least Concern', short: 'LC', fallback: '#4D7C5B' },
  { key: 'Near Threatened', short: 'NT', fallback: '#84A98C' },
  { key: 'Vulnerable', short: 'VU', fallback: '#E9C46A' },
  { key: 'Endangered', short: 'EN', fallback: '#C85A17' },
  { key: 'Critically Endangered', short: 'CR', fallback: '#992B25' },
];

function polarToCart(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function annularSectorPath(cx, cy, rIn, rOut, startDeg, endDeg) {
  const p1 = polarToCart(cx, cy, rOut, startDeg);
  const p2 = polarToCart(cx, cy, rOut, endDeg);
  const p3 = polarToCart(cx, cy, rIn, endDeg);
  const p4 = polarToCart(cx, cy, rIn, startDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${p1.x} ${p1.y}`,
    `A ${rOut} ${rOut} 0 ${large} 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${rIn} ${rIn} 0 ${large} 0 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ');
}

function computeSizeStandardizedStats(cellRows, globalWeights) {
  const activeStrata = [];
  let totalW = 0;
  for (const mc of MASS_CLASSES) {
    const sub = cellRows.filter((s) => s.sizeClass === mc.id);
    if (sub.length > 0) {
      const w = globalWeights[mc.id] || 0;
      const p = sub.filter((s) => s.isThreatened).length / sub.length;
      activeStrata.push({ n: sub.length, w, p });
      totalW += w;
    }
  }
  if (totalW <= 0) return { pct: 0, low: 0, high: 0 };

  let meanP = 0;
  let varP = 0;
  for (const st of activeStrata) {
    const nw = st.w / totalW;
    meanP += nw * st.p;
    const adjP = Math.min(0.98, Math.max(0.02, st.p));
    varP += nw * nw * ((adjP * (1 - adjP)) / st.n);
  }
  const se = Math.sqrt(varP);
  return {
    pct: meanP * 100,
    low: Math.max(0, (meanP - 1.96 * se) * 100),
    high: Math.min(100, (meanP + 1.96 * se) * 100),
  };
}

function computeStandardizedCategoryShares(cellRows, globalWeights) {
  const shares = {};
  IUCN_ORDER.forEach((c) => {
    let weightedSum = 0;
    let activeWeight = 0;
    for (const mc of MASS_CLASSES) {
      const sub = cellRows.filter((s) => s.sizeClass === mc.id);
      if (sub.length > 0) {
        const rate = sub.filter((s) => s.iucnCategory === c.key).length / sub.length;
        const w = globalWeights[mc.id] || 0;
        weightedSum += rate * w;
        activeWeight += w;
      }
    }
    shares[c.key] = activeWeight > 0 ? weightedSum / activeWeight : 0;
  });
  return shares;
}

const View5EcologicalClock = memo(function View5EcologicalClock({ species, brush }) {
  const [sizeControlled, setSizeControlled] = useState(false);
  const [isolatedActivity, setIsolatedActivity] = useState(null);
  const [hoveredCell, setHoveredCell] = useState(null);

  const { cells, topCell } = useMemo(() => {
    const valid = (species || []).filter(
      (s) =>
        s.activityCycle &&
        s.trophicLevel &&
        ACTIVITIES.some((a) => a.id === s.activityCycle) &&
        DIETS.some((d) => d.id === s.trophicLevel) &&
        IUCN_ORDER.some((c) => c.key === s.iucnCategory)
    );

    const globalWeights = {};
    MASS_CLASSES.forEach((mc) => {
      globalWeights[mc.id] = valid.filter((s) => s.sizeClass === mc.id).length / Math.max(1, valid.length);
    });

    const list = [];
    for (const act of ACTIVITIES) {
      for (const diet of DIETS) {
        const rows = valid.filter((s) => s.activityCycle === act.id && s.trophicLevel === diet.id);
        const thr = rows.filter((s) => s.isThreatened).length;
        const notThr = rows.length - thr;
        const ci = wilsonCI(thr, rows.length);
        const std = computeSizeStandardizedStats(rows, globalWeights);
        const brushedCount = rows.filter((s) => matchesBrush(s, brush)).length;

        const stdShares = computeStandardizedCategoryShares(rows, globalWeights);
        const breakdown = IUCN_ORDER.map((c) => {
          const count = rows.filter((s) => s.iucnCategory === c.key).length;
          const rawShare = rows.length > 0 ? count / rows.length : 0;
          const share = sizeControlled ? stdShares[c.key] || 0 : rawShare;
          return {
            ...c,
            color: IUCN_META?.[c.key]?.color || c.fallback,
            count,
            rawPct: rawShare * 100,
            displayShare: share,
            displayPct: share * 100,
          };
        });

        list.push({
          key: `${act.id}-${diet.id}`,
          activity: act,
          diet,
          n: rows.length,
          k: thr,
          notThr,
          rawPct: ci.pct,
          ciLow: sizeControlled ? std.low : ci.low,
          ciHigh: sizeControlled ? std.high : ci.high,
          stdPct: std.pct,
          displayPct: sizeControlled ? std.pct : ci.pct,
          brushedCount,
          breakdown,
        });
      }
    }

    const sortedByRisk = [...list].filter((c) => c.n >= 15).sort((a, b) => b.displayPct - a.displayPct);
    return { cells: list, topCell: sortedByRisk[0] || list[0] };
  }, [species, sizeControlled, brush]);

  const cx = 240;
  const cy = 215;

  return (
    <ViewFrame
      id="vista5"
      stepLabel="Chapter 05 · Lifestyle: how"
      title="When you are active, and what you eat"
      question="Is it safer to be active by day or by night? To eat plants or other animals?"
      howToRead="Read it like a clock. The 3 slices are the time of activity (day, night, dawn/dusk or mixed). The 3 rings are the diet: inner = herbivores, middle = omnivores, outer = carnivores. Each piece is split into the IUCN colours, so more dark orange and dark red means more risk."
      whatYouNotice={
        topCell
          ? `The riskiest lifestyle is being a ${topCell.activity.label.toLowerCase()}-active ${topCell.diet.label.toLowerCase().replace(/s$/, '')}: ${topCell.displayPct.toFixed(1)}% are endangered (95% CI ${topCell.ciLow.toFixed(1)}%–${topCell.ciHigh.toFixed(1)}%, n = ${topCell.n})${sizeControlled ? ' when we compare animals of the same body size' : '. Think of gorillas, rhinos and antelopes. Night-active omnivores and carnivores are the safest groups, at around 10%'}.`
          : 'Risk changes a lot between diets and activity times.'
      }
      tryIt="Hover on a piece to read its numbers. Click a slice to isolate day, night or dawn/dusk. Then press 'Same body size' to check that the result is not just about big animals."
    >
      <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSizeControlled(false)}
              className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer ${
                !sizeControlled ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              Observed %
            </button>
            <button
              type="button"
              onClick={() => setSizeControlled(true)}
              className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer ${
                sizeControlled ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              Same body size (standardised %)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
            {IUCN_ORDER.map((c) => (
              <span key={c.key} className="inline-flex items-center gap-1.5">
                <span
                  className="w-3.5 h-3.5 inline-block rounded-xs border border-black/30"
                  style={{ backgroundColor: IUCN_META?.[c.key]?.color || c.fallback }}
                />
                <span>{c.short}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 flex justify-center">
            <svg viewBox="0 0 480 430" className="w-full max-w-[460px] h-auto select-none">
              {cells.map((cell) => {
                const isIsolated = isolatedActivity && isolatedActivity !== cell.activity.id;
                const dimmed = isIsolated || cell.brushedCount === 0;
                const startDeg = cell.activity.startDeg + 1.5;
                const endDeg = cell.activity.endDeg - 1.5;
                const spanDeg = endDeg - startDeg;
                const fullPath = annularSectorPath(
                  cx,
                  cy,
                  cell.diet.rInner,
                  cell.diet.rOuter,
                  startDeg,
                  endDeg
                );
                let curDeg = startDeg;

                return (
                  <g
                    key={cell.key}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredCell(cell)}
                    onMouseLeave={() => setHoveredCell(null)}
                    onClick={() =>
                      setIsolatedActivity((prev) =>
                        prev === cell.activity.id ? null : cell.activity.id
                      )
                    }
                  >
                    {cell.breakdown.map((seg) => {
                      const segDeg = spanDeg * seg.displayShare;
                      const s0 = curDeg;
                      const s1 = curDeg + segDeg;
                      curDeg = s1;
                      if (segDeg <= 0.05) return null;
                      return (
                        <path
                          key={seg.key}
                          d={annularSectorPath(cx, cy, cell.diet.rInner, cell.diet.rOuter, s0, s1)}
                          fill={seg.color}
                          style={{ fill: seg.color }}
                          fillOpacity={dimmed ? 0.18 : 0.95}
                        />
                      );
                    })}

                    <path
                      d={fullPath}
                      fill="transparent"
                      stroke={hoveredCell?.key === cell.key ? '#FACC15' : '#14120E'}
                      strokeWidth={hoveredCell?.key === cell.key ? 2.5 : 1.5}
                    />
                  </g>
                );
              })}

              {ACTIVITIES.map((act) => {
                const midDeg = (act.startDeg + act.endDeg) / 2;
                const pos = polarToCart(cx, cy, 198, midDeg);
                const anchor =
                  act.id === 'Diurnal'
                    ? 'start'
                    : act.id === 'Crepuscular / Cathemeral'
                      ? 'end'
                      : 'middle';
                return (
                  <text
                    key={act.id}
                    x={pos.x}
                    y={pos.y}
                    textAnchor={anchor}
                    fill="#E2E8F0"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {act.label.split(' ')[0]}
                  </text>
                );
              })}

              <text x={cx} y={cy + 4} textAnchor="middle" fill="#94A3B8" fontSize="10" fontWeight="700">
                DIET × TIME
              </text>
            </svg>
          </div>

          <div className="lg:col-span-6 space-y-3 text-xs">
            <div className="p-3.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1.5">
              <div className="font-bold text-slate-200">Rings</div>
              <p className="text-slate-400">• <strong>Inner ring:</strong> herbivores (eat plants)</p>
              <p className="text-slate-400">• <strong>Middle ring:</strong> omnivores (eat everything)</p>
              <p className="text-slate-400">• <strong>Outer ring:</strong> carnivores (eat animals)</p>
            </div>

            {isolatedActivity && (
              <button
                type="button"
                onClick={() => setIsolatedActivity(null)}
                className="px-3 py-1.5 rounded bg-slate-800 text-amber-300 font-bold cursor-pointer"
              >
                Show all slices (now: {isolatedActivity})
              </button>
            )}

            <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 min-h-[88px]">
              {hoveredCell ? (
                <div className="space-y-1.5">
                  <div className="font-bold text-white">
                    {hoveredCell.activity.label} × {hoveredCell.diet.label} (n={hoveredCell.n})
                  </div>
                  <div className="text-slate-300">
                    Endangered:{' '}
                    <strong className="text-red-400">
                      {(sizeControlled ? hoveredCell.stdPct : hoveredCell.rawPct).toFixed(1)}%
                    </strong>
                    {!sizeControlled && ` (${hoveredCell.k})`} • Not endangered:{' '}
                    <strong className="text-slate-200">
                      {(
                        100 - (sizeControlled ? hoveredCell.stdPct : hoveredCell.rawPct)
                      ).toFixed(1)}
                      %
                    </strong>
                    {!sizeControlled && ` (${hoveredCell.notThr})`} • 95% CI:{' '}
                    {hoveredCell.ciLow.toFixed(1)}%–{hoveredCell.ciHigh.toFixed(1)}%
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    {hoveredCell.breakdown
                      .map((b) => `${b.short}: ${b.displayPct.toFixed(0)}%`)
                      .join(' · ')}
                  </div>
                </div>
              ) : (
                <span className="text-slate-400">
                  Hover on a piece of the clock to read the share of endangered species, the IUCN
                  mix and the 95% confidence interval.
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </ViewFrame>
  );
});

export default View5EcologicalClock;