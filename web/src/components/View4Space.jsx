import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import ViewFrame from './ViewFrame';
import {
  IUCN_META,
  MASS_CLASSES,
  PALETTE,
  formatMass,
  matchesBrush,
  wilsonCI,
} from '../utils/biology';

const W = 940;
const H = 450;
const PAD = { top: 24, right: 24, bottom: 78, left: 108 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

const STRATA = [
  { id: 'terrestrial', label: 'Terrestre', match: (s) => /terr/i.test(s.habitatStratum || s.stratum || '') },
  { id: 'arboreal', label: 'Arboreo', match: (s) => /arbor/i.test(s.habitatStratum || s.stratum || '') },
  { id: 'aerial', label: 'Aereo', match: (s) => /aer|vol/i.test(s.habitatStratum || s.stratum || '') },
  { id: 'scansorial', label: 'Scansoriale', match: (s) => /scan/i.test(s.habitatStratum || s.stratum || '') },
  { id: 'marine', label: 'Marino', match: (s) => /mar|aquat/i.test(s.habitatStratum || s.stratum || '') },
];

const HABITAT_BREADTHS = [
  { id: '1', label: '1 habitat', test: (n) => n === 1 },
  { id: '2', label: '2 habitat', test: (n) => n === 2 },
  { id: '3+', label: '3+ habitat', test: (n) => n >= 3 },
];

const C_ENDANGERED = PALETTE?.endangered || '#C85A17';
const C_CRITICALLY_ENDANGERED = PALETTE?.criticallyEndangered || '#992B25';
const C_NEUTRAL_LOW = '#E8DFCA';

function isDangerSpecies(s) {
  return (
    s?.iucnCategory === 'Endangered' ||
    s?.iucnCategory === 'Critically Endangered' ||
    Boolean(s?.isThreatened)
  );
}

function getHabitatCount(s) {
  const raw = Number(s?.habitatCount ?? s?.nHabitats ?? s?.habitatsN ?? 1);
  return Number.isFinite(raw) && raw > 0 ? raw : 1;
}

function getRiskFill(rate) {
  if (!Number.isFinite(rate) || rate <= 0) return C_NEUTRAL_LOW;
  if (rate < 0.15) return '#F3C79E';
  if (rate < 0.3) return C_ENDANGERED;
  if (rate < 0.45) return '#B4421E';
  return C_CRITICALLY_ENDANGERED;
}

const View4HabitatMosaic = memo(function View4HabitatMosaic({ species, brush }) {
  const [mode, setMode] = useState('raw'); // 'raw' | 'standardized'
  const [hoveredCell, setHoveredCell] = useState(null);
  const [selectedCell, setSelectedCell] = useState(null);
  const [chartFont, setChartFont] = useState('sans-serif');
  const wrapRef = useRef(null);

  useEffect(() => {
    if (wrapRef.current && typeof window !== 'undefined') {
      const computed = window.getComputedStyle(wrapRef.current).fontFamily;
      if (computed) setChartFont(computed);
    }
  }, []);

  const { columns, totalEvaluated, specialistStats, generalistStats } = useMemo(() => {
    const list = (Array.isArray(species) ? species : []).filter(
      (s) => s && s.iucnCategory !== 'Data Deficient'
    );

    const activeStrata = STRATA.map((st) => {
      const matched = list.filter((s) => st.match(s));
      return { ...st, speciesList: matched };
    }).filter((st) => st.speciesList.length > 0);

    const strataPool = activeStrata.length > 0
      ? activeStrata
      : [
          {
            id: 'all',
            label: 'Tutti gli strati',
            speciesList: list,
          },
        ];

    const totalAll = strataPool.reduce((acc, st) => acc + st.speciesList.length, 0) || 1;

    // Pesi di massa globali per standardizzazione a parità di taglia
    const sizeWeights = {};
    (MASS_CLASSES || []).forEach((mc) => {
      const cnt = list.filter((s) => s.sizeClass === mc.id).length;
      sizeWeights[mc.id] = list.length > 0 ? cnt / list.length : 0;
    });

    let xCursor = PAD.left;
    const cols = strataPool.map((st) => {
      const colW = (st.speciesList.length / totalAll) * PLOT_W;
      const xStart = xCursor;
      xCursor += colW;

      // Costruiamo i segmenti dal basso (1 habitat) verso l'alto (3+ habitat)
      const orderedBreadths = [...HABITAT_BREADTHS].reverse();
      const rawSegs = orderedBreadths.map((hb) => {
        const items = st.speciesList.filter((s) => hb.test(getHabitatCount(s)));
        const thrCount = items.filter(isDangerSpecies).length;
        const ci = wilsonCI(thrCount, items.length);

        let stdRate = ci.pct / 100;
        if (items.length > 0 && (MASS_CLASSES || []).length > 0) {
          let weightedSum = 0;
          let weightUsed = 0;
          MASS_CLASSES.forEach((mc) => {
            const w = sizeWeights[mc.id] || 0;
            const sub = items.filter((s) => s.sizeClass === mc.id);
            if (sub.length > 0 && w > 0) {
              const subThr = sub.filter(isDangerSpecies).length / sub.length;
              weightedSum += subThr * w;
              weightUsed += w;
            }
          });
          if (weightUsed > 0) stdRate = weightedSum / weightUsed;
        }

        return {
          ...hb,
          stratumId: st.id,
          stratumLabel: st.label,
          items,
          n: items.length,
          thrCount,
          rawRate: ci.pct / 100,
          stdRate,
          ci,
        };
      });

      const totalColN = st.speciesList.length || 1;
      let yBottom = PAD.top + PLOT_H;
      const cells = rawSegs.map((seg) => {
        const h = (seg.n / totalColN) * PLOT_H;
        const y = yBottom - h;
        yBottom = y;
        const effectiveRate = mode === 'standardized' ? seg.stdRate : seg.rawRate;
        return {
          ...seg,
          x: xStart,
          y,
          w: colW,
          h,
          effectiveRate,
          fill: getRiskFill(effectiveRate),
        };
      });

      return {
        ...st,
        x: xStart,
        w: colW,
        n: st.speciesList.length,
        cells,
      };
    });

    const specialists = list.filter((s) => getHabitatCount(s) === 1);
    const generalists = list.filter((s) => getHabitatCount(s) >= 3);

    return {
      columns: cols,
      totalEvaluated: list.length,
      specialistStats: {
        ...wilsonCI(specialists.filter(isDangerSpecies).length, specialists.length),
      },
      generalistStats: {
        ...wilsonCI(generalists.filter(isDangerSpecies).length, generalists.length),
      },
    };
  }, [species, mode]);

  const activeInspected = hoveredCell || selectedCell;

  return (
    <ViewFrame
      id="vista4"
      stepLabel="Vista 04 · Ecologia A"
      title="Dove vivi"
      question="Lo strato in cui un mammifero vive e il numero di habitat che sfrutta influenzano la quota in pericolo (EN o CR)?"
      howToRead="Mosaico Marimekko: la larghezza di ogni colonna è proporzionale al numero di specie nello strato, l'altezza alla quota per numero di habitat (dal basso: 1, 2, 3+ habitat) e il colore alla quota in pericolo (EN + CR). Clicca su un riquadro per leggere percentuale, IC Wilson al 95% ed esplorare le specie."
      whatYouNotice={`Gli specialisti di 1 solo habitat hanno una quota in pericolo (EN o CR) del ${specialistStats.pct.toFixed(
        1
      )}% (IC 95%: ${specialistStats.low.toFixed(1)}%–${specialistStats.high.toFixed(1)}%, n = ${
        specialistStats.n
      }) contro il ${generalistStats.pct.toFixed(1)}% dei generalisti da 3+ habitat (n = ${
        generalistStats.n
      }).`}
      tryIt="Alterna tra '% Grezza osservata' e '% A parità di taglia (standardizzata)', oppure clicca su un riquadro per ispezionare i dati e le specie."
    >
      <div
        ref={wrapRef}
        style={{ fontFamily: chartFont }}
        className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4"
      >
        {/* Controlli + Scala colori di rischio */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={mode === 'raw'}
              onClick={() => setMode('raw')}
              className={`px-3 py-1.5 rounded-lg border text-xs transition-all cursor-pointer ${
                mode === 'raw'
                  ? 'bg-slate-800 border-amber-400 ring-2 ring-amber-400/40 text-white font-bold'
                  : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              % Grezza osservata
            </button>
            <button
              type="button"
              aria-pressed={mode === 'standardized'}
              onClick={() => setMode('standardized')}
              className={`px-3 py-1.5 rounded-lg border text-xs transition-all cursor-pointer ${
                mode === 'standardized'
                  ? 'bg-slate-800 border-amber-400 ring-2 ring-amber-400/40 text-white font-bold'
                  : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              % A parità di taglia (standardizzata)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200 bg-slate-950/70 px-3 py-1.5 rounded-lg border border-slate-800">
            <span className="text-slate-400">0% EN+CR</span>
            {[C_NEUTRAL_LOW, '#F3C79E', C_ENDANGERED, '#B4421E', C_CRITICALLY_ENDANGERED].map(
              (col, i) => (
                <span
                  key={i}
                  className="w-4 h-3 inline-block border border-black/30 rounded-[2px]"
                  style={{ backgroundColor: col }}
                />
              )
            )}
            <span className="text-slate-400">&gt;45% EN+CR</span>
          </div>
        </div>

        {/* Mosaico senza percentuali stampate sui riquadri */}
        <div className="w-full bg-[#FAF7F0] rounded-lg border border-[#262626]/30 p-2">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`Mosaico Marimekko strato ecologico per numero di habitat su ${totalEvaluated} specie.`}
            className="w-full h-auto block select-none"
            onMouseLeave={() => setHoveredCell(null)}
          >
            {/* Etichette righe a sinistra */}
            {[
              { label: '3+ habitat', yFrac: 0.16 },
              { label: '2 habitat', yFrac: 0.5 },
              { label: '1 habitat', yFrac: 0.84 },
            ].map((row) => (
              <text
                key={row.label}
                x={PAD.left - 10}
                y={PAD.top + PLOT_H * row.yFrac}
                textAnchor="end"
                dominantBaseline="middle"
                fill="#16130E"
                fontSize="12"
                fontWeight="600"
              >
                {row.label}
              </text>
            ))}

            {columns.map((col, cIdx) => {
              const isNarrow = col.w < 78;
              const centerX = col.x + col.w / 2;

              return (
                <g key={col.id}>
                  {col.cells.map((cell) => {
                    const isSelected =
                      selectedCell?.stratumId === cell.stratumId &&
                      selectedCell?.id === cell.id;
                    const isHovered =
                      hoveredCell?.stratumId === cell.stratumId &&
                      hoveredCell?.id === cell.id;

                    const hasMatchingBrush =
                      !brush?.category && !brush?.order && !brush?.sizeClass
                        ? true
                        : cell.items.some((sp) => matchesBrush(sp, brush));

                    return (
                      <rect
                        key={`${cell.stratumId}-${cell.id}`}
                        x={cell.x}
                        y={cell.y}
                        width={Math.max(0.5, cell.w)}
                        height={Math.max(0.5, cell.h)}
                        fill={cell.fill}
                        fillOpacity={hasMatchingBrush ? 0.94 : 0.25}
                        stroke={isSelected ? '#FFCC00' : isHovered ? '#16130E' : '#262626'}
                        strokeWidth={isSelected ? 3 : isHovered ? 2 : 0.9}
                        className="cursor-pointer transition-opacity"
                        onMouseEnter={() => setHoveredCell(cell)}
                        onClick={() =>
                          setSelectedCell((prev) =>
                            prev?.stratumId === cell.stratumId && prev?.id === cell.id
                              ? null
                              : cell
                          )
                        }
                      />
                    );
                  })}

                  {/* Cornice colonna */}
                  <rect
                    x={col.x}
                    y={PAD.top}
                    width={Math.max(0.5, col.w)}
                    height={PLOT_H}
                    fill="none"
                    stroke="#262626"
                    strokeWidth="1.1"
                    pointerEvents="none"
                  />

                  {/* Etichette asse X senza sovrapposizioni sulle colonne strette */}
                  {isNarrow ? (
                    <g
                      transform={`translate(${centerX}, ${PAD.top + PLOT_H + 12}) rotate(-28)`}
                    >
                      <text
                        textAnchor="end"
                        fill="#16130E"
                        fontSize="11.5"
                        fontWeight="600"
                      >
                        {col.label}
                      </text>
                    </g>
                  ) : (
                    <g>
                      <text
                        x={centerX}
                        y={PAD.top + PLOT_H + 18}
                        textAnchor="middle"
                        fill="#16130E"
                        fontSize="12"
                        fontWeight="600"
                      >
                        {col.label}
                      </text>
                      <text
                        x={centerX}
                        y={PAD.top + PLOT_H + 33}
                        textAnchor="middle"
                        fill="#404040"
                        fontSize="11"
                      >
                        n = {col.n.toLocaleString('it-IT')}
                      </text>
                    </g>
                  )}

                  {cIdx === 0 && (
                    <text
                      x={PAD.left}
                      y={H - 8}
                      fill="#404040"
                      fontSize="11"
                    >
                      Totale n = {totalEvaluated.toLocaleString('it-IT')} specie valutate (escluse DD)
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Barra di lettura al passaggio / clic (senza numeri fissi sul grafico) */}
        <div className="min-h-[26px] text-xs text-slate-200 border-t border-slate-800 pt-2.5 flex flex-wrap items-center justify-between gap-2">
          {activeInspected ? (
            <span>
              <strong className="text-white">
                {activeInspected.stratumLabel} · {activeInspected.label}
              </strong>{' '}
              — Quota in pericolo (EN + CR):{' '}
              <strong className="text-amber-300">
                {(activeInspected.effectiveRate * 100).toFixed(1)}%
              </strong>{' '}
              (grezza: {activeInspected.ci.pct.toFixed(1)}%, IC Wilson 95%:{' '}
              {activeInspected.ci.low.toFixed(1)}%–{activeInspected.ci.high.toFixed(1)}%, n ={' '}
              {activeInspected.n.toLocaleString('it-IT')})
            </span>
          ) : (
            <span className="text-slate-400">
              Passa il mouse o clicca su un riquadro per leggere percentuale, IC 95%, n e specie.
            </span>
          )}
        </div>

        {/* Pannello specie al clic */}
        {selectedCell && (
          <div className="p-4 rounded-lg bg-[#F8F1E1] text-[#14120E] border border-[#C9B99B] space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#C9B99B] pb-2">
              <div className="text-sm font-bold">
                Specie in {selectedCell.stratumLabel} ({selectedCell.label}) — n ={' '}
                {selectedCell.n.toLocaleString('it-IT')}
              </div>
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="text-xs font-bold px-2.5 py-1 rounded bg-[#14120E] text-[#FAF7F0] cursor-pointer"
              >
                Chiudi ×
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
              {selectedCell.items.slice(0, 40).map((sp, i) => (
                <div
                  key={sp.id ?? i}
                  className="p-2.5 rounded bg-[#FAF7F0] border border-[#C9B99B] flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#14120E]">
                      {sp.commonName || sp.displayName || sp.binomial}
                    </div>
                    <div className="text-[#4A4338]">
                      {sp.order} • {formatMass(sp.massG)}
                    </div>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded text-[11px] font-bold text-white shrink-0"
                    style={{
                      backgroundColor: IUCN_META?.[sp.iucnCategory]?.color || '#334155',
                    }}
                  >
                    {sp.iucnCategory}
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

export default View4HabitatMosaic;