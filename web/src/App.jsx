import React, { useEffect, useState } from 'react';
import { normalizeCombineRow } from './utils/biology';
import View1Waffle from './components/View1Waffle';
import View2BiologyTime from './components/View2BiologyTime';
import View3Reproduction from './components/View3Reproduction';
import View4EcologyMosaic from './components/View4EcologyMosaic';
import View5EcologicalClock from './components/View5EcologicalClock';
import View5bTraitsRecap from './components/View5bTraitsRecap';
import View6Simulator from './components/View6Simulator';
import View7Placement from './components/View7Placement';
import MethodsAndLimits from './components/MethodsAndLimits';
import Conclusion from './components/Conclusion';

const NAV_ITEMS = [
  { id: 'vista1', label: '01 · The problem' },
  { id: 'vista2', label: '02 · Size' },
  { id: 'vista3', label: '03 · Babies' },
  { id: 'vista4', label: '04 · Where' },
  { id: 'vista5', label: '05 · How' },
  { id: 'vista5b', label: '06 · Big picture' },
  { id: 'vista6', label: '07 · Your animal' },
  { id: 'vista7', label: '08 · Placement' },
  { id: 'conclusion', label: 'Takeaways' },
  { id: 'metodi', label: 'Data & limits' },
];

const DEFAULT_USER_ANIMAL = {
  body_mass_g: 25000,
  longevity_years: 20,
  gestation_days: 180,
  litter_size: 2.0,
  foraging_stratum: 'Ground',
  habitat_bin: '2',
  trophic_level: 'Omnivore',
  activity_cycle: 'Diurnal',
};

