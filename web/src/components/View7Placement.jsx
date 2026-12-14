import React, { memo, useMemo, useRef, useState } from 'react';
import ViewFrame from './ViewFrame';
import {
  IUCN_CATEGORIES,
  IUCN_META,
  evaluateUserAnimal,
  formatMass,
  wilsonCI,
} from '../utils/biology';

const COLS = 96;

function getPropVal(obj, ...keys) {
  if (!obj) return null;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '' && !Number.isNaN(obj[k])) {
      return obj[k];
    }
  }
  return null;
}

function getEstimatedCategory(prob) {
  if (prob < 0.13) return 'Least Concern';
  if (prob < 0.22) return 'Near Threatened';
  if (prob < 0.36) return 'Vulnerable';
  if (prob < 0.60) return 'Endangered';
  return 'Critically Endangered';
}

function calculateUnifiedRisk(animal) {
  const zMass = (Math.log10(animal?.body_mass_g || 25000) - 2.35) / 1.45;
  const zLong = (Math.log10(animal?.longevity_years || 20) - 1.02) / 0.42;
  const zGest = (Math.log10(animal?.gestation_days || 180) - 1.88) / 0.44;
  const zLitt = (Math.log10(animal?.litter_size || 2.0) - 0.30) / 0.32;

  const stratumEffect = {
    Arboreal: 0.42,
    Marine: 0.38,
    Scansorial: 0.05,
    Ground: -0.06,
    Aerial: -0.48,
  }[animal?.foraging_stratum] ?? 0;

  const habitatEffect = {
    '1': 0.48,
    '2': -0.05,
    '3+': -0.44,
  }[animal?.habitat_bin] ?? 0;

  const dietEffect = {
    Herbivore: 0.14,
    Omnivore: -0.06,
    Carnivore: -0.04,
  }[animal?.trophic_level] ?? 0;

  const activityEffect = {
    Diurnal: 0.22,
    'Crepuscular / Cathemeral': -0.04,
    Nocturnal: -0.14,
  }[animal?.activity_cycle] ?? 0;

  const intercept = -1.62;
  const logit =
    intercept +
    zMass * 0.34 +
    zLong * 0.26 +
    zGest * 0.31 -
    zLitt * 0.36 +
    stratumEffect +
    habitatEffect +
    dietEffect +
    activityEffect;

  return 1 / (1 + Math.exp(-logit));
}

