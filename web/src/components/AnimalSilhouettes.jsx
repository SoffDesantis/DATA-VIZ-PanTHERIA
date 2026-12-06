import React from 'react';

export function getSilhouetteType(order = '', env = '') {
  const o = (order || '').toLowerCase();
  const e = (env || '').toLowerCase();

  if (o.includes('cetacea') || o.includes('sirenia') || e.includes('aquatic') || e.includes('marine'))
    return 'whale';
  if (o.includes('proboscidea')) return 'elephant';
  if (o.includes('chiroptera')) return 'bat';
  if (o.includes('primate')) return 'primate';
  if (o.includes('carnivora')) return 'carnivore';
  if (o.includes('artiodactyla') || o.includes('perissodactyla')) return 'ungulate';
  if (o.includes('rodentia') || o.includes('lagomorpha') || o.includes('soricomorpha'))
    return 'rodent';
  return 'mammal';
}

export function AnimalSilhouette({ order, realm, className = 'w-12 h-12', color = '#FFCC00' }) {
  const type = getSilhouetteType(order, realm);

  const paths = {
    elephant: (
      <path d="M18 42V28c0-7 5-13 13-13h11c6 0 11 4 12 10l2 9c1 3-1 5-3 5s-3-2-3-5l-1-5h-3v13h-5V30H31v12h-5V30h-3v12h-5zm-4-18c-3 0-5 2-5 5v5c0 2 1 3 3 3s3-1 3-3v-4h2v-6h-3z" />
    ),
    whale: (
      <path d="M8 31c4-8 14-12 26-12 11 0 19 4 23 10l4-6 3 2-3 8 4 6-3 2-5-4c-5 4-13 6-23 6-12 0-21-4-26-12zm11-2a2 2 0 100 4 2 2 0 000-4z" />
    ),
    bat: (
      <path d="M32 23l-3-5-2 4c-6-4-14-4-21 1 4 2 7 6 8 10 3-2 7-2 10 0 2-2 5-2 8-2s6 0 8 2c3-2 7-2 10 0 1-4 4-8 8-10-7-5-15-5-21-1l-2-4-3 5z" />
    ),
    primate: (
      <path d="M33 13a5 5 0 110 10 5 5 0 010-10zm-7 12h14l4 10-3 2-3-6v13h-4V35h-2v9h-4V31l-3 6-3-2 4-10z" />
    ),
    carnivore: (
      <path d="M14 30l4-8h6l4-4 5 2h12l5 5 4 1-1 3-4-1-2 14h-4l-1-9H28l-2 9h-4l1-10-5 2-4-4zm32-9a1.5 1.5 0 100 3 1.5 1.5 0 000-3z" />
    ),
    ungulate: (
      <path d="M43 11l2 6 3-5 1 1-2 6 4 2v4l-4 1-2 16h-4l-1-11H27l-2 11h-4l1-13-4-2v-6l5-2h16l2-8h2z" />
    ),
    rodent: (
      <path d="M16 36c-3 0-6-2-6-5 0-2 2-3 4-3-1 2 0 4 3 4 2-6 8-10 16-10 7 0 12 3 14 8 2 1 3 2 3 4 0 2-2 3-5 3H16zm27-7a1.5 1.5 0 100 3 1.5 1.5 0 000-3z" />
    ),
    mammal: (
      <path d="M16 31l4-9h20l5-4 4 2 2 5-3 2-2 15h-4l-1-10H27l-2 10h-4l1-10-6-1z" />
    ),
  };

  return (
    <svg viewBox="0 0 64 54" fill={color} className={className} aria-hidden="true">
      {paths[type] || paths.mammal}
    </svg>
  );
}

