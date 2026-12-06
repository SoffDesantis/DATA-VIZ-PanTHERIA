import React, { memo, useEffect, useRef } from 'react';

export const SpeciesSelectOptions = memo(function SpeciesSelectOptions({ species }) {
  return (
    <>
      {species.map((s) => (
        <option key={s.id} value={s.binomial}>
          {s.displayName}
        </option>
      ))}
    </>
  );
});

export function StoryStepCard({ active, onEnter, stepTag, title, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) onEnter();
      },
      { rootMargin: '-35% 0px -45% 0px', threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [onEnter]);

  return (
    <div
      ref={ref}
      onClick={onEnter}
      className={`p-5 rounded-2xl border transition-colors duration-200 cursor-pointer ${
        active
          ? 'bg-[#1F1B15] border-[#FFCC00] shadow-lg shadow-[#FFCC00]/10'
          : 'bg-[#161410]/85 border-[#2B261E] opacity-65 hover:opacity-90'
      }`}
    >
      <span className="text-[11px] font-bold uppercase tracking-widest text-[#FFCC00]">
        {stepTag}
      </span>
      <h3 className="text-lg font-bold text-white mt-1 mb-1.5">{title}</h3>
      <div className="text-sm text-[#C2B9A7] leading-relaxed">{children}</div>
    </div>
  );
}