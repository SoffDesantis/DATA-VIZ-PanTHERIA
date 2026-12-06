import React, { memo, useMemo, useState } from 'react';
import { Sliders } from 'lucide-react';
import { DIET_META, formatMass } from '../utils/biology';

const View7Simulator = memo(function View7Simulator({ species }) {
  const [logMassG, setLogMassG] = useState(3.5); // ~3.16 kg
  const [diet, setDiet] = useState('Herbivore');
  const [env, setEnv] = useState('Terrestrial');

  const sim = useMemo(() => {
    const massG = Math.pow(10, logMassG);
    const massKg = massG / 1000;
    const bmrW = 3.4 * Math.pow(massKg, 0.75);
    const dailyKcal = bmrW * 20.65;
    const foodKgDay = dailyKcal / (DIET_META[diet]?.kcalPerKg || 1600);
    const bpm = Math.min(1100, Math.max(5, 241 * Math.pow(massKg, -0.25)));
    const expectedLongevityY = Math.max(1, 11.6 * Math.pow(massKg, 0.2));

    const candidates = (species || []).filter((s) => s.massG > 0);
    const sorted = [...candidates]
      .map((s) => ({
        ...s,
        diff: Math.abs(Math.log10(s.massG) - logMassG),
      }))
      .sort((a, b) => a.diff - b.diff)
      .slice(0, 25);

    const threatenedShare = sorted.length
      ? (sorted.filter((s) => s.isThreatened).length / sorted.length) * 100
      : 0;

    return {
      massG,
      massKg,
      bmrW,
      foodKgDay,
      bpm,
      expectedLongevityY,
      neighbors: sorted.slice(0, 3),
      threatenedShare,
    };
  }, [logMassG, diet, env, species]);

  return (
    <section id="vista7" className="scroll-mt-20 pt-14 border-t border-[#243B32] space-y-6">
      <div className="space-y-2">
        <span className="bg-[#FFCC00] text-[#14120E] inline-flex items-center gap-2 px-3 py-1 text-xs font-extrabold uppercase tracking-widest">
          <Sliders className="w-3.5 h-3.5" /> Vista 07 • Simulatore "Crea il Tuo Mammifero"
        </span>
        <h2 className="font-animali text-3xl md:text-4xl font-bold uppercase text-[#F7F2E7]">
          Progetta un mammifero e testane il profilo ecologico
        </h2>
        <p className="text-[#CBD5CF] max-w-3xl text-base leading-relaxed">
          Regola massa, dieta e ambiente per stimare fabbisogno energetico, ritmo cardiaco,
          longevità attesa e incidenza di specie minacciate tra i 25 vicini di taglia più
          prossimi nel dataset.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#14241E] border border-[#243B32] p-5 rounded-xl space-y-5">
          <div>
            <div className="flex justify-between text-xs font-bold mb-1.5">
              <span>Massa Corporea (scala log₁₀)</span>
              <span className="font-mono text-[#FFCC00]">{formatMass(sim.massG)}</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="8.1"
              step="0.05"
              value={logMassG}
              onChange={(e) => setLogMassG(Number(e.target.value))}
              className="w-full accent-[#FFCC00] cursor-pointer"
            />
          </div>

          <div>
            <span className="text-xs font-bold block mb-1.5">Dieta</span>
            <div className="grid grid-cols-2 gap-2">
              {Object.keys(DIET_META).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiet(d)}
                  className={`py-2 px-3 rounded text-xs font-extrabold cursor-pointer ${
                    diet === d
                      ? 'bg-[#FFCC00] text-[#14120E]'
                      : 'bg-[#0B1411] text-[#CBD5CF] border border-[#243B32]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-xs font-bold block mb-1.5">Ambiente</span>
            <div className="grid grid-cols-2 gap-2">
              {['Terrestrial', 'Aquatic'].map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEnv(e)}
                  className={`py-2 px-3 rounded text-xs font-extrabold cursor-pointer ${
                    env === e
                      ? 'bg-[#FFCC00] text-[#14120E]'
                      : 'bg-[#0B1411] text-[#CBD5CF] border border-[#243B32]'
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#F4E9D2] text-[#14120E] p-6 rounded border border-[#C9B99B] space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-[#FAF6EE] p-3 rounded border border-[#C9B99B]">
              <span className="text-[#4A4338] block font-semibold">Potenza Kleiber</span>
              <strong className="text-sm font-mono">{sim.bmrW.toFixed(1)} W</strong>
            </div>
            <div className="bg-[#FAF6EE] p-3 rounded border border-[#C9B99B]">
              <span className="text-[#4A4338] block font-semibold">Cibo / Giorno</span>
              <strong className="text-sm font-mono">{sim.foodKgDay.toFixed(2)} kg</strong>
            </div>
            <div className="bg-[#FAF6EE] p-3 rounded border border-[#C9B99B]">
              <span className="text-[#4A4338] block font-semibold">Ritmo Cardiaco</span>
              <strong className="text-sm font-mono">{Math.round(sim.bpm)} bpm</strong>
            </div>
            <div className="bg-[#FAF6EE] p-3 rounded border border-[#C9B99B]">
              <span className="text-[#4A4338] block font-semibold">Minacciate (k-25)</span>
              <strong className="text-sm font-mono text-[#991B1B]">
                {sim.threatenedShare.toFixed(0)}%
              </strong>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#4A4338] block">
              Specie reali più vicine per massa ({env})
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {sim.neighbors.map((nb) => (
                <div
                  key={nb.id}
                  className="bg-[#FAF6EE] p-3 rounded border border-[#C9B99B] text-xs space-y-1"
                >
                  <div className="font-extrabold truncate">{nb.displayName}</div>
                  <div className="text-[#4A4338] font-mono">{formatMass(nb.massG)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});

export default View7Simulator;