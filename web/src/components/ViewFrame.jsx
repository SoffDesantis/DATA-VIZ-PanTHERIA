import React, { useState } from 'react';

/*
  Shared frame for every chapter of the story.
  Order on screen (guided exploration):
    1. Chapter badge + title
    2. The question of the chapter
    3. Two notes: "How to read it" and "Try it"
    4. The chart (children)
    5. A big button that reveals the insight only after the reader has explored
*/
export default function ViewFrame({
  id,
  stepLabel,
  title,
  question,
  howToRead,
  whatYouNotice,
  takeaway,
  tryIt,
  children,
}) {
  const [showInsight, setShowInsight] = useState(false);

  return (
    <section
      id={id}
      className="scroll-mt-24 pt-14 border-t border-[#ffcc00]/25 space-y-6"
    >
      <div className="space-y-3">
        <span className="natgeo-badge inline-block px-3 py-1 text-[11px] uppercase tracking-widest">
          {stepLabel}
        </span>
        <h2 className="font-animali text-2xl md:text-4xl font-extrabold uppercase text-[#f6efe0] tracking-wide">
          {title}
        </h2>
        <p className="text-lg md:text-xl italic text-[#ffcc00] max-w-4xl leading-relaxed">
          {question}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
        <div className="antique-postit p-4 space-y-1.5">
          <div className="font-animali font-extrabold uppercase tracking-wider text-[#574c3c]">
            How to read it
          </div>
          <p className="text-[#2b251d] leading-relaxed">{howToRead}</p>
        </div>

        <div className="antique-postit p-4 space-y-1.5">
          <div className="font-animali font-extrabold uppercase tracking-wider text-[#574c3c]">
            Try it
          </div>
          <p className="text-[#2b251d] leading-relaxed">{tryIt}</p>
        </div>
      </div>

      <div>{children}</div>

      <div className="space-y-3">
        <button
          type="button"
          aria-expanded={showInsight}
          onClick={() => setShowInsight((v) => !v)}
          className="insight-button w-full font-animali text-base md:text-lg font-black uppercase tracking-widest px-6 py-4 cursor-pointer"
        >
          {showInsight ? 'Hide the insight ▲' : 'Click to discover the insight ▼'}
        </button>

        {showInsight && (
          <div className="antique-postit p-5 md:p-6 space-y-2 border-l-[6px]">
            <div className="font-animali text-xs font-extrabold uppercase tracking-wider text-[#992B25]">
              The insight
            </div>
            <p className="text-[#16130e] text-sm md:text-base leading-relaxed font-semibold">
              {whatYouNotice}
            </p>
            {takeaway && (
              <p className="text-[#2b251d] text-sm leading-relaxed">
                <strong>Why it matters: </strong>
                {takeaway}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
