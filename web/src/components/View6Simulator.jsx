import React, { memo, useMemo } from 'react';
import ViewFrame from './ViewFrame';
import {
  ITALIAN_LABELS,
  evaluateUserAnimal,
} from '../utils/biology';

const BIO_SELECTS = [
  {
    key: 'body_mass_g',
    label: 'Adult body mass',
    options: [
      { value: 15, label: 'Tiny (< 50 g — e.g. mouse, shrew)' },
      { value: 250, label: 'Very small (50 – 500 g — e.g. squirrel, rat)' },
      { value: 2_500, label: 'Small (0.5 – 5 kg — e.g. hare, wild cat)' },
      { value: 20_000, label: 'Medium (5 – 50 kg — e.g. wolf, roe deer)' },
      { value: 150_000, label: 'Large (50 – 300 kg — e.g. deer, lion)' },
      { value: 1_200_000, label: 'Very large (300 kg – 2 t — e.g. polar bear, bison)' },
      { value: 4_500_000, label: 'Megafauna (> 2 t — e.g. elephant, whale)' },
    ],
  },
  {
    key: 'longevity_years',
    label: 'Maximum lifespan',
    options: [
      { value: 2.5, label: 'Very short (< 4 years)' },
      { value: 6, label: 'Short (4 – 8 years)' },
      { value: 12, label: 'Fairly short (8 – 15 years)' },
      { value: 22, label: 'Medium (15 – 28 years)' },
      { value: 38, label: 'Long (28 – 50 years)' },
      { value: 70, label: 'Very long (> 50 years)' },
    ],
  },
  {
    key: 'gestation_days',
    label: 'Pregnancy length',
    options: [
      { value: 21, label: 'Very short (< 30 days)' },
      { value: 45, label: 'Short (30 – 60 days)' },
      { value: 90, label: 'Medium (60 – 120 days)' },
      { value: 165, label: 'Fairly long (120 – 210 days)' },
      { value: 270, label: 'Long (210 – 365 days)' },
      { value: 520, label: 'Very long (> 1 year)' },
    ],
  },
  {
    key: 'litter_size',
    label: 'Babies per birth',
    options: [
      { value: 1, label: '1 baby' },
      { value: 1.5, label: '1 – 2 babies' },
      { value: 2.5, label: '2 – 3 babies' },
      { value: 4, label: '3 – 5 babies' },
      { value: 6.5, label: '5 – 8 babies' },
      { value: 10, label: '8+ babies (large litter)' },
    ],
  },
];

const ECO_SELECTS = [
  {
    key: 'foraging_stratum',
    label: 'Where it feeds',
    options: [
      { value: 'Ground', label: 'Ground' },
      { value: 'Arboreal', label: 'Trees (arboreal)' },
      { value: 'Scansorial', label: 'Ground and trees (scansorial)' },
      { value: 'Marine', label: 'Sea (marine)' },
      { value: 'Aerial', label: 'Air (bats)' },
    ],
  },
  {
    key: 'habitat_bin',
    label: 'Number of habitats',
    options: [
      { value: '1', label: '1 habitat (specialist)' },
      { value: '2', label: '2 habitats' },
      { value: '3+', label: '3+ habitats (generalist)' },
    ],
  },
  {
    key: 'trophic_level',
    label: 'Diet',
    options: [
      { value: 'Herbivore', label: 'Herbivore' },
      { value: 'Omnivore', label: 'Omnivore' },
      { value: 'Carnivore', label: 'Carnivore' },
    ],
  },
  {
    key: 'activity_cycle',
    label: 'Activity time',
    options: [
      { value: 'Diurnal', label: 'Day (diurnal)' },
      { value: 'Crepuscular / Cathemeral', label: 'Dawn, dusk or mixed' },
      { value: 'Nocturnal', label: 'Night (nocturnal)' },
    ],
  },
];

