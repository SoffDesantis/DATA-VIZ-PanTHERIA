import React, { memo, useMemo, useState } from 'react';
import ViewFrame from './ViewFrame';
import {
  IUCN_META,
  MASS_CLASSES,
  formatMass,
  matchesBrush,
  wilsonCI,
} from '../utils/biology';

const STRATA = [
  { id: 'Ground', shortLabel: 'Ground', label: 'Ground' },
  { id: 'Arboreal', shortLabel: 'Trees', label: 'Trees (arboreal)' },
  { id: 'Aerial', shortLabel: 'Air', label: 'Air (bats)' },
  { id: 'Scansorial', shortLabel: 'Mixed', label: 'Ground and trees (scansorial)' },
  { id: 'Marine', shortLabel: 'Sea', label: 'Sea (marine)' },
];

const HABITAT_BINS = ['1', '2', '3+'];

const IUCN_ORDER = [
  { key: 'Least Concern', short: 'LC', fallback: '#4D7C5B' },
  { key: 'Near Threatened', short: 'NT', fallback: '#84A98C' },
  { key: 'Vulnerable', short: 'VU', fallback: '#E9C46A' },
  { key: 'Endangered', short: 'EN', fallback: '#C85A17' },
  { key: 'Critically Endangered', short: 'CR', fallback: '#992B25' },
];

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

