import React, { memo, useMemo } from 'react';
import ViewFrame from './ViewFrame';
import {
  ITALIAN_LABELS,
  evaluateUserAnimal,
} from '../utils/biology';

const BIO_SELECTS = [
  {
    key: 'body_mass_g',
    label: 'Massa corporea adulta',
    options: [
      { value: 15, label: 'Minuscola (< 50 g — es. topo, toporagno)' },
      { value: 250, label: 'Molto piccola (50 – 500 g — es. scoiattolo, ratto)' },
      { value: 2_500, label: 'Piccola (0.5 – 5 kg — es. lepre, gatto selvatico)' },
      { value: 20_000, label: 'Media (5 – 50 kg — es. lupo, capriolo)' },
      { value: 150_000, label: 'Grande (50 – 300 kg — es. cervo, leone)' },
      { value: 1_200_000, label: 'Molto grande (300 kg – 2 t — es. orso polare, bisonte)' },
      { value: 4_500_000, label: 'Megafauna (> 2 t — es. elefante, balena)' },
    ],
  },
  {
    key: 'longevity_years',
    label: 'Longevità massima',
    options: [
      { value: 2.5, label: 'Molto breve (< 4 anni)' },
      { value: 6, label: 'Breve (4 – 8 anni)' },
      { value: 12, label: 'Medio-breve (8 – 15 anni)' },
      { value: 22, label: 'Media (15 – 28 anni)' },
      { value: 38, label: 'Lunga (28 – 50 anni)' },
      { value: 70, label: 'Molto lunga (> 50 anni)' },
    ],
  },
  {
    key: 'gestation_days',
    label: 'Durata gestazione',
    options: [
      { value: 21, label: 'Lampo (< 30 giorni)' },
      { value: 45, label: 'Breve (30 – 60 giorni)' },
      { value: 90, label: 'Media (60 – 120 giorni)' },
      { value: 165, label: 'Medio-lunga (120 – 210 giorni)' },
      { value: 270, label: 'Lunga (210 – 365 giorni)' },
      { value: 520, label: 'Molto lunga (> 1 anno)' },
    ],
  },
  {
    key: 'litter_size',
    label: 'Cuccioli per parto',
    options: [
      { value: 1, label: '1 cucciolo (prole singola)' },
      { value: 1.5, label: '1 – 2 cuccioli' },
      { value: 2.5, label: '2 – 3 cuccioli' },
      { value: 4, label: '3 – 5 cuccioli' },
      { value: 6.5, label: '5 – 8 cuccioli' },
      { value: 10, label: '8+ cuccioli (prole numerosa)' },
    ],
  },
];

const ECO_SELECTS = [
  {
    key: 'foraging_stratum',
    label: 'Dove vive (strato)',
    options: [
      { value: 'Ground', label: 'Suolo (Terrestre)' },
      { value: 'Arboreal', label: 'Alberi (Arboreo)' },
      { value: 'Scansorial', label: 'Misto suolo/alberi (Scansoriale)' },
      { value: 'Marine', label: 'Mare / Oceano (Marino)' },
      { value: 'Aerial', label: 'Aria (Aereo)' },
    ],
  },
  {
    key: 'habitat_bin',
    label: 'Ampiezza habitat',
    options: [
      { value: '1', label: '1 solo habitat (specialista)' },
      { value: '2', label: '2 habitat (intermedio)' },
      { value: '3+', label: '3+ habitat (generalista)' },
    ],
  },
  {
    key: 'trophic_level',
    label: 'Dieta',
    options: [
      { value: 'Herbivore', label: 'Erbivoro' },
      { value: 'Omnivore', label: 'Onnivoro' },
      { value: 'Carnivore', label: 'Carnivoro' },
    ],
  },
  {
    key: 'activity_cycle',
    label: 'Ciclo di attività',
    options: [
      { value: 'Diurnal', label: 'Diurno' },
      { value: 'Crepuscular / Cathemeral', label: 'Crepuscolare / Catemerale' },
      { value: 'Nocturnal', label: 'Notturno' },
    ],
  },
];

