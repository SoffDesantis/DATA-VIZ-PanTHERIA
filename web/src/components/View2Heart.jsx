import React, { memo, useMemo, useState } from 'react';
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { HeartPulse } from 'lucide-react';
import { formatMass } from '../utils/biology';

const View2Heart = memo(function View2Heart({ species }) {
  const [selectedBinomial, setSelectedBinomial] = useState('');

  const measured = useMemo(
    () =>
      (species || []).filter(
        (s) => s.longevityMeasured && s.longevityY > 0 && s.bpm > 0 && s.massG > 0
      ),
    [species]
  );

  const selected = useMemo(() => {
    if (!measured.length) return null;
    if (selectedBinomial) {
      const found = measured.find((s) => s.binomial === selectedBinomial);
      if (found) return found;
    }
    return (
      measured.find((s) => s.binomial.toLowerCase().includes('mus musculus')) ||
      measured[0]
    );
  }, [measured, selectedBinomial]);

  const scatterData = useMemo(() => {
    if (measured.length <= 500) return measured;
    const stride = Math.ceil(measured.length / 500);
    return measured.filter(
      (_, i) => i % stride === 0 || measured[i]?.binomial === selected?.binomial
    );
  }, [measured, selected]);

  const beatDurationSec = selected ? Math.max(0.18, Math.min(2.2, 60 / selected.bpm)) : 0.7;

  return (
    <section id="vista2" className="scroll-mt-20 pt-14 border-t border-[#243B32] space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="bg-[#FFCC00] text-[#14120E] inline-flex items-center gap-2 px-3 py-1 text-xs font-extrabold uppercase tracking-widest">
            <HeartPulse className="w-3.5 h-3.5" /> Vista 02 • Ritmo Cardiaco & Longevità (n ={' '}
            {measured.length.toLocaleString('it-IT')} specie misurate)
          </span>
          <h2 className="font-animali text-3xl md:text-4xl font-bold uppercase text-[#F7F2E7]">
            Cuori veloci, vite brevi o lunga durata?
          </h2>
          <p className="text-[#CBD5CF] max-w-3xl text-base leading-relaxed">
            Confronto tra <strong className="text-white">massa corporea</strong> e{' '}
            <strong className="text-white">longevità massima osservata</strong>, affiancato alla
            frequenza cardiaca stimata dalla scala allometrica e ai battiti cumulati nell’arco
            della vita.
          </p>
        </div>

        <select
          value={selected?.binomial || ''}
          onChange={(e) => setSelectedBinomial(e.target.value)}
          className="bg-[#14241E] border border-[#243B32] text-[#F5F0E6] text-xs font-bold rounded-lg px-3 py-2.5 max-w-xs"
        >
          {measured.map((s) => (
            <option key={s.binomial} value={s.binomial}>
              {s.displayName} ({formatMass(s.massG)})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-[#F4E9D2] text-[#14120E] p-5 md:p-6 rounded border border-[#C9B99B]">
          <div className="flex items-center justify-between border-b border-[#C9B99B] pb-2.5 mb-3">
            <h3 className="font-animali font-bold text-sm md:text-base uppercase">
              Massa (Log₁₀ g) vs. Longevità Massima (Anni)
            </h3>
            <span className="text-xs font-mono font-bold">
              {scatterData.length.toLocaleString('it-IT')} punti
            </span>
          </div>

          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 18, bottom: 20, left: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D4C7AE" />
                <XAxis
                  type="number"
                  dataKey="logMass"
                  domain={['auto', 'auto']}
                  tick={{ fill: '#12110E', fontSize: 11, fontWeight: 700 }}
                  tickFormatter={(v) => `10^${v.toFixed(0)}g`}
                />
                <YAxis
                  type="number"
                  dataKey="longevityY"
                  domain={['auto', 'auto']}
                  tick={{ fill: '#12110E', fontSize: 11, fontWeight: 700 }}
                  tickFormatter={(v) => `${v.toFixed(0)}a`}
                />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3', stroke: '#12110E' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-[#EFE4CE] border-2 border-[#12110E] p-3 rounded-xs text-xs text-[#12110E] space-y-1">
                        <p className="font-extrabold">{d.displayName}</p>
                        <p>
                          Massa: <strong>{formatMass(d.massG)}</strong>
                        </p>
                        <p>
                          Longevità: <strong>{d.longevityY.toFixed(1)} anni</strong>
                        </p>
                      </div>
                    );
                  }}
                />
                <Scatter
                  data={scatterData}
                  isAnimationActive={false}
                  onClick={(node) => {
                    if (node?.binomial) setSelectedBinomial(node.binomial);
                  }}
                  className="cursor-pointer"
                >
                  {scatterData.map((entry) => {
                    const isSel = entry.binomial === selected?.binomial;
                    return (
                      <Cell
                        key={entry.id}
                        fill={isSel ? '#C2410C' : '#155E38'}
                        fillOpacity={isSel ? 1 : 0.55}
                      />
                    );
                  })}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        {selected && (
          <div className="lg:col-span-4 bg-[#F4E9D2] text-[#14120E] p-5 rounded border border-[#C9B99B] space-y-4">
            <div className="flex items-center justify-between border-b border-[#C9B99B] pb-3">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#92400E] block">
                  Specie Selezionata
                </span>
                <h3 className="font-animali font-bold text-lg leading-tight">
                  {selected.displayName}
                </h3>
              </div>
              <div
                className="w-11 h-11 rounded-full bg-[#C2410C] text-white flex items-center justify-center border-2 border-[#14120E]"
                style={{ animation: `natgeoBeat ${beatDurationSec}s infinite` }}
              >
                <HeartPulse className="w-5 h-5" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-[#FAF6EE] p-3 rounded border border-[#C9B99B]">
                <span className="text-[#4A4338] block font-semibold">Massa Adulta</span>
                <strong className="text-sm font-mono">{formatMass(selected.massG)}</strong>
              </div>
              <div className="bg-[#FAF6EE] p-3 rounded border border-[#C9B99B]">
                <span className="text-[#4A4338] block font-semibold">Longevità Reale</span>
                <strong className="text-sm font-mono text-[#155E38]">
                  {selected.longevityY.toFixed(1)} anni
                </strong>
              </div>
              <div className="bg-[#FAF6EE] p-3 rounded border border-[#C9B99B]">
                <span className="text-[#4A4338] block font-semibold">Frequenza (scala)</span>
                <strong className="text-sm font-mono text-[#C2410C]">
                  {Math.round(selected.bpm)} bpm
                </strong>
              </div>
              <div className="bg-[#FAF6EE] p-3 rounded border border-[#C9B99B]">
                <span className="text-[#4A4338] block font-semibold">Battiti Totali</span>
                <strong className="text-sm font-mono">
                  {selected.lifetimeBeatsB != null
                    ? `${selected.lifetimeBeatsB.toFixed(2)} mld`
                    : 'N/A'}
                </strong>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
});

export default View2Heart;