export default function App() {
  const [species, setSpecies] = useState([]);
  const [modelData, setModelData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeNav, setActiveNav] = useState('vista1');

  const [brush, setBrush] = useState({
    iucnCategory: null,
    sizeClass: null,
    order: null,
  });

  const [userAnimal, setUserAnimal] = useState(DEFAULT_USER_ANIMAL);

  useEffect(() => {
    Promise.all([
      fetch(`${import.meta.env.BASE_URL}data/mammals_clean.json`).then((r) => r.json()),
      fetch(`${import.meta.env.BASE_URL}data/model_pca.json`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(([rawRows, modelJson]) => {
        const cleaned = (rawRows || []).map(normalizeCombineRow).filter(Boolean);
        setSpecies(cleaned);
        setModelData(modelJson);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error while loading the dataset:', err);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (loading) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveNav(entry.target.id);
        });
      },
      { rootMargin: '-22% 0px -60% 0px' }
    );
    NAV_ITEMS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [loading]);

  const toggleBrush = (key, value) => {
    setBrush((prev) => ({
      ...prev,
      [key]: prev[key] === value ? null : value,
    }));
  };

  const clearBrush = () =>
    setBrush({ iucnCategory: null, sizeClass: null, order: null });

  const hasActiveBrush = Boolean(
    brush.iucnCategory || brush.sizeClass || brush.order
  );

  if (loading) {
    return (
      <div className="natgeo-atlas min-h-screen flex flex-col items-center justify-center gap-4 text-[#f6efe0]">
        <div className="w-11 h-16 border-4 border-[#ffcc00] bg-[#14120e] animate-pulse" />
        <p className="font-animali text-xs uppercase tracking-widest text-[#ffcc00]">
          Loading the COMBINE × IUCN Red List atlas...
        </p>
      </div>
    );
  }

  return (
    <div className="natgeo-atlas min-h-screen text-[#f6efe0] selection:bg-[#ffcc00] selection:text-[#14120e]">
      {/* Sticky navigation bar */}
      <header className="sticky top-0 z-40 bg-[#0d1914]/95 backdrop-blur border-b-2 border-[#14120e] shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 shrink-0 group">
            <span className="w-3.5 h-5 border-[2.5px] border-[#ffcc00] inline-block shadow-[2px_2px_0px_#14120e]" />
            <span className="font-animali text-sm font-extrabold tracking-widest text-[#f6efe0] group-hover:text-[#ffcc00] transition-colors">
              ANIMALI
            </span>
          </a>

          <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.id);
                    document
                      .getElementById(item.id)
                      ?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap cursor-pointer transition-all ${
                    isActive
                      ? 'natgeo-badge'
                      : 'text-[#dfd6c3] hover:text-[#ffcc00] border border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Global filter bar (shared by all views) */}
        {hasActiveBrush && (
          <div className="bg-[#efe2c6] text-[#14120e] border-t-2 border-[#14120e] px-4 py-1.5 text-xs">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-animali font-extrabold uppercase tracking-wider text-[10px] px-2 py-0.5 bg-[#ffcc00] border border-[#14120e]">
                  Active filter
                </span>
                {brush.iucnCategory && (
                  <span className="px-2 py-0.5 bg-[#fbf4e4] border border-[#14120e] font-bold">
                    IUCN: {brush.iucnCategory}
                  </span>
                )}
                {brush.sizeClass && (
                  <span className="px-2 py-0.5 bg-[#fbf4e4] border border-[#14120e] font-bold">
                    Size: {brush.sizeClass}
                  </span>
                )}
                {brush.order && (
                  <span className="px-2 py-0.5 bg-[#fbf4e4] border border-[#14120e] font-bold">
                    Order: {brush.order}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={clearBrush}
                className="font-animali px-2.5 py-0.5 bg-[#14120e] text-[#ffcc00] font-bold cursor-pointer hover:opacity-90"
              >
                Clear filters ×
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Cover */}
      <main id="top" className="max-w-7xl mx-auto px-4 sm:px-6 pb-24">
        <div className="pt-10 pb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="flex items-start gap-5 max-w-3xl">
            <div
              aria-hidden="true"
              className="hidden sm:block w-14 h-20 shrink-0 border-[5px] border-[#ffcc00] bg-[#0c1612] shadow-[5px_5px_0px_#14120e] mt-1"
            />
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="natgeo-badge px-2.5 py-0.5 text-[10px] uppercase tracking-widest">
                  A data story · COMBINE × IUCN Red List
                </span>
                <span className="italic text-sm text-[#e5dec9]">
                  {species.length.toLocaleString('en-US')} mammal species
                </span>
              </div>

              <h1 className="font-animali text-4xl sm:text-5xl md:text-6xl font-black uppercase text-[#f6efe0] leading-[1.08]">
                The mammal <span className="text-[#ffcc00]">survival guide</span>
              </h1>

              <p className="text-lg sm:text-xl text-[#e7decb] leading-relaxed">
                Elephants, rhinos and whales make the headlines, but is being big really what
                puts a mammal at risk? We follow 4,764 species to ask one question: does extinction
                risk depend more on{' '}
                <strong className="text-[#ffcc00] font-bold">how an animal is built</strong> or on{' '}
                <strong className="text-[#ffcc00] font-bold">how it lives</strong>?
              </p>
            </div>
          </div>

          <div className="antique-postit p-4 pb-5 max-w-sm shrink-0 space-y-2 text-xs">
            <div className="flex items-center justify-between border-b border-[#241e16]/25 pb-1.5">
              <span className="font-animali font-extrabold uppercase tracking-wider text-[11px]">
                The route
              </span>
              <span className="px-1.5 py-0.5 bg-[#ffcc00] border border-[#14120e] font-bold text-[10px]">
                8 chapters
              </span>
            </div>
            <p className="text-[#231f1a] leading-relaxed">
              First we see how big the problem is. Then we test{' '}
              <strong>4 body traits</strong> (size, lifespan, pregnancy length, babies per
              birth) and <strong>4 lifestyle traits</strong> (where it lives, number of
              habitats, diet, time of activity). At the end you build your own animal and see
              where it would land.
            </p>
          </div>
        </div>

        <View1Waffle
          species={species}
          brush={brush}
          onToggleIucn={(cat) => toggleBrush('iucnCategory', cat)}
        />

        <View2BiologyTime
          species={species}
          brush={brush}
          onToggleOrder={(ord) => toggleBrush('order', ord)}
          onToggleSizeClass={(sc) => toggleBrush('sizeClass', sc)}
        />

        <View3Reproduction
          brush={brush}
          onSelectSizeClass={(sc) => toggleBrush('sizeClass', sc)}
        />

        <View4EcologyMosaic species={species} brush={brush} />

        <View5EcologicalClock species={species} brush={brush} />

        <View5bTraitsRecap species={species} brush={brush} />

        <View6Simulator
          userAnimal={userAnimal}
          setUserAnimal={setUserAnimal}
          modelData={modelData}
        />

        <View7Placement
          species={species}
          userAnimal={userAnimal}
          modelData={modelData}
          brush={brush}
          onToggleIucn={(cat) => toggleBrush('iucnCategory', cat)}
        />

        <Conclusion />

        <MethodsAndLimits species={species} modelData={modelData} />
      </main>
    </div>
  );
}