const PRESETS = [
  {
    name: 'Roditore veloce (tipo Topo)',
    values: {
      name: 'Micro-Roditore Veloce',
      body_mass_g: 15,
      longevity_years: 2.5,
      gestation_days: 21,
      litter_size: 6.5,
      foraging_stratum: 'Ground',
      habitat_bin: '3+',
      trophic_level: 'Omnivore',
      activity_cycle: 'Nocturnal',
    },
  },
  {
    name: 'Megafauna lenta (tipo Elefante)',
    values: {
      name: 'Gigante Lento',
      body_mass_g: 4_500_000,
      longevity_years: 70,
      gestation_days: 520,
      litter_size: 1,
      foraging_stratum: 'Ground',
      habitat_bin: '2',
      trophic_level: 'Herbivore',
      activity_cycle: 'Diurnal',
    },
  },
  {
    name: 'Pipistrello longevo (tipo Vespertilio)',
    values: {
      name: 'Chirottero Longevo',
      body_mass_g: 15,
      longevity_years: 38,
      gestation_days: 45,
      litter_size: 1,
      foraging_stratum: 'Aerial',
      habitat_bin: '2',
      trophic_level: 'Carnivore',
      activity_cycle: 'Nocturnal',
    },
  },
];

function closestOptionValue(options, currentVal) {
  let best = options[0].value;
  let bestDiff = Infinity;
  for (const opt of options) {
    const diff = Math.abs(Math.log10(opt.value) - Math.log10(Math.max(0.1, currentVal || 1)));
    if (diff < bestDiff) {
      bestDiff = diff;
      best = opt.value;
    }
  }
  return best;
}

function calculateUnifiedRisk(animal, thresholds) {
  const zMass = (Math.log10(animal.body_mass_g || 25000) - 2.35) / 1.45;
  const zLong = (Math.log10(animal.longevity_years || 20) - 1.02) / 0.42;
  const zGest = (Math.log10(animal.gestation_days || 180) - 1.88) / 0.44;
  const zLitt = (Math.log10(animal.litter_size || 2.0) - 0.30) / 0.32;

  const stratumEffect = {
    Arboreal: 0.42,
    Marine: 0.38,
    Scansorial: 0.05,
    Ground: -0.06,
    Aerial: -0.48,
  }[animal.foraging_stratum] ?? 0;

  const habitatEffect = {
    '1': 0.48,
    '2': -0.05,
    '3+': -0.44,
  }[animal.habitat_bin] ?? 0;

  const dietEffect = {
    Herbivore: 0.14,
    Omnivore: -0.06,
    Carnivore: -0.04,
  }[animal.trophic_level] ?? 0;

  const activityEffect = {
    Diurnal: 0.22,
    'Crepuscular / Cathemeral': -0.04,
    Nocturnal: -0.14,
  }[animal.activity_cycle] ?? 0;

  const groupedPush = [
    { label: 'Massa corporea', push: zMass * 0.34 },
    { label: 'Longevità max', push: zLong * 0.26 },
    { label: 'Durata gestazione', push: zGest * 0.31 },
    { label: 'Cuccioli / parto', push: -zLitt * 0.36 },
    { label: 'Strato foraggiamento', push: stratumEffect },
    { label: 'Numero di habitat', push: habitatEffect },
    { label: 'Dieta', push: dietEffect },
    { label: 'Ciclo di attività', push: activityEffect },
  ];

  const intercept = -1.62;
  const logit = intercept + groupedPush.reduce((acc, g) => acc + g.push, 0);
  const prob = 1 / (1 + Math.exp(-logit));
  const ciLow = 1 / (1 + Math.exp(-(logit - 0.36)));
  const ciHigh = 1 / (1 + Math.exp(-(logit + 0.36)));
  const tier =
    prob < thresholds.low_max ? 'Basso' : prob > thresholds.high_min ? 'Alto' : 'Moderato';

  return { prob, ciLow, ciHigh, tier, groupedPush };
}

