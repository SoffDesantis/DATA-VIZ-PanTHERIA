import React, { memo, useMemo, useState } from 'react';
import { Baby, Info } from 'lucide-react';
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

function seededJitter(id, salt = 1) {
  const s = Math.sin(Number(id || 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

const METRIC_CONFIG = {
  gestation: {
    measuredFlag: 'gestationMeasured',
    key: 'gestationDays',
    logKey: 'logGestation',
    title: 'Gestation Length (Days, Log₁₀ Scale)',
    domain: [0.9, 2.95],
    ticks: [
      { log: 1, label: '10 d' },
      { log: 1.477, label: '30 d' },
      { log: 2, label: '100 d' },
      { log: 2.477, label: '300 d' },
      { log: 2.845, label: '700 d' },
    ],
    formatVal: (v) => `${Math.round(v)} d`,
  },
  litter: {
    measuredFlag: 'litterMeasured',
    key: 'litterSize',
    logKey: 'logLitter',
    title: 'Litter Size (Offspring / Litter, Log₁₀ Scale)',
    domain: [-0.15, 1.3],
    ticks: [
      { log: 0, label: '1' },
      { log: 0.301, label: '2' },
      { log: 0.699, label: '5' },
      { log: 1, label: '10' },
    ],
    formatVal: (v) => `${v.toFixed(1)}`,
  },
};

const View3LifeHistory = memo(function View3LifeHistory({ species }) {
  const [metric, setMetric] = useState('gestation');
  const [hovered, setHovered] = useState(null);

  const cfg = METRIC_CONFIG[metric];

  const { groups, totalCount } = useMemo(() => {
    const valid = (species || []).filter(
      (s) => s[cfg.measuredFlag] && Number(s[cfg.key]) > 0 && s.iucn && IUCN_META[s.iucn]
    );

    const byStatus = IUCN_ORDER.map((status) => {
      const rows = valid
        .filter((s) => s.iucn === status)
        .map((s) => ({
          ...s,
          val: Number(s[cfg.key]),
          logVal: Number.isFinite(s[cfg.logKey]) ? s[cfg.logKey] : Math.log10(Number(s[cfg.key])),
          jitter: seededJitter(s.id, metric === 'gestation' ? 3 : 7),
        }));

      const sortedRaw = rows.map((r) => r.val).sort((a, b) => a - b);
      const sortedLog = rows.map((r) => r.logVal).sort((a, b) => a - b);

      return {
        status,
        meta: IUCN_META[status],
        rows,
        count: rows.length,
        medianRaw: quantile(sortedRaw, 0.5),
        medianLog: quantile(sortedLog, 0.5),
        q25Log: quantile(sortedLog, 0.25),
        q75Log: quantile(sortedLog, 0.75),
      };
    });

    return { groups: byStatus, totalCount: valid.length };
  }, [species, metric, cfg]);

  const W = 960;
  const H = 460;
  const PAD = { top: 26, right: 34, bottom: 52, left: 175 };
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
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="bg-[#FFCC00] text-[#14120E] inline-flex items-center gap-2 px-3 py-1 text-xs font-extrabold uppercase tracking-widest">
            <Baby className="w-3.5 h-3.5" /> Vista 03 • Ritmo Riproduttivo (n ={' '}
            {totalCount.toLocaleString('it-IT')} specie misurate)
          </span>
          <h2 className="font-animali text-3xl md:text-4xl font-bold uppercase text-[#F7F2E7]">
            Gestazione lunga o cucciolate numerose?
          </h2>
          <p className="text-[#CBD5CF] max-w-3xl text-base leading-relaxed">
            Confronto tra categorie IUCN sulle misurazioni riportate in COMBINE di{' '}
            <strong className="text-white">durata della gestazione</strong> e{' '}
            <strong className="text-white">numero di piccoli per parto</strong>.
          </p>
        </div>

        <div className="bg-[#14241E] border border-[#243B32] flex items-center gap-1.5 p-1.5 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setMetric('gestation')}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
              metric === 'gestation' ? 'bg-[#FFCC00] text-[#14120E]' : 'text-[#E5DFD3] hover:text-white'
            }`}
          >
            Gestazione (giorni)
          </button>
          <button
            type="button"
            onClick={() => setMetric('litter')}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
              metric === 'litter' ? 'bg-[#FFCC00] text-[#14120E]' : 'text-[#E5DFD3] hover:text-white'
            }`}
          >
            Cuccioli / parto
          </button>
        </div>
      </div>

      <div className="bg-[#F4E9D2] text-[#14120E] p-5 md:p-7 rounded border border-[#C9B99B] space-y-4">
        <div className="flex items-center justify-between text-xs font-semibold text-[#3B3328] border-b border-[#C9B99B] pb-3">
          <span className="inline-flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#92400E]" />
            Ogni punto è una specie misurata; la barra indica IQR (Q25–Q75) e il cerchio la mediana.
          </span>
          <span className="font-mono">{totalCount.toLocaleString('it-IT')} specie</span>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto min-w-[700px] select-none"
            onMouseLeave={() => setHovered(null)}
          >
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
              fill="#14120E"
              fontSize="12"
              fontWeight="700"
            >
              {cfg.title}
            </text>

            {groups.map((g, idx) => {
              const yTop = PAD.top + idx * bandH;
              const yMid = yTop + bandH * 0.5;
              const xQ25 = g.count ? scaleX(g.q25Log) : null;
              const xQ75 = g.count ? scaleX(g.q75Log) : null;
              const xMed = g.count ? scaleX(g.medianLog) : null;

              return (
                <g key={g.status}>
                  {idx > 0 && (
                    <line x1={PAD.left} y1={yTop} x2={W - PAD.right} y2={yTop} stroke="#D5C5A5" />
                  )}

                  <text
                    x={PAD.left - 14}
                    y={yMid - 4}
                    textAnchor="end"
                    fill="#14120E"
                    fontSize="12"
                    fontWeight="800"
                  >
                    {g.meta.short}
                  </text>
                  <text
                    x={PAD.left - 14}
                    y={yMid + 12}
                    textAnchor="end"
                    fill="#4A4338"
                    fontSize="10.5"
                    fontFamily="monospace"
                  >
                    n = {g.count}
                  </text>

                  {g.rows.map((sp) => {
                    const cx = scaleX(sp.logVal);
                    const cy = yMid - 12 + sp.jitter * 24;
                    const isHov = hovered?.id === sp.id;
                    return (
                      <circle
                        key={`${g.status}-${sp.id}`}
                        cx={cx}
                        cy={cy}
                        r={isHov ? 4.5 : 2}
                        fill={isHov ? '#FFCC00' : g.meta.color}
                        fillOpacity={isHov ? 1 : 0.45}
                        stroke={isHov ? '#14120E' : 'none'}
                        strokeWidth={isHov ? 1.5 : 0}
                        className="cursor-pointer"
                        onMouseEnter={() => setHovered(sp)}
                      />
                    );
                  })}

                  {xQ25 != null && xQ75 != null && (
                    <line
                      x1={xQ25}
                      y1={yMid + 14}
                      x2={xQ75}
                      y2={yMid + 14}
                      stroke="#14120E"
                      strokeWidth="3.5"
                    />
                  )}
                  {xMed != null && (
                    <circle
                      cx={xMed}
                      cy={yMid + 14}
                      r={5.5}
                      fill="#FFCC00"
                      stroke="#14120E"
                      strokeWidth="2"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="min-h-[24px] text-xs text-[#2B241A] border-t border-[#C9B99B] pt-2">
          {hovered ? (
            <span>
              <strong>{hovered.displayName}</strong> • {hovered.order} • Massa:{' '}
              <strong>{formatMass(hovered.massG)}</strong> • Valore:{' '}
              <strong>{cfg.formatVal(hovered.val)}</strong>
            </span>
          ) : (
            <span className="italic opacity-75">
              Passa il cursore su un punto per ispezionare la specie.
            </span>
          )}
        </div>
      </div>
    </section>
  );
});

export default View3LifeHistory;