export const IUCN_CATEGORIES = [
  'Least Concern',
  'Near Threatened',
  'Vulnerable',
  'Endangered',
  'Critically Endangered',
];

// Colour rule used on the whole page:
// neutral greys for LC, NT, VU (not highlighted), dark orange #C85A17 for EN, dark red #992B25 for CR.
export const IUCN_META = {
  'Least Concern': {
    short: 'LC',
    label: 'Least Concern (LC)',
    threatened: false,
    color: '#9E9E9E',
  },
  'Near Threatened': {
    short: 'NT',
    label: 'Near Threatened (NT)',
    threatened: false,
    color: '#737373',
  },
  Vulnerable: {
    short: 'VU',
    label: 'Vulnerable (VU)',
    threatened: false,
    color: '#404040',
  },
  Endangered: {
    short: 'EN',
    label: 'Endangered (EN)',
    threatened: true,
    color: '#C85A17',
  },
  'Critically Endangered': {
    short: 'CR',
    label: 'Critically Endangered (CR)',
    threatened: true,
    color: '#992B25',
  },
};

export const PALETTE = {
  nonThreatened: '#7A7A7A',
  threatened: '#992B25',
  endangered: '#C85A17',
  criticallyEndangered: '#992B25',
  userAnimal: '#FFCC00',
};

export const ITALIAN_LABELS = {
  foraging_stratum: {
    Ground: 'Ground',
    Arboreal: 'Trees (arboreal)',
    Aerial: 'Air (bats)',
    Scansorial: 'Ground and trees (scansorial)',
    Marine: 'Sea (marine)',
  },
  habitat_bin: {
    '1': '1 habitat (specialist)',
    '2': '2 habitats',
    '3+': '3+ habitats (generalist)',
  },
  trophic_level: {
    Herbivore: 'Herbivore',
    Omnivore: 'Omnivore',
    Carnivore: 'Carnivore',
  },
  activity_cycle: {
    Diurnal: 'Day (diurnal)',
    Nocturnal: 'Night (nocturnal)',
    'Crepuscular / Cathemeral': 'Dawn, dusk or mixed (crepuscular / cathemeral)',
  },
};

export const MASS_CLASSES = [
  { id: 'micro', label: '< 100 g', name: 'Micro (< 100 g)', minG: 0, maxG: 100 },
  { id: 'small', label: '100 g – 1 kg', name: 'Small (100 g–1 kg)', minG: 100, maxG: 1_000 },
  { id: 'medium', label: '1 – 10 kg', name: 'Medium (1–10 kg)', minG: 1_000, maxG: 10_000 },
  { id: 'large', label: '10 – 100 kg', name: 'Large (10–100 kg)', minG: 10_000, maxG: 100_000 },
  { id: 'mega', label: '> 100 kg', name: 'Megafauna (> 100 kg)', minG: 100_000, maxG: Infinity },
];

export function riskColorScale(pct) {
  if (pct < 10) return '#D4D4D4';
  if (pct < 15) return '#A3A3A3';
  if (pct < 20) return '#737373';
  if (pct < 28) return '#525252';
  if (pct < 36) return '#333333';
  return '#171717';
}

export function wilsonCI(k, n, z = 1.96) {
  if (!n || n <= 0) return { pct: 0, low: 0, high: 0, n: 0, k: 0 };
  const p = k / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const halfWidth = (z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n)) / denom;
  return {
    pct: p * 100,
    low: Math.max(0, (center - halfWidth) * 100),
    high: Math.min(100, (center + halfWidth) * 100),
    n,
    k,
  };
}

export function formatMass(grams) {
  const g = Number(grams);
  if (!Number.isFinite(g) || g <= 0) return 'n/a';
  if (g < 1000) return `${g < 10 ? g.toFixed(1) : Math.round(g)} g`;
  const kg = g / 1000;
  if (kg < 1000) return `${kg < 10 ? kg.toFixed(2) : kg < 100 ? kg.toFixed(1) : Math.round(kg)} kg`;
  return `${(kg / 1000).toFixed(2)} t`;
}

