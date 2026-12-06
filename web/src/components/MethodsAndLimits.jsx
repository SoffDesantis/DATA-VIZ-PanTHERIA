import React from 'react';

export default function MethodsAndLimits({ audit, modelData }) {
  const cv = modelData?.auc_by_model?.combined;

  return (
    <section id="metodi" className="scroll-mt-24 pt-12 border-t border-slate-800 space-y-6">
      <div className="space-y-2">
        <span className="inline-block px-2.5 py-1 rounded bg-slate-800 text-slate-200 text-xs font-bold uppercase tracking-wider">
          Rigore &amp; Trasparenza
        </span>
        <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
          Metodi, validazione e limiti dello studio
        </h2>
        <p className="text-sm text-slate-400 max-w-3xl">
          Fonti: COMBINE (Soria et al., 2021, <em>Ecology</em> 102(6): e03344) e IUCN Red List of
          Threatened Species. Tutte le percentuali riportano l&apos;intervallo di Wilson al 95%.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
          <h3 className="font-bold text-white text-sm">1. Validazione per famiglia (GroupKFold)</h3>
          <p className="text-slate-300 leading-relaxed">
            La cross-validation raggruppa le specie per famiglia tassonomica (seed = 42) invece di
            campionare casualmente, evitando che specie sorelle finiscano sia nel training che nel
            test. AUC combinata: <strong>{cv?.auc?.toFixed(3) || '0.768'}</strong> (IC 95%:{' '}
            {cv?.ci95_low?.toFixed(3) || '0.740'}–{cv?.ci95_high?.toFixed(3) || '0.792'}).
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
          <h3 className="font-bold text-white text-sm">2. Non indipendenza filogenetica</h3>
          <p className="text-slate-300 leading-relaxed">
            Anche raggruppando per famiglia, ordini interi condividono storia evolutiva comune. Gli
            intervalli di confidenza statistici vanno quindi interpretati come leggermente
            ottimistici rispetto a un modello filogenetico completo.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
          <h3 className="font-bold text-white text-sm">3. Collinearità tra tratti biologici</h3>
          <p className="text-slate-300 leading-relaxed">
            Massa corporea, longevità massima e durata della gestazione sono fortemente correlate
            lungo la scala allometrica. I singoli coefficienti nel simulatore vanno letti insieme,
            non come effetti isolati.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
          <h3 className="font-bold text-white text-sm">4. Esclusione Data Deficient (DD)</h3>
          <p className="text-slate-300 leading-relaxed">
            Sono state escluse <strong>659 specie Data Deficient</strong> e 81 estinte (EX/EW). Le
            specie DD non sono distribuite casualmente: tendono a concentrarsi tra piccoli mammiferi
            notturni, fossori o arborei poco campionati.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
          <h3 className="font-bold text-white text-sm">5. Vulnerabilità intrinseca ≠ minaccia diretta</h3>
          <p className="text-slate-300 leading-relaxed">
            Il modello stima la predisposizione intrinseca legata a biologia ed ecologia, non la
            pressione antropica locale (deforestazione, bracconaggio, specie invasive). I risultati
            indicano correlazione, non causalità diretta.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
          <h3 className="font-bold text-white text-sm">6. Bias dei casi completi</h3>
          <p className="text-slate-300 leading-relaxed">
            Le Viste 1–5 usano fino a <strong>{audit?.view_completeness?.vista1_waffle || 4764}</strong>{' '}
            specie, mentre il simulatore e la PCA operano sui{' '}
            <strong>{audit?.view_completeness?.vista6_7_complete_8_vars || 1665}</strong> mammiferi
            con tutte le 8 variabili misurate, sovra-rappresentando le specie più studiate.
          </p>
        </div>
      </div>
    </section>
  );
}