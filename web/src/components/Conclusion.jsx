import React from 'react';

// Final chapter: the answer to the central question, in three takeaways.
// Numbers come from mammals_clean.json (EN + CR share) and model_pca.json (AUC).
const TAKEAWAYS = [
  {
    n: '01',
    title: 'Size is a warning sign, not the cause',
    text: 'Endangered species are three times more common among 1–10 kg mammals (28%) than among mammals under 100 g (9%). But above 1 kg the curve stops rising: being even bigger adds little extra risk.',
  },
  {
    n: '02',
    title: 'A slow life is the real trap',
    text: 'Species with long pregnancies and 1–2 babies per birth are endangered three times more often (28% vs 9%). They cannot replace the animals they lose fast enough.',
  },
  {
    n: '03',
    title: 'Specialists pay the highest price',
    text: 'Living in only one habitat almost triples the risk (22% vs 8% for generalists). Tree-dwellers and day-active plant eaters are the most exposed lifestyles.',
  },
];

export default function Conclusion() {
  return (
    <section id="conclusion" className="scroll-mt-24 pt-14 border-t border-[#ffcc00]/25 space-y-6">
      <div className="space-y-3">
        <span className="natgeo-badge inline-block px-3 py-1 text-[11px] uppercase tracking-widest">
          Conclusion · What we learned
        </span>
        <h2 className="font-animali text-2xl md:text-4xl font-extrabold uppercase text-[#f6efe0] tracking-wide">
          Born slow, living fragile
        </h2>
        <p className="text-lg md:text-xl italic text-[#ffcc00] max-w-4xl leading-relaxed">
          Is it how a mammal is built, or how it lives? The answer is: both, and they add up.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {TAKEAWAYS.map((t) => (
          <div key={t.n} className="antique-postit p-5 space-y-2">
            <div className="font-animali text-2xl font-black text-[#992B25]">{t.n}</div>
            <div className="font-animali text-sm font-extrabold uppercase tracking-wide text-[#14120e]">
              {t.title}
            </div>
            <p className="text-[#2b251d] text-sm leading-relaxed">{t.text}</p>
          </div>
        ))}
      </div>

      <div className="antique-postit p-5 md:p-6 space-y-2">
        <div className="font-animali text-xs font-extrabold uppercase tracking-wider text-[#574c3c]">
          The answer in one number
        </div>
        <p className="text-[#16130e] text-sm md:text-base leading-relaxed">
          We trained a simple model to tell threatened species (VU, EN, CR) from the others,
          testing it on families it had never seen. Body traits alone get it right more often
          (AUC 0.73) than lifestyle traits alone (AUC 0.67), but the best result comes from
          using <strong>both</strong> (AUC 0.77). Biology sets the speed at which a species can
          recover; ecology decides how much it is exposed. Protecting mammals means watching
          both: the slow breeders, and the places they cannot leave.
        </p>
      </div>
    </section>
  );
}
