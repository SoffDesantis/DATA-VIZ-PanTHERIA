import React, { memo, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Sparkles,
  HeartPulse,
  Utensils,
  Baby,
  Globe,
  ShieldAlert,
  Flame,
  CheckCircle2,
  AlertTriangle,
  Dna,
  Trophy,
  RefreshCw,
  Scale,
} from 'lucide-react';
import { AnimalSilhouette, FoodTierIcon, LiveHeartECG } from './AnimalSilhouettes';

const DIET_META = {
  Herbivore: {
    label: 'Erbivoro',
    kcalPerKg: 1300,
    color: '#4ADE80',
    tiers: {
      '10kg': 'Balla grande (10 kg)',
      '1kg': 'Fascio d’erba (1 kg)',
      '100g': 'Ciuffo d’erba (100 g)',
      '10g': 'Fogliolina (10 g)',
    },
  },
  Piscivore: {
    label: 'Pescivoro',
    kcalPerKg: 1450,
    color: '#38BDF8',
    tiers: {
      '10kg': 'Banco di pesci (10 kg)',
      '1kg': 'Pesce grande (1 kg)',
      '100g': 'Pesce medio (100 g)',
      '10g': 'Avannotto (10 g)',
    },
  },
  Carnivore: {
    label: 'Carnivoro',
    kcalPerKg: 2150,
    color: '#F97316',
    tiers: {
      '10kg': 'Grande preda (10 kg)',
      '1kg': 'Trancio di carne (1 kg)',
      '100g': 'Piccolo trancio (100 g)',
      '10g': 'Boccone (10 g)',
    },
  },
  Omnivore: {
    label: 'Onnivoro',
    kcalPerKg: 1750,
    color: '#FFCC00',
    tiers: {
      '10kg': 'Ciotola colma (10 kg)',
      '1kg': 'Ciotola media (1 kg)',
      '100g': 'Manciata croccantini (100 g)',
      '10g': 'Singolo croccantino (10 g)',
    },
  },
};

const IUCN_META = {
  LC: { label: 'Least Concern (Stabile)', color: '#4ADE80' },
  NT: { label: 'Near Threatened (Quasi Minacciata)', color: '#A3E635' },
  VU: { label: 'Vulnerable (Vulnerabile)', color: '#FFCC00' },
  EN: { label: 'Endangered (In Pericolo)', color: '#F97316' },
  CR: { label: 'Critically Endangered (Critico)', color: '#EF4444' },
};

const CHALLENGES = [
  {
    id: 'resilient-giant',
    title: 'Sfida 1: Il Gigante Resiliente',
    prompt:
      'Crea un mammifero sopra i 500 kg che NON cada nella "Trappola del Gigante" (rischio IUCN LC o NT). Suggerimento: sfrutta la spinta degli oceani e una strategia bilanciata.',
    check: (c) => c.massKg >= 500 && !c.isThreatened && !c.hasThermalAlert,
  },
  {
    id: 'polar-swimmer',
    title: 'Sfida 2: Il Termosifone Polare',
    prompt:
      'Progetta una specie acquatica capace di sopravvivere nei mari polari senza andare in ipotermia e con una longevità superiore ai 40 anni.',
    check: (c) =>
      c.envGroup === 'Aquatic' &&
      c.climateBand === 'Freddo / Polare' &&
      !c.hasThermalAlert &&
      c.longevityY >= 40,
  },
  {
    id: 'baby-boom',
    title: 'Sfida 3: Esplosione Demografica',
    prompt:
      'Partendo da una sola coppia, supera i 10.000 individui discendenti in 25 anni mantenendo un fabbisogno giornaliero sotto i 500 g di cibo.',
    check: (c) => c.pop25 >= 10_000 && c.foodKgDay <= 0.5,
  },
];

function safePositive(val, fallback) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function formatMass(g) {
  if (!g || isNaN(g)) return 'N/D';
  if (g < 1000) return `${g.toFixed(0)} g`;
  if (g < 1_000_000) return `${(g / 1000).toFixed(1)} kg`;
  return `${(g / 1_000_000).toFixed(1)} t`;
}

function formatFoodWeight(kg) {
  if (kg < 0.01) return `${Math.max(1, Math.round(kg * 1000))} g`;
  if (kg < 1) return `${(kg * 1000).toFixed(0)} g`;
  if (kg < 100) return `${kg.toFixed(1)} kg`;
  return `${Math.round(kg).toLocaleString('it-IT')} kg`;
}

function formatArea(km2) {
  if (!km2 || isNaN(km2)) return 'N/D';
  if (km2 < 0.01) return `${Math.round(km2 * 1_000_000).toLocaleString('it-IT')} m²`;
  if (km2 < 1) return `${(km2 * 100).toFixed(1)} ha`;
  if (km2 < 1000) return `${km2.toFixed(1)} km²`;
  return `${Math.round(km2).toLocaleString('it-IT')} km²`;
}