const View4EcologyMosaic = memo(function View4EcologyMosaic({ species, brush }) {
  const [sizeControlled, setSizeControlled] = useState(false);
  const [selectedCell, setSelectedCell] = useState(null);
  const [hoveredCell, setHoveredCell] = useState(null);

  const { columns, totalValid, specialistStats, generalistStats } = useMemo(() => {
    const valid = (species || []).filter(
      (s) =>
        s.foragingStratum &&
        s.habitatBin &&
        STRATA.some((st) => st.id === s.foragingStratum) &&
        IUCN_ORDER.some((c) => c.key === s.iucnCategory)
    );

    const globalWeights = {};
    MASS_CLASSES.forEach((mc) => {
      globalWeights[mc.id] =
        valid.filter((s) => s.sizeClass === mc.id).length / Math.max(1, valid.length);
    });

    const cols = STRATA.map((st) => {
      const stRows = valid.filter((s) => s.foragingStratum === st.id);
      const cells = HABITAT_BINS.map((hb) => {
        const rows = stRows.filter((s) => s.habitatBin === hb);
        const thr = rows.filter((s) => s.isThreatened).length;
        const notThr = rows.length - thr;
        const rawCi = wilsonCI(thr, rows.length);
        const brushedCount = rows.filter((s) => matchesBrush(s, brush)).length;

        const stdShares = computeStandardizedCategoryShares(rows, globalWeights);
        // Same definition as the raw share: endangered = EN + CR
        const stdThreatenedPct =
          ((stdShares['Endangered'] || 0) +
            (stdShares['Critically Endangered'] || 0)) *
          100;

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

        return {
          stratum: st.id,
          stratumLabel: st.label,
          habitatBin: hb,
          rows,
          n: rows.length,
          k: thr,
          notThr,
          rawPct: rawCi.pct,
          notThrPct: rows.length > 0 ? (notThr / rows.length) * 100 : 0,
          ciLow: rawCi.low,
          ciHigh: rawCi.high,
          stdPct: stdThreatenedPct,
          heightShare: stRows.length > 0 ? rows.length / stRows.length : 0,
          brushedCount,
          breakdown,
        };
      });

      return {
        ...st,
        n: stRows.length,
        widthShare: valid.length > 0 ? stRows.length / valid.length : 0,
        cells,
      };
    }).filter((c) => c.n > 0);

    const spec = valid.filter((s) => s.habitatBin === '1');
    const gen = valid.filter((s) => s.habitatBin === '3+');

    return {
      columns: cols,
      totalValid: valid.length,
      specialistStats: wilsonCI(spec.filter((s) => s.isThreatened).length, spec.length),
      generalistStats: wilsonCI(gen.filter((s) => s.isThreatened).length, gen.length),
    };
  }, [species, sizeControlled, brush]);

  const activeDetails = useMemo(() => {
    if (!selectedCell) return null;
    const col = columns.find((c) => c.id === selectedCell.stratum);
    return col?.cells.find((cell) => cell.habitatBin === selectedCell.habitatBin) || null;
  }, [columns, selectedCell]);

  const inspectedCell = hoveredCell || activeDetails;

  const W = 940;
  const H = 425;
  const PAD = { top: 26, right: 34, bottom: 92, left: 96 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  let cursorX = PAD.left;

  return (
    <ViewFrame
      id="vista4"
      stepLabel="Chapter 04 · Lifestyle: where"
      title="Where you live, and how many places"
      question="Does it matter if a mammal lives on the ground, in trees, in the air or at sea, and in how many habitats it can survive?"
      howToRead="Columns are the places where animals find food; rows are the number of habitats they use (1 = specialist, 3+ = generalist). The width of a column and the height of a box show how many species it holds. Inside each box, the colours show the IUCN mix: the more dark orange and dark red, the higher the risk."
      whatYouNotice={`Specialists are almost three times more at risk than generalists: ${specialistStats.pct.toFixed(1)}% of species that live in only one habitat are endangered (95% CI ${specialistStats.low.toFixed(1)}%–${specialistStats.high.toFixed(1)}%, n = ${specialistStats.n}), against ${generalistStats.pct.toFixed(1)}% of species that use 3 or more habitats (n = ${generalistStats.n}). Tree-dwellers are the most exposed group, bats in the air the least. The pattern holds when you switch to the same-size view.`}
      takeaway="An animal that depends on one forest has nowhere to go when that forest is cut. Flexibility works like insurance."

      tryIt="Hover on a box to read its numbers; click it to list the real species inside. Then press 'Same body size' to remove the effect of size and check if the pattern survives."
    >
      <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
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

        <div className="w-full overflow-x-auto">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto min-w-[700px] select-none">
            {[
              { label: '3+ habitats', y: PAD.top + plotH * 0.14 },
              { label: '2 habitats', y: PAD.top + plotH * 0.48 },
              { label: '1 habitat', y: PAD.top + plotH * 0.82 },
            ].map((rowTag) => (
              <text
                key={rowTag.label}
                x={PAD.left - 10}
                y={rowTag.y}
                textAnchor="end"
                fill="#CBD5E1"
                fontSize="11"
                fontWeight="700"
              >
                {rowTag.label}
              </text>
            ))}

            {columns.map((col) => {
              const colW = col.widthShare * plotW;
              const x0 = cursorX;
              cursorX += colW;
              let cursorY = PAD.top + plotH;
              const centerX = x0 + colW / 2;

              return (
                <g key={col.id}>
                  {col.cells.map((cell) => {
                    const cellH = cell.heightShare * plotH;
                    const y0 = cursorY - cellH;
                    cursorY = y0;
                    const isSel =
                      selectedCell?.stratum === cell.stratum &&
                      selectedCell?.habitatBin === cell.habitatBin;
                    const isHov =
                      hoveredCell?.stratum === cell.stratum &&
                      hoveredCell?.habitatBin === cell.habitatBin;
                    const dimmed = cell.brushedCount === 0;

                    const innerW = Math.max(0, colW - 2);
                    const innerH = Math.max(0, cellH - 2);
                    let segX = x0 + 1;

                    return (
                      <g
                        key={cell.habitatBin}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredCell(cell)}
                        onMouseLeave={() => setHoveredCell(null)}
                        onClick={() =>
                          setSelectedCell(
                            isSel ? null : { stratum: cell.stratum, habitatBin: cell.habitatBin }
                          )
                        }
                      >
                        {cell.breakdown.map((seg) => {
                          const segW = innerW * seg.displayShare;
                          const rx = segX;
                          segX += segW;
                          if (segW <= 0) return null;
                          return (
                            <rect
                              key={seg.key}
                              x={rx}
                              y={y0 + 1}
                              width={segW}
                              height={innerH}
                              fill={seg.color}
                              style={{ fill: seg.color }}
                              fillOpacity={dimmed ? 0.2 : 0.95}
                            />
                          );
                        })}

                        <rect
                          x={x0 + 1}
                          y={y0 + 1}
                          width={innerW}
                          height={innerH}
                          fill="transparent"
                          stroke={isSel ? '#FACC15' : isHov ? '#FFFFFF' : '#14120E'}
                          strokeWidth={isSel ? 2.6 : isHov ? 1.8 : 1.2}
                        />
                      </g>
                    );
                  })}

                  <g transform={`translate(${centerX}, ${PAD.top + plotH + 14}) rotate(-32)`}>
                    <text textAnchor="end" fill="#E2E8F0" fontSize="11" fontWeight="700">
                      {col.shortLabel}
                    </text>
                    <text
                      y="13"
                      textAnchor="end"
                      fill="#94A3B8"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      n={col.n}
                    </text>
                  </g>
                </g>
              );
            })}

            <text
              x={PAD.left + plotW / 2}
              y={H - 6}
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="10"
            >
              Note: the Air column is made almost only of bats (Chiroptera) • Total n ={' '}
              {totalValid.toLocaleString('en-US')}
            </text>
          </svg>
        </div>

        <div className="min-h-[24px] text-xs text-slate-300 border-t border-slate-800 pt-2.5 flex flex-wrap items-center justify-between gap-2">
          {inspectedCell ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                <strong className="text-white">
                  {inspectedCell.stratumLabel} • {inspectedCell.habitatBin} habitat(s)
                </strong>{' '}
                (n={inspectedCell.n}): Endangered{' '}
                <strong className="text-red-400">
                  {(sizeControlled ? inspectedCell.stdPct : inspectedCell.rawPct).toFixed(1)}%
                </strong>
                {!sizeControlled && ` (${inspectedCell.k})`} • Not endangered{' '}
                <strong className="text-slate-200">
                  {(
                    100 - (sizeControlled ? inspectedCell.stdPct : inspectedCell.rawPct)
                  ).toFixed(1)}
                  %
                </strong>
                {!sizeControlled && ` (${inspectedCell.notThr})`}
              </span>
              <span className="text-slate-400">
                |{' '}
                {inspectedCell.breakdown
                  .map((b) => `${b.short}: ${b.displayPct.toFixed(0)}%`)
                  .join(' · ')}
              </span>
            </div>
          ) : (
            <span className="text-slate-400">
              Hover on a box to read the share of endangered species and the IUCN mix; click it to see the real species.
            </span>
          )}
        </div>

        {activeDetails && (
          <div className="p-4 rounded-lg bg-slate-950 border border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-white">
                Species in {activeDetails.stratumLabel} ({activeDetails.habitatBin} habitat(s)) — n ={' '}
                {activeDetails.n}
              </div>
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                Close ✕
              </button>
            </div>
            <div className="max-h-48 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {activeDetails.rows.slice(0, 60).map((sp) => (
                <div
                  key={sp.id}
                  className="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="truncate">
                    <div className="font-semibold text-slate-100 truncate">{sp.displayName}</div>
                    <div className="text-[11px] text-slate-400">
                      {sp.order} • {formatMass(sp.massG)}
                    </div>
                  </div>
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white shrink-0"
                    style={{ backgroundColor: IUCN_META[sp.iucnCategory]?.color || '#475569' }}
                  >
                    {IUCN_META[sp.iucnCategory]?.short || sp.iucnCategory}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ViewFrame>
  );
});

export default View4EcologyMosaic;