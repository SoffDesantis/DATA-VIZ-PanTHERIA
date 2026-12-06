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

const W = 920;
const SCATTER_H = 350;
const CURVE_H = 195;
const PAD = { top: 26, right: 26, bottom: 44, left: 68 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = SCATTER_H - PAD.top - PAD.bottom;

const X_MIN = 0.2;
const X_MAX = 8.4;

const LON_Y_MIN = -1.1;
const LON_Y_MAX = 2.35;

const GES_Y_MIN = 0.9;
const GES_Y_MAX = 2.85;

function lonLabel(yLog) {
  const val = Math.pow(10, yLog);
  if (val < 1) return `${val.toFixed(1).replace('.', ',')} a`;
  return `${Math.round(val)} a`;
}

function gesLabel(yLog) {
  const val = Math.round(Math.pow(10, yLog));
  if (Math.abs(val - 30) <= 1) return '30 gg';
  if (Math.abs(val - 300) <= 3) return '300 gg';
  return `${val} gg`;
}

function fitLogLogOLS(pairs) {
  if (!Array.isArray(pairs) || pairs.length < 3) return null;
  const n = pairs.length;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += pairs[i].x;
    sumY += pairs[i].y;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = pairs[i].x - meanX;
    sxx += dx * dx;
    sxy += dx * (pairs[i].y - meanY);
  }
  if (sxx <= 0) return null;

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;

  let rss = 0;
  for (let i = 0; i < n; i++) {
    const pred = intercept + slope * pairs[i].x;
    const err = pairs[i].y - pred;
    rss += err * err;
  }
  const seSlope = n > 2 ? Math.sqrt((rss / (n - 2)) / sxx) : 0;

  return {
    slope,
    intercept,
    ciLow: slope - 1.96 * seSlope,
    ciHigh: slope + 1.96 * seSlope,
    n,
  };
}