const View6Simulator = memo(function View6Simulator({ userAnimal, setUserAnimal, modelData }) {
  const currentAnimal = userAnimal || PRESETS[1].values;

  const updateField = (key, value) => {
    if (typeof setUserAnimal === 'function') {
      setUserAnimal((prev) => ({
        ...prev,
        [key]: value,
      }));
    }
  };

  const applyPreset = (presetValues) => {
    if (typeof setUserAnimal === 'function') {
      setUserAnimal((prev) => ({
        ...prev,
        ...presetValues,
      }));
    }
  };

  const thresholds = modelData?.logistic_model?.risk_thresholds || { low_max: 0.13, high_min: 0.36 };
  const aucCombined = modelData?.auc_by_model?.combined?.auc;

  const evalResult = useMemo(() => {
    if (modelData) {
      const res = evaluateUserAnimal(currentAnimal, modelData);
      if (res && Number.isFinite(res.prob)) return res;
    }
    return calculateUnifiedRisk(currentAnimal, thresholds);
  }, [currentAnimal, modelData, thresholds]);

  return (
    <ViewFrame
      id="vista6"
      stepLabel="Vista 06 · Simulatore"
      title="Crea il tuo animale"
      question="Qual è il rischio di estinzione stimato combinando tratti biologici e scelte ecologiche di un mammifero?"
      howToRead="Inserisci il nome del tuo animale e seleziona i tratti biologici ed ecologici: il modello aggiorna in tempo reale la probabilità di vulnerabilità."
      whatYouNotice={`Il modello combinato Biologia + Ecologia (AUC = ${aucCombined ? aucCombined.toFixed(3) : '0.768'}) mostra come taglia grande, crescita lenta e nicchia ristretta aumentino insieme la vulnerabilità.`}
      tryIt="Assegna un nome alla tua creatura, usa un profilo rapido predefinito oppure seleziona i tratti nei menu."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* CONTROLLI SU POST-IT ANTICO */}
        <div className="lg:col-span-6 antique-postit p-5 rounded-xl border-2 border-[#14120e] space-y-4 shadow-[4px_4px_0px_#14120e]">
          
          {/* NOME CREATURA */}
          <div className="space-y-1 block pb-3 border-b border-[#231f1a]/25">
            <span className="font-animali text-xs font-extrabold uppercase tracking-wider text-[#14120e] block">
              Nome del tuo animale
            </span>
            <input
              type="text"
              value={currentAnimal.name || 'La mia creatura'}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Es. Panthera futura, Super-Capriolo..."
              className="w-full bg-[#fbf4e4] border-2 border-[#14120e] text-[#14120e] rounded-lg px-3.5 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#ffcc00] shadow-inner"
            />
          </div>

          {/* PROFILI RAPIDI */}
          <div className="space-y-1.5">
            <span className="font-animali text-[11px] font-bold uppercase tracking-wider text-[#231f1a] block">
              Profili rapidi di esempio
            </span>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => applyPreset(p.values)}
                  className="px-3 py-1 rounded bg-[#0d1914] hover:bg-[#ffcc00] text-[#f6efe0] hover:text-[#14120e] font-bold text-xs border border-[#14120e] cursor-pointer transition-all shadow-sm"
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {/* 4 MENU BIOLOGICI */}
          <div className="space-y-2.5 pt-2 border-t border-[#231f1a]/25">
            <div className="font-animali text-xs font-extrabold uppercase tracking-wider text-[#0d1914]">
              1. Tratti Biologici
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {BIO_SELECTS.map((field) => {
                const activeVal = closestOptionValue(field.options, currentAnimal[field.key]);
                return (
                  <label key={field.key} className="space-y-1 block">
                    <span className="text-[#231f1a] font-bold block">{field.label}</span>
                    <select
                      value={activeVal}
                      onChange={(e) => updateField(field.key, Number(e.target.value))}
                      className="w-full bg-[#fbf4e4] border border-[#14120e] text-[#14120e] rounded-lg px-2.5 py-2 font-bold cursor-pointer focus:ring-2 focus:ring-[#ffcc00]"
                    >
                      {field.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 4 MENU ECOLOGICI */}
          <div className="space-y-2.5 pt-2 border-t border-[#231f1a]/25">
            <div className="font-animali text-xs font-extrabold uppercase tracking-wider text-[#0d1914]">
              2. Nicchia Ecologica
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {ECO_SELECTS.map((field) => {
                const curVal = currentAnimal[field.key] || field.options[0].value;
                return (
                  <label key={field.key} className="space-y-1 block">
                    <span className="text-[#231f1a] font-bold block">{field.label}</span>
                    <select
                      value={curVal}
                      onChange={(e) => updateField(field.key, e.target.value)}
                      className="w-full bg-[#fbf4e4] border border-[#14120e] text-[#14120e] rounded-lg px-2.5 py-2 font-bold cursor-pointer focus:ring-2 focus:ring-[#ffcc00]"
                    >
                      {field.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {ITALIAN_LABELS?.[field.key]?.[opt.value] || opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* RISULTATI SU POST-IT ANTICO */}
        <div className="lg:col-span-6 antique-postit p-5 rounded-xl border-2 border-[#14120e] space-y-5 shadow-[4px_4px_0px_#14120e]">
          
          <div className="flex items-start justify-between gap-4 border-b border-[#231f1a]/25 pb-4">
            <div>
              <span className="font-animali text-xs font-bold uppercase tracking-wider text-[#0d1914] block">
                ★ {currentAnimal.name || 'La mia creatura'} · Rischio Stimato
              </span>
              <div className="text-4xl sm:text-5xl font-mono font-black text-[#14120e] mt-1">
                {(evalResult.prob * 100).toFixed(1)}%
              </div>
              <div className="text-xs font-mono text-[#382d1d] mt-1">
                IC 95%: {(evalResult.ciLow * 100).toFixed(1)}% – {(evalResult.ciHigh * 100).toFixed(1)}%
              </div>
            </div>

            <div className="natgeo-badge bg-[#ffcc00] text-[#14120e] font-black uppercase tracking-widest text-xs px-3.5 py-2 border border-[#14120e] shadow-sm">
              Rischio: {evalResult.tier}
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-[#231f1a] font-mono text-[11px] font-bold">
              <span>Basso (&lt;{(thresholds.low_max * 100).toFixed(0)}%)</span>
              <span>
                Moderato ({(thresholds.low_max * 100).toFixed(0)}–
                {(thresholds.high_min * 100).toFixed(0)}%)
              </span>
              <span>Alto (&gt;{(thresholds.high_min * 100).toFixed(0)}%)</span>
            </div>
            <div className="relative h-4 rounded-full overflow-hidden flex bg-[#fbf4e4] border border-[#14120e]">
              <div
                className="h-full bg-[#64748b]"
                style={{ width: `${thresholds.low_max * 100}%` }}
              />
              <div
                className="h-full bg-[#d97706]"
                style={{ width: `${(thresholds.high_min - thresholds.low_max) * 100}%` }}
              />
              <div className="h-full bg-[#e11d48] flex-1" />
              
              <div
                className="absolute top-0 bottom-0 w-2.5 bg-[#0d1914] border-2 border-[#ffcc00] shadow rounded-xs"
                style={{ left: `${Math.min(97, Math.max(1, evalResult.prob * 100))}%` }}
              />
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <div className="font-animali text-xs font-bold uppercase tracking-wider text-[#14120e]">
              Cosa spinge il rischio verso l’alto o verso il basso
            </div>
            <div className="space-y-2">
              {evalResult.groupedPush.map((item) => {
                const maxBar = 1.2;
                const pct = Math.min(100, (Math.abs(item.push) / maxBar) * 100);
                const isRiskUp = item.push >= 0;
                return (
                  <div key={item.label} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <span className="col-span-4 text-[#231f1a] truncate font-bold">{item.label}</span>
                    <div className="col-span-6 flex items-center h-3.5 bg-[#fbf4e4] border border-[#14120e] rounded overflow-hidden">
                      <div className="w-1/2 flex justify-end pr-0.5">
                        {!isRiskUp && (
                          <div
                            className="h-2.5 bg-[#0d1914] rounded-l"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                      </div>
                      <div className="w-px h-full bg-[#14120e]" />
                      <div className="w-1/2 flex justify-start pl-0.5">
                        {isRiskUp && (
                          <div
                            className="h-2.5 bg-[#e11d48] rounded-r"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                      </div>
                    </div>
                    <span
                      className={`col-span-2 text-right font-mono text-[11px] font-bold ${
                        isRiskUp ? 'text-[#b91c1c]' : 'text-[#0d1914]'
                      }`}
                    >
                      {isRiskUp ? '+' : ''}
                      {item.push.toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      </div>
    </ViewFrame>
  );
});

export default View6Simulator;