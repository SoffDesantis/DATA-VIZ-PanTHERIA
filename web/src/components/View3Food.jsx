import React, { memo, useMemo, useState } from 'react';
import { Baby, Clock, Info } from 'lucide-react';
import { IUCN_META, IUCN_ORDER, formatMass } from '../utils/biology';

function quantile(sorted, q) {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base + 1] !== undefined
    ? sorted[base] + rest * (sorted[base + 1] - sorted[base])
    : sorted[base];
}

function computeKDE(values, min, max, steps = 64) {
  if (values.length < 3) return [];
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  const sd = Math.max(0.14, Math.sqrt(variance));
  const bw = 1.06 * sd * Math.pow(values.length, -0.2);

  const pts = [];
  let maxD = 0;
  for (let i = 0; i <= steps; i++) {
    const x = min + ((max - min) * i) / steps;
    let sum = 0;
    for (let j = 0; j < values.length; j++) {
      const z = (x - values[j]) / bw;
      sum += Math.exp(-0.5 * z * z);
    }
    const d = sum / (values.length * bw);
    if (d > maxD) maxD = d;
    pts.push({ x, d });
  }
  return pts.map((p) => ({ x: p.x, norm: maxD > 0 ? p.d / maxD : 0 }));
}

function seededJitter(id, salt = 1) {
  const s = Math.sin(id * 12.9898 + salt * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

const METRIC_CONFIG = {
  maturity: {
    measuredFlag: 'maturityMeasured',
    key: 'maturityY',
    logKey: 'logMaturity',
    title: 'Age at Sexual Maturity (years, log₁₀ scale)',
    shortLabel: 'Sexual Maturity',
    domain: [-1.15, 1.52],
    ticks: [
      { log: -1, label: '0.1 yr' },
      { log: Math.log10(0.25), label: '3 mo' },
      { log: Math.log10(0.5), label: '6 mo' },
      { log: 0, label: '1 yr' },
      { log: Math.log10(2), label: '2 yr' },
      { log: Math.log10(5), label: '5 yr' },
      { log: 1, label: '10 yr' },
      { log: Math.log10(25), label: '25 yr' },
    ],
    formatVal: (v) => (v < 1 ? `${(v * 12).toFixed(1)} mo` : `${v.toFixed(1)} yr`),
  },
  offspring: {
    measuredFlag: 'reproMeasured',
    key: 'offspringYr',
    logKey: 'logOffspring',
    title: 'Annual Reproductive Output (offspring / year, log₁₀ scale)',
    shortLabel: 'Offspring / Year',
    domain: [-0.88, 1.78],
    ticks: [
      { log: Math.log10(0.2), label: '0.2 / yr' },
      { log: Math.log10(0.5), label: '0.5 / yr' },
      { log: 0, label: '1 / yr' },
      { log: Math.log10(2), label: '2 / yr' },
      { log: Math.log10(5), label: '5 / yr' },
      { log: 1, label: '10 / yr' },
      { log: Math.log10(30), label: '30 / yr' },
    ],
    formatVal: (v) => `${v.toFixed(1)} / yr`,
  },
};

const View3LifeHistory = memo(function View3LifeHistory({ species }) {
  const [metric, setMetric] = useState('maturity');
  const [showExtremes, setShowExtremes] = useState(false);
  const [hovered, setHovered] = useState(null);

  const cfg = METRIC_CONFIG[metric];

  const { groups, totalCount } = useMemo(() => {
    const valid = (species || []).filter(
      (s) => s[cfg.measuredFlag] && s[cfg.key] != null && s[cfg.key] > 0
    );

    const byStatus = IUCN_ORDER.map((status) => {
      const rows = valid
        .filter((s) => s.iucn === status)
        .map((s) => {
          const val = s[cfg.key];
          const logVal = s[cfg.logKey] ?? Math.log10(val);
          return {
            ...s,
            val,
            logVal,
            jitter: seededJitter(s.id, metric === 'maturity' ? 3 : 7),
          };
        });

      const sortedByVal = [...rows].sort((a, b) => a.val - b.val);
      const sortedRaw = sortedByVal.map((r) => r.val);
      const sortedLog = [...rows].map((r) => r.logVal).sort((a, b) => a - b);
      const kde = computeKDE(sortedLog, cfg.domain[0], cfg.domain[1]);

      return {
        status,
        meta: IUCN_META[status] || { short: status, color: '#155E38' },
        rows,
        count: rows.length,
        minSpecies: sortedByVal[0] || null,
        maxSpecies: sortedByVal[sortedByVal.length - 1] || null,
        medianRaw: quantile(sortedRaw, 0.5),
        q25Raw: quantile(sortedRaw, 0.25),
        q75Raw: quantile(sortedRaw, 0.75),
        medianLog: quantile(sortedLog, 0.5),
        q25Log: quantile(sortedLog, 0.25),
        q75Log: quantile(sortedLog, 0.75),
        p10Log: quantile(sortedLog, 0.1),
        p90Log: quantile(sortedLog, 0.9),
        kde,
      };
    });

    return { groups: byStatus, totalCount: valid.length };
  }, [species, metric, cfg]);

  const W = 940;
  const H = 470;
  const PAD = { top: 24, right: 42, bottom: 52, left: 185 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const bandH = plotH / IUCN_ORDER.length;

  const scaleX = (logV) => {
    const [d0, d1] = cfg.domain;
    const clamped = Math.max(d0, Math.min(d1, logV));
    return PAD.left + ((clamped - d0) / (d1 - d0)) * plotW;
  };

  return (
    <section id="vista3" className="scroll-mt-20 pt-14 border-t border-[#243B32] space-y-6">
      {/* INTESTAZIONE NARRATIVA */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="natgeo-badge inline-flex items-center gap-2 px-3 py-1 text-xs font-extrabold uppercase tracking-widest">
            <Baby className="w-3.5 h-3.5" /> Vista 03 • Il Collo di Bottiglia Riproduttivo (n ={' '}
            {totalCount.toLocaleString('it-IT')} specie misurate)
          </span>
          <h2 className="font-animali text-3xl md:text-4xl font-bold uppercase text-[#F7F2E7]">
            Chi rimpiazza più in fretta le perdite?
          </h2>
          <p className="text-[#CBD5CF] max-w-3xl text-base leading-relaxed">
            Questo <strong className="text-white">Raincloud Plot</strong> combina distribuzione
            di densità, quartili e singole specie reali per stato{' '}
            <strong className="text-white">IUCN</strong>: passando da{' '}
            <span className="text-[#4ADE80] font-semibold">Least Concern</span> a{' '}
            <span className="text-[#F87171] font-semibold">Critically Endangered</span>, la
            maturità sessuale ritarda e il numero di cuccioli l’anno crolla.
          </p>
        </div>

        {/* SELETTORE METRICA RIPRODUTTIVA */}
        <div className="botanical-panel flex items-center gap-1.5 p-1.5 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setMetric('maturity')}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              metric === 'maturity'
                ? 'bg-[#FFCC00] text-[#14120E] border border-[#14120E] shadow-[2px_2px_0px_#070d0b]'
                : 'text-[#E5DFD3] hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" /> Sexual Maturity Age
          </button>
          <button
            type="button"
            onClick={() => setMetric('offspring')}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              metric === 'offspring'
                ? 'bg-[#FFCC00] text-[#14120E] border border-[#14120E] shadow-[2px_2px_0px_#070d0b]'
                : 'text-[#E5DFD3] hover:text-white'
            }`}
          >
            <Baby className="w-3.5 h-3.5" /> Offspring / Year
          </button>
        </div>
      </div>

      {/* 4 CARD POST-IT CON MEDIANA E IQR PER STATO IUCN */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {groups.map((g) => (
          <div
            key={g.status}
            className="specimen-postit p-4 pb-5 flex items-start justify-between gap-2"
          >
            <div>
              <span
                className="text-[11px] font-extrabold uppercase tracking-wider block"
                style={{ color: g.meta.color }}
              >
                {g.status} ({g.meta.short})
              </span>
              <div className="text-xl md:text-2xl font-extrabold text-[#14120E] font-mono mt-1">
                {cfg.formatVal(g.medianRaw)}
              </div>
              <span className="text-[11px] text-[#4A4338] font-medium block mt-0.5">
                IQR: {cfg.formatVal(g.q25Raw)} – {cfg.formatVal(g.q75Raw)}
              </span>
            </div>
            <span className="text-[11px] font-mono font-bold text-[#14120E] bg-[#FAF6EE] px-2 py-0.5 border border-[#14120E] shrink-0">
              n={g.count}
            </span>
          </div>
        ))}
      </div>

      {/* TAVOLA GRAFICA IN PERGAMENA */}
      <div className="parchment-sheet p-5 md:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C9B99B] pb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowExtremes((v) => !v)}
              className={`px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider border-2 border-[#12110E] transition-all cursor-pointer ${
                showExtremes
                  ? 'bg-[#FFCC00] text-[#12110E] shadow-[2px_2px_0px_#12110E]'
                  : 'bg-[#F8F1E1] text-[#14120E] hover:bg-[#EFE2C6]'
              }`}
            >
              {showExtremes ? '✓ Specie Estreme Visibili' : 'Evidenzia Specie Estreme'}
            </button>
          </div>

          <span className="text-xs font-semibold text-[#3B3328] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#92400E]" />
            KDE Density Cloud • Boxplot (P10–P90, IQR &amp; Median) • Dots = Observed Species
          </span>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto min-w-[680px] select-none"
            role="img"
            aria-label={`Raincloud Plot of ${cfg.title} by IUCN Conservation Status`}
            onMouseLeave={() => setHovered(null)}
          >
            {/* Griglia verticale e tick */}
            {cfg.ticks.map((t) => {
              const x = scaleX(t.log);
              return (
                <g key={t.label}>
                  <line
                    x1={x}
                    y1={PAD.top}
                    x2={x}
                    y2={H - PAD.bottom}
                    stroke="#CBBBA0"
                    strokeDasharray="2 3"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={H - PAD.bottom + 20}
                    textAnchor="middle"
                    fill="#3B3328"
                    fontSize="11"
                    fontFamily="monospace"
                  >
                    {t.label}
                  </text>
                </g>
              );
            })}

            {/* Cornice area grafico */}
            <rect
              x={PAD.left}
              y={PAD.top}
              width={plotW}
              height={plotH}
              fill="none"
              stroke="#2B241A"
              strokeWidth="1.2"
            />

            {/* Titolo asse X */}
            <text
              x={PAD.left + plotW / 2}
              y={H - 10}
              textAnchor="middle"
              fill="#14120E"
              fontSize="12"
              fontWeight="700"
            >
              {cfg.title}
            </text>

            {/* 4 Bande IUCN */}
            {groups.map((g, idx) => {
              const yTop = PAD.top + idx * bandH;
              const yMid = yTop + bandH * 0.54;
              const cloudMaxH = bandH * 0.38;

              const cloudPath =
                g.kde.length > 1
                  ? [
                      `M ${scaleX(g.kde[0].x).toFixed(1)} ${yMid.toFixed(1)}`,
                      ...g.kde.map(
                        (p) =>
                          `L ${scaleX(p.x).toFixed(1)} ${(yMid - p.norm * cloudMaxH).toFixed(1)}`
                      ),
                      `L ${scaleX(g.kde[g.kde.length - 1].x).toFixed(1)} ${yMid.toFixed(1)}`,
                      'Z',
                    ].join(' ')
                  : '';

              const xP10 = scaleX(g.p10Log);
              const xP90 = scaleX(g.p90Log);
              const xQ25 = scaleX(g.q25Log);
              const xQ75 = scaleX(g.q75Log);
              const xMed = scaleX(g.medianLog);

              const extremeItems = showExtremes
                ? [g.minSpecies, g.maxSpecies].filter(
                    (sp, i, arr) => sp && (i === 0 || sp.id !== arr[0]?.id)
                  )
                : [];

              return (
                <g key={g.status}>
                  {idx > 0 && (
                    <line
                      x1={PAD.left}
                      y1={yTop}
                      x2={W - PAD.right}
                      y2={yTop}
                      stroke="#D5C5A5"
                    />
                  )}

                  {/* Etichetta stato IUCN a sinistra */}
                  <text
                    x={PAD.left - 14}
                    y={yMid - 4}
                    textAnchor="end"
                    fill={g.meta.color}
                    fontSize="12"
                    fontWeight="800"
                  >
                    {g.status}
                  </text>
                  <text
                    x={PAD.left - 14}
                    y={yMid + 12}
                    textAnchor="end"
                    fill="#4A4338"
                    fontSize="10.5"
                    fontFamily="monospace"
                  >
                    n = {g.count} species
                  </text>

                  {/* 1. Nuvola KDE sopra la linea mediana */}
                  {cloudPath && (
                    <path
                      d={cloudPath}
                      fill={g.meta.color}
                      fillOpacity={0.22}
                      stroke={g.meta.color}
                      strokeWidth="1.6"
                      strokeOpacity={0.85}
                    />
                  )}

                  {/* 2. Singole specie misurate sotto il boxplot (banda stretta: zero collisioni) */}
                  {g.rows.map((r) => {
                    const cx = scaleX(r.logVal);
                    const cy = yMid + 9 + r.jitter * (bandH * 0.24);
                    const isHov = hovered?.id === r.id;
                    return (
                      <circle
                        key={r.id}
                        cx={cx}
                        cy={cy}
                        r={isHov ? 4.8 : 2.0}
                        fill={isHov ? '#FFCC00' : g.meta.color}
                        fillOpacity={isHov ? 1 : 0.45}
                        stroke={isHov ? '#14120E' : 'none'}
                        strokeWidth={isHov ? 1.5 : 0}
                        className="cursor-pointer"
                        onMouseEnter={() => setHovered({ ...r, color: g.meta.color })}
                      />
                    );
                  })}

                  {/* 3. Baffi P10–P90 + Box IQR bianco + Barra Mediana scura */}
                  <line
                    x1={xP10}
                    y1={yMid}
                    x2={xP90}
                    y2={yMid}
                    stroke="#2B241A"
                    strokeOpacity={0.65}
                    strokeWidth="1.5"
                  />
                  <rect
                    x={xQ25}
                    y={yMid - 5.5}
                    width={Math.max(4, xQ75 - xQ25)}
                    height={11}
                    rx={2}
                    fill="#FFFFFF"
                    stroke="#14120E"
                    strokeWidth="1.6"
                  />
                  <line
                    x1={xMed}
                    y1={yMid - 9.5}
                    x2={xMed}
                    y2={yMid + 9.5}
                    stroke="#14120E"
                    strokeWidth="2.8"
                  />

                  {/* 4. Annotazioni opzionali sulle specie estreme */}
                  {extremeItems.map((sp, eIdx) => {
                    const ex = scaleX(sp.logVal);
                    const ey = yMid + 9 + sp.jitter * (bandH * 0.24);
                    const isRightEdge = ex > PAD.left + plotW * 0.72;
                    return (
                      <g key={`ext-${sp.id}`} pointerEvents="none">
                        <circle
                          cx={ex}
                          cy={ey}
                          r={3.8}
                          fill="#FFCC00"
                          stroke="#14120E"
                          strokeWidth="1.4"
                        />
                        <text
                          x={isRightEdge ? ex - 7 : ex + 7}
                          y={ey + (eIdx === 0 ? 3 : -4)}
                          textAnchor={isRightEdge ? 'end' : 'start'}
                          fill="#14120E"
                          stroke="#F4E9D2"
                          strokeWidth="4"
                          paintOrder="stroke"
                          fontSize="10"
                          fontWeight="800"
                        >
                          {sp.common} ({cfg.formatVal(sp.val)})
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </svg>
        </div>

        {/* BARRA DI ISPEZIONE INFERIORE AD ALTEZZA FISSA */}
        <div className="min-h-[28px] flex items-center justify-between text-xs text-[#2B241A] border-t border-[#C9B99B] pt-2.5">
          {hovered ? (
            <div className="flex flex-wrap items-center gap-3">
              <strong className="text-[#12110E]">{hovered.displayName}</strong>
              <span>Order: {hovered.order}</span>
              <span>Mass: {formatMass(hovered.massG)}</span>
              <span>
                {cfg.shortLabel}:{' '}
                <strong style={{ color: hovered.color }}>{cfg.formatVal(hovered.val)}</strong>
              </span>
              <span
                className="px-2 py-0.5 font-bold text-white"
                style={{ backgroundColor: hovered.color }}
              >
                {hovered.iucn}
              </span>
            </div>
          ) : (
            <span className="italic opacity-75">
              Hover over any dot to inspect body mass, {cfg.shortLabel.toLowerCase()}, and IUCN
              status.
            </span>
          )}
        </div>
      </div>
    </section>
  );
});

export default View3LifeHistory;