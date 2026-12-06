import React from 'react';

export default function ViewFrame({
  id,
  stepLabel,
  title,
  question,
  howToRead,
  whatYouNotice,
  tryIt,
  children,
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 pt-14 border-t border-[#ffcc00]/25 space-y-6"
    >
      <div className="space-y-2.5">
        <span className="natgeo-badge inline-block px-3 py-1 text-[11px] uppercase tracking-widest">
          {stepLabel}
        </span>
        <h2 className="font-animali text-2xl md:text-4xl font-extrabold uppercase text-[#f6efe0] tracking-wide">
          {title}
        </h2>
      </div>

      {/* Schema fisso a 4 post-it in carta pergamena invecchiata */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
        <div className="antique-postit p-4 space-y-1.5">
          <div className="font-animali font-extrabold uppercase tracking-wider text-[#574c3c]">
            1. Domanda
          </div>
          <p className="text-[#16130e] leading-relaxed font-semibold">{question}</p>
        </div>

        <div className="antique-postit p-4 space-y-1.5">
          <div className="font-animali font-extrabold uppercase tracking-wider text-[#574c3c]">
            2. Come si legge
          </div>
          <p className="text-[#2b251d] leading-relaxed">{howToRead}</p>
        </div>

        <div className="antique-postit p-4 space-y-1.5">
          <div className="font-animali font-extrabold uppercase tracking-wider text-[#991b1b]">
            3. Cosa noti
          </div>
          <p className="text-[#16130e] leading-relaxed font-semibold">{whatYouNotice}</p>
        </div>

        <div className="antique-postit p-4 space-y-1.5">
          <div className="font-animali font-extrabold uppercase tracking-wider text-[#155e38]">
            4. Provalo tu
          </div>
          <p className="text-[#2b251d] leading-relaxed">{tryIt}</p>
        </div>
      </div>

      <div>{children}</div>
    </section>
  );
}