export function normalizeSpeciesRow(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const massG = Number(raw.body_mass_g);
  if (!Number.isFinite(massG) || massG <= 0) return null;

  const longevityY = raw.longevity_years != null ? Number(raw.longevity_years) : null;
  const gestationD = raw.gestation_days != null ? Number(raw.gestation_days) : null;
  const litterN = raw.litter_size != null ? Number(raw.litter_size) : null;
  const habitatN = raw.habitat_breadth != null ? Number(raw.habitat_breadth) : null;
  const bpm = raw.heart_rate_bpm != null ? Number(raw.heart_rate_bpm) : null;
  const beatsB =
    raw.lifetime_heartbeats_billions != null ? Number(raw.lifetime_heartbeats_billions) : null;

  const binomial = String(raw.binomial || `Species_${idx}`).trim();
  const common = String(raw.common_name || binomial).trim();
  const iucnCategory = String(raw.iucn_category || '').trim();

  // In this atlas only EN and CR count as 'endangered' (highlighted); LC, NT and VU stay grey
  const isThreatened =
    iucnCategory === 'Endangered' || iucnCategory === 'Critically Endangered';

  return {
    id: idx,
    binomial,
    commonName: common,
    displayName: common && common !== binomial ? `${common} (${binomial})` : binomial,
    order: String(raw.order || 'Unknown').trim(),
    family: String(raw.family || 'Unknown').trim(),
    isIconic: Boolean(raw.is_iconic),
    iucnCategory,
    isThreatened,
    sizeClass: String(raw.size_class || 'small').trim(),
    massG,
    massKg: massG / 1000,
    logMass: Math.log10(massG),
    longevityY: Number.isFinite(longevityY) && longevityY > 0 ? longevityY : null,
    logLongevity: Number.isFinite(longevityY) && longevityY > 0 ? Math.log10(longevityY) : null,
    gestationD: Number.isFinite(gestationD) && gestationD > 0 ? gestationD : null,
    logGestation: Number.isFinite(gestationD) && gestationD > 0 ? Math.log10(gestationD) : null,
    litterN: Number.isFinite(litterN) && litterN > 0 ? litterN : null,
    logLitter: Number.isFinite(litterN) && litterN > 0 ? Math.log10(litterN) : null,
    bpm: Number.isFinite(bpm) && bpm > 0 ? bpm : null,
    beatsB: Number.isFinite(beatsB) && beatsB > 0 ? beatsB : null,
    foragingStratum: raw.foraging_stratum ? String(raw.foraging_stratum).trim() : null,
    habitatBreadth: Number.isFinite(habitatN) && habitatN > 0 ? habitatN : null,
    habitatBin: raw.habitat_bin ? String(raw.habitat_bin).trim() : null,
    trophicLevel: raw.trophic_level ? String(raw.trophic_level).trim() : null,
    activityCycle: raw.activity_cycle ? String(raw.activity_cycle).trim() : null,
  };
}

export const normalizeCombineRow = normalizeSpeciesRow;

export function matchesBrush(sp, brush) {
  if (!brush) return true;
  if (brush.iucnCategory && sp.iucnCategory !== brush.iucnCategory) return false;
  if (brush.order && sp.order !== brush.order) return false;
  if (brush.sizeClass && sp.sizeClass !== brush.sizeClass) return false;
  return true;
}

export function hasActiveBrush(brush) {
  return Boolean(brush?.iucnCategory || brush?.order || brush?.sizeClass);
}

function buildStandardizedVector(record, featureNames, scalerMean, scalerScale) {
  const rawFeatures = {
    log_body_mass_g: Math.log(Math.max(Number(record.body_mass_g), 1e-6)),
    log_longevity_years: Math.log(Math.max(Number(record.longevity_years), 1e-6)),
    log_gestation_days: Math.log(Math.max(Number(record.gestation_days), 1e-6)),
    log_litter_size: Math.log(Math.max(Number(record.litter_size), 1e-6)),
  };

  const catValues = {
    foraging_stratum: record.foraging_stratum,
    habitat_bin: record.habitat_bin,
    trophic_level: record.trophic_level,
    activity_cycle: record.activity_cycle,
  };

  const zMap = {};
  const zArr = new Array(featureNames.length);

  for (let i = 0; i < featureNames.length; i++) {
    const feat = featureNames[i];
    let val = 0;
    if (feat in rawFeatures) {
      val = rawFeatures[feat];
    } else {
      for (const [col, selectedCat] of Object.entries(catValues)) {
        const prefix = `${col}_`;
        if (feat.startsWith(prefix)) {
          val = selectedCat === feat.slice(prefix.length) ? 1 : 0;
          break;
        }
      }
    }
    const zVal = (val - (scalerMean[feat] ?? 0)) / (scalerScale[feat] || 1);
    zMap[feat] = zVal;
    zArr[i] = zVal;
  }
  return { zMap, zArr };
}