function formatPopCount(n) {
  if (!isFinite(n) || isNaN(n)) return '∞';
  if (n < 10) return Number.isInteger(n) ? `${n}` : n.toFixed(1);
  if (n < 1_000) return Math.round(n).toLocaleString('it-IT');
  if (n < 1_000_000) return `${(n / 1_000).toFixed(1)} mila`;
  if (n < 1_000_000_000) return `${(n / 1_000_000).toFixed(2)} mln`;
  if (n < 1_000_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} mld`;
  return n.toExponential(1).replace('e+', ' × 10^');
}

function decomposeFoodTiers(kg) {
  const totalGrams = Math.max(10, Math.round(kg * 1000));
  const n10kg = Math.floor(totalGrams / 10000);
  const rem1 = totalGrams % 10000;
  const n1kg = Math.floor(rem1 / 1000);
  const rem2 = rem1 % 1000;
  const n100g = Math.floor(rem2 / 100);
  const rem3 = rem2 % 100;
  const n10g = Math.round(rem3 / 10);

  return [
    { tier: '10kg', count: n10kg, unitKg: 10 },
    { tier: '1kg', count: n1kg, unitKg: 1 },
    { tier: '100g', count: n100g, unitKg: 0.1 },
    { tier: '10g', count: n10g, unitKg: 0.01 },
  ].filter((item) => item.count > 0);
}

function simulatePairPopulation(maturityY, offspringYr, maxYears = 50) {
  let adults = 2;
  let cohorts = [];
  let directCumulative = 0;

  const series = [{ year: 0, label: '0', adults: 2, juveniles: 0, total: 2 }];

  for (let y = 1; y <= maxYears; y++) {
    const nextCohorts = [];
    for (const c of cohorts) {
      const nextAge = c.age + 1;
      if (nextAge >= maturityY) adults += c.count;
      else nextCohorts.push({ age: nextAge, count: c.count });
    }
    cohorts = nextCohorts;

    const pairs = adults / 2;
    const bornThisYear = pairs * offspringYr;
    directCumulative += offspringYr;

    const intraYearBoost =
      maturityY < 0.5 ? bornThisYear * 0.5 * (offspringYr * (1 - maturityY)) : 0;

    cohorts.push({ age: 0, count: bornThisYear + intraYearBoost });
    const juveniles = cohorts.reduce((sum, c) => sum + c.count, 0);
    series.push({
      year: y,
      label: `${y}`,
      adults,
      juveniles,
      total: adults + juveniles,
      directCumulative,
    });
  }
  return series;
}

function generateScientificName(massKg, envGroup, climateBand, diet) {
  const sizePrefix =
    massKg < 0.1
      ? 'Micro'
      : massKg < 5
      ? 'Nano'
      : massKg < 80
      ? 'Meso'
      : massKg < 1000
      ? 'Mega'
      : 'Titan';

  const bodyRoot =
    envGroup === 'Aquatic'
      ? diet === 'Herbivore'
        ? 'sirena'
        : 'cetus'
      : diet === 'Carnivore'
      ? 'panthera'
      : diet === 'Herbivore'
      ? 'therium'
      : 'cyon';

  const climSuffix =
    climateBand === 'Freddo / Polare'
      ? 'borealis'
      : climateBand === 'Caldo / Tropicale'
      ? 'tropicus'
      : 'sylvestris';

  return `${sizePrefix}${bodyRoot} ${climSuffix}`;
}

function inferOrder(envGroup, diet, massKg) {
  if (envGroup === 'Aquatic') {
    return diet === 'Herbivore' ? 'Sirenia' : 'Cetacea';
  }
  if (diet === 'Carnivore') return 'Carnivora';
  if (diet === 'Herbivore') {
    if (massKg >= 1200) return 'Proboscidea';
    if (massKg < 1.5) return 'Rodentia';
    return 'Artiodactyla';
  }
  if (massKg < 0.5) return 'Rodentia';
  return 'Primates';
}

// Normalizza le specie reali per il calcolo affidabile del "Gemello più vicino reale"
function normalizeRealSpecies(rawSpecies) {
  return (rawSpecies || []).map((s, idx) => {
    const massG = safePositive(s.massG, 500);
    const massKg = safePositive(s.massKg, massG / 1000);
    const logMass = Math.log10(massG);
    const bmrW = safePositive(s.bmrW, 3.4 * Math.pow(massKg, 0.75));
    const specificWattsKg = bmrW / massKg;
    const bpm = safePositive(s.bpm, 241 * Math.pow(massKg, -0.25));
    const longevityY = safePositive(s.longevityY, Math.max(1.5, 11.6 * Math.pow(massKg, 0.2)));
    const lawEstimatedYears = 1_350_000_000 / (bpm * 525_600);
    const maturityY = safePositive(s.maturityY, Math.max(0.15, 0.95 * Math.pow(massKg, 0.25)));
    const offspringYr = safePositive(s.offspringYr, Math.max(0.3, 4.5 * Math.pow(massKg, -0.25)));
    const doublingY = safePositive(s.doublingY, Math.max(0.2, 1.4 * Math.pow(massKg, 0.26)));
    const homeRangeKm2 = safePositive(
      s.homeRangeKm2,
      Math.max(0.0005, 0.035 * Math.pow(massKg, 1.1))
    );
    const ord = String(s.order || '').toLowerCase();
    const rawEnv = String(s.env || 'Terrestrial');
    const isAquatic =
      /aquatic|marine|freshwater/i.test(rawEnv) ||
      ord.includes('cetacea') ||
      ord.includes('sirenia');
    const envGroup = isAquatic ? 'Aquatic' : 'Terrestrial';
    const diet = s.diet || (isAquatic ? 'Piscivore' : 'Omnivore');
    const foodKgDay = safePositive(
      s.foodKgDay,
      (bmrW * 20.65 * 2.5) / (DIET_META[diet]?.kcalPerKg || 1600)
    );

    let climateBand = s.climateBand || 'Mite / Temperato';
    if (!s.climateBand) {
      if (
        ord.includes('cetacea') ||
        (ord.includes('carnivora') && massKg > 20) ||
        (ord.includes('artiodactyla') && massKg > 60)
      ) {
        climateBand = 'Freddo / Polare';
      } else if (
        ord.includes('primates') ||
        ord.includes('proboscidea') ||
        ord.includes('chiroptera') ||
        ord.includes('diprotodontia')
      ) {
        climateBand = 'Caldo / Tropicale';
      }
    }

    const riskScore =
      0.45 * Math.min(1, Math.log10(1 + doublingY) / 1.35) +
      0.35 * Math.min(1, Math.max(0, (logMass - 1) / 6.2)) +
      0.2 * Math.min(1, Math.max(0, (Math.log10(homeRangeKm2) + 3.2) / 7.5));

    let iucn = 'LC';
    if (riskScore >= 0.72) iucn = 'CR';
    else if (riskScore >= 0.6) iucn = 'EN';
    else if (riskScore >= 0.48) iucn = 'VU';
    else if (riskScore >= 0.36) iucn = 'NT';

    return {
      ...s,
      id: s.id ?? idx,
      massG,
      massKg,
      logMass,
      bmrW,
      specificWattsKg,
      bpm,
      longevityY,
      lawEstimatedYears,
      maturityY,
      offspringYr,
      doublingY,
      homeRangeKm2,
      envGroup,
      climateBand,
      diet,
      foodKgDay,
      iucn,
      isThreatened: ['VU', 'EN', 'CR'].includes(iucn),
    };
  });
}

export default memo(function CreateAnimalView7({ species }) {
  // Slider logaritmico massa: log10(grammi) da 1.0 (10g) a 8.08 (120t)
  const [logMassG, setLogMassG] = useState(5.4); // ~250 kg di partenza
  const [envGroup, setEnvGroup] = useState('Terrestrial');
  const [climateBand, setClimateBand] = useState('Mite / Temperato');
  const [diet, setDiet] = useState('Herbivore');
  const [strategy, setStrategy] = useState('natural'); // 'natural' | 'k-slow' | 'r-fast'
  const [customName, setCustomName] = useState('Titanotherium sylvestris');
  const [activeChallengeId, setActiveChallengeId] = useState('resilient-giant');

  const realPool = useMemo(() => normalizeRealSpecies(species), [species]);

  const handleEnvChange = (nextEnv) => {
    setEnvGroup(nextEnv);
    if (nextEnv === 'Aquatic' && diet === 'Carnivore') setDiet('Piscivore');
    if (nextEnv === 'Terrestrial' && diet === 'Piscivore') setDiet('Carnivore');
  };

  const handleAutoName = () => {
    const massKg = Math.pow(10, logMassG) / 1000;
    setCustomName(generateScientificName(massKg, envGroup, climateBand, diet));
  };

  // Calcolo completo del profilo biologico della creatura progettata
  const customCreature = useMemo(() => {
    const massG = Math.pow(10, logMassG);
    const massKg = massG / 1000;

    // Modificatori termici e strategici coerenti con le Viste 01–06
    const coldBoost =
      climateBand === 'Freddo / Polare'
        ? envGroup === 'Aquatic'
          ? 1.25
          : 1.15
        : 1.0;

    const stratBmrMult = strategy === 'r-fast' ? 1.18 : strategy === 'k-slow' ? 0.92 : 1.0;
    const bmrW = 3.4 * Math.pow(massKg, 0.75) * coldBoost * stratBmrMult;
    const specificWattsKg = bmrW / massKg;
    const wildDailyKcal = bmrW * 20.65 * 2.5;
    const foodKgDay = wildDailyKcal / (DIET_META[diet]?.kcalPerKg || 1600);

    const bpmMult = strategy === 'r-fast' ? 1.15 : strategy === 'k-slow' ? 0.88 : 1.0;
    const bpm = Math.max(6, Math.min(950, 241 * Math.pow(massKg, -0.25) * bpmMult));
    const lawEstimatedYears = 1_350_000_000 / (bpm * 525_600);
    const longevityMult = strategy === 'k-slow' ? 1.25 : strategy === 'r-fast' ? 0.8 : 1.0;
    const longevityY = Math.max(1.2, 11.6 * Math.pow(massKg, 0.2) * longevityMult);

    const matMult = strategy === 'k-slow' ? 1.3 : strategy === 'r-fast' ? 0.65 : 1.0;
    const offMult = strategy === 'r-fast' ? 1.45 : strategy === 'k-slow' ? 0.72 : 1.0;
    const maturityY = Math.max(0.1, 0.95 * Math.pow(massKg, 0.25) * matMult);
    const offspringYr = Math.max(0.2, 4.5 * Math.pow(massKg, -0.25) * offMult);
    const doublingY = Math.max(0.2, (1.4 * Math.pow(massKg, 0.26) * matMult) / offMult);

    const dietAreaMult = diet === 'Carnivore' ? 2.4 : diet === 'Piscivore' ? 1.8 : 1.0;
    const climateAreaMult =
      climateBand === 'Freddo / Polare'
        ? 1.65
        : climateBand === 'Caldo / Tropicale'
        ? 0.85
        : 1.0;
    const homeRangeKm2 = Math.max(
      0.0005,
      0.035 * Math.pow(massKg, 1.1) * dietAreaMult * climateAreaMult
    );

    // Vincoli fisici e termici (Vista 05)
    const hasThermalAlert =
      envGroup === 'Aquatic' &&
      ((climateBand === 'Freddo / Polare' && massKg < 18) ||
        (climateBand !== 'Freddo / Polare' && massKg < 3));
    const hasGravityAlert = envGroup === 'Terrestrial' && massKg > 15_000;

    // Simulazione popolazione 0 -> 50 anni (Vista 04)
    const popSeries = simulatePairPopulation(maturityY, offspringYr, 50);
    const pop25 = popSeries[25]?.total || 2;
    const pop50 = popSeries[50]?.total || 2;

    // Rischio IUCN / Indice Giant's Trap (Vista 06)
    const doublingScore = Math.min(1, Math.log10(1 + doublingY) / 1.35);
    const massScore = Math.min(1, Math.max(0, (logMassG - 1) / 6.2));
    const rangeScore = Math.min(1, Math.max(0, (Math.log10(homeRangeKm2) + 3.2) / 7.5));
    const envBuffer = envGroup === 'Aquatic' && massKg >= 100 && !hasThermalAlert ? -0.14 : 0;
    const penalty = (hasThermalAlert ? 0.28 : 0) + (hasGravityAlert ? 0.25 : 0);

    const rawRisk = Math.max(
      0.05,
      Math.min(0.98, 0.45 * doublingScore + 0.35 * massScore + 0.2 * rangeScore + envBuffer + penalty)
    );

    let iucn = 'LC';
    if (rawRisk >= 0.72) iucn = 'CR';
    else if (rawRisk >= 0.6) iucn = 'EN';
    else if (rawRisk >= 0.48) iucn = 'VU';
    else if (rawRisk >= 0.36) iucn = 'NT';

    const order = inferOrder(envGroup, diet, massKg);

    return {
      name: customName.trim() || 'Specie Sperimentale',
      massG,
      massKg,
      logMass: logMassG,
      bmrW,
      specificWattsKg,
      wildDailyKcal,
      foodKgDay,
      bpm,
      lawEstimatedYears,
      longevityY,
      maturityY,
      offspringYr,
      doublingY,
      homeRangeKm2,
      envGroup,
      climateBand,
      diet,
      order,
      hasThermalAlert,
      hasGravityAlert,
      popSeries,
      pop25,
      pop50,
      riskPct: Math.round(rawRisk * 100),
      iucn,
      isThreatened: ['VU', 'EN', 'CR'].includes(iucn),
    };
  }, [logMassG, envGroup, climateBand, diet, strategy, customName]);

  // Ricerca del "Gemello più vicino reale" nel dataset PanTHERIA
  const closestTwin = useMemo(() => {
    if (!realPool.length) return null;
    let best = null;
    let bestDist = Infinity;

    for (const cand of realPool) {
      const dMass = Math.abs(cand.logMass - customCreature.logMass) / 2.2;
      const dEnv = cand.envGroup === customCreature.envGroup ? 0 : 2.8;
      const dDiet = cand.diet === customCreature.diet ? 0 : 1.1;
      const dClim = cand.climateBand === customCreature.climateBand ? 0 : 0.65;
      const dLong =
        Math.abs(Math.log10(cand.longevityY) - Math.log10(customCreature.longevityY)) / 0.8;

      const dist = Math.sqrt(
        dMass * dMass * 2.5 +
          dEnv * dEnv +
          dDiet * dDiet +
          dClim * dClim +
          dLong * dLong
      );

      if (dist < bestDist) {
        bestDist = dist;
        best = cand;
      }
    }

    const affinityPct = Math.max(42, Math.min(99, Math.round(100 * Math.exp(-bestDist / 4.2))));
    return best ? { species: best, affinityPct } : null;
  }, [realPool, customCreature]);

  const foodTiers = useMemo(
    () => decomposeFoodTiers(customCreature.foodKgDay),
    [customCreature.foodKgDay]
  );

  const activeChallenge =
    CHALLENGES.find((c) => c.id === activeChallengeId) || CHALLENGES[0];
  const challengePassed = activeChallenge.check(customCreature);

  const customIucn = IUCN_META[customCreature.iucn] || IUCN_META.LC;
  const twin = closestTwin?.species;
  const twinIucn = twin ? IUCN_META[twin.iucn] || IUCN_META.LC : IUCN_META.LC;

  // Scala visiva della silhouette in base alla taglia
  const silhouetteScale = Math.max(0.68, Math.min(1.32, 0.62 + (logMassG - 1) * 0.1));

  return (
    <section id="finali" className="scroll-mt-20 pt-14 border-t border-[#26221B]">
      {/* INTESTAZIONE */}
      <div className="mb-8">
        <span className="text-xs font-bold uppercase tracking-widest text-[#FFCC00] flex items-center gap-2">
          <Sparkles className="w-4 h-4" /> Vista 07 • Sintesi Finale Interattiva
        </span>
        <h2 className="text-3xl md:text-5xl font-extrabold text-white mt-2">
          Vediamo se hai capito: crea il tuo animale
        </h2>
        <p className="text-[#C2B9A7] mt-2 max-w-3xl text-base leading-relaxed">
          Metti alla prova tutto ciò che hai scoperto nelle 6 viste: imposta massa, habitat,
          clima, dieta e ritmo vitale. Il simulatore calcola in tempo reale la fisiologia della tua
          creatura, ne anima il <strong>battito cardiaco</strong>, la confronta con il suo{' '}
          <strong>gemello reale più vicino</strong> in PanTHERIA e genera il verdetto completo.
        </p>
      </div>

      {/* BARRA SFIDA INTERATTIVA "VEDIAMO SE HAI CAPITO" */}
      <div
        className={`p-5 rounded-2xl border mb-8 transition-colors ${
          challengePassed
            ? 'bg-[#132218] border-[#4ADE80]'
            : 'bg-[#1A1814] border-[#332E24]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FFCC00] flex items-center gap-1.5">
                <Trophy className="w-4 h-4" /> Mettiti alla prova:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CHALLENGES.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => setActiveChallengeId(ch.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      activeChallengeId === ch.id
                        ? 'bg-[#FFCC00] text-[#12110E]'
                        : 'bg-[#12110E] text-[#A89F91] hover:text-white'
                    }`}
                  >
                    {ch.title}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs md:text-sm text-[#C2B9A7]">{activeChallenge.prompt}</p>
          </div>

          <div className="shrink-0">
            {challengePassed ? (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4ADE80] text-[#12110E] font-extrabold text-xs">
                <CheckCircle2 className="w-4 h-4" /> Obiettivo Raggiunto! Hai capito la legge
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#12110E] border border-[#3E372B] text-[#A89F91] font-semibold text-xs">
                <Dna className="w-4 h-4 text-[#FFCC00]" /> Regola i parametri qui sotto per vincere la sfida
              </div>
            )}
          </div>
        </div>
      </div>

      {/* LABORATORIO: CONTROLLI A SINISTRA + DOPPIA SCHEDA SCENICA A DESTRA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch mb-8">
        {/* COLONNA CONTROLLI (4 cols) */}
        <div className="lg:col-span-4 bg-[#1A1814] border border-[#332E24] p-6 rounded-2xl flex flex-col justify-between space-y-5 min-w-0">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white text-base">1. Progetta le Features</h3>
              <button
                onClick={handleAutoName}
                className="text-xs text-[#FFCC00] hover:underline flex items-center gap-1 cursor-pointer font-semibold"
                title="Genera nome scientifico in base ai tratti"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Nome auto
              </button>
            </div>

            {/* Nome Specie */}
            <div>
              <label className="text-[11px] uppercase tracking-wider text-[#A89F91] font-bold block mb-1.5">
                Nome della tua Specie
              </label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Es. Titanotherium borealis"
                className="w-full bg-[#12110E] border border-[#3E372B] focus:border-[#FFCC00] outline-none rounded-xl px-3.5 py-2 text-sm text-white font-semibold"
              />
            </div>

            {/* Massa Corporea Logaritmica */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="uppercase tracking-wider text-[#A89F91] font-bold">
                  Massa Corporea
                </span>
                <strong className="text-sm text-[#FFCC00]">
                  {formatMass(customCreature.massG)}
                </strong>
              </div>
              <input
                type="range"
                min="1"
                max="8.08"
                step="0.02"
                value={logMassG}
                onChange={(e) => setLogMassG(Number(e.target.value))}
                className="w-full accent-[#FFCC00] cursor-pointer"
              />
              <div className="flex justify-between gap-1 mt-1.5">
                {[
                  { label: '15 g', val: 1.18 },
                  { label: '3 kg', val: 3.48 },
                  { label: '80 kg', val: 4.9 },
                  { label: '2.5 t', val: 6.4 },
                  { label: '60 t', val: 7.78 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => setLogMassG(preset.val)}
                    className="px-2 py-1 rounded bg-[#12110E] border border-[#2A251D] hover:border-[#FFCC00] text-[10px] font-bold text-[#C2B9A7] cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Ambiente */}
            <div>
              <span className="text-[11px] uppercase tracking-wider text-[#A89F91] font-bold block mb-1.5">
                Ambiente
              </span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'Terrestrial', label: 'Terrestre' },
                  { id: 'Aquatic', label: 'Acquatico / Marino' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleEnvChange(item.id)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      envGroup === item.id
                        ? 'bg-[#38BDF8] text-[#12110E] border-[#38BDF8]'
                        : 'bg-[#12110E] text-[#A89F91] border-[#2F2A21] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Clima */}
            <div>
              <span className="text-[11px] uppercase tracking-wider text-[#A89F91] font-bold block mb-1.5">
                Clima / Fascia Termica
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'Freddo / Polare', label: 'Polare' },
                  { id: 'Mite / Temperato', label: 'Temperato' },
                  { id: 'Caldo / Tropicale', label: 'Tropicale' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setClimateBand(item.id)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      climateBand === item.id
                        ? 'bg-[#FFCC00] text-[#12110E] border-[#FFCC00]'
                        : 'bg-[#12110E] text-[#A89F91] border-[#2F2A21] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Dieta */}
            <div>
              <span className="text-[11px] uppercase tracking-wider text-[#A89F91] font-bold block mb-1.5">
                Regime Alimentare
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {Object.entries(DIET_META).map(([key, meta]) => (
                  <button
                    key={key}
                    onClick={() => setDiet(key)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer text-left transition-colors ${
                      diet === key
                        ? 'bg-[#26221B] border-[#FFCC00] text-white'
                        : 'bg-[#12110E] border-[#2F2A21] text-[#A89F91] hover:text-white'
                    }`}
                  >
                    {meta.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Strategia Evolutiva */}
            <div>
              <span className="text-[11px] uppercase tracking-wider text-[#A89F91] font-bold block mb-1.5">
                Ritmo di Vita & Riproduzione
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'k-slow', label: 'Lento (K)' },
                  { id: 'natural', label: 'Allometrico' },
                  { id: 'r-fast', label: 'Rapido (r)' },
                ].map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setStrategy(st.id)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      strategy === st.id
                        ? 'bg-[#4ADE80] text-[#12110E] border-[#4ADE80]'
                        : 'bg-[#12110E] text-[#A89F91] border-[#2F2A21] hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* COLONNA SCENICA: LA TUA CREATURA vs GEMELLO REALE (8 cols) */}
        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch min-w-0">
          {/* CARD A: LA TUA CREATURA */}
          <div className="bg-gradient-to-b from-[#211D15] to-[#161410] border-2 border-[#FFCC00] p-6 rounded-2xl flex flex-col justify-between space-y-5 shadow-xl shadow-[#FFCC00]/5 min-w-0">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded bg-[#FFCC00] text-[#12110E]">
                  ★ La Tua Creatura
                </span>
                <span
                  className="text-xs font-extrabold px-2.5 py-1 rounded text-[#12110E]"
                  style={{ backgroundColor: customIucn.color }}
                >
                  IUCN {customCreature.iucn}
                </span>
              </div>

              {/* Palco Silhouette + Nome */}
              <div className="bg-[#12110E] border border-[#2F2A21] rounded-2xl p-5 flex flex-col items-center text-center relative overflow-hidden">
                <div
                  className="w-24 h-24 rounded-full bg-[#FFCC00]/10 border border-[#FFCC00]/30 flex items-center justify-center mb-3 transition-transform duration-300"
                  style={{ transform: `scale(${silhouetteScale})` }}
                >
                  <AnimalSilhouette
                    order={customCreature.order}
                    realm={customCreature.envGroup}
                    className="w-16 h-16"
                    color="#FFCC00"
                  />
                </div>
                <h3 className="text-xl font-extrabold text-white italic truncate max-w-full">
                  {customCreature.name}
                </h3>
                <p className="text-xs text-[#A89F91] mt-0.5">
                  {customCreature.envGroup === 'Aquatic' ? 'Marino / Acquatico' : 'Terrestre'} •{' '}
                  {customCreature.climateBand} • {DIET_META[customCreature.diet]?.label}
                </p>
              </div>

              {/* Animazione Battito Live */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-[#A89F91] font-bold uppercase mb-1.5">
                  <span>Battito Cardiaco dal Vivo</span>
                  <span className="text-[#FFCC00]">
                    {((customCreature.bpm * 525_600) / 1_000_000).toFixed(1)} mln battiti/anno
                  </span>
                </div>
                <LiveHeartECG bpm={customCreature.bpm} accentColor="#FFCC00" size="lg" />
              </div>

              {/* Allerta Fisica / Termica se viola le leggi della Vista 05 */}
              {(customCreature.hasThermalAlert || customCreature.hasGravityAlert) && (
                <div className="bg-[#2A1515] border border-[#EF4444] p-3 rounded-xl flex items-start gap-2.5 text-xs text-[#FCA5A5]">
                  <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                  <span>
                    {customCreature.hasThermalAlert
                      ? 'Vincolo Termico (Vista 05): in acqua un corpo così piccolo disperde calore 25× più in fretta che in aria — rischio ipotermia elevato!'
                      : 'Limite Gravitazionale (Vista 05): oltre 15 t sulla terraferma il peso scheletrico diventa critico senza il sostegno dell’acqua.'}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#2D2820] text-xs">
              <div>
                <span className="text-[#A89F91] block">Massa</span>
                <strong className="text-white text-sm">{formatMass(customCreature.massG)}</strong>
              </div>
              <div>
                <span className="text-[#A89F91] block">Longevità</span>
                <strong className="text-[#FFCC00] text-sm">
                  {customCreature.longevityY.toFixed(1)} anni
                </strong>
              </div>
              <div>
                <span className="text-[#A89F91] block">Territorio</span>
                <strong className="text-[#38BDF8] text-sm">
                  {formatArea(customCreature.homeRangeKm2)}
                </strong>
              </div>
            </div>
          </div>

          {/* CARD B: IL GEMELLO PIÙ VICINO REALE */}
          {twin && (
            <div className="bg-[#1A1814] border-2 border-[#4ADE80]/70 p-6 rounded-2xl flex flex-col justify-between space-y-5 min-w-0">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded bg-[#4ADE80] text-[#12110E]">
                    Gemello Più Vicino Reale
                  </span>
                  <span className="text-xs font-extrabold px-2.5 py-1 rounded bg-[#12110E] border border-[#4ADE80]/50 text-[#4ADE80]">
                    {closestTwin.affinityPct}% Affinità
                  </span>
                </div>

                <div className="bg-[#12110E] border border-[#2F2A21] rounded-2xl p-5 flex flex-col items-center text-center">
                  <div className="w-24 h-24 rounded-full bg-[#4ADE80]/10 border border-[#4ADE80]/30 flex items-center justify-center mb-3">
                    <AnimalSilhouette
                      order={twin.order}
                      realm={twin.envGroup}
                      className="w-16 h-16"
                      color="#4ADE80"
                    />
                  </div>
                  <h3 className="text-xl font-extrabold text-white truncate max-w-full">
                    {twin.common}
                  </h3>
                  <p className="text-xs text-[#A89F91] italic truncate max-w-full">
                    {twin.binomial} • {twin.order}
                  </p>
                </div>

                {/* Battito Live del Gemello Reale */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-[#A89F91] font-bold uppercase mb-1.5">
                    <span>Battito Reale (PanTHERIA)</span>
                    <span className="text-[#4ADE80]">
                      {((twin.bpm * 525_600) / 1_000_000).toFixed(1)} mln battiti/anno
                    </span>
                  </div>
                  <LiveHeartECG bpm={twin.bpm} accentColor="#4ADE80" size="lg" />
                </div>

                <div className="bg-[#12110E] border border-[#26221B] p-3 rounded-xl flex items-center justify-between text-xs">
                  <span className="text-[#A89F91]">Stato IUCN nel mondo reale:</span>
                  <span
                    className="font-extrabold px-2 py-0.5 rounded text-[#12110E]"
                    style={{ backgroundColor: twinIucn.color }}
                  >
                    {twin.iucn} • {twinIucn.label.split(' ')[0]}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#2D2820] text-xs">
                <div>
                  <span className="text-[#A89F91] block">Massa Reale</span>
                  <strong className="text-white text-sm">{formatMass(twin.massG)}</strong>
                </div>
                <div>
                  <span className="text-[#A89F91] block">Longevità</span>
                  <strong className="text-[#4ADE80] text-sm">
                    {twin.longevityY.toFixed(1)} anni
                  </strong>
                </div>
                <div>
                  <span className="text-[#A89F91] block">Territorio</span>
                  <strong className="text-[#38BDF8] text-sm">
                    {formatArea(twin.homeRangeKm2)}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* TUTTI I RISULTATI DELLE INFOGRAFICHE RELATIVE ALL'ANIMALE IN FONDO   */}
      {/* ==================================================================== */}
      <div className="bg-[#161410] border border-[#332E24] p-6 md:p-8 rounded-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#26221B] pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#FFCC00]">
              Scheda Completa Multi-Vista • {customCreature.name}
            </span>
            <h3 className="text-2xl font-bold text-white mt-0.5">
              Tutti i risultati delle infografiche per la tua creatura
            </h3>
          </div>
          {twin && (
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 font-bold text-[#FFCC00]">
                <span className="w-3 h-3 rounded-full bg-[#FFCC00]" /> {customCreature.name}
              </span>
              <span className="flex items-center gap-1.5 font-bold text-[#4ADE80]">
                <span className="w-3 h-3 rounded-full bg-[#4ADE80]" /> {twin.common} (Reale)
              </span>
            </div>
          )}
        </div>

        {/* GRIGLIA 6 MINI-INFOGRAFICHE (VISTE 01 → 06) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* 01. ENERGIA & KLEIBER */}
          <div className="bg-[#1A1814] border border-[#2D2820] p-5 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#FFCC00] flex items-center gap-1.5">
                <Flame className="w-4 h-4" /> 01. Potenza di Kleiber
              </span>
              <span className="text-[11px] text-[#A89F91]">M⁰·⁷⁵</span>
            </div>
            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-2xl font-extrabold text-white">
                  {customCreature.bmrW.toFixed(1)} W
                </div>
                <div className="text-xs text-[#FFCC00]">
                  {customCreature.specificWattsKg.toFixed(2)} W/kg specifici
                </div>
              </div>
              {twin && (
                <div className="text-right text-xs text-[#A89F91]">
                  <div>Gemello: {twin.bmrW.toFixed(1)} W</div>
                  <div className="text-[#4ADE80]">{twin.specificWattsKg.toFixed(2)} W/kg</div>
                </div>
              )}
            </div>
            <p className="text-xs text-[#C2B9A7] leading-relaxed">
              {customCreature.specificWattsKg > 5
                ? 'Motore ad altissimi giri: brucia molta energia per grammo per compensare la dispersione termica.'
                : 'Motore ad alta efficienza di scala: ogni chilo di tessuto richiede pochissimi Watt.'}
            </p>
          </div>

          {/* 02. OROLOGIO CARDIACO */}
          <div className="bg-[#1A1814] border border-[#2D2820] p-5 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#FFCC00] flex items-center gap-1.5">
                <HeartPulse className="w-4 h-4" /> 02. Orologio Cardiaco
              </span>
              <span className="text-[11px] text-[#A89F91]">~1,35 mld battiti</span>
            </div>
            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-2xl font-extrabold text-white">
                  {Math.round(customCreature.bpm)} BPM
                </div>
                <div className="text-xs text-[#FFCC00]">
                  Vita legge: {customCreature.lawEstimatedYears.toFixed(1)} anni
                </div>
              </div>
              {twin && (
                <div className="text-right text-xs text-[#A89F91]">
                  <div>Gemello: {Math.round(twin.bpm)} BPM</div>
                  <div className="text-[#4ADE80]">Max: {twin.longevityY.toFixed(1)} anni</div>
                </div>
              )}
            </div>
            <div className="w-full bg-[#12110E] h-2.5 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#FFCC00] rounded-full"
                style={{
                  width: `${Math.min(100, Math.round((customCreature.longevityY / 90) * 100))}%`,
                }}
              />
            </div>
            <p className="text-xs text-[#C2B9A7]">
              Longevità massima stimata: <strong>{customCreature.longevityY.toFixed(1)} anni</strong>.
            </p>
          </div>

          {/* 03. CARBURANTE QUOTIDIANO (CON ICONE TAGLI FISSI) */}
          <div className="bg-[#1A1814] border border-[#2D2820] p-5 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#FFCC00] flex items-center gap-1.5">
                <Utensils className="w-4 h-4" /> 03. Razione Quotidiana
              </span>
              <span className="text-[11px] text-[#A89F91]">
                {((customCreature.foodKgDay * 365) / 1000).toFixed(1)} t/anno
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <div className="text-2xl font-extrabold text-white">
                {formatFoodWeight(customCreature.foodKgDay)}
                <span className="text-xs font-normal text-[#A89F91]"> / giorno</span>
              </div>
              {twin && (
                <span className="text-xs text-[#4ADE80] font-semibold">
                  Gemello: {formatFoodWeight(twin.foodKgDay)}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 bg-[#12110E] border border-[#26221B] p-2.5 rounded-xl">
              {foodTiers.map((row) => (
                <div
                  key={row.tier}
                  className="flex items-center gap-1.5 bg-[#1A1814] px-2 py-1 rounded-lg text-[11px]"
                >
                  <FoodTierIcon diet={customCreature.diet} tier={row.tier} className="w-5 h-5" />
                  <strong className="text-white">{row.count}×</strong>
                  <span className="text-[#A89F91]">{row.tier}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 04. CURVA DI POPOLAZIONE 0 → 50 ANNI */}
          <div className="bg-[#1A1814] border border-[#2D2820] p-5 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#FFCC00] flex items-center gap-1.5">
                <Baby className="w-4 h-4" /> 04. Popolazione a 50 Anni
              </span>
              <span className="text-[11px] text-[#A89F91]">Da 1 coppia</span>
            </div>
            <div className="flex items-baseline justify-between">
              <div className="text-2xl font-extrabold text-[#4ADE80]">
                {formatPopCount(customCreature.pop50)}
                <span className="text-xs font-normal text-[#A89F91]"> individui</span>
              </div>
              <span className="text-xs text-[#C2B9A7]">
                Maturità: <strong>{customCreature.maturityY.toFixed(1)}a</strong>
              </span>
            </div>
            <div className="h-[88px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={customCreature.popSeries}
                  margin={{ top: 5, right: 5, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#26221B" vertical={false} />
                  <XAxis dataKey="label" hide />
                  <YAxis hide />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#12110E',
                      borderColor: '#FFCC00',
                      borderRadius: '8px',
                      fontSize: '11px',
                    }}
                    labelFormatter={(l) => `Anno ${l}`}
                    formatter={(val) => [`${formatPopCount(val)} individui`, 'Popolazione']}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#4ADE80"
                    fill="#4ADE80"
                    fillOpacity={0.3}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 05. SPAZIO VITALE & RISERVA NECESSARIA */}
          <div className="bg-[#1A1814] border border-[#2D2820] p-5 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#FFCC00] flex items-center gap-1.5">
                <Globe className="w-4 h-4" /> 05. Spazio Vitale
              </span>
              <span className="text-[11px] text-[#A89F91]">Home Range</span>
            </div>
            <div className="flex items-baseline justify-between">
              <div className="text-2xl font-extrabold text-[#38BDF8]">
                {formatArea(customCreature.homeRangeKm2)}
              </div>
              {twin && (
                <span className="text-xs text-[#4ADE80] font-semibold">
                  Gemello: {formatArea(twin.homeRangeKm2)}
                </span>
              )}
            </div>
            <p className="text-xs text-[#C2B9A7] leading-relaxed">
              Per mantenere una popolazione minima vitale di <strong>500 esemplari</strong> serve
              un’area protetta integra di circa{' '}
              <strong className="text-white">
                {formatArea(customCreature.homeRangeKm2 * 500)}
              </strong>
              .
            </p>
          </div>

          {/* 06. VERDETTO IUCN & INDICE GIANT'S TRAP */}
          <div className="bg-[#1A1814] border border-[#2D2820] p-5 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#FFCC00] flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" /> 06. Verdetto IUCN
              </span>
              <span className="text-[11px] text-[#A89F91]">
                Raddoppio: {customCreature.doublingY.toFixed(1)}a
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="text-2xl font-extrabold" style={{ color: customIucn.color }}>
                {customCreature.riskPct}% Rischio
              </div>
              <span
                className="text-xs font-extrabold px-2.5 py-1 rounded text-[#12110E]"
                style={{ backgroundColor: customIucn.color }}
              >
                {customCreature.iucn}
              </span>
            </div>
            <p className="text-xs text-[#C2B9A7] leading-relaxed">
              {customCreature.isThreatened ? (
                <>
                  <strong className="text-[#F97316]">Intrappolata nella scala:</strong> tempi di
                  raddoppio di <strong>{customCreature.doublingY.toFixed(1)} anni</strong> e grande
                  fabbisogno spaziale la rendono vulnerabile a rapidi cambiamenti ambientali.
                </>
              ) : (
                <>
                  <strong className="text-[#4ADE80]">Profilo resiliente:</strong> il bilancio tra
                  dimensione, risorse del bioma e velocità di ricambio generazionale protegge la
                  specie dal collasso.
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
});