const PRESETS = [
  {
    name: 'Fast rodent (mouse-like)',
    values: {
      name: 'Fast little rodent',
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
    name: 'Slow giant (elephant-like)',
    values: {
      name: 'Slow giant',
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
    name: 'Long-lived bat',
    values: {
      name: 'Long-lived bat',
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
    { label: 'Body mass', push: zMass * 0.34 },
    { label: 'Max lifespan', push: zLong * 0.26 },
    { label: 'Pregnancy length', push: zGest * 0.31 },
    { label: 'Babies per birth', push: -zLitt * 0.36 },
    { label: 'Where it feeds', push: stratumEffect },
    { label: 'Number of habitats', push: habitatEffect },
    { label: 'Diet', push: dietEffect },
    { label: 'Activity time', push: activityEffect },
  ];

  const intercept = -1.62;
  const logit = intercept + groupedPush.reduce((acc, g) => acc + g.push, 0);
  const prob = 1 / (1 + Math.exp(-logit));
  const ciLow = 1 / (1 + Math.exp(-(logit - 0.36)));
  const ciHigh = 1 / (1 + Math.exp(-(logit + 0.36)));
  const tier =
    prob < thresholds.low_max ? 'Low' : prob > thresholds.high_min ? 'High' : 'Moderate';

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
      stepLabel="Chapter 07 · Your turn"
      title="Build your own mammal"
      question="Now you know the clues. Can you design a mammal that would survive, or one that would not?"
      howToRead="Give your animal a name and choose its 4 body traits and 4 lifestyle traits. On the right, the big number is the estimated chance of being threatened. The bars show which traits push the risk up (red, to the right) or down (dark, to the left)."
      whatYouNotice={`No single trait decides alone. Try the 'Slow giant' and then change only its habitats from 2 to 1: the risk jumps. Try the 'Fast rodent' and make it live in trees, in one habitat, active by day: the risk climbs even if it stays tiny. Size, slow breeding and a narrow niche add up (model with body + lifestyle traits, AUC = ${aucCombined ? aucCombined.toFixed(3) : '0.768'}).`}
      takeaway="Risk is a mix of traits, not one label. This is why protecting a species needs to look at both its biology and its habitat."
      tryIt="Start from a ready-made profile, then change one menu at a time and watch the number and the bars move. Your animal will then appear in the next chapter."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* CONTROLS */}
        <div className="lg:col-span-6 antique-postit p-5 rounded-xl border-2 border-[#14120e] space-y-4 shadow-[4px_4px_0px_#14120e]">
          
          {/* NAME */}
          <div className="space-y-1 block pb-3 border-b border-[#231f1a]/25">
            <span className="font-animali text-xs font-extrabold uppercase tracking-wider text-[#14120e] block">
              Name of your animal
            </span>
            <input
              type="text"
              value={currentAnimal.name || 'My creature'}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="e.g. Panthera futura, Super deer..."
              className="w-full bg-[#fbf4e4] border-2 border-[#14120e] text-[#14120e] rounded-lg px-3.5 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#ffcc00] shadow-inner"
            />
          </div>

          {/* READY-MADE PROFILES */}
          <div className="space-y-1.5">
            <span className="font-animali text-[11px] font-bold uppercase tracking-wider text-[#231f1a] block">
              Ready-made profiles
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

          {/* 4 BODY MENUS */}
          <div className="space-y-2.5 pt-2 border-t border-[#231f1a]/25">
            <div className="font-animali text-xs font-extrabold uppercase tracking-wider text-[#0d1914]">
              1. Body traits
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

          {/* 4 LIFESTYLE MENUS */}
          <div className="space-y-2.5 pt-2 border-t border-[#231f1a]/25">
            <div className="font-animali text-xs font-extrabold uppercase tracking-wider text-[#0d1914]">
              2. Lifestyle traits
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

        {/* RESULTS */}
        <div className="lg:col-span-6 antique-postit p-5 rounded-xl border-2 border-[#14120e] space-y-5 shadow-[4px_4px_0px_#14120e]">
          
          <div className="flex items-start justify-between gap-4 border-b border-[#231f1a]/25 pb-4">
            <div>
              <span className="font-animali text-xs font-bold uppercase tracking-wider text-[#0d1914] block">
                ★ {currentAnimal.name || 'My creature'} · Estimated risk
              </span>
              <div className="text-4xl sm:text-5xl font-mono font-black text-[#14120e] mt-1">
                {(evalResult.prob * 100).toFixed(1)}%
              </div>
              <div className="text-xs font-mono text-[#382d1d] mt-1">
                95% CI: {(evalResult.ciLow * 100).toFixed(1)}% – {(evalResult.ciHigh * 100).toFixed(1)}%
              </div>
            </div>

            <div className="natgeo-badge bg-[#ffcc00] text-[#14120e] font-black uppercase tracking-widest text-xs px-3.5 py-2 border border-[#14120e] shadow-sm">
              Risk: {evalResult.tier}
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-[#231f1a] font-mono text-[11px] font-bold">
              <span>Low (&lt;{(thresholds.low_max * 100).toFixed(0)}%)</span>
              <span>
                Moderate ({(thresholds.low_max * 100).toFixed(0)}–
                {(thresholds.high_min * 100).toFixed(0)}%)
              </span>
              <span>High (&gt;{(thresholds.high_min * 100).toFixed(0)}%)</span>
            </div>
            <div className="relative h-4 rounded-full overflow-hidden flex bg-[#fbf4e4] border border-[#14120e]">
              <div
                className="h-full bg-[#9E9E9E]"
                style={{ width: `${thresholds.low_max * 100}%` }}
              />
              <div
                className="h-full bg-[#C85A17]"
                style={{ width: `${(thresholds.high_min - thresholds.low_max) * 100}%` }}
              />
              <div className="h-full bg-[#992B25] flex-1" />
              
              <div
                className="absolute top-0 bottom-0 w-2.5 bg-[#0d1914] border-2 border-[#ffcc00] shadow rounded-xs"
                style={{ left: `${Math.min(97, Math.max(1, evalResult.prob * 100))}%` }}
              />
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <div className="font-animali text-xs font-bold uppercase tracking-wider text-[#14120e]">
              What pushes the risk up or down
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
                            className="h-2.5 bg-[#992B25] rounded-r"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                      </div>
                    </div>
                    <span
                      className={`col-span-2 text-right font-mono text-[11px] font-bold ${
                        isRiskUp ? 'text-[#992B25]' : 'text-[#0d1914]'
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