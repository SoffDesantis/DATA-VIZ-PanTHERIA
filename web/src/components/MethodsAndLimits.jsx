import React from 'react';

// Data source, data cleaning steps (done in Python, prepare_data.py) and limits.
// Numbers come from public/data/cleaning_audit.json, written by prepare_data.py.
const CLEANING_STEPS = [
  { label: 'Rows in COMBINE (reported traits)', n: '6,263' },
  { label: 'Duplicates removed (one row per species, the most complete one is kept)', n: '6,234' },
  { label: 'Species with a valid adult body mass (> 0 g)', n: '6,004' },
  { label: 'Matched with the IUCN Red List, without Data Deficient (659), extinct (81) and unmatched species (500)', n: '4,764' },
];

const LIMITS = [
  {
    title: 'Missing values',
    text: 'Not every species has every trait. Each chart uses all species with the traits it needs (4,764 for Chapter 01, about 2,100–2,400 for lifespan and pregnancy). The model in Chapter 07 needs all 8 traits, so it uses only 1,665 species, mostly the better-studied ones.',
  },
  {
    title: 'Data Deficient species are left out',
    text: 'The 659 species that IUCN cannot assess are excluded. They are mostly small, night-active and little-studied mammals, so the real risk of small species may be underestimated.',
  },
  {
    title: 'Correlation, not cause',
    text: 'Our charts show which traits go together with risk. The direct causes (hunting, habitat loss, invasive species) are not in the dataset.',
  },
  {
    title: 'Related species are similar',
    text: 'Close relatives share many traits, so species are not fully independent. Trend lines and confidence intervals are therefore a bit optimistic. The model was tested on whole families it had not seen (GroupKFold by family) to reduce this problem.',
  },
  {
    title: 'Traits overlap',
    text: 'Body mass, lifespan and pregnancy length grow together. In the simulator, read the bars of these three traits together and not one by one.',
  },
  {
    title: 'Two definitions of "at risk"',
    text: 'The charts highlight only Endangered (EN) and Critically Endangered (CR) species. The model in Chapters 07–08 follows the official IUCN definition of "threatened" (VU + EN + CR). Its result is an estimate for an imaginary animal, not a prediction.',
  },
];

export default function MethodsAndLimits() {
  return (
    <section id="metodi" className="scroll-mt-24 pt-14 border-t border-[#ffcc00]/25 space-y-6">
      <div className="space-y-3">
        <span className="natgeo-badge inline-block px-3 py-1 text-[11px] uppercase tracking-widest">
          Data, cleaning and limits
        </span>
        <h2 className="font-animali text-2xl md:text-4xl font-extrabold uppercase text-[#f6efe0] tracking-wide">
          Where the data comes from
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="antique-postit p-5 space-y-2">
          <div className="font-animali font-extrabold uppercase tracking-wider text-[#574c3c]">
            Sources
          </div>
          <p className="text-[#16130e] leading-relaxed">
            <strong>Traits:</strong> COMBINE, a COalesced Mammal dataBase of INtrinsic and
            Extrinsic traits. Soria, C. D., Pacifici, M., Di Marco, M., Stephen, S. M. &amp;
            Rondinini, C. (2021). <em>Ecology</em>, 102(6), e03344.{' '}
            <a
              className="underline font-bold"
              href="https://doi.org/10.1002/ecy.3344"
              target="_blank"
              rel="noreferrer"
            >
              doi.org/10.1002/ecy.3344
            </a>
          </p>
          <p className="text-[#16130e] leading-relaxed">
            <strong>Extinction risk:</strong> IUCN Red List of Threatened Species, mammal
            assessments (file <em>assessments.csv</em>).{' '}
            <a
              className="underline font-bold"
              href="https://www.iucnredlist.org"
              target="_blank"
              rel="noreferrer"
            >
              iucnredlist.org
            </a>
          </p>
        </div>

        <div className="antique-postit p-5 space-y-2">
          <div className="font-animali font-extrabold uppercase tracking-wider text-[#574c3c]">
            Data cleaning in Python (prepare_data.py)
          </div>
          <ol className="space-y-1.5 text-[#16130e]">
            {CLEANING_STEPS.map((s, i) => (
              <li key={s.label} className="flex justify-between gap-3">
                <span>
                  {i + 1}. {s.label}
                </span>
                <strong className="shrink-0">{s.n}</strong>
              </li>
            ))}
          </ol>
          <p className="text-[#2b251d] leading-relaxed pt-1">
            Other steps: values ≤ 0 set to missing; lifespan converted from days to years; codes
            translated into labels (diet, where it feeds, activity time); number of habitats grouped
            into 1, 2 and 3+; species put into 5 size classes. Percentages always come with a 95%
            Wilson confidence interval.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
        {LIMITS.map((l) => (
          <div key={l.title} className="antique-postit p-4 space-y-1.5">
            <h3 className="font-animali font-extrabold uppercase tracking-wider text-[#14120e] text-sm">
              {l.title}
            </h3>
            <p className="text-[#2b251d] leading-relaxed">{l.text}</p>
          </div>
        ))}
      </div>

      <p className="text-xs text-[#dfd6c3] pt-2">
        Data Visualisation · LUISS · Final project 2026. Charts built with React (SVG and Canvas)
        and Python (Plotly, Chapter 03).
      </p>
    </section>
  );
}