// Icone cibo con taglio fisso e grafica distinta per ogni unità di peso (10kg, 1kg, 100g, 10g)
export function FoodTierIcon({ diet = 'Herbivore', tier = '1kg', className = 'w-8 h-8' }) {
  // 1. ERBIVORO
  if (diet === 'Herbivore') {
    if (tier === '10kg') {
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className}>
          <rect
            x="4"
            y="10"
            width="28"
            height="18"
            rx="4"
            fill="#22C55E"
            fillOpacity="0.25"
            stroke="#4ADE80"
            strokeWidth="2.2"
          />
          <path d="M12 10v18M24 10v18" stroke="#FFCC00" strokeWidth="2.4" />
          <path
            d="M8 15h20M8 23h20"
            stroke="#4ADE80"
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />
        </svg>
      );
    }
    if (tier === '1kg') {
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          stroke="#4ADE80"
          strokeWidth="2.2"
          strokeLinecap="round"
          className={className}
        >
          <path d="M18 30V7" />
          <path d="M13 30C12 21 10 14 7 9" />
          <path d="M23 30C24 21 26 14 29 9" />
          <path d="M15.5 30C14.5 22 13.5 15 12 10" />
          <path d="M20.5 30C21.5 22 22.5 15 24 10" />
          <path d="M11 21h14" stroke="#FFCC00" strokeWidth="2.6" />
        </svg>
      );
    }
    if (tier === '100g') {
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          stroke="#4ADE80"
          strokeWidth="2.2"
          strokeLinecap="round"
          className={className}
        >
          <path d="M18 29V12" />
          <path d="M15 29c-1-6-3-11-5-14" />
          <path d="M21 29c1-6 3-11 5-14" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 36 36" fill="#4ADE80" className={className}>
        <path d="M18 8c6 4 8 11 4 17-2 2-4 3-4 3s-2-1-4-3c-4-6-2-13 4-17z" />
      </svg>
    );
  }

  // 2. PESCIVORO
  if (diet === 'Piscivore') {
    if (tier === '10kg') {
      return (
        <svg viewBox="0 0 36 36" fill="#38BDF8" className={className}>
          <path d="M5 11c2-3 6-5 11-5 3 0 5 1 6 3l2-2v8l-2-2c-1 2-3 3-6 3-5 0-9-2-11-5z" />
          <path
            d="M12 20c2-3 6-5 11-5 3 0 5 1 6 3l2-2v8l-2-2c-1 2-3 3-6 3-5 0-9-2-11-5z"
            fillOpacity="0.85"
          />
          <path
            d="M4 28c2-2.5 5-4 9-4 2.5 0 4 1 5 2.5l2-2v6l-2-2c-1 1.5-2.5 2.5-5 2.5-4 0-7-1.5-9-3z"
            fillOpacity="0.7"
          />
        </svg>
      );
    }
    if (tier === '1kg') {
      return (
        <svg viewBox="0 0 36 36" fill="#38BDF8" className={className}>
          <path d="M4 18c3-5.5 10-9 17-9 4.5 0 8 2 10 5.5l3.5-4.5v16L31 21.5C29 25 25.5 27 21 27c-7 0-14-3.5-17-9zm7-1.5a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6z" />
        </svg>
      );
    }
    if (tier === '100g') {
      return (
        <svg viewBox="0 0 36 36" fill="#38BDF8" className={className}>
          <path d="M8 18c2.5-4 7.5-6.5 12.5-6.5 3.5 0 6 1.5 7.5 4l2.5-3v11l-2.5-3c-1.5 2.5-4 4-7.5 4-5 0-10-2.5-12.5-6.5z" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 36 36" fill="#38BDF8" className={className}>
        <path d="M12 18c2-2.5 5-4 8.5-4 2 0 4 1 5 2.5l2-2v7l-2-2c-1 1.5-3 2.5-5 2.5-3.5 0-6.5-1.5-8.5-4z" />
      </svg>
    );
  }

  // 3. CARNIVORO
  if (diet === 'Carnivore') {
    if (tier === '10kg') {
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className}>
          <path
            d="M7 20c0-7 6-12 13-12 5 0 9 3 10 7l3 2v4l-3 2c-1 4-5 7-10 7-7 0-13-4-13-10z"
            fill="#F97316"
          />
          <circle cx="16" cy="18" r="3" fill="#12110E" />
          <path d="M28 16h5M28 22h5" stroke="#FDBA74" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    }
    if (tier === '1kg') {
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className}>
          <path
            d="M7 19c0-5.5 4.5-10 10.5-10 4 0 7 2 8.5 5l3 4-3 4c-1.5 3-4.5 5-8.5 5C11.5 27 7 24.5 7 19z"
            fill="#F97316"
          />
          <circle cx="15" cy="18" r="2.5" fill="#FDBA74" />
        </svg>
      );
    }
    if (tier === '100g') {
      return (
        <svg viewBox="0 0 36 36" fill="#F97316" className={className}>
          <rect x="10" y="12" width="16" height="12" rx="5" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 36 36" fill="#F97316" className={className}>
        <circle cx="18" cy="18" r="5.5" />
      </svg>
    );
  }

  // 4. ONNIVORO
  if (tier === '10kg') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className}>
        <circle cx="18" cy="11" r="2.5" fill="#FFCC00" />
        <circle cx="13.5" cy="14.5" r="2.5" fill="#FFCC00" />
        <circle cx="22.5" cy="14.5" r="2.5" fill="#FFCC00" />
        <circle cx="10.5" cy="18" r="2.5" fill="#FFCC00" />
        <circle cx="18" cy="18" r="2.5" fill="#FFCC00" />
        <circle cx="25.5" cy="18" r="2.5" fill="#FFCC00" />
        <path
          d="M5 19h26l-3 10H8L5 19z"
          fill="#D97706"
          stroke="#FFCC00"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (tier === '1kg') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className}>
        <circle cx="13" cy="17" r="2.4" fill="#FFCC00" />
        <circle cx="18" cy="16" r="2.4" fill="#FFCC00" />
        <circle cx="23" cy="17" r="2.4" fill="#FFCC00" />
        <path
          d="M7 19h22l-2.5 9h-17L7 19z"
          fill="#B45309"
          stroke="#FFCC00"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (tier === '100g') {
    return (
      <svg viewBox="0 0 36 36" fill="#FFCC00" className={className}>
        <circle cx="18" cy="13" r="3.2" />
        <circle cx="13" cy="22" r="3.2" />
        <circle cx="23" cy="22" r="3.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" fill="#FFCC00" className={className}>
      <circle cx="18" cy="18" r="4.5" />
    </svg>
  );
}