export function evaluateUserAnimal(userInput, modelData) {
  if (!modelData?.logistic_model || !modelData?.pca) return null;

  const {
    intercept,
    feature_names,
    coefficients,
    scaler_mean,
    scaler_scale,
    bootstrap_models,
    risk_thresholds,
  } = modelData.logistic_model;
  const { loadings, species_points } = modelData.pca;

  const { zMap: standardized, zArr } = buildStandardizedVector(
    userInput,
    feature_names,
    scaler_mean,
    scaler_scale
  );

  let logit = intercept;
  const contributions = [];
  for (const feat of feature_names) {
    const push = (coefficients[feat] ?? 0) * standardized[feat];
    logit += push;
    contributions.push({ feature: feat, push });
  }

  const sigmoid = (x) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, x))));
  const prob = sigmoid(logit);

  let ciLow = prob;
  let ciHigh = prob;
  if (Array.isArray(bootstrap_models) && bootstrap_models.length >= 10) {
    const bootProbs = bootstrap_models
      .map((bm) => {
        let bLogit = bm.b0;
        for (let i = 0; i < feature_names.length; i++) {
          bLogit += bm.w[i] * zArr[i];
        }
        return sigmoid(bLogit);
      })
      .sort((a, b) => a - b);
    ciLow = bootProbs[Math.floor(bootProbs.length * 0.025)];
    ciHigh = bootProbs[Math.floor(bootProbs.length * 0.975)];
  }

  let tier = 'Moderate';
  if (prob < risk_thresholds.low_max) tier = 'Low';
  else if (prob > risk_thresholds.high_min) tier = 'High';

  let pc1 = 0;
  let pc2 = 0;
  for (const feat of feature_names) {
    pc1 += standardized[feat] * (loadings.pc1[feat] ?? 0);
    pc2 += standardized[feat] * (loadings.pc2[feat] ?? 0);
  }

  const groupedPush = [
    { label: 'Body mass', push: contributions.find((c) => c.feature === 'log_body_mass_g')?.push || 0 },
    { label: 'Max lifespan', push: contributions.find((c) => c.feature === 'log_longevity_years')?.push || 0 },
    { label: 'Pregnancy length', push: contributions.find((c) => c.feature === 'log_gestation_days')?.push || 0 },
    { label: 'Babies per birth', push: contributions.find((c) => c.feature === 'log_litter_size')?.push || 0 },
    {
      label: 'Where it feeds',
      push: contributions.filter((c) => c.feature.startsWith('foraging_stratum_')).reduce((a, b) => a + b.push, 0),
    },
    {
      label: 'Number of habitats',
      push: contributions.filter((c) => c.feature.startsWith('habitat_bin_')).reduce((a, b) => a + b.push, 0),
    },
    {
      label: 'Diet',
      push: contributions.filter((c) => c.feature.startsWith('trophic_level_')).reduce((a, b) => a + b.push, 0),
    },
    {
      label: 'Activity time',
      push: contributions.filter((c) => c.feature.startsWith('activity_cycle_')).reduce((a, b) => a + b.push, 0),
    },
  ].sort((a, b) => Math.abs(b.push) - Math.abs(a.push));

  const nearestSpecies = (species_points || [])
    .map((sp) => {
      const { zArr: spZ } = buildStandardizedVector(sp, feature_names, scaler_mean, scaler_scale);
      let sumSq = 0;
      for (let i = 0; i < zArr.length; i++) {
        const diff = zArr[i] - spZ[i];
        sumSq += diff * diff;
      }
      return { ...sp, dist: Math.sqrt(sumSq) };
    })
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 3);

  return { prob, ciLow, ciHigh, tier, pc1, pc2, groupedPush, nearestSpecies };
}