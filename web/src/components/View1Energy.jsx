import React, { memo, useMemo, useState } from 'react';
import { Scale } from 'lucide-react';
import {
  IUCN_META,
  SIZE_CLASSES,
  formatMass,
} from '../utils/biology';

const BASE_DOT_COLOR = '#645D52';
const CRITICAL_STATUSES = ['Endangered', 'Critically Endangered'];

const View1Energy = memo(function View1Energy({ species }) {
  const [showIucn, setShowIucn] = useState(false);
  const [hovered, setHovered] = useState(null);

  const valid = useMemo(
    () =>
      (species || []).filter(
        (s) =>
          s.longevityMeasured &&
          Number(s.longevityY) > 0 &&
          Number.isFinite(s.logMass)
      ),
    [species]
  );

  const orderedPoints = useMemo(() => {
    if (!showIucn) return valid;
    const rank = {
      Endangered: 1,
      'Critically Endangered': 2,
    };
    return [...valid].sort((a, b) => (rank[a.iucn] || 0) - (rank[b.iucn] || 0));
  }, [valid, showIucn]);

  const sizeStats = useMemo(() => {
    const raw = SIZE_CLASSES.map((sc) => {
      const sub = valid.filter((s) => s.sizeClassId === sc.id);
      const critical = sub.filter((s) => CRITICAL_STATUSES.includes(s.iucn)).length;
      const pct = sub.length ? (critical / sub.length) * 100 : 0;
      return { ...sc, total: sub.length, critical, pct };
    });
    const maxPct = Math.max(...raw.map((r) => r.pct));
    return raw.map((r) => ({ ...r, isPeak: r.pct === maxPct && maxPct > 0 }));
  }, [valid]);

  const W = 940;
  const H = 435;
  const PAD = { top: 28, right: 44, bottom: 54, left: 68 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const xDomain = [0.2, 8.35];
  const yDomain = [-1.1, 2.38];

  const scaleX = (logM) =>
    PAD.left + ((logM - xDomain[0]) / (xDomain[1] - xDomain[0])) * plotW;
  const scaleY = (logL) =>
    PAD.top + plotH - ((logL - yDomain[0]) / (yDomain[1] - yDomain[0])) * plotH;

  const xTicks = [
    { log: 0, label: '1 g' },
    { log: 1, label: '10 g' },
    { log: 2, label: '100 g' },
    { log: 3, label: '1 kg' },
    { log: 4, label: '10 kg' },
    { log: 5, label: '100 kg' },
    { log: 6, label: '1 t' },
    { log: 7, label: '10 t' },
    { log: 8, label: '100 t' },
  ];

  const yTicks = [
    { log: Math.log10(0.1), label: '0.1 yr' },
    { log: Math.log10(0.5), label: '0.5 yr' },
    { log: 0, label: '1 yr' },
    { log: Math.log10(2), label: '2 yr' },
    { log: Math.log10(5), label: '5 yr' },
    { log: 1, label: '10 yr' },
    { log: Math.log10(20), label: '20 yr' },
    { log: Math.log10(50), label: '50 yr' },
    { log: 2, label: '100 yr' },
    { log: Math.log10(200), label: '200 yr' },
  ];

  return (
    <section id="vista1" className="scroll-mt-20 space-y-6">
      <div className="space-y-2">
        <span className="natgeo-badge inline-flex items-center gap-2 px-3 py-1 text-xs font-extrabold uppercase tracking-widest">
          <Scale className="w-3.5 h-3.5" /> Vista 01 • Taglia &amp; Longevità (n ={' '}
          {valid.length.toLocaleString('it-IT')} specie reali)
        </span>
        <h2 className="font-animali text-3xl md:text-4xl font-bold uppercase text-[#F7F2E7]">
          È meglio essere piccoli o grandi?
        </h2>
        <p className="text-[#CBD5CF] max-w-3xl text-base leading-relaxed">
          In natura, aumentare la massa corporea allunga sistematicamente la durata della vita.
          Accendi lo <strong className="text-[#FFCC00]">stato critico IUCN (EN–CR)</strong> per
          vedere come il rischio di estinzione colpisca in modo sproporzionato le taglie medio-grandi
          e i giganti.
        </p>
      </div>

      <div className="parchment-sheet p-5 md:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C9B99B] pb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowIucn((v) => !v)}
              className={`px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider border-2 border-[#12110E] transition-all cursor-pointer ${
                showIucn
                  ? 'bg-[#991B1B] text-white shadow-[2px_2px_0px_#12110E]'
                  : 'bg-[#F8F1E1] text-[#14120E] hover:bg-[#EFE2C6]'
              }`}
            >
              {showIucn ? '✓ Rischio Critico Attivo (EN–CR)' : 'Colora Rischio Critico (EN–CR)'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#2B241A]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: BASE_DOT_COLOR }}
              />
              {showIucn ? 'LC / NT / VU' : 'All observed mammals'}
            </span>
            {showIucn &&
              CRITICAL_STATUSES.map((st) => (
                <span key={st} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{ backgroundColor: IUCN_META[st].color }}
                  />
                  {IUCN_META[st].short} ({st})
                </span>
              ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {sizeStats.map((sc) => {
            const highlight = showIucn && sc.isPeak;
            return (
              <div
                key={sc.id}
                className={`px-3 py-2 border text-xs transition-colors ${
                  highlight
                    ? 'bg-[#FFCC00] border-2 border-[#12110E] text-[#12110E] font-bold shadow-[2px_2px_0px_#12110E]'
                    : 'bg-[#EFE3C8]/70 border-[#C9B99B] text-[#2B241A]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="uppercase tracking-wider font-extrabold">{sc.name}</span>
                  <span className="font-mono text-[11px]">{sc.range}</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-[11px] opacity-80">
                    {showIucn ? `${sc.critical}/${sc.total}` : `n = ${sc.total}`}
                  </span>
                  {showIucn && (
                    <span className="font-mono font-extrabold">
                      {sc.pct.toFixed(0)}% EN–CR
                    </span>
                  )}
                </div>
                {showIucn && (
                  <div className="mt-1.5 w-full h-1.5 bg-[#12110E]/15 overflow-hidden">
                    <div
                      className="h-full bg-[#991B1B]"
                      style={{ width: `${sc.pct}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="relative w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto select-none"
            role="img"
            aria-label="Log-Log Scatter Plot of Adult Body Mass vs Maximum Longevity"
          >
            <defs>
              <clipPath id="view1-plot-clip">
                <rect x={PAD.left} y={PAD.top} width={plotW} height={plotH} />
              </clipPath>
            </defs>

            {xTicks.map((t) => {
              const x = scaleX(t.log);
              return (
                <g key={t.label}>
                  <line
                    x1={x}
                    y1={PAD.top}
                    x2={x}
                    y2={PAD.top + plotH}
                    stroke="#CBBBA0"
                    strokeDasharray="2 3"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={PAD.top + plotH + 18}
                    textAnchor="middle"
                    fontSize="11"
                    fill="#3B3328"
                    fontFamily="monospace"
                  >
                    {t.label}
                  </text>
                </g>
              );
            })}

            {yTicks.map((t) => {
              const y = scaleY(t.log);
              return (
                <g key={t.label}>
                  <line
                    x1={PAD.left}
                    y1={y}
                    x2={PAD.left + plotW}
                    y2={y}
                    stroke="#CBBBA0"
                    strokeDasharray="2 3"
                    strokeWidth="1"
                  />
                  <text
                    x={PAD.left - 10}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="#3B3328"
                    fontFamily="monospace"
                  >
                    {t.label}
                  </text>
                </g>
              );
            })}

            <rect
              x={PAD.left}
              y={PAD.top}
              width={plotW}
              height={plotH}
              fill="none"
              stroke="#2B241A"
              strokeWidth="1.2"
            />

            <text
              x={PAD.left + plotW / 2}
              y={H - 10}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill="#14120E"
            >
              Adult Body Mass (log
              <tspan dy="3" fontSize="9">
                10
              </tspan>
              <tspan dy="-3"> scale)</tspan>
            </text>
            <text
              x={18}
              y={PAD.top + plotH / 2}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill="#14120E"
              transform={`rotate(-90, 18, ${PAD.top + plotH / 2})`}
            >
              Max Longevity (years, log
              <tspan dy="3" fontSize="9">
                10
              </tspan>
              <tspan dy="-3">)</tspan>
            </text>

            <g clipPath="url(#view1-plot-clip)">
              {orderedPoints.map((sp) => {
                const logL = sp.logLongevity ?? Math.log10(sp.longevityY);
                const cx = scaleX(sp.logMass);
                const cy = scaleY(logL);
                const isCritical = showIucn && CRITICAL_STATUSES.includes(sp.iucn);
                const fill = isCritical
                  ? IUCN_META[sp.iucn]?.color || BASE_DOT_COLOR
                  : BASE_DOT_COLOR;
                const opacity = showIucn ? (isCritical ? 0.88 : 0.30) : 0.48;

                return (
                  <circle
                    key={sp.id}
                    cx={cx}
                    cy={cy}
                    r={1.8}
                    fill={fill}
                    fillOpacity={opacity}
                    className="cursor-pointer"
                    onMouseEnter={() => setHovered(sp)}
                    onMouseLeave={() => setHovered(null)}
                  />
                );
              })}

              {hovered && (
                <circle
                  cx={scaleX(hovered.logMass)}
                  cy={scaleY(hovered.logLongevity ?? Math.log10(hovered.longevityY))}
                  r={4.5}
                  fill="#FFCC00"
                  fillOpacity={0.35}
                  stroke="#12110E"
                  strokeWidth="1.5"
                  pointerEvents="none"
                />
              )}
            </g>
          </svg>
        </div>

        <div className="min-h-[28px] flex items-center justify-between text-xs text-[#2B241A] border-t border-[#C9B99B] pt-2.5">
          {hovered ? (
            <div className="flex flex-wrap items-center gap-3">
              <strong className="text-[#12110E]">{hovered.displayName}</strong>
              <span>Order: {hovered.order}</span>
              <span>Mass: {formatMass(hovered.massG)}</span>
              <span>Max Longevity: {hovered.longevityY.toFixed(1)} yr</span>
              {hovered.iucn && (
                <span
                  className="px-2 py-0.5 font-bold text-white"
                  style={{ backgroundColor: IUCN_META[hovered.iucn]?.color || '#3B3328' }}
                >
                  {hovered.iucn}
                </span>
              )}
            </div>
          ) : (
            <span className="italic opacity-75">
              Hover over any dot to inspect body mass, observed longevity, and IUCN status.
            </span>
          )}
        </div>
      </div>
    </section>
  );
});

export default View1Energy;