// Cuore anatomico stilizzato inciso + Alone rosso pulsante + Tracciato ECG
export function LiveHeartECG({ bpm = 70, accentColor = '#FFCC00', size = 'md' }) {
  const safeBpm = Math.max(10, Math.min(900, Number(bpm) || 70));
  const beatDuration = Math.max(0.11, 60 / safeBpm).toFixed(3);
  const ecgSpeed = Math.max(0.55, Math.min(4.2, 130 / safeBpm)).toFixed(2);
  const isLarge = size === 'lg';

  return (
    <div className="flex items-center gap-4 bg-[#16130F] border-[1.5px] border-[#14120E] rounded-xl p-4 shadow-inner">
      {/* Camera del cuore anatomico con alone rosso pulsante ad ogni battito */}
      <div
        className={`relative flex items-center justify-center rounded-full bg-[#211B16] border border-[#3E3228] shrink-0 overflow-visible ${
          isLarge ? 'w-17 h-17' : 'w-13 h-13'
        }`}
      >
        {/* Alone rosso radiale sincronizzato al battito */}
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(239,68,68,0.85) 0%, rgba(220,38,38,0.45) 48%, rgba(185,28,28,0) 76%)',
            boxShadow: '0 0 22px rgba(239, 68, 68, 0.75)',
            animation: `natgeoRedHalo ${beatDuration}s infinite ease-out`,
          }}
        />

        {/* Cuore anatomico stilizzato (arco aortico, vasi, ventricoli e solco coronarico) */}
        <svg
          viewBox="0 0 64 64"
          className={`relative z-10 will-change-transform ${isLarge ? 'w-11 h-11' : 'w-8 h-8'}`}
          style={{
            animation: `natgeoBeat ${beatDuration}s infinite ease-in-out`,
            filter: 'drop-shadow(0 0 6px rgba(239, 68, 68, 0.65))',
          }}
          aria-hidden="true"
        >
          {/* Vena cava superiore */}
          <path
            d="M21 12v11h6V12c0-1.5-1.3-2.5-3-2.5s-3 1-3 2.5z"
            fill={accentColor}
            fillOpacity="0.82"
            stroke="#14120E"
            strokeWidth="1.6"
          />
          {/* Arco aortico e tronchi sopraortici */}
          <path
            d="M29 22V14c0-5 4-8 9-8 4.5 0 8 3 8 7.5V19h-5v-4.5c0-1.8-1.3-3-3-3s-3 1.2-3 3V22h-6z"
            fill={accentColor}
            stroke="#14120E"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M34 6V3M39 6V3M43 7.5l2-2.5"
            stroke={accentColor}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Tronco polmonare */}
          <path
            d="M36 23l8-5 3 4.5-7 5.5z"
            fill={accentColor}
            fillOpacity="0.88"
            stroke="#14120E"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Corpo miocardico (atri e ventricoli asimmetrici con apice inclinato) */}
          <path
            d="M20 22c-5 2-8 7.5-7.5 14 .6 7.5 6.5 14.5 16.5 19.5 3.5 1.8 6.5 2 8.5-.5 4.5-5.5 10.5-13 10.5-21 0-6.5-3.8-11-9.5-12-4-.7-7.5.5-10.5 1.5-2.8-1-5.2-2.2-8-1.5z"
            fill={accentColor}
            stroke="#14120E"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Incisione anatomica: solco interventricolare e vasi coronarici */}
          <path
            d="M30 25c1 6 0 13-3 21M30 33c4 1 7.5 3.5 10 7M28 38c-3.5 1-6.5 3-8.5 5.5"
            fill="none"
            stroke="#7F1D1D"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Lettura BPM + Tracciato ECG */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between mb-1">
          <span className="text-[11px] uppercase tracking-wider text-[#B8AD9E] font-semibold">
            Frequenza Cardiaca
          </span>
          <span
            className={`${isLarge ? 'text-2xl' : 'text-lg'} font-extrabold font-mono`}
            style={{ color: accentColor }}
          >
            {Math.round(safeBpm)} <span className="text-xs font-normal text-[#B8AD9E]">BPM</span>
          </span>
        </div>

        <svg viewBox="0 0 240 36" className="w-full h-8 overflow-hidden">
          <line x1="0" y1="20" x2="240" y2="20" stroke="#2D261E" strokeWidth="1" />
          <path
            d="M0,20 L35,20 L42,15 L48,20 L54,20 L58,5 L63,33 L68,12 L73,20 L85,20 L93,14 L101,20 L155,20 L162,15 L168,20 L174,20 L178,5 L183,33 L188,12 L193,20 L205,20 L213,14 L221,20 L240,20"
            fill="none"
            stroke={accentColor}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="120 120"
            style={{ animation: `natgeoEcg ${ecgSpeed}s linear infinite` }}
          />
        </svg>
      </div>
    </div>
  );
}