// Token centralizzati per tutte le viste dell'Atlante COMBINE × IUCN
// Regola cromatica:
// - Scale di grigio neutro puro (R = G = B, nessuna componente blu)
// - Arancio (#EA580C) riservato ESCLUSIVAMENTE alle specie Endangered (EN)
// - Rosso (#B91C1C) riservato ESCLUSIVAMENTE alle specie Critically Endangered (CR)
// - Giallo (#FFCC00) riservato all'animale dell'utente e ai filtri/controlli attivi

export const COLOR_TOKENS = {
  // Categorie IUCN
  iucn: {
    'Least Concern': '#9E9E9E',        // Grigio medio neutro
    'Near Threatened': '#6B6B6B',      // Grigio scuro neutro
    Vulnerable: '#383838',             // Antracite neutro (ben distinto da NT e non rosso/arancio)
    Endangered: '#EA580C',             // Arancio — SOLO EN
    'Critically Endangered': '#B91C1C', // Rosso — SOLO CR
  },

  // Gruppi binari per scatter, densità e curve (Viste 2, 3, 7)
  nonThreatened: '#7A7A7A',            // Grigio neutro (LC + NT)
  nonThreatenedLight: '#BDBDBD',       // Grigio chiaro per bande/sfondi
  threatened: '#B91C1C',               // Rosso per target binario minacciate
  endangered: '#EA580C',               // Arancio (EN)
  criticallyEndangered: '#B91C1C',     // Rosso (CR)

  // Scala continua per % minacciate (Mosaico Vista 4, Orologio Vista 5)
  continuousGrey: {
    low: '#D4D4D4',
    mid: '#737373',
    high: '#262626',
  },

  // Evidenziazione animale utente e controlli attivi
  userAnimal: '#FFCC00',
  ink: '#171717',
  inkMuted: '#404040',
  paper: '#FAF7F0',
  paperCard: '#F3EDE0',
  border: '#262626',
  borderSubtle: '#C4B9A3',
};