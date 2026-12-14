import React, { useCallback, useEffect, useRef } from 'react';
import ViewFrame from './ViewFrame';

export default function View3Reproduction({ brush, onSelectSizeClass }) {
  const frameRef = useRef(null);

  const sendFilters = useCallback(() => {
    frameRef.current?.contentWindow?.postMessage(
      { type: 'view3-filters', filters: brush },
      window.location.origin
    );
  }, [brush]);

  useEffect(() => {
    sendFilters();
  }, [sendFilters]);

  useEffect(() => {
    const handleMessage = (event) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== frameRef.current?.contentWindow ||
        event.data?.type !== 'view3-size-class'
      ) {
        return;
      }
      onSelectSizeClass?.(event.data.sizeClass);
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onSelectSizeClass]);

  return (
    <ViewFrame
      id="vista3"
      stepLabel="Chapter 03 · Body: babies · made in Python"
      title="The cost of having few, late babies"
      question="If a species has long pregnancies and only one or two babies at a time, can it recover from losses?"
      howToRead="Each dot is a species: pregnancy length goes left to right, babies per birth goes bottom to top (both on a log scale). The curves on the top and on the right show where grey species and endangered species are concentrated. Bottom right is the slow corner: pregnancy of at least 100 days and at most 2 babies."
      whatYouNotice="Slow breeders are about three times more at risk. In the slow corner (pregnancy ≥ 100 days, ≤ 2 babies) 28.0% of species are endangered (n = 821), against 8.8% for all the others (n = 1,294). The red and orange dots and their density curves crowd into that corner. The gap stays inside every size class above 100 g (for example 42.9% vs 11.5% for animals of 1 – 10 kg), so it is not only a size effect."
      takeaway="A species that makes few babies, slowly, needs many years to replace the animals it loses. This is the first strong clue: a slow life matters more than size alone."
      tryIt="Switch on the slow corner with the button on the right, then click a size class (for example 1 – 10 kg) and read the numbers under the chart. Hover on a dot to see the species."
    >
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900 p-2">
        <iframe
          ref={frameRef}
          title="Chapter 03: pregnancy length and babies per birth"
          src={`${import.meta.env.BASE_URL}vista_03_reproduction.html`}
          onLoad={sendFilters}
          loading="lazy"
          className="block w-full border-0"
          style={{ height: '790px' }}
        />
      </div>
    </ViewFrame>
  );
}