const View2BiologyTime = memo(function View2BiologyTime({ species, brush, onToggleOrder }) {
  const [yMetric, setYMetric] = useState('longevity'); // 'longevity' | 'gestation'
  const [selectedOrder, setSelectedOrder] = useState('ALL');
  const [hovered, setHovered] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [chartFont, setChartFont] = useState('sans-serif');

  const wrapRef = useRef(null);
  const canvasRef = useRef(null);

  const effectiveOrder = brush.order || selectedOrder;

  useEffect(() => {
    if (wrapRef.current && typeof window !== 'undefined') {
      const computed = window.getComputedStyle(wrapRef.current).fontFamily;
      if (computed) setChartFont(computed);
    }
  }, []);

  const orders = useMemo(() => {
    const counts = {};
    (species || []).forEach((s) => {
      counts[s.order] = (counts[s.order] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [species]);

  const { points, massCurve, regression, domains } = useMemo(() => {
    const allInOrder = (species || []).filter(
      (s) => effectiveOrder === 'ALL' || s.order === effectiveOrder
    );

    const valid = allInOrder.filter((s) => {
      if (s.massG == null || s.massG <= 0) return false;
      if (yMetric === 'longevity') {
        return s.longevityY != null && s.logLongevity != null;
      }
      return s.gestationD != null && s.logGestation != null;
    });

    const yMin = yMetric === 'longevity' ? LON_Y_MIN : GES_Y_MIN;
    const yMax = yMetric === 'longevity' ? LON_Y_MAX : GES_Y_MAX;

    const curve = MASS_CLASSES.map((mc) => {
      const sub = allInOrder.filter((s) => s.sizeClass === mc.id);
      const thr = sub.filter(
        (s) => s.iucnCategory === 'Endangered' || s.iucnCategory === 'Critically Endangered'
      ).length;
      const ci = wilsonCI(thr, sub.length);
      const midLog = Math.log10(
        mc.maxG === Infinity ? 300_000 : Math.sqrt(Math.max(1, mc.minG) * mc.maxG)
      );
      return {
        ...mc,
        ...ci,
        midLog,
      };
    });

    const pairs = valid.map((p) => ({
      x: p.logMass,
      y: yMetric === 'longevity' ? p.logLongevity : p.logGestation,
    }));

    return {
      points: valid,
      massCurve: curve,
      regression: fitLogLogOLS(pairs),
      domains: { xMin: X_MIN, xMax: X_MAX, yMin, yMax },
    };
  }, [species, effectiveOrder, yMetric]);

  const toX = (logM) => PAD.left + ((logM - domains.xMin) / (domains.xMax - domains.xMin)) * PLOT_W;
  const toY = (logV) =>
    PAD.top + PLOT_H - ((logV - domains.yMin) / (domains.yMax - domains.yMin)) * PLOT_H;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = SCATTER_H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, W, SCATTER_H);
    ctx.fillStyle = '#FAF7F0';
    ctx.fillRect(PAD.left, PAD.top, PLOT_W, PLOT_H);

    const xTicks = [1, 2, 3, 4, 5, 6, 7, 8];
    const xLabels = {
      1: '10 g',
      2: '100 g',
      3: '1 kg',
      4: '10 kg',
      5: '100 kg',
      6: '1 t',
      7: '10 t',
      8: '100 t',
    };

    const yTicks =
      yMetric === 'longevity'
        ? [-1, 0, 1, 2]
        : [1, Math.log10(30), 2, Math.log10(300)];
    const formatYTick = yMetric === 'longevity' ? lonLabel : gesLabel;

    // Griglia chiara e sottile
    ctx.strokeStyle = '#E2DAC8';
    ctx.lineWidth = 0.8;
    xTicks.forEach((xLog) => {
      const px = toX(xLog);
      ctx.beginPath();
      ctx.moveTo(px, PAD.top);
      ctx.lineTo(px, PAD.top + PLOT_H);
      ctx.stroke();
    });

    yTicks.forEach((yLog) => {
      const py = toY(yLog);
      ctx.beginPath();
      ctx.moveTo(PAD.left, py);
      ctx.lineTo(PAD.left + PLOT_W, py);
      ctx.stroke();
    });

    // Punti: grigio neutro per LC/NT/VU, arancio per EN, rosso per CR
    points.forEach((sp) => {
      const yVal = yMetric === 'longevity' ? sp.logLongevity : sp.logGestation;
      if (yVal == null || !Number.isFinite(yVal)) return;
      const px = toX(sp.logMass);
      const py = toY(yVal);
      const highlighted = matchesBrush(sp, brush);
      const isCR = sp.iucnCategory === 'Critically Endangered';
      const isEN = sp.iucnCategory === 'Endangered';

      ctx.beginPath();
      ctx.arc(px, py, highlighted ? 2.7 : 2.0, 0, Math.PI * 2);
      ctx.fillStyle = isCR
        ? PALETTE.criticallyEndangered
        : isEN
        ? PALETTE.endangered
        : PALETTE.nonThreatened;
      ctx.globalAlpha = highlighted ? (isCR || isEN ? 0.88 : 0.45) : 0.14;
      ctx.fill();
    });

    // Retta log-log OLS con esponente e fascia IC 95%
    if (regression) {
      const x1Log = X_MIN + 0.3;
      const x2Log = X_MAX - 0.3;
      const px1 = toX(x1Log);
      const px2 = toX(x2Log);
      const clampY = (v) => Math.min(PAD.top + PLOT_H, Math.max(PAD.top, toY(v)));

      ctx.globalAlpha = 0.15;
      ctx.fillStyle = '#16130E';
      ctx.beginPath();
      ctx.moveTo(px1, clampY(regression.intercept + regression.ciHigh * x1Log));
      ctx.lineTo(px2, clampY(regression.intercept + regression.ciHigh * x2Log));
      ctx.lineTo(px2, clampY(regression.intercept + regression.ciLow * x2Log));
      ctx.lineTo(px1, clampY(regression.intercept + regression.ciLow * x1Log));
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = 0.92;
      ctx.strokeStyle = '#16130E';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(px1, clampY(regression.intercept + regression.slope * x1Log));
      ctx.lineTo(px2, clampY(regression.intercept + regression.slope * x2Log));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Cornice plot
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#262626';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(PAD.left, PAD.top, PLOT_W, PLOT_H);

    // Tick e label asse X
    ctx.fillStyle = '#16130E';
    ctx.font = `12px ${chartFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    xTicks.forEach((xLog) => {
      const px = toX(xLog);
      ctx.beginPath();
      ctx.moveTo(px, PAD.top + PLOT_H);
      ctx.lineTo(px, PAD.top + PLOT_H + 5);
      ctx.stroke();
      ctx.fillText(xLabels[xLog], px, PAD.top + PLOT_H + 19);
    });

    // Tick e label asse Y
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    yTicks.forEach((yLog) => {
      const py = toY(yLog);
      ctx.beginPath();
      ctx.moveTo(PAD.left - 5, py);
      ctx.lineTo(PAD.left, py);
      ctx.stroke();
      ctx.fillText(formatYTick(yLog), PAD.left - 9, py);
    });

    // Titoli degli assi in nero (#16130E) con lo stesso font del documento
    ctx.fillStyle = '#16130E';
    ctx.font = `600 13px ${chartFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(
      'Massa corporea adulta (scala logaritmica)',
      PAD.left + PLOT_W / 2,
      SCATTER_H - 6
    );

    ctx.save();
    ctx.translate(16, PAD.top + PLOT_H / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(
      yMetric === 'longevity'
        ? 'Longevità massima (anni, scala logaritmica)'
        : 'Gestazione (gg, scala logaritmica)',
      0,
      0
    );
    ctx.restore();
  }, [points, yMetric, brush, regression, domains, chartFont]);

  const handleCanvasMove = (e) => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const cRect = canvas.getBoundingClientRect();
    const wRect = wrap.getBoundingClientRect();
    const mx = (e.clientX - cRect.left) * (W / cRect.width);
    const my = (e.clientY - cRect.top) * (SCATTER_H / cRect.height);

    let best = null;
    let bestDist = 144;
    for (const sp of points) {
      const yVal = yMetric === 'longevity' ? sp.logLongevity : sp.logGestation;
      if (yVal == null || !Number.isFinite(yVal)) continue;
      const px = toX(sp.logMass);
      const py = toY(yVal);
      const d2 = (px - mx) ** 2 + (py - my) ** 2;
      if (d2 < bestDist) {
        bestDist = d2;
        best = sp;
      }
    }

    setHovered(best);
    if (best) {
      const rawX = e.clientX - wRect.left + 14;
      const rawY = e.clientY - wRect.top - 10;
      setTooltipPos({
        x: Math.min(Math.max(8, rawX), Math.max(8, wRect.width - 255)),
        y: Math.min(Math.max(8, rawY), Math.max(8, wRect.height - 96)),
      });
    }
  };

  const c0 = massCurve[0];
  const c2 = massCurve[2];
  const c4 = massCurve[4];

  return (
    <ViewFrame
      id="vista2"
      stepLabel="Vista 02 · Biologia A"
      title="Taglia e tempo di vita"
      question="Crescere di taglia allunga la vita e la gestazione, ma aumenta la quota di specie in pericolo (EN o CR)?"
      howToRead="In alto: scatter su scala logaritmica contro la massa corporea (commutabile a destra tra longevità in anni e gestazione in giorni), con retta log-log e fascia IC al 95%. In basso: curva % di specie in pericolo (EN o CR) per fascia di massa su tutte le specie disponibili, con banda IC Wilson al 95% allineata all'asse X."
      whatYouNotice={`All'aumentare della massa cresce ${
        yMetric === 'longevity' ? 'la longevità massima' : 'la durata della gestazione'
      } con esponente log-log ${regression ? regression.slope.toFixed(2) : '—'} (IC 95%: ${
        regression ? `${regression.ciLow.toFixed(2)}–${regression.ciHigh.toFixed(2)}` : '—'
      }). Sulla quota in pericolo (EN o CR) si passa dal ${(c0?.pct ?? 0).toFixed(1)}% sotto i 100 g (n = ${
        c0?.n ?? 0
      }) al ${(c2?.pct ?? 0).toFixed(1)}% tra 1 e 10 kg (n = ${c2?.n ?? 0}), con un plateau intorno al ${(
        c4?.pct ?? 0
      ).toFixed(1)}% sopra i 100 kg (n = ${c4?.n ?? 0}).`}
      tryIt="Usa il selettore laterale per passare da Longevità a Gestazione oppure filtra un ordine tassonomico."
    >
      <div
        ref={wrapRef}
        style={{ fontFamily: 'var(--font-sans), system-ui, -apple-system, sans-serif' }}
        className="relative p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-5"
      >
        {/* Legenda interna coerente + Filtro ordine */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200 bg-slate-950/70 px-3.5 py-2 rounded-lg border border-slate-800">
            <span className="font-bold text-slate-300">Legenda:</span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-full inline-block border border-black/30"
                style={{ backgroundColor: PALETTE.nonThreatened }}
              />
              LC / NT / VU (non minacciate)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-full inline-block border border-black/30"
                style={{ backgroundColor: PALETTE.endangered }}
              />
              Endangered (EN)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-full inline-block border border-black/30"
                style={{ backgroundColor: PALETTE.criticallyEndangered }}
              />
              Critically Endangered (CR)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-[#16130E] inline-block" />
              Retta log-log (IC 95%)
            </span>
          </div>

          <select
            aria-label="Filtra per ordine tassonomico"
            value={effectiveOrder}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedOrder(val);
              if (onToggleOrder) onToggleOrder(val === 'ALL' ? null : val);
            }}
            className="bg-slate-950 border border-slate-700 text-slate-100 text-xs rounded px-3 py-2 cursor-pointer"
          >
            <option value="ALL">Tutti gli ordini tassonomici</option>
            {orders.map((o) => (
              <option key={o.name} value={o.name}>
                {o.name} (n = {o.count.toLocaleString('it-IT')})
              </option>
            ))}
          </select>
        </div>

        {/* Scatter a sinistra + Selettore laterale a clic per passare da Longevità a Gestazione */}
        <div
          onMouseLeave={() => setHovered(null)}
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
        >
          <div className="lg:col-span-9">
            <canvas
              ref={canvasRef}
              onMouseMove={handleCanvasMove}
              aria-label={`Scatter su scala logaritmica di massa corporea e ${
                yMetric === 'longevity' ? 'longevità massima' : 'durata della gestazione'
              } su ${points.length} specie.`}
              className="w-full h-auto block rounded bg-[#FAF7F0] border border-[#262626]/30 cursor-crosshair"
            />
          </div>

          <div
            role="group"
            aria-label="Seleziona variabile temporale su asse Y"
            className="lg:col-span-3 flex flex-col justify-center gap-2.5 p-3.5 rounded-lg bg-slate-950/70 border border-slate-800"
          >
            <div className="text-xs font-bold text-slate-200">
              Variabile su asse Y
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Clicca per cambiare misura rispetto alla massa corporea:
            </p>

            <button
              type="button"
              aria-pressed={yMetric === 'longevity'}
              onClick={() => setYMetric('longevity')}
              className={`w-full px-3.5 py-2.5 rounded-lg border text-left text-xs transition-all cursor-pointer ${
                yMetric === 'longevity'
                  ? 'bg-slate-800 border-amber-400 ring-2 ring-amber-400/40 text-white font-bold'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              <div>Longevità massima (anni)</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {yMetric === 'longevity' && regression
                  ? `Esponente ${regression.slope.toFixed(2)} · n=${regression.n.toLocaleString('it-IT')}`
                  : 'Durata di vita in anni'}
              </div>
            </button>

            <button
              type="button"
              aria-pressed={yMetric === 'gestation'}
              onClick={() => setYMetric('gestation')}
              className={`w-full px-3.5 py-2.5 rounded-lg border text-left text-xs transition-all cursor-pointer ${
                yMetric === 'gestation'
                  ? 'bg-slate-800 border-amber-400 ring-2 ring-amber-400/40 text-white font-bold'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              <div>Gestazione (gg)</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {yMetric === 'gestation' && regression
                  ? `Esponente ${regression.slope.toFixed(2)} · n=${regression.n.toLocaleString('it-IT')}`
                  : 'Durata gestazione in giorni'}
              </div>
            </button>
          </div>

          {/* Tooltip vicino al cursore */}
          {hovered && (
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
                {hovered.commonName}
              </div>
              <div className="italic text-[11px]" style={{ color: '#D4D4D4' }}>
                {hovered.binomial}
              </div>
              <div className="pt-1 border-t border-neutral-700 text-[11px] space-y-0.5">
                <div>Massa: <strong>{formatMass(hovered.massG)}</strong></div>
                {yMetric === 'longevity' && hovered.longevityY != null && (
                  <div>Longevità: <strong>{hovered.longevityY.toFixed(1)} anni</strong></div>
                )}
                {yMetric === 'gestation' && hovered.gestationD != null && (
                  <div>Gestazione: <strong>{Math.round(hovered.gestationD)} gg</strong></div>
                )}
                <div>
                  Stato:{' '}
                  <strong style={{ color: IUCN_META[hovered.iucnCategory]?.color || '#D4D4D4' }}>
                    {hovered.iucnCategory}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Curva continua con banda IC Wilson 95% allineata all'asse X (massa) */}
        <div className="w-full bg-[#FAF7F0] rounded border border-[#262626]/30 p-2">
          <svg
            viewBox={`0 0 ${W} ${CURVE_H}`}
            role="img"
            aria-label="Curva della quota di specie in pericolo EN o CR per fascia di massa con banda di confidenza Wilson al 95%."
            className="w-full h-auto block select-none"
          >
            {(() => {
              const cTop = 28;
              const cBottom = CURVE_H - 36;
              const cPlotH = cBottom - cTop;
              const maxPct = Math.max(
                55,
                ...massCurve.map((m) => Math.ceil((m.high + 8) / 10) * 10)
              );
              const yPct = (pct) => cBottom - (pct / maxPct) * cPlotH;

              const areaPath =
                massCurve
                  .map(
                    (m, idx) =>
                      `${idx === 0 ? 'M' : 'L'} ${toX(m.midLog)} ${yPct(m.high)}`
                  )
                  .join(' ') +
                ' ' +
                [...massCurve]
                  .reverse()
                  .map((m) => `L ${toX(m.midLog)} ${yPct(m.low)}`)
                  .join(' ') +
                ' Z';

              const linePath = massCurve
                .map(
                  (m, idx) =>
                    `${idx === 0 ? 'M' : 'L'} ${toX(m.midLog)} ${yPct(m.pct)}`
                )
                .join(' ');

              return (
                <g>
                  <text
                    x={PAD.left}
                    y={15}
                    fill="#16130E"
                    fontSize="12.5"
                    fontWeight="600"
                  >
                    % in pericolo (EN + CR) per fascia di massa su tutte le specie (IC Wilson 95%)
                  </text>

                  {[0, 25, 50].filter((t) => t <= maxPct).map((tick) => (
                    <g key={tick}>
                      <line
                        x1={PAD.left}
                        x2={PAD.left + PLOT_W}
                        y1={yPct(tick)}
                        y2={yPct(tick)}
                        stroke="#E2DAC8"
                        strokeWidth="0.8"
                      />
                      <text
                        x={PAD.left - 8}
                        y={yPct(tick) + 4}
                        textAnchor="end"
                        fill="#16130E"
                        fontSize="12"
                      >
                        {tick}%
                      </text>
                    </g>
                  ))}

                  <path d={areaPath} fill="#992B25" fillOpacity="0.18" />
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#992B25"
                    strokeWidth="2.4"
                  />

                  {massCurve.map((m) => {
                    const cx = toX(m.midLog);
                    const cy = yPct(m.pct);
                    const labelY = Math.max(cTop + 8, Math.min(yPct(m.high) - 12, cy - 13));
                    return (
                      <g key={m.id}>
                        <line
                          x1={cx}
                          x2={cx}
                          y1={yPct(m.high)}
                          y2={yPct(m.low)}
                          stroke="#992B25"
                          strokeWidth="1.5"
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r="4.2"
                          fill="#992B25"
                          stroke="#FAF7F0"
                          strokeWidth="1.2"
                        />
                        <text
                          x={cx}
                          y={labelY}
                          textAnchor="middle"
                          fill="#16130E"
                          fontSize="12"
                          fontWeight="600"
                        >
                          {m.pct.toFixed(1)}%
                        </text>
                        <text
                          x={cx}
                          y={cBottom + 15}
                          textAnchor="middle"
                          fill="#16130E"
                          fontSize="12"
                        >
                          {m.label}
                        </text>
                        <text
                          x={cx}
                          y={cBottom + 29}
                          textAnchor="middle"
                          fill="#404040"
                          fontSize="11.5"
                        >
                          n={m.n.toLocaleString('it-IT')}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })()}
          </svg>
        </div>

        {/* Nota metodologica sintetica */}
        <div className="text-xs text-slate-300 border-t border-slate-800 pt-3 flex flex-wrap items-center justify-between gap-2">
          <span>
            Scatter su <strong>{points.length.toLocaleString('it-IT')}</strong> specie con{' '}
            {yMetric === 'longevity' ? 'longevità' : 'gestazione'} riportata; curva di rischio
            calcolata su tutte le specie disponibili per fascia di massa.
          </span>
          <span className="text-slate-400">
            Nota: i dati temporali risentono dello sforzo di osservazione; la regressione OLS non
            corregge per la non indipendenza filogenetica tra specie imparentate.
          </span>
        </div>
      </div>
    </ViewFrame>
  );
});

export default View2BiologyTime;