import React, { useState, useMemo } from 'react';
import { computePercentiles, NATGEO_YELLOW, IUCN_META } from '../utils/biology';

export default function View5Multivariate({ species }) {
  const [selectedOrder, setSelectedOrder] = useState('all');
  const [hoveredSpecies, setHoveredSpecies] = useState(null);

  // Normalizzazione dei 5 tratti su percentili 0-100%
  const normalizedSpecies = useMemo(() => {
    let dataset = [...species];
    const traits = ['massG', 'longevityY', 'gestationDays', 'litterSize', 'habitatBreadth'];
    traits.forEach((trait) => {
      dataset = computePercentiles(dataset, trait);
    });
    return dataset;
  }, [species]);

  // Calcolo curve mediane dei due gruppi (LC vs Threatened)
  const medianCurves = useMemo(() => {
    const traits = ['massG', 'longevityY', 'gestationDays', 'litterSize', 'habitatBreadth'];
    const lc = normalizedSpecies.filter((s) => !s.isThreatened);
    const thr = normalizedSpecies.filter((s) => s.isThreatened);

    const getMedians = (group) =>
      traits.map((t) => {
        const vals = group.map((s) => s[`${t}_pct`]).filter((v) => v != null).sort((a, b) => a - b);
        return vals.length > 0 ? vals[Math.floor(vals.length / 2)] : 50;
      });

    return {
      lc: getMedians(lc),
      thr: getMedians(thr),
    };
  }, [normalizedSpecies]);

  const width = 800;
  const height = 460;
  const padding = { top: 40, right: 40, bottom: 60, left: 50 };

  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  const axes = [
    { key: 'massG', label: 'Massa Corporea' },
    { key: 'longevityY', label: 'Longevità Max' },
    { key: 'gestationDays', label: 'Gestazione' },
    { key: 'litterSize', label: 'Cuccioli / Anno' },
    { key: 'habitatBreadth', label: 'Ampiezza Habitat' },
  ];

  const getAxisX = (idx) => padding.left + (idx / (axes.length - 1)) * innerW;
  const getPctY = (pct) => padding.top + innerH - (pct / 100) * innerH;

  return (
    <div className="botanical-panel p-6 md:p-8 rounded-lg space-y-6">
      {/* Header Narrativo NatGeo */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#284237] pb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="natgeo-badge px-2 py-0.5 text-xs font-extrabold uppercase">Vista 05</span>
            <span className="text-xs uppercase tracking-widest text-[#FFCC00] font-semibold">
              FIRMA MULTIVARIATA (0–100%)
            </span>
          </div>
          <h2 className="font-animali text-2xl md:text-3xl text-white font-extrabold">
            Qual è la firma dell'invincibilità?
          </h2>
          <p className="text-sm text-[#CBD5CF] mt-1 max-w-2xl">
            Tutti i 5 tratti continui normalizzati in percentili (0–100%). La curva mediana grigia (<strong className="text-[#948D80]">Sopravvissuti LC/NT</strong>) mostra un profilo ad altissima fecondità e ridotto fabbisogno, opposto alla traccia ambra/rossa (<strong className="text-[#D97706]">Specie a rischio VU–CR</strong>).
          </p>
        </div>

        {/* Filtri Ordini Tassonomici */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'Tutti' },
            { id: 'Chiroptera', label: '🦇 Pipistrelli' },
            { id: 'Primates', label: '🐒 Primati' },
            { id: 'Rodentia', label: '🐁 Roditori' },
            { id: 'Carnivora', label: '🐅 Carnivori' },
          ].map((o) => (
            <button
              key={o.id}
              onClick={() => setSelectedOrder(o.id)}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                selectedOrder === o.id
                  ? 'natgeo-badge'
                  : 'bg-[#182B24] text-[#CBD5CF] hover:text-white border border-[#284237]'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* Canvas SVG Beeswarm Multi-Asse */}
      <div className="parchment-sheet p-4 md:p-6 rounded shadow-xl overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
          {/* Asse 0-100% Linee Orizzontali di Guida */}
          {[0, 25, 50, 75, 100].map((pct) => {
            const y = getPctY(pct);
            return (
              <g key={`pct-grid-${pct}`}>
                <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#D3C7B0" strokeDasharray="3,3" />
                <text x={padding.left - 8} y={y + 3} textAnchor="end" className="text-[10px] font-sans fill-[#4A4235]">
                  {pct}%
                </text>
              </g>
            );
          })}

          {/* 5 Assi Verticali */}
          {axes.map((ax, idx) => {
            const x = getAxisX(idx);
            return (
              <g key={ax.key}>
                <line x1={x} y1={padding.top} x2={x} y2={height - padding.bottom} stroke="#2B241A" strokeWidth="1.5" />
                <text x={x} y={height - padding.bottom + 20} textAnchor="middle" className="text-[10px] font-bold fill-[#14120E] uppercase">
                  {ax.label}
                </text>
              </g>
            );
          })}

          {/* Plotting Sciame Punti (Beeswarm) */}
          {normalizedSpecies.map((s) => {
            let isSel = selectedOrder === 'all' || s.order === selectedOrder;
            if (!isSel) return null;

            return axes.map((ax, idx) => {
              const pctVal = s[`${ax.key}_pct`];
              if (pctVal == null) return null;

              const x = getAxisX(idx);
              const y = getPctY(pctVal);

              const fill = s.order === 'Chiroptera' ? NATGEO_YELLOW : IUCN_META[s.iucn]?.color || '#948D80';

              return (
                <circle
                  key={`${s.id}-${ax.key}`}
                  cx={x}
                  cy={y}
                  r={3}
                  fill={fill}
                  stroke="#14120E"
                  strokeWidth="0.4"
                  opacity={0.65}
                  onMouseEnter={() => setHoveredSpecies(s)}
                  className="transition-all cursor-pointer hover:r-5"
                />
              );
            });
          })}

          {/* Curva Mediana Sopravvissuti (LC/NT) - Grigio Tratteggiato */}
          <polyline
            fill="none"
            stroke="#948D80"
            strokeWidth="3"
            strokeDasharray="6,4"
            points={medianCurves.lc.map((pct, idx) => `${getAxisX(idx)},${getPctY(pct)}`).join(' ')}
          />

          {/* Curva Mediana Specie a Rischio (VU-CR) - Ambra/Rosso */}
          <polyline
            fill="none"
            stroke="#D97706"
            strokeWidth="3.5"
            points={medianCurves.thr.map((pct, idx) => `${getAxisX(idx)},${getPctY(pct)}`).join(' ')}
          />
        </svg>

        {/* Specimen Post-it Tooltip */}
        {hoveredSpecies && (
          <div className="specimen-postit mt-4 p-4 rounded shadow-lg max-w-md mx-auto">
            <div className="flex items-center justify-between border-b border-[#241E16] pb-2 mb-2">
              <span className="font-editorial text-lg font-bold">{hoveredSpecies.displayName}</span>
              <span className="px-2 py-0.5 text-xs font-bold rounded text-white" style={{ backgroundColor: IUCN_META[hoveredSpecies.iucn]?.color }}>
                {hoveredSpecies.iucn}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><strong>Ordine:</strong> {hoveredSpecies.order}</div>
              <div><strong>Massa Corporea:</strong> {hoveredSpecies.massG} g</div>
              <div><strong>Longevità:</strong> {hoveredSpecies.longevityY || 'N/A'} anni</div>
              <div><strong>Cuccioli/Anno:</strong> {hoveredSpecies.litterSize || 'N/A'}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}