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
      stepLabel="Vista 03 · Biologia B"
      title="Il costo di riprodursi"
      question="I mammiferi con gestazione lunga e pochi cuccioli per parto hanno una quota più alta in pericolo (EN o CR)?"
      howToRead="Scatter su scala logaritmica di durata della gestazione (asse X, in giorni) × cuccioli per parto (asse Y), con distribuzioni marginali normalizzate per gruppo in alto e a destra; puoi attivare su richiesta il riquadro ≥ 100 gg e ≤ 2 cuccioli."
      whatYouNotice="Seleziona una classe di massa per confrontare la quota in pericolo dentro e fuori dalla soglia riproduttiva."
      tryIt="Filtra una classe di massa, attiva il riquadro ≥100 gg & ≤2 cuccioli oppure passa il cursore sui punti per i dati della specie."
    >
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900 p-2">
        <iframe
          ref={frameRef}
          title="Vista 03: durata della gestazione e cuccioli per parto"
          src="/vista_03_reproduction.html"
          onLoad={sendFilters}
          loading="lazy"
          className="block w-full border-0"
          style={{ height: '790px' }}
        />
      </div>
    </ViewFrame>
  );
}
