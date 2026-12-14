import React, { memo, useMemo, useRef, useState } from 'react';
import ViewFrame from './ViewFrame';
import {
  IUCN_CATEGORIES,
  IUCN_META,
  formatMass,
  wilsonCI,
} from '../utils/biology';

const COLS = 96; // 96 * 50 = 4,800 cells for 4,764 species (1 square = 1 species)

const View1Waffle = memo(function View1Waffle({ species, brush, onToggleIucn }) {
  const [hoveredSp, setHoveredSp] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const chartWrapRef = useRef(null);

  const {
    orderedSpecies,
    categoryStats,
    categoryBlocks,
    threatenedSummary,
  } = useMemo(() => {
    const list = Array.isArray(species) ? species : [];
    const byCat = Object.fromEntries(IUCN_CATEGORIES.map((c) => [c, []]));

    list.forEach((sp) => {
      if (byCat[sp.iucnCategory]) {
        byCat[sp.iucnCategory].push(sp);
      }
    });

    // Inside each category, species are sorted by body mass (small to large)
    IUCN_CATEGORIES.forEach((cat) => {
      byCat[cat].sort((a, b) => (a.massG || 0) - (b.massG || 0));
    });

    const ordered = IUCN_CATEGORIES.flatMap((c) => byCat[c]);
    const total = ordered.length;

    let cursor = 0;
    const blocks = [];
    const stats = IUCN_CATEGORIES.map((cat) => {
      const k = byCat[cat].length;
      const ci = wilsonCI(k, total);
      blocks.push({
        category: cat,
        short: IUCN_META[cat].short,
        color: IUCN_META[cat].color,
        startIndex: cursor,
        count: k,
      });
      cursor += k;
      return {
        category: cat,
        meta: IUCN_META[cat],
        count: k,
        ...ci,
      };
    });

    // Share of endangered species = EN + CR (LC, NT, VU stay grey)
    const thrCount = ordered.filter(
      (s) => s.iucnCategory === 'Endangered' || s.iucnCategory === 'Critically Endangered'
    ).length;
    const thrCi = wilsonCI(thrCount, total);

    return {
      orderedSpecies: ordered,
      categoryStats: stats,
      categoryBlocks: blocks,
      threatenedSummary: thrCi,
    };
  }, [species]);

  const rowsCount = Math.max(1, Math.ceil(orderedSpecies.length / COLS));
  const cellSize = 9;
  const gap = 1.5;
  const step = cellSize + gap;
  const gridW = COLS * step - gap;
  const rightLabelW = 42;
  const svgW = gridW + rightLabelW;
  const svgH = rowsCount * step - gap;

  const handleMouseMove = (e) => {
    if (!chartWrapRef.current) return;
    const rect = chartWrapRef.current.getBoundingClientRect();
    const x = Math.min(Math.max(8, e.clientX - rect.left + 14), Math.max(8, rect.width - 250));
    const y = Math.min(Math.max(8, e.clientY - rect.top - 10), Math.max(8, rect.height - 92));
    setTooltipPos({ x, y });
  };

  return (
    <ViewFrame
      id="vista1"
      stepLabel="Chapter 01 · The problem"
      title="How fragile are mammals today?"
      question="Out of every 100 mammal species, how many are close to disappearing?"
      howToRead="Each square is one real species (4,764 in total). Grey squares are LC, NT and VU. Dark orange is Endangered (EN) and dark red is Critically Endangered (CR). Inside each block, species go from the smallest to the largest."
      whatYouNotice={`About 1 mammal species in 6 is endangered: ${threatenedSummary.pct.toFixed(1)}% are EN or CR (95% CI: ${threatenedSummary.low.toFixed(1)}%–${threatenedSummary.high.toFixed(1)}%, ${threatenedSummary.k.toLocaleString('en-US')} of ${threatenedSummary.n.toLocaleString('en-US')} species). The coloured squares are not only at the end of the blocks: endangered species come in every size, from tiny shrews to giant whales.`}
      takeaway="If size alone explained extinction risk, all the colour would sit at the end of each block. It does not, so something else must matter. The next chapters look for it." 
      tryIt="Hover on a square to meet the species. Click a category (for example CR) to highlight the same species in all the next charts. Click it again to remove the filter."
    >
      <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-5">
        {/* Headline number + active filter chip */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-baseline gap-3.5">
            <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              {threatenedSummary.pct.toFixed(1)}%
            </span>
            <div className="text-xs sm:text-sm text-slate-300">
              <strong className="text-white">Endangered species (EN + CR)</strong> ·{' '}
              {threatenedSummary.k.toLocaleString('en-US')} of{' '}
              {threatenedSummary.n.toLocaleString('en-US')} assessed (95% CI:{' '}
              {threatenedSummary.low.toFixed(1)}%–{threatenedSummary.high.toFixed(1)}%)
            </div>
          </div>

          {brush.iucnCategory && (
            <button
              type="button"
              onClick={() => onToggleIucn(brush.iucnCategory)}
              className="px-3 py-1 rounded bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Active filter: {brush.iucnCategory} ×
            </button>
          )}
        </div>

        {/* Clickable legend with 95% Wilson CI */}
        <div className="flex flex-wrap items-center gap-2.5">
          {categoryStats.map((st) => {
            const isSelected = brush.iucnCategory === st.category;
            return (
              <button
                key={st.category}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onToggleIucn(st.category)}
                className={`px-3 py-2 rounded-lg border text-left text-xs transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  isSelected
                    ? 'bg-slate-800 border-amber-400 ring-2 ring-amber-400/50 text-white'
                    : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-2 font-bold">
                  <span
                    className="w-3 h-3 rounded-xs inline-block shrink-0"
                    style={{ backgroundColor: st.meta.color }}
                  />
                  <span>{st.meta.label}</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {st.pct.toFixed(1)}% (CI: {st.low.toFixed(1)}–{st.high.toFixed(1)}%, n={st.count.toLocaleString('en-US')})
                </div>
              </button>
            );
          })}
        </div>

        {/* Waffle chart + tooltip next to the cursor */}
        <div
          ref={chartWrapRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoveredSp(null)}
          className="relative w-full"
        >
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
            <span>↑ Smaller body mass (start of each block)</span>
            <span>1 square = 1 species · Larger body mass ↓</span>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            role="img"
            aria-label={`Waffle chart of 4,764 mammals: ${threatenedSummary.pct.toFixed(1)}% endangered (EN or CR) and ${(100 - threatenedSummary.pct).toFixed(1)}% LC, NT or VU.`}
            className="w-full h-auto block select-none"
          >
            {orderedSpecies.map((sp, i) => {
              const col = i % COLS;
              const row = Math.floor(i / COLS);
              const x = col * step;
              const y = row * step;
              const meta = IUCN_META[sp.iucnCategory];
              const dimmed =
                brush.iucnCategory && brush.iucnCategory !== sp.iucnCategory;

              return (
                <rect
                  key={sp.id}
                  x={x}
                  y={y}
                  width={cellSize}
                  height={cellSize}
                  rx={1.5}
                  fill={meta?.color || '#7A7A7A'}
                  fillOpacity={dimmed ? 0.16 : 0.96}
                  tabIndex={0}
                  aria-label={`${sp.displayName}, order ${sp.order}, mass ${formatMass(sp.massG)}, status ${sp.iucnCategory}`}
                  className="cursor-pointer transition-opacity focus:outline-none"
                  onMouseEnter={() => setHoveredSp(sp)}
                  onFocus={() => setHoveredSp(sp)}
                  onClick={() => onToggleIucn(sp.iucnCategory)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onToggleIucn(sp.iucnCategory);
                    }
                  }}
                />
              );
            })}

            {/* Direct labels to the right of each IUCN block */}
            {categoryBlocks.map((blk) => {
              const startRow = Math.floor(blk.startIndex / COLS);
              const endRow = Math.floor((blk.startIndex + Math.max(0, blk.count - 1)) / COLS);
              const midRow = (startRow + endRow) / 2;
              const labelY = Math.min(svgH - 4, Math.max(12, midRow * step + cellSize * 0.75));
              return (
                <g key={blk.category} pointerEvents="none">
                  <line
                    x1={gridW + 3}
                    y1={labelY - 3}
                    x2={gridW + 9}
                    y2={labelY - 3}
                    stroke={blk.color}
                    strokeWidth="2.2"
                  />
                  <text
                    x={gridW + 12}
                    y={labelY}
                    fill="#16130E"
                    fontSize="11.5"
                    fontWeight="700"
                  >
                    {blk.short}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Tooltip */}
          {hoveredSp && (
            <div
              style={{
                left: `${tooltipPos.x}px`,
                top: `${tooltipPos.y}px`,
                backgroundColor: '#14120E',
                color: '#FAF7F0',
              }}
              className="pointer-events-none absolute z-30 w-60 p-2.5 rounded-lg border-2 border-[#FFCC00] shadow-lg text-xs space-y-1"
            >
              <div className="font-bold text-sm leading-snug" style={{ color: '#FFFFFF' }}>
                {hoveredSp.commonName}
              </div>
              <div className="italic text-[11px]" style={{ color: '#D4D4D4' }}>
                {hoveredSp.binomial}
              </div>
              <div className="pt-1 border-t border-neutral-700 flex items-center justify-between gap-2 text-[11px]">
                <span>Order: <strong>{hoveredSp.order}</strong></span>
                <span>Mass: <strong>{formatMass(hoveredSp.massG)}</strong></span>
              </div>
              <div className="flex items-center gap-1.5 pt-0.5 text-[11px]">
                <span
                  className="w-2.5 h-2.5 rounded-xs inline-block"
                  style={{ backgroundColor: IUCN_META[hoveredSp.iucnCategory]?.color }}
                />
                <strong style={{ color: '#FFFFFF' }}>
                  {IUCN_META[hoveredSp.iucnCategory]?.label || hoveredSp.iucnCategory}
                </strong>
              </div>
            </div>
          )}
        </div>
      </div>
    </ViewFrame>
  );
});

export default View1Waffle;