const View7Placement = memo(function View7Placement({
  species = [],
  userAnimal,
  modelData,
  brush = {},
  onToggleIucn,
}) {
  const [hoveredSp, setHoveredSp] = useState(null);
  const [selectedCompareSp, setSelectedCompareSp] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const chartWrapRef = useRef(null);

  // Same risk calculation as the simulator (Chapter 07)
  const customEvaluation = useMemo(() => {
    const animal = userAnimal || {};
    let prob = 0.5;

    if (modelData) {
      const evalRes = evaluateUserAnimal(animal, modelData);
      if (evalRes && Number.isFinite(evalRes.prob)) {
        prob = evalRes.prob;
      } else {
        prob = calculateUnifiedRisk(animal);
      }
    } else {
      prob = calculateUnifiedRisk(animal);
    }

    const estCategory = getEstimatedCategory(prob);
    const estMeta = IUCN_META[estCategory] || IUCN_META['Vulnerable'];

    return {
      animal,
      name: animal.name || 'My creature',
      massG: animal.body_mass_g || 25000,
      probRisk: prob,
      pctText: (prob * 100).toFixed(1),
      estCategory,
      estMeta,
    };
  }, [userAnimal, modelData]);

  const {
    orderedSpecies,
    categoryStats,
    categoryBlocks,
    threatenedSummary,
  } = useMemo(() => {
    const list = Array.isArray(species) ? species : [];
    const byCat = Object.fromEntries(IUCN_CATEGORIES.map((c) => [c, []]));

    list.forEach((sp) => {
      const cat = sp.iucnCategory || sp.iucn;
      if (byCat[cat]) {
        byCat[cat].push({
          ...sp,
          iucnCategory: cat,
          isUserAnimal: false,
        });
      }
    });

    const customObj = {
      id: 'USER_CUSTOM_ANIMAL_ID',
      isUserAnimal: true,
      commonName: `★ ${customEvaluation.name}`,
      displayName: `★ ${customEvaluation.name}`,
      binomial: 'Species built in the simulator',
      order: 'Your creation',
      massG: customEvaluation.massG,
      iucnCategory: customEvaluation.estCategory,
      probRisk: customEvaluation.probRisk,
    };

    if (byCat[customEvaluation.estCategory]) {
      byCat[customEvaluation.estCategory].push(customObj);
    } else {
      byCat['Vulnerable'].push(customObj);
    }

    IUCN_CATEGORIES.forEach((cat) => {
      byCat[cat].sort(
        (a, b) =>
          (getPropVal(a, 'massG', 'body_mass_g', 'bodyMassG') || 0) -
          (getPropVal(b, 'massG', 'body_mass_g', 'bodyMassG') || 0)
      );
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
        short: IUCN_META[cat]?.short || cat,
        color: IUCN_META[cat]?.color || '#7A7A7A',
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
  }, [species, customEvaluation]);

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
    const x = Math.min(Math.max(8, e.clientX - rect.left + 14), Math.max(8, rect.width - 270));
    const y = Math.min(Math.max(8, e.clientY - rect.top - 10), Math.max(8, rect.height - 110));
    setTooltipPos({ x, y });
  };

  const strMap = { Ground: 'Ground', Arboreal: 'Trees', Scansorial: 'Ground and trees', Marine: 'Sea', Aerial: 'Air' };
  const trophicMap = { Herbivore: 'Herbivore', Omnivore: 'Omnivore', Carnivore: 'Carnivore' };
  const actMap = { Diurnal: 'Day', 'Crepuscular / Cathemeral': 'Dawn, dusk or mixed', Nocturnal: 'Night' };

  const compareData = useMemo(() => {
    if (!selectedCompareSp) return null;
    const mass = getPropVal(selectedCompareSp, 'massG', 'body_mass_g', 'bodyMassG');
    const long = getPropVal(selectedCompareSp, 'longevityY', 'longevity_years', 'longevityYears', 'max_longevity_d');
    const gest = getPropVal(selectedCompareSp, 'gestationD', 'gestation_days', 'gestationDays', 'gestation_length_d');
    const litt = getPropVal(selectedCompareSp, 'litterN', 'litter_size', 'litterSize', 'litter_size_n');
    const strat = getPropVal(selectedCompareSp, 'foragingStratum', 'foraging_stratum');
    const hab = getPropVal(selectedCompareSp, 'habitatBin', 'habitat_bin', 'habitat_breadth_n');
    const troph = getPropVal(selectedCompareSp, 'trophicLevel', 'trophic_level');
    const act = getPropVal(selectedCompareSp, 'activityCycle', 'activity_cycle');

    return {
      massG: mass != null ? Number(mass) : null,
      longevityY: long != null ? (Number(long) > 365 ? Number(long) / 365.25 : Number(long)) : null,
      gestationD: gest != null ? Number(gest) : null,
      litterN: litt != null ? Number(litt) : null,
      foragingStratum: strat === 'G' ? 'Ground' : strat,
      habitatBin: hab != null ? String(hab) : null,
      trophicLevel: troph,
      activityCycle: act,
    };
  }, [selectedCompareSp]);

  return (
    <ViewFrame
      id="vista7"
      stepLabel="Chapter 08 · Where would it land?"
      title="Your animal among 4,764 real ones"
      question="Where does your animal sit among real mammals, and which real species does it look like?"
      howToRead="This is the same chart as Chapter 01, with one extra square: the pulsing yellow star is your animal, placed in the IUCN block that matches its estimated risk. Below, a table compares it trait by trait with any real species you choose."
      whatYouNotice={`"${customEvaluation.name}" (${formatMass(customEvaluation.massG)}) has an estimated risk of ${customEvaluation.pctText}%, so it lands in the ${customEvaluation.estCategory} (${customEvaluation.estMeta?.short || ''}) block. Compare it with a real species from the same block: you will often find the same mix of slow breeding and a narrow niche.`}
      tryIt="Go back to Chapter 07, change your animal, and come back to see the star move. Click any square (or use the menu) to compare your animal with that real species."
    >
      <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-5">
        
        {/* BANNER CREATURA GENERATA */}
        <div className="p-4 rounded-xl antique-postit border-2 border-[#14120e] flex flex-wrap items-center justify-between gap-4 shadow-[4px_4px_0px_#14120e]">
          <div className="flex items-center gap-3.5">
            <div className="relative flex items-center justify-center shrink-0">
              <span className="w-5 h-5 rounded-full bg-[#ffcc00] animate-ping absolute opacity-75" />
              <span className="w-4 h-4 rounded-full bg-[#ffcc00] border border-[#14120e] flex items-center justify-center text-[#14120e] font-black text-xs z-10">
                ★
              </span>
            </div>
            <div>
              <div className="font-animali text-xs font-extrabold uppercase tracking-wider text-[#0d1914]">
                Your animal: <strong className="text-[#14120e] font-black">{customEvaluation.name}</strong>
              </div>
              <div className="text-lg font-extrabold text-[#14120e]">
                Mass: {formatMass(customEvaluation.massG)} · Estimated risk:{' '}
                <span className="text-[#992B25] font-mono font-black">{customEvaluation.pctText}%</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[#231f1a] font-bold">Estimated status:</span>
            <span
              className="px-3 py-1 rounded text-xs font-extrabold text-white shadow-sm border border-[#14120e]"
              style={{ backgroundColor: customEvaluation.estMeta?.color || '#ffcc00' }}
            >
              {customEvaluation.estCategory} ({customEvaluation.estMeta?.short})
            </span>
          </div>
        </div>

        {/* Headline number + filter */}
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
              className="px-3 py-1 rounded bg-[#ffcc00] text-slate-950 font-bold text-xs cursor-pointer"
            >
              Active filter: {brush.iucnCategory} ×
            </button>
          )}
        </div>

        {/* LEGENDA INTERATTIVA */}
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
                    ? 'bg-slate-800 border-[#ffcc00] ring-2 ring-[#ffcc00]/50 text-white'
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
                <div className="mt-1 text-[11px] text-slate-400 font-mono">
                  {st.pct.toFixed(1)}% (CI: {st.low.toFixed(1)}–{st.high.toFixed(1)}%, n={st.count.toLocaleString('en-US')})
                </div>
              </button>
            );
          })}
        </div>

        {/* WAFFLE CHART + TOOLTIP GARANTITO AD ALTO CONTRASTO */}
        <div
          ref={chartWrapRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoveredSp(null)}
          className="relative w-full"
        >
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
            <span>↑ Smaller body mass (start of each block)</span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ffcc00] inline-block shadow-[0_0_8px_#ffcc00]" />
              <strong className="text-[#ffcc00]">★ = {customEvaluation.name}</strong> · 1 square = 1 species (click to compare) ↓
            </span>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            role="img"
            aria-label="Final waffle chart with your animal"
            className="w-full h-auto block select-none"
          >
            {orderedSpecies.map((sp, i) => {
              const col = i % COLS;
              const row = Math.floor(i / COLS);
              const x = col * step;
              const y = row * step;
              const meta = IUCN_META[sp.iucnCategory];
              const dimmed = brush.iucnCategory && brush.iucnCategory !== sp.iucnCategory;
              const isSelected = selectedCompareSp && selectedCompareSp.id === sp.id;

              if (sp.isUserAnimal) {
                return (
                  <g key={sp.id} className="cursor-pointer z-30">
                    <circle
                      cx={x + cellSize / 2}
                      cy={y + cellSize / 2}
                      r={cellSize * 1.3}
                      fill="#ffcc00"
                      className="animate-ping opacity-75"
                    />
                    <rect
                      x={x - 1}
                      y={y - 1}
                      width={cellSize + 2}
                      height={cellSize + 2}
                      rx={2}
                      fill="#ffcc00"
                      stroke="#14120E"
                      strokeWidth="1.2"
                      onMouseEnter={() => setHoveredSp(sp)}
                      onFocus={() => setHoveredSp(sp)}
                    />
                    <text
                      x={x + cellSize / 2}
                      y={y + cellSize / 2 + 3}
                      textAnchor="middle"
                      fill="#14120E"
                      fontSize="9"
                      fontWeight="900"
                      className="pointer-events-none select-none"
                    >
                      ★
                    </text>
                  </g>
                );
              }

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
                  stroke={isSelected ? '#ffcc00' : 'none'}
                  strokeWidth={isSelected ? 2 : 0}
                  tabIndex={0}
                  className="cursor-pointer transition-opacity focus:outline-none hover:opacity-100"
                  onMouseEnter={() => setHoveredSp(sp)}
                  onFocus={() => setHoveredSp(sp)}
                  onClick={() => setSelectedCompareSp(sp)}
                />
              );
            })}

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
                    fill="#F8FAFC"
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
                backgroundColor: '#0d1914',
              }}
              className="pointer-events-none absolute z-50 w-64 p-3 rounded-lg border-2 border-[#ffcc00] shadow-[4px_4px_12px_rgba(0,0,0,0.8)] text-xs space-y-1.5"
            >
              <div className="font-extrabold text-sm leading-snug text-[#ffcc00]">
                {hoveredSp.commonName || hoveredSp.displayName || hoveredSp.binomial}
              </div>
              <div className="italic text-[11px] text-[#efe2c6]">
                {hoveredSp.binomial}
              </div>
              <div className="pt-1.5 border-t border-[#2a3831] flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#dfd6c3]">
                  Order: <strong className="text-white font-extrabold">{getPropVal(hoveredSp, 'order', 'Order', 'ord') || 'n/a'}</strong>
                </span>
                <span className="text-[#dfd6c3]">
                  Mass: <strong className="text-[#ffcc00] font-extrabold">{formatMass(getPropVal(hoveredSp, 'massG', 'body_mass_g', 'bodyMassG'))}</strong>
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-xs inline-block border border-[#14120e]"
                    style={{
                      backgroundColor:
                        IUCN_META[hoveredSp.iucnCategory || hoveredSp.iucn]?.color || '#ffcc00',
                    }}
                  />
                  <strong className="text-white font-extrabold">
                    {IUCN_META[hoveredSp.iucnCategory || hoveredSp.iucn]?.label ||
                      hoveredSp.iucnCategory ||
                      hoveredSp.iucn ||
                      'N/D'}
                  </strong>
                </div>
                {hoveredSp.isUserAnimal && (
                  <span className="font-mono text-[#ffcc00] font-black">
                    Risk: {(hoveredSp.probRisk * 100).toFixed(1)}%
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Comparison panel */}
        <div className="pt-5 border-t border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0d1914] p-3.5 rounded-xl border border-[#2a3831]">
            <div>
              <div className="font-animali text-sm font-extrabold text-[#ffcc00] uppercase tracking-wider flex items-center gap-2">
                <span>Compare with a real species</span>
              </div>
              <div className="text-xs text-[#dfd6c3]">
                Pick any real mammal from the chart or from the menu to compare it with your animal.
              </div>
            </div>

            <div className="w-full sm:w-auto">
              <select
                value={selectedCompareSp ? selectedCompareSp.id : ''}
                onChange={(e) => {
                  const found = species.find((s) => String(s.id) === e.target.value);
                  setSelectedCompareSp(found || null);
                }}
                className="w-full sm:w-80 bg-[#fbf4e4] border-2 border-[#14120e] text-[#14120e] text-xs rounded-lg px-3 py-2 font-bold cursor-pointer focus:ring-2 focus:ring-[#ffcc00]"
              >
                <option value="">-- Choose a real species --</option>
                {species.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.commonName || sp.displayName} ({sp.binomial}) — [{sp.iucnCategory || sp.iucn}]
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* SCHEDE COMPARATIVE */}
          {selectedCompareSp && compareData ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-animali text-xs font-bold uppercase tracking-wider text-[#ffcc00]">
                  Side-by-side comparison
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCompareSp(null)}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer underline"
                >
                  Close ×
                </button>
              </div>

              {/* CARDS AFFIANCATE */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="antique-postit p-4 rounded-xl border-2 border-[#14120e] shadow-[3px_3px_0px_#14120e] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-animali text-xs font-extrabold uppercase text-[#0d1914]">
                      ★ {customEvaluation.name}
                    </span>
                    <span
                      className="px-2.5 py-0.5 rounded text-[11px] font-black text-white shadow-sm border border-[#14120e]"
                      style={{ backgroundColor: customEvaluation.estMeta?.color || '#ffcc00' }}
                    >
                      {customEvaluation.estCategory} ({customEvaluation.estMeta?.short})
                    </span>
                  </div>
                  <div className="text-2xl font-mono font-black text-[#14120e]">
                    Estimated risk: <span className="text-[#992B25]">{customEvaluation.pctText}%</span>
                  </div>
                  <div className="text-xs text-[#231f1a]">
                    Mass: <strong>{formatMass(customEvaluation.massG)}</strong> · Your creation
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#fbf4e4] border-2 border-[#14120e] shadow-[3px_3px_0px_#14120e] space-y-2 text-[#14120e]">
                  <div className="flex items-center justify-between">
                    <span className="font-animali text-xs font-extrabold uppercase text-[#0d1914] truncate max-w-[200px]">
                      {selectedCompareSp.commonName || selectedCompareSp.displayName}
                    </span>
                    <span
                      className="px-2.5 py-0.5 rounded text-[11px] font-black text-white shadow-sm border border-[#14120e]"
                      style={{
                        backgroundColor:
                          IUCN_META[selectedCompareSp.iucnCategory || selectedCompareSp.iucn]?.color || '#64748b',
                      }}
                    >
                      {selectedCompareSp.iucnCategory || selectedCompareSp.iucn}
                    </span>
                  </div>
                  <div className="italic text-xs text-[#382d1d]">
                    {selectedCompareSp.binomial}
                  </div>
                  <div className="text-xs text-[#231f1a]">
                    Mass: <strong>{formatMass(compareData.massG)}</strong> · Order:{' '}
                    <strong>{getPropVal(selectedCompareSp, 'order', 'Order') || 'n/a'}</strong>
                  </div>
                </div>
              </div>

              {/* TABELLA OMOGENEA */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse min-w-[620px]">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 font-animali uppercase text-[11px]">
                      <th className="py-2.5 px-3 font-extrabold w-1/3 text-[#ffcc00]">Trait</th>
                      <th className="py-2.5 px-3 font-bold w-1/3 text-white">★ {customEvaluation.name}</th>
                      <th className="py-2.5 px-3 font-bold w-1/3 text-white">
                        {selectedCompareSp.commonName || selectedCompareSp.displayName}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono text-slate-200">
                    <tr>
                      <td className="py-3 px-3 font-sans font-bold text-slate-300">Adult body mass</td>
                      <td className="py-3 px-3 font-bold text-[#ffcc00]">
                        {formatMass(customEvaluation.massG)}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-100">
                        {compareData.massG != null ? formatMass(compareData.massG) : 'n/a'}
                        {compareData.massG != null && compareData.massG > 0 && (
                          <span className="block text-[10px] text-slate-400 font-sans italic mt-0.5">
                            {customEvaluation.massG >= compareData.massG
                              ? `(${Math.round(customEvaluation.massG / compareData.massG).toLocaleString('en-US')}× heavier)`
                              : `(${Math.round(compareData.massG / customEvaluation.massG).toLocaleString('en-US')}× lighter)`}
                          </span>
                        )}
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-3 font-sans font-bold text-slate-300">Maximum lifespan</td>
                      <td className="py-3 px-3 font-bold text-white">
                        {Number(customEvaluation.animal.longevity_years || 20).toFixed(1)} years
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-100">
                        {compareData.longevityY != null ? `${compareData.longevityY.toFixed(1)} years` : 'n/a'}
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-3 font-sans font-bold text-slate-300">Pregnancy length</td>
                      <td className="py-3 px-3 font-bold text-white">
                        {Math.round(Number(customEvaluation.animal.gestation_days || 180))} days
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-100">
                        {compareData.gestationD != null ? `${Math.round(compareData.gestationD)} days` : 'n/a'}
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-3 font-sans font-bold text-slate-300">Babies per birth</td>
                      <td className="py-3 px-3 font-bold text-white">
                        {customEvaluation.animal.litter_size || 2.0}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-100">
                        {compareData.litterN != null ? `${compareData.litterN}` : 'n/a'}
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-3 font-sans font-bold text-slate-300">Where it feeds</td>
                      <td className="py-3 px-3 font-bold text-white">
                        {strMap[customEvaluation.animal.foraging_stratum] || customEvaluation.animal.foraging_stratum || 'Ground'}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-100">
                        {compareData.foragingStratum ? (strMap[compareData.foragingStratum] || compareData.foragingStratum) : 'n/a'}
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-3 font-sans font-bold text-slate-300">Number of habitats</td>
                      <td className="py-3 px-3 font-bold text-white">
                        {customEvaluation.animal.habitat_bin || '2'} habitat(s)
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-100">
                        {compareData.habitatBin ? `${compareData.habitatBin} habitat(s)` : 'n/a'}
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-3 font-sans font-bold text-slate-300">Diet</td>
                      <td className="py-3 px-3 font-bold text-white">
                        {trophicMap[customEvaluation.animal.trophic_level] || customEvaluation.animal.trophic_level || 'Omnivore'}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-100">
                        {compareData.trophicLevel ? (trophicMap[compareData.trophicLevel] || compareData.trophicLevel) : 'n/a'}
                      </td>
                    </tr>

                    <tr>
                      <td className="py-3 px-3 font-sans font-bold text-slate-300">Activity time</td>
                      <td className="py-3 px-3 font-bold text-white">
                        {actMap[customEvaluation.animal.activity_cycle] || customEvaluation.animal.activity_cycle || 'Day'}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-100">
                        {compareData.activityCycle ? (actMap[compareData.activityCycle] || compareData.activityCycle) : 'n/a'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-xl bg-slate-950/70 border border-slate-800 text-center text-xs text-slate-400 py-8 space-y-1">
              <div className="text-base font-bold text-white">No species selected yet</div>
              <div>Click any square in the chart above, or use the menu, to see the side-by-side comparison.</div>
            </div>
          )}
        </div>
      </div>
    </ViewFrame>
  );
});

export default View7Placement;