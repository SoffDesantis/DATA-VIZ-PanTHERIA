import React, { memo, useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import { IUCN_META, IUCN_ORDER, SIZE_CLASSES } from '../utils/biology';

const View5PcaSpace = memo(function View5PcaSpace({ species }) {
  const [groupBy, setGroupBy] = useState('size');

  const { rows, totalCount } = useMemo(() => {
    const valid = (species || []).filter((s) => s.iucn && IUCN_META[s.iucn] && s.massG > 0);

    if (groupBy === 'order') {
      const countsByOrder = {};
      valid.forEach((s) => {
        const ord = s.order || 'Mammalia';
        countsByOrder[ord] = (countsByOrder[ord] || 0) + 1;
      });
      const topOrders = Object.entries(countsByOrder)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([name]) => ({ id: name, label: name, sub: 'Ordine tassonomico' }));

      const computed = topOrders.map((grp) => {
        const items = valid.filter((s) => (s.order || 'Mammalia') === grp.id);
        const byIucn = Object.fromEntries(IUCN_ORDER.map((st) => [st, 0]));
        items.forEach((s) => {
          byIucn[s.iucn] += 1;
        });
        return { ...grp, total: items.length, byIucn };
      });
      return { rows: computed, totalCount: valid.length };
    }

    const computed = SIZE_CLASSES.map((sc) => {
      const items = valid.filter((s) => s.sizeClassId === sc.id);
      const byIucn = Object.fromEntries(IUCN_ORDER.map((st) => [st, 0]));
      items.forEach((s) => {
        byIucn[s.iucn] += 1;
      });
      return {
        id: sc.id,
        label: sc.name,
        sub: sc.range,
        total: items.length,
        byIucn,
      };
    });

    return { rows: computed, totalCount: valid.length };
  }, [species, groupBy]);

  return (
    <section id="vista5" className="scroll-mt-20 pt-14 border-t border-[#243B32] space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="bg-[#FFCC00] text-[#14120E] inline-flex items-center gap-2 px-3 py-1 text-xs font-extrabold uppercase tracking-widest">
            <Layers className="w-3.5 h-3.5" /> Vista 05 • Distribuzione IUCN (n ={' '}
            {totalCount.toLocaleString('it-IT')} specie valutate)
          </span>
          <h2 className="font-animali text-3xl md:text-4xl font-bold uppercase text-[#F7F2E7]">
            Come cambia il rischio IUCN tra taglie e ordini?
          </h2>
          <p className="text-[#CBD5CF] max-w-3xl text-base leading-relaxed">
            Confronto percentuale delle categorie IUCN (esclusi <code>DD</code>) per{' '}
            <strong className="text-white">classe di massa corporea</strong> o{' '}
            <strong className="text-white">principali ordini tassonomici</strong>.
          </p>
        </div>

        <div className="bg-[#14241E] border border-[#243B32] flex items-center gap-1.5 p-1.5 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setGroupBy('size')}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
              groupBy === 'size' ? 'bg-[#FFCC00] text-[#14120E]' : 'text-[#E5DFD3] hover:text-white'
            }`}
          >
            Classe di Massa
          </button>
          <button
            type="button"
            onClick={() => setGroupBy('order')}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
              groupBy === 'order' ? 'bg-[#FFCC00] text-[#14120E]' : 'text-[#E5DFD3] hover:text-white'
            }`}
          >
            Top 6 Ordini
          </button>
        </div>
      </div>

      <div className="bg-[#F4E9D2] text-[#14120E] p-5 md:p-7 rounded border border-[#C9B99B] space-y-5">
        <div className="flex flex-wrap items-center gap-4 text-xs font-bold border-b border-[#C9B99B] pb-3">
          {IUCN_ORDER.map((st) => (
            <span key={st} className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-xs border border-[#14120E] inline-block"
                style={{ backgroundColor: IUCN_META[st].color }}
              />
              {IUCN_META[st].short}
            </span>
          ))}
        </div>

        <div className="space-y-4">
          {rows.map((r) => {
            const denom = Math.max(1, r.total);
            return (
              <div key={r.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>
                    {r.label}{' '}
                    <span className="text-[#575045] font-semibold">({r.sub})</span>
                  </span>
                  <span className="font-mono">n = {r.total.toLocaleString('it-IT')}</span>
                </div>
                <div className="w-full h-7 flex rounded-xs overflow-hidden border border-[#14120E] bg-[#E5D7BC]">
                  {IUCN_ORDER.map((st) => {
                    const c = r.byIucn[st] || 0;
                    const pct = (c / denom) * 100;
                    if (pct <= 0) return null;
                    return (
                      <div
                        key={st}
                        style={{
                          width: `${pct}%`,
                          backgroundColor: IUCN_META[st].color,
                        }}
                        title={`${IUCN_META[st].short}: ${c} (${pct.toFixed(1)}%)`}
                        className="h-full flex items-center justify-center text-[10px] font-mono font-bold text-white"
                      >
                        {pct >= 9 ? `${pct.toFixed(0)}%` : ''}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
});

export default View5PcaSpace;