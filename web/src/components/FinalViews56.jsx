import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import Plotly from 'plotly.js-dist-min';
import { Globe, ShieldAlert, GitCompareArrows, Code2, Sparkles, RotateCcw } from 'lucide-react';

const PlotlyLib = Plotly.default || Plotly;

// Componente che renderizza nativamente la specifica JSON esportata da Python (plotly)
const PythonPlotlyChart = memo(function PythonPlotlyChart({ jsonPath, constraintOverride }) {
  const containerRef = useRef(null);
  const [spec, setSpec] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch(jsonPath)
      .then((res) => {
        if (!res.ok) throw new Error(`Esegui prima: python python/generate_plotly_views.py`);
        return res.json();
      })
      .then((json) => {
        if (!cancelled) setSpec(json);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [jsonPath]);

  useEffect(() => {
    if (!spec || !containerRef.current) return;

    const clonedData = JSON.parse(JSON.stringify(spec.data));
    if (constraintOverride && clonedData[0]?.dimensions) {
      clonedData[0].dimensions = clonedData[0].dimensions.map((dim, idx) => ({
        ...dim,
        constraintrange: constraintOverride[idx] || null,
      }));
    }

    PlotlyLib.react(containerRef.current, clonedData, spec.layout, {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'],
    });
  }, [spec, constraintOverride]);

  useEffect(() => {
    const node = containerRef.current;
    return () => {
      if (node) PlotlyLib.purge(node);
    };
  }, []);

  if (error) {
    return (
      <div className="bg-[#12110E] border border-[#FFCC00]/50 rounded-xl p-6 text-xs text-[#C2B9A7] space-y-2">
        <p className="font-bold text-[#FFCC00]">Visualizzazione Python non ancora compilata</p>
        <p>
          Apri il terminale nella cartella principale e lancia:{' '}
          <code className="bg-[#1A1814] px-2 py-0.5 rounded text-white">
            python python/generate_plotly_views.py
          </code>
        </p>
      </div>
    );
  }

  return <div ref={containerRef} className="w-full min-h-[430px]" />;
});

export default memo(function FinalViews56() {
  // Preset di filtraggio sugli assi del Parallel Coordinates (indice dimensione -> [min, max])
  const [parcoordsPreset, setParcoordsPreset] = useState('all');

  const constraintMap = useMemo(() => {
    if (parcoordsPreset === 'megafauna') {
      return { 0: [5.0, 8.2] }; // Asse 1: Massa > 100 kg (10^5 g)
    }
    if (parcoordsPreset === 'micro') {
      return { 0: [0.3, 2.0] }; // Asse 1: Massa < 100 g (10^2 g)
    }
    if (parcoordsPreset === 'high-risk') {
      return { 4: [0.2, 1.2], 5: [1.5, 5.0] }; // Bassa riproduzione + Grande territorio
    }
    return null;
  }, [parcoordsPreset]);

  return (
    <div className="space-y-16">
      {/* ==================================================================== */}
      {/* VISTA 05 (PYTHON PLOTLY): ALLOMETRIA DELLO SPAZIO VITALE + MARGINALI */}
      {/* ==================================================================== */}
      <section id="vista5" className="scroll-mt-20 pt-12 border-t border-[#26221B]">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#FFCC00] flex items-center gap-2">
              <Globe className="w-4 h-4" /> Vista 05 • Ambiente, Clima & Spazio Vitale
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-white mt-2">
              Perché i giganti hanno bisogno di uno spazio vitale sproporzionato
            </h2>
            <p className="text-[#C2B9A7] mt-2 max-w-3xl">
              Su soli dati empirici misurati in PanTHERIA, il fabbisogno territoriale cresce con
              esponente <strong>M¹·¹⁰</strong> — molto più rapidamente del metabolismo (
              <strong>M⁰·⁷⁵</strong>). Le distribuzioni marginali mostrano inoltre come negli
              oceani spariscano i micro-mammiferi per dispersione termica.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1A1814] border border-[#3E372B] text-[11px] font-bold text-[#38BDF8]">
            <Code2 className="w-3.5 h-3.5" /> Python • Plotly Marginal Scatter
          </span>
        </div>

        <div className="bg-[#1A1814] border border-[#332E24] p-4 md:p-6 rounded-2xl">
          <PythonPlotlyChart jsonPath="/plotly/view5_space_scaling.json" />
        </div>
      </section>

      {/* ==================================================================== */}
      {/* VISTA 06 (PYTHON PLOTLY): IL QUADRANTE DELLA TRAPPOLA DEL GIGANTE    */}
      {/* ==================================================================== */}
      <section id="vista6" className="scroll-mt-20 pt-12 border-t border-[#26221B]">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#FFCC00] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4" /> Vista 06 • Il Verdetto IUCN (4D Bubble Matrix)
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-white mt-2">
              Il doppia-morsa dell’estinzione: recupero lento + territorio immenso
            </h2>
            <p className="text-[#C2B9A7] mt-2 max-w-3xl">
              Incrociando <strong>tempo di raddoppio della popolazione</strong> (asse X) e{' '}
              <strong>spazio vitale richiesto</strong> (asse Y), con dimensione proporzionale alla{' '}
              <strong>massa corporea</strong>, emerge la zona critica in alto a destra in cui si
              concentrano le specie minacciate. Usa il menu a tendina interno per isolare i singoli
              ordini tassonomici.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1A1814] border border-[#3E372B] text-[11px] font-bold text-[#38BDF8]">
            <Code2 className="w-3.5 h-3.5" /> Python • Plotly 4D Bubble Matrix
          </span>
        </div>

        <div className="bg-[#1A1814] border border-[#332E24] p-4 md:p-6 rounded-2xl">
          <PythonPlotlyChart jsonPath="/plotly/view6_giants_trap_quadrant.json" />
        </div>
      </section>

      {/* ==================================================================== */}
      {/* VISTA 06B (PYTHON PLOTLY): PARALLEL COORDINATES MULTI-TRAIT (6 ASSI) */}
      {/* ==================================================================== */}
      <section id="vista6b" className="scroll-mt-20 pt-12 border-t border-[#26221B]">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#FFCC00] flex items-center gap-2">
              <GitCompareArrows className="w-4 h-4" /> Esplorazione Multivariata • 6 Assi Paralleli
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-white mt-2">
              Multi-Trait Trade-Off: osserva tutte le 6 variabili convergere insieme
            </h2>
            <p className="text-[#C2B9A7] mt-2 max-w-3xl">
              Ogni linea è un mammifero reale che attraversa simultaneamente{' '}
              <strong>Massa, Metabolismo, Battito BPM, Longevità, Figli/anno e Home Range</strong>.{' '}
              <strong>Trascina il mouse verticalmente su qualsiasi asse</strong> per filtrare un
              intervallo (es. seleziona solo i mammiferi &gt; 100 kg) oppure prova un filtro rapido:
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1A1814] border border-[#3E372B] text-[11px] font-bold text-[#38BDF8]">
            <Code2 className="w-3.5 h-3.5" /> Python • Plotly Parcoords
          </span>
        </div>

        {/* Barra Preset Rapidi per Dimostrazione Live */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-xs font-bold uppercase text-[#A89F91] mr-1 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[#FFCC00]" /> Filtri Rapidi sugli Assi:
          </span>
          {[
            { id: 'all', label: 'Tutti i Mammiferi' },
            { id: 'megafauna', label: 'Megafauna (> 100 kg)' },
            { id: 'micro', label: 'Micro-Mammiferi (< 100 g)' },
            { id: 'high-risk', label: 'Riproduzione Lenta + Vasto Territorio' },
          ].map((btn) => (
            <button
              key={btn.id}
              onClick={() => setParcoordsPreset(btn.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                parcoordsPreset === btn.id
                  ? 'bg-[#FFCC00] text-[#12110E]'
                  : 'bg-[#1A1814] border border-[#332E24] text-[#C2B9A7] hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          ))}
          {parcoordsPreset !== 'all' && (
            <button
              onClick={() => setParcoordsPreset('all')}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#A89F91] hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </div>

        <div className="bg-[#1A1814] border border-[#332E24] p-4 md:p-6 rounded-2xl">
          <PythonPlotlyChart
            jsonPath="/plotly/view6b_parallel_coordinates.json"
            constraintOverride={constraintMap}
          />
        </div>
      </section>
    </div>
  );
});