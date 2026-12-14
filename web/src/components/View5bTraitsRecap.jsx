import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import ViewFrame from './ViewFrame';
import {
  IUCN_META,
  PALETTE,
  formatMass,
  wilsonCI,
} from '../utils/biology';

const BIO_COLUMNS = [
  {
    id: 'mass',
    label: 'Body mass',
    unit: 'log₁₀ scale',
    min: Math.log10(2),
    max: Math.log10(150_000_000),
    getVal: (s) => s.logMass,
    formatVal: (s) => formatMass(s.massG),
    formatFromLog: (lv) => formatMass(Math.pow(10, lv)),
    ticks: [
      { v: 1, label: '10 g' },
      { v: 3, label: '1 kg' },
      { v: 5, label: '100 kg' },
      { v: 7, label: '10 t' },
    ],
  },
  {
    id: 'longevity',
    label: 'Max lifespan',
    unit: 'years (log₁₀)',
    min: Math.log10(0.8),
    max: Math.log10(130),
    getVal: (s) => s.logLongevity,
    formatVal: (s) => (s.longevityY != null ? `${s.longevityY.toFixed(1)} y` : 'n/a'),
    formatFromLog: (lv) => `${Math.pow(10, lv).toFixed(1)} y`,
    ticks: [
      { v: 0, label: '1 y' },
      { v: Math.log10(5), label: '5 y' },
      { v: Math.log10(20), label: '20 y' },
      { v: Math.log10(80), label: '80 y' },
    ],
  },
  {
    id: 'gestation',
    label: 'Pregnancy',
    unit: 'days (log₁₀)',
    min: Math.log10(12),
    max: Math.log10(660),
    getVal: (s) => s.logGestation,
    formatVal: (s) => (s.gestationD != null ? `${Math.round(s.gestationD)} d` : 'n/a'),
    formatFromLog: (lv) => `${Math.round(Math.pow(10, lv))} d`,
    ticks: [
      { v: Math.log10(20), label: '20 d' },
      { v: Math.log10(60), label: '60 d' },
      { v: Math.log10(180), label: '180 d' },
      { v: Math.log10(500), label: '500 d' },
    ],
  },
  {
    id: 'litter',
    label: 'Babies / birth',
    unit: 'count (log₁₀)',
    min: Math.log10(0.9),
    max: Math.log10(16),
    getVal: (s) => s.logLitter,
    formatVal: (s) => (s.litterN != null ? `${s.litterN.toFixed(1)}` : 'n/a'),
    formatFromLog: (lv) => `${Math.pow(10, lv).toFixed(1)}`,
    ticks: [
      { v: 0, label: '1' },
      { v: Math.log10(2), label: '2' },
      { v: Math.log10(5), label: '5' },
      { v: 1, label: '10' },
    ],
  },
];

const ECO_CAT_AXES = [
  {
    id: 'stratum',
    label: 'Where it feeds',
    sub: 'foraging stratum',
    getVal: (s) => s.foragingStratum,
    categories: [
      { key: 'Arboreal', label: 'Trees' },
      { key: 'Marine', label: 'Sea' },
      { key: 'Scansorial', label: 'Mixed' },
      { key: 'Ground', label: 'Ground' },
      { key: 'Aerial', label: 'Air' },
    ],
  },
  {
    id: 'habitat',
    label: 'Habitats',
    sub: 'niche breadth',
    getVal: (s) => s.habitatBin,
    categories: [
      { key: '1', label: '1 habitat' },
      { key: '2', label: '2 habitats' },
      { key: '3+', label: '3+ habitats' },
    ],
  },
  {
    id: 'diet',
    label: 'Diet',
    sub: 'trophic level',
    getVal: (s) => s.trophicLevel,
    categories: [
      { key: 'Herbivore', label: 'Herbivore' },
      { key: 'Omnivore', label: 'Omnivore' },
      { key: 'Carnivore', label: 'Carnivore' },
    ],
  },
  {
    id: 'activity',
    label: 'Activity time',
    sub: 'daily rhythm',
    getVal: (s) => s.activityCycle,
    categories: [
      { key: 'Diurnal', label: 'Day' },
      { key: 'Crepuscular / Cathemeral', label: 'Dawn/dusk' },
      { key: 'Nocturnal', label: 'Night' },
    ],
  },
];

const MASS_MIN = Math.log10(2);
const MASS_MAX = Math.log10(150_000_000);
const MASS_TICKS = [
  { v: 1, label: '10 g' },
  { v: 3, label: '1 kg' },
  { v: 5, label: '100 kg' },
  { v: 7, label: '10 t' },
];

const HALO_PARCHMENT = '#F2EAD9';

// Project colours: grey for LC/NT/VU, dark orange for EN, dark red for CR
function getSpeciesPalette(sp) {
  const cat = sp.iucnCategory;
  if (cat === 'Critically Endangered') {
    return {
      rank: 3,
      point: '#992B25',
      line: 'rgba(153, 43, 37, 0.34)',
      lineStrong: 'rgba(153, 43, 37, 0.56)',
    };
  }
  if (cat === 'Endangered') {
    return {
      rank: 2,
      point: '#C85A17',
      line: 'rgba(200, 90, 23, 0.26)',
      lineStrong: 'rgba(200, 90, 23, 0.48)',
    };
  }
  if (cat === 'Vulnerable') {
    return {
      rank: 1,
      point: '#57534A',
      line: 'rgba(87, 83, 74, 0.14)',
      lineStrong: 'rgba(87, 83, 74, 0.32)',
    };
  }
  return {
    rank: 0,
    point: '#6E695F',
    line: 'rgba(110, 105, 95, 0.08)',
    lineStrong: 'rgba(110, 105, 95, 0.26)',
  };
}

function seededJitter(id, salt) {
  const x = Math.sin(id * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x) - 0.5;
}

function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

function packVerticalBeeswarm(items, maxHalfWidth) {
  if (!items.length) return [];
  const n = items.length;
  const radius = n > 3000 ? 1.7 : n > 1500 ? 1.95 : 2.2;
  const minDist = radius * 2.15;
  const minDistSq = minDist * minDist;

  const sorted = items
    .map((it) => ({
      ...it,
      yTarget: it.yRaw + seededJitter(it.sp.id, 3) * 2.8,
    }))
    .sort((a, b) => a.yTarget - b.yTarget);

  const placed = [];
  const step = minDist * 0.92;
  const maxSteps = Math.max(4, Math.floor(maxHalfWidth / step));

  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    const y = cur.yTarget;
    let bestDx = 0;
    let found = false;

    for (let s = 0; s <= maxSteps; s++) {
      const candidates = s === 0 ? [0] : [s * step, -s * step];
      if (s > 0 && cur.sp.id % 2 === 1) candidates.reverse();

      for (const dx of candidates) {
        let collides = false;
        for (let j = placed.length - 1; j >= 0; j--) {
          const prev = placed[j];
          if (y - prev.y > minDist) break;
          const ddx = dx - prev.dx;
          const ddy = y - prev.y;
          if (ddx * ddx + ddy * ddy < minDistSq) {
            collides = true;
            break;
          }
        }
        if (!collides) {
          bestDx = dx;
          found = true;
          break;
        }
      }
      if (found) break;
    }

    if (!found) {
      bestDx = seededJitter(cur.sp.id, 11) * maxHalfWidth * 1.8;
    }

    placed.push({ sp: cur.sp, y, dx: bestDx, radius });
  }

  return placed;
}

const View5bTraitsRecap = memo(function View5bTraitsRecap({ species, brush }) {
  const [domain, setDomain] = useState('biology');
  const [highlightThreatened, setHighlightThreatened] = useState(true);
  const [selectedEcoFilters, setSelectedEcoFilters] = useState({});

  const containerRef = useRef(null);
  const bioCanvasRef = useRef(null);
  const ecoCanvasRef = useRef(null);
  const bioHitPointsRef = useRef([]);

  const [width, setWidth] = useState(960);
  const [hoveredBioId, setHoveredBioId] = useState(null);
  const [hoveredEcoId, setHoveredEcoId] = useState(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        if (w >= 520) setWidth(w);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const baseSpecies = useMemo(
    () =>
      (species || []).filter((sp) => {
        if (brush?.order && sp.order !== brush.order) return false;
        if (brush?.sizeClass && sp.sizeClass !== brush.sizeClass) return false;
        return true;
      }),
    [species, brush?.order, brush?.sizeClass]
  );

  const speciesById = useMemo(() => {
    const map = new Map();
    baseSpecies.forEach((s) => map.set(s.id, s));
    return map;
  }, [baseSpecies]);

  // =========================================================================
  // 1. BIOLOGY TAB: BEESWARM + BÉZIER CURVES ON 4 CONTINUOUS AXES
  // =========================================================================
  const H_BIO = 440;
  const CARD_GAP = 12;
  const TOP_PAD = 54;
  const BOTTOM_PAD = 24;
  const plotHBio = H_BIO - TOP_PAD - BOTTOM_PAD;
  const colW = (width - CARD_GAP * (BIO_COLUMNS.length - 1)) / BIO_COLUMNS.length;
  const maxHalfW = Math.max(28, colW * 0.38);

  const valToY = (col, val) => {
    const t = Math.max(0, Math.min(1, (val - col.min) / (col.max - col.min)));
    return TOP_PAD + plotHBio - t * plotHBio;
  };

  const { packedColumns, speciesCoords, bioCompleteCount } = useMemo(() => {
    const coordsMap = new Map();
    const cols = BIO_COLUMNS.map((col, cIdx) => {
      const cardX = cIdx * (colW + CARD_GAP);
      const centerX = cardX + colW / 2 + 10;

      const validItems = [];
      const allRaw = [];
      const nonThrRaw = [];
      const thrRaw = [];
      const allY = [];
      const nonThrY = [];
      const thrY = [];

      for (const sp of baseSpecies) {
        const v = col.getVal(sp);
        if (v != null && Number.isFinite(v)) {
          const yRaw = valToY(col, v);
          validItems.push({ sp, yRaw });
          allRaw.push(v);
          allY.push(yRaw);
          if (sp.isThreatened) {
            thrRaw.push(v);
            thrY.push(yRaw);
          } else {
            nonThrRaw.push(v);
            nonThrY.push(yRaw);
          }
        }
      }

      const packed = packVerticalBeeswarm(validItems, maxHalfW);
      packed.forEach((pt) => {
        const absX = centerX + pt.dx;
        if (!coordsMap.has(pt.sp.id)) {
          coordsMap.set(pt.sp.id, new Array(BIO_COLUMNS.length).fill(null));
        }
        coordsMap.get(pt.sp.id)[cIdx] = { x: absX, y: pt.y };
      });

      const medAll = median(allRaw);
      const medNonThr = median(nonThrRaw);
      const medThr = median(thrRaw);

      return {
        ...col,
        cIdx,
        cardX,
        centerX,
        n: validItems.length,
        packed,
        allMedianY: median(allY),
        nonThrMedianY: median(nonThrY),
        thrMedianY: median(thrY),
        allMedianText: medAll != null ? col.formatFromLog(medAll) : 'n/a',
        nonThrMedianText: medNonThr != null ? col.formatFromLog(medNonThr) : 'n/a',
        thrMedianText: medThr != null ? col.formatFromLog(medThr) : 'n/a',
      };
    });

    let completeCount = 0;
    coordsMap.forEach((pts) => {
      if (pts.every(Boolean)) completeCount += 1;
    });

    return {
      packedColumns: cols,
      speciesCoords: coordsMap,
      bioCompleteCount: completeCount,
    };
  }, [baseSpecies, colW, maxHalfW]);

  useEffect(() => {
    if (domain !== 'biology') return;
    const canvas = bioCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = H_BIO * dpr;

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, H_BIO);

    const curvePool = [];
    speciesCoords.forEach((pts, id) => {
      const sp = speciesById.get(id);
      if (!sp || !pts.every(Boolean)) return;
      if (highlightThreatened && !sp.isThreatened) return;
      curvePool.push({ sp, pts, pal: getSpeciesPalette(sp) });
    });

    curvePool.sort((a, b) => a.pal.rank - b.pal.rank);

    const stride = curvePool.length > 520 ? Math.ceil(curvePool.length / 520) : 1;

    for (let i = 0; i < curvePool.length; i++) {
      const { sp, pts, pal } = curvePool[i];
      if (pal.rank < 2 && i % stride !== 0) continue;

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let c = 0; c < pts.length - 1; c++) {
        const p1 = pts[c];
        const p2 = pts[c + 1];
        const midX = (p1.x + p2.x) / 2;
        ctx.bezierCurveTo(midX, p1.y, midX, p2.y, p2.x, p2.y);
      }

      if (highlightThreatened) {
        ctx.lineWidth = sp.iucnCategory === 'Critically Endangered' ? 1.45 : 1.15;
        ctx.strokeStyle = pal.line;
      } else {
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = 'rgba(110, 105, 95, 0.11)';
      }
      ctx.stroke();
    }

    const hits = [];
    packedColumns.forEach((col) => {
      const ordered = [...col.packed].sort(
        (a, b) => getSpeciesPalette(a.sp).rank - getSpeciesPalette(b.sp).rank
      );
      for (const pt of ordered) {
        const x = col.centerX + pt.dx;
        const y = pt.y;
        const pal = getSpeciesPalette(pt.sp);
        const iucnMatch = !brush?.iucnCategory || pt.sp.iucnCategory === brush.iucnCategory;

        ctx.beginPath();
        if (highlightThreatened) {
          ctx.arc(x, y, pt.sp.isThreatened ? pt.radius + 0.5 : pt.radius - 0.1, 0, Math.PI * 2);
          if (pt.sp.isThreatened) {
            ctx.fillStyle = pal.point;
            ctx.globalAlpha = iucnMatch ? 0.94 : 0.4;
          } else {
            ctx.fillStyle = '#78736A';
            ctx.globalAlpha = 0.24;
          }
        } else {
          ctx.arc(x, y, pt.radius, 0, Math.PI * 2);
          ctx.fillStyle = '#6E695F';
          ctx.globalAlpha = iucnMatch ? 0.52 : 0.18;
        }
        ctx.fill();
        ctx.globalAlpha = 1;

        hits.push({ x, y, sp: pt.sp });
      }
    });

    bioHitPointsRef.current = hits;
  }, [domain, packedColumns, speciesCoords, speciesById, highlightThreatened, brush?.iucnCategory, width]);

  const handleBioMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let best = null;
    let bestD2 = 64;
    for (const pt of bioHitPointsRef.current) {
      const dx = pt.x - mx;
      const dy = pt.y - my;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = pt.sp;
      }
    }
    setHoveredBioId(best ? best.id : null);
  };

  const hoveredBioSpecies = hoveredBioId != null ? speciesById.get(hoveredBioId) : null;
  const hoveredBioPts = hoveredBioId != null ? speciesCoords.get(hoveredBioId) : null;

  const hoveredBioBezierPath = useMemo(() => {
    if (!hoveredBioPts) return '';
    const valid = hoveredBioPts.filter(Boolean);
    if (valid.length < 2) return '';

    let d = `M ${valid[0].x} ${valid[0].y}`;
    for (let i = 0; i < valid.length - 1; i++) {
      const p1 = valid[i];
      const p2 = valid[i + 1];
      const midX = (p1.x + p2.x) / 2;
      d += ` C ${midX} ${p1.y}, ${midX} ${p2.y}, ${p2.x} ${p2.y}`;
    }
    return d;
  }, [hoveredBioPts]);

  // =========================================================================
  // 2. ECOLOGY TAB: PARALLEL COORDINATES (BODY MASS → 4 LIFESTYLE TRAITS)
  // =========================================================================
  const H_ECO = 455;
  const ECO_TOP = 64;
  const ECO_BOT = 425;
  const ECO_LEFT = 56;
  const ECO_RIGHT = 32;
  const ecoPlotH = ECO_BOT - ECO_TOP;
  const ecoPlotW = Math.max(540, width - ECO_LEFT - ECO_RIGHT);

  const activeEcoFilterList = useMemo(
    () => Object.values(selectedEcoFilters),
    [selectedEcoFilters]
  );
  const hasEcoFilters = activeEcoFilterList.length > 0;

  const matchesEcoFilters = (item) =>
    activeEcoFilterList.every((f) => item.catValues[f.axisId] === f.key);

  const ecoModel = useMemo(() => {
    const axisX = (idx) => ECO_LEFT + (idx / 4) * ecoPlotW;

    const massToY = (logM) => {
      const t = Math.max(0, Math.min(1, (logM - MASS_MIN) / (MASS_MAX - MASS_MIN)));
      return ECO_BOT - t * ecoPlotH;
    };

    const validRows = baseSpecies.filter((sp) => {
      if (sp.logMass == null || !Number.isFinite(sp.logMass)) return false;
      return ECO_CAT_AXES.every((ax) => {
        const val = ax.getVal(sp);
        return val && ax.categories.some((c) => c.key === val);
      });
    });

    const catAxesLayout = ECO_CAT_AXES.map((ax, idx) => {
      const x = axisX(idx + 1);
      const nCats = ax.categories.length;
      const gap = 16;
      const bandH = (ecoPlotH - (nCats - 1) * gap) / nCats;

      const bands = {};
      const bandList = ax.categories.map((cat, cIdx) => {
        const y0 = ECO_TOP + cIdx * (bandH + gap);
        const y1 = y0 + bandH;
        const sub = validRows.filter((sp) => ax.getVal(sp) === cat.key);
        const thr = sub.filter((sp) => sp.isThreatened).length;
        const ci = wilsonCI(thr, sub.length);

        const info = {
          ...cat,
          axisId: ax.id,
          axisLabel: ax.label,
          y0,
          y1,
          midY: (y0 + y1) / 2,
          n: sub.length,
          k: thr,
          ci,
        };
        bands[cat.key] = info;
        return info;
      });

      return { ...ax, axisIdx: idx + 1, x, bands, bandList };
    });

    const lines = validRows.map((sp) => {
      const massNorm = Math.max(
        0,
        Math.min(1, (sp.logMass - MASS_MIN) / (MASS_MAX - MASS_MIN))
      );

      const pts = [{ x: axisX(0), y: massToY(sp.logMass) }];
      const labels = [formatMass(sp.massG)];
      const catValues = {};

      catAxesLayout.forEach((ax) => {
        const catKey = ax.getVal(sp);
        catValues[ax.id] = catKey;
        const band = ax.bands[catKey];
        const innerPad = 6;
        const usableBandH = Math.max(4, band.y1 - band.y0 - innerPad * 2);
        const y = band.y1 - innerPad - massNorm * usableBandH;
        pts.push({ x: ax.x, y });
        labels.push(band.label);
      });

      return { sp, pts, labels, catValues, pal: getSpeciesPalette(sp) };
    });

    return {
      axisX,
      massToY,
      catAxesLayout,
      lines,
    };
  }, [baseSpecies, ecoPlotW, ecoPlotH]);

  const filteredEcoCount = useMemo(() => {
    if (!hasEcoFilters) return ecoModel.lines.length;
    return ecoModel.lines.filter((item) => matchesEcoFilters(item)).length;
  }, [ecoModel.lines, selectedEcoFilters]);

  useEffect(() => {
    if (domain !== 'ecology') return;
    const canvas = ecoCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = H_ECO * dpr;

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, H_ECO);

    const ordered = [...ecoModel.lines].sort((a, b) => {
      const aScore = (matchesEcoFilters(a) ? 10 : 0) + a.pal.rank;
      const bScore = (matchesEcoFilters(b) ? 10 : 0) + b.pal.rank;
      return aScore - bScore;
    });

    for (const item of ordered) {
      const { sp, pts, pal } = item;
      const inCat = matchesEcoFilters(item);

      // With active filters, lines outside the selection are hidden
      if (hasEcoFilters && !inCat) continue;

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }

      const isFew = hasEcoFilters && filteredEcoCount <= 80;

      if (highlightThreatened) {
        if (sp.isThreatened) {
          ctx.strokeStyle = hasEcoFilters ? pal.lineStrong : pal.line;
          ctx.lineWidth =
            sp.iucnCategory === 'Critically Endangered'
              ? isFew
                ? 2.2
                : hasEcoFilters
                  ? 1.75
                  : 1.2
              : isFew
                ? 1.9
                : hasEcoFilters
                  ? 1.45
                  : 0.95;
        } else {
          ctx.strokeStyle = isFew
            ? 'rgba(87, 83, 74, 0.42)'
            : hasEcoFilters
              ? 'rgba(110, 105, 95, 0.24)'
              : 'rgba(110, 105, 95, 0.04)';
          ctx.lineWidth = isFew ? 1.45 : hasEcoFilters ? 1.0 : 0.7;
        }
      } else {
        ctx.strokeStyle = isFew
          ? 'rgba(87, 83, 74, 0.48)'
          : hasEcoFilters
            ? 'rgba(110, 105, 95, 0.30)'
            : 'rgba(110, 105, 95, 0.08)';
        ctx.lineWidth = isFew ? 1.55 : hasEcoFilters ? 1.15 : 0.8;
      }
      ctx.stroke();
    }
  }, [domain, ecoModel, highlightThreatened, selectedEcoFilters, filteredEcoCount, width]);

  const handleEcoMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    if (mx < ECO_LEFT - 14 || mx > width - ECO_RIGHT + 14) {
      setHoveredEcoId(null);
      return;
    }

    let segIdx = 0;
    for (let i = 0; i < 4; i++) {
      const xA = ecoModel.axisX(i);
      const xB = ecoModel.axisX(i + 1);
      if (mx >= xA - 14 && mx <= xB + 14) {
        segIdx = i;
        break;
      }
    }

    const xA = ecoModel.axisX(segIdx);
    const xB = ecoModel.axisX(segIdx + 1);
    const t = Math.max(0, Math.min(1, (mx - xA) / Math.max(1, xB - xA)));

    let bestId = null;
    let bestDist = 9;

    for (const item of ecoModel.lines) {
      if (!matchesEcoFilters(item)) continue;
      const yA = item.pts[segIdx].y;
      const yB = item.pts[segIdx + 1].y;
      const yInterp = yA + t * (yB - yA);
      const d = Math.abs(yInterp - my);
      const effectiveD = highlightThreatened && item.sp.isThreatened ? d * 0.85 : d;
      if (effectiveD < bestDist) {
        bestDist = effectiveD;
        bestId = item.sp.id;
      }
    }

    setHoveredEcoId(bestId);
  };

  const hoveredEcoLine = useMemo(
    () => (hoveredEcoId != null ? ecoModel.lines.find((l) => l.sp.id === hoveredEcoId) : null),
    [ecoModel.lines, hoveredEcoId]
  );

  const toggleEcoFilter = (axisId, band) => {
    setSelectedEcoFilters((prev) => {
      const next = { ...prev };
      if (next[axisId]?.key === band.key) {
        delete next[axisId];
      } else {
        next[axisId] = {
          axisId,
          key: band.key,
          label: band.label,
          n: band.n,
          pct: band.ci.pct,
        };
      }
      return next;
    });
  };

  return (
    <ViewFrame
      id="vista5b"
      stepLabel="Chapter 06 · The big picture"
      title="All eight traits together"
      question="So far we looked at one trait at a time. What does an endangered mammal look like when we put all its traits side by side?"
      howToRead={
        domain === 'biology'
          ? 'Body tab: 4 columns, one per body trait (log scale). Each dot is a species and each curve links the 4 values of the same species. The yellow mark is the median of endangered species, the white mark the median of the others.'
          : 'Lifestyle tab: each line is one species. It starts from its body mass on the left and passes through its 4 lifestyle choices. The % next to each category is its share of endangered species.'
      }
      whatYouNotice={
        domain === 'biology'
          ? 'Endangered species share one shape: the yellow median sits above the white one for body mass, lifespan and pregnancy, and below it for babies per birth. In other words, they are bigger, live longer, breed later and have fewer young: a slow life.'
          : 'Endangered lines (dark orange and dark red) gather on the same path: trees or sea, one single habitat, plant diet, active by day. Small bats take the opposite path (air, night) and are rarely endangered.'
      }
      tryIt="Switch between the Body and Lifestyle tabs. In the Lifestyle tab, click one or more categories (for example Trees + 1 habitat) to follow only those species. Hover on a line to follow a single animal."
      takeaway="Body and lifestyle point the same way. The most endangered mammal is not simply big: it is a slow breeder tied to one fragile place."
    >
      <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDomain('biology')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                domain === 'biology'
                  ? 'bg-sky-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              Body (4 traits)
            </button>
            <button
              type="button"
              onClick={() => setDomain('ecology')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                domain === 'ecology'
                  ? 'bg-sky-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              Lifestyle (mass → 4 traits)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {highlightThreatened && (
              <div className="flex items-center gap-2.5 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: '#6E695F' }} />
                  LC / NT / VU
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: '#C85A17' }} />
                  EN
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: '#992B25' }} />
                  CR
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setHighlightThreatened((v) => !v)}
              style={highlightThreatened ? { backgroundColor: '#992B25', color: '#FFFFFF' } : undefined}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer flex items-center gap-2 transition-colors ${
                highlightThreatened
                  ? 'border-red-950 shadow-xs'
                  : 'bg-slate-800 border-slate-600 text-slate-200 hover:border-slate-400'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  highlightThreatened ? 'bg-amber-300' : 'bg-slate-400'
                }`}
              />
              {highlightThreatened
                ? 'Endangered species highlighted'
                : 'Highlight endangered species'}
            </button>
          </div>
        </div>

        {/* =============================================================== */}
        {/* TAB 1: BODY — BEESWARM + BÉZIER CURVES                           */}
        {/* =============================================================== */}
        {domain === 'biology' ? (
          <>
            <div ref={containerRef} className="w-full overflow-x-auto">
              <div
                className="relative min-w-[680px]"
                style={{ width: `${width}px`, height: `${H_BIO}px` }}
              >
                <svg
                  width={width}
                  height={H_BIO}
                  className="absolute inset-0 pointer-events-none select-none"
                >
                  {packedColumns.map((col) => (
                    <g key={col.id}>
                      <rect
                        x={col.cardX}
                        y={0}
                        width={colW}
                        height={H_BIO}
                        rx={10}
                        fill="#0B1120"
                        stroke="#1E293B"
                        strokeWidth={1.2}
                      />
                      <text
                        x={col.cardX + colW / 2}
                        y={21}
                        textAnchor="middle"
                        fill="#14120E"
                        fontSize="12"
                        fontWeight="800"
                      >
                        {col.label}
                      </text>
                      <text
                        x={col.cardX + colW / 2}
                        y={36}
                        textAnchor="middle"
                        fill="#575043"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {col.unit} • n={col.n}
                      </text>

                      {col.ticks.map((tk) => {
                        const y = valToY(col, tk.v);
                        return (
                          <line
                            key={tk.label}
                            x1={col.cardX + 10}
                            y1={y}
                            x2={col.cardX + colW - 10}
                            y2={y}
                            stroke="#C8BFA8"
                            strokeDasharray="2 3"
                          />
                        );
                      })}
                    </g>
                  ))}
                </svg>

                <canvas
                  ref={bioCanvasRef}
                  style={{ width: `${width}px`, height: `${H_BIO}px` }}
                  className="absolute inset-0 pointer-events-none"
                />

                <svg
                  width={width}
                  height={H_BIO}
                  className="relative z-10 cursor-crosshair select-none"
                  onMouseMove={handleBioMouseMove}
                  onMouseLeave={() => setHoveredBioId(null)}
                >
                  {packedColumns.map((col) =>
                    col.ticks.map((tk) => {
                      const y = valToY(col, tk.v);
                      return (
                        <text
                          key={`lbl-${col.id}-${tk.label}`}
                          x={col.cardX + 8}
                          y={y - 4}
                          fill="#2B241A"
                          stroke={HALO_PARCHMENT}
                          strokeWidth="3.5"
                          paintOrder="stroke"
                          fontSize="10"
                          fontWeight="700"
                          fontFamily="monospace"
                        >
                          {tk.label}
                        </text>
                      );
                    })
                  )}

                  {packedColumns.map((col) => (
                    <g key={`med-${col.id}`}>
                      {highlightThreatened ? (
                        <>
                          {col.nonThrMedianY != null && (
                            <>
                              <line
                                x1={col.centerX - 22}
                                y1={col.nonThrMedianY}
                                x2={col.centerX + 22}
                                y2={col.nonThrMedianY}
                                stroke="#14120E"
                                strokeWidth="4.5"
                              />
                              <line
                                x1={col.centerX - 20}
                                y1={col.nonThrMedianY}
                                x2={col.centerX + 20}
                                y2={col.nonThrMedianY}
                                stroke="#FFFFFF"
                                strokeWidth="2.2"
                              />
                            </>
                          )}
                          {col.thrMedianY != null && (
                            <>
                              <line
                                x1={col.centerX - 26}
                                y1={col.thrMedianY}
                                x2={col.centerX + 26}
                                y2={col.thrMedianY}
                                stroke="#14120E"
                                strokeWidth="5"
                              />
                              <line
                                x1={col.centerX - 24}
                                y1={col.thrMedianY}
                                x2={col.centerX + 24}
                                y2={col.thrMedianY}
                                stroke={PALETTE.userAnimal}
                                strokeWidth="2.8"
                              />
                            </>
                          )}
                        </>
                      ) : (
                        col.allMedianY != null && (
                          <>
                            <line
                              x1={col.centerX - 24}
                              y1={col.allMedianY}
                              x2={col.centerX + 24}
                              y2={col.allMedianY}
                              stroke="#14120E"
                              strokeWidth="4.5"
                            />
                            <line
                              x1={col.centerX - 22}
                              y1={col.allMedianY}
                              x2={col.centerX + 22}
                              y2={col.allMedianY}
                              stroke="#FFFFFF"
                              strokeWidth="2.2"
                            />
                          </>
                        )
                      )}
                    </g>
                  ))}

                  {hoveredBioSpecies && hoveredBioPts && (
                    <g>
                      {hoveredBioBezierPath && (
                        <path
                          d={hoveredBioBezierPath}
                          fill="none"
                          stroke="#14120E"
                          strokeWidth="4.2"
                        />
                      )}
                      {hoveredBioBezierPath && (
                        <path
                          d={hoveredBioBezierPath}
                          fill="none"
                          stroke={PALETTE.userAnimal}
                          strokeWidth="2.4"
                        />
                      )}
                      {hoveredBioPts.map((pt, idx) =>
                        pt ? (
                          <g key={idx}>
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={5}
                              fill={PALETTE.userAnimal}
                              stroke="#14120E"
                              strokeWidth="1.6"
                            />
                            <text
                              x={pt.x}
                              y={pt.y < TOP_PAD + 18 ? pt.y + 16 : pt.y - 9}
                              textAnchor="middle"
                              fill="#14120E"
                              stroke={HALO_PARCHMENT}
                              strokeWidth="3.5"
                              paintOrder="stroke"
                              fontSize="10"
                              fontWeight="800"
                              fontFamily="monospace"
                            >
                              {BIO_COLUMNS[idx].formatVal(hoveredBioSpecies)}
                            </text>
                          </g>
                        ) : null
                      )}
                    </g>
                  )}
                </svg>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
              {packedColumns.map((col) => (
                <div
                  key={`sum-${col.id}`}
                  className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 space-y-0.5"
                >
                  <div className="text-slate-300 font-bold">{col.label}</div>
                  {highlightThreatened ? (
                    <>
                      <div className="font-mono text-red-400 font-bold">
                        Endangered: {col.thrMedianText}
                      </div>
                      <div className="font-mono text-slate-400 text-[11px]">
                        Others: {col.nonThrMedianText}
                      </div>
                    </>
                  ) : (
                    <div className="font-mono text-slate-200 font-bold">
                      Overall median: {col.allMedianText}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="min-h-[24px] text-xs text-slate-300 border-t border-slate-800 pt-2.5 flex flex-wrap items-center justify-between gap-2">
              {hoveredBioSpecies ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white"
                    style={{
                      backgroundColor:
                        IUCN_META[hoveredBioSpecies.iucnCategory]?.color || '#475569',
                    }}
                  >
                    {IUCN_META[hoveredBioSpecies.iucnCategory]?.short ||
                      hoveredBioSpecies.iucnCategory}
                  </span>
                  <strong className="text-white">{hoveredBioSpecies.displayName}</strong>
                  <span className="text-slate-400">• {hoveredBioSpecies.order}</span>
                </div>
              ) : (
                <span className="text-slate-400">
                  Species with all 4 body traits known: n = {bioCompleteCount} •{' '}
                  {highlightThreatened
                    ? 'Grey = LC/NT/VU, dark orange = EN, dark red = CR; yellow mark = median of endangered species, white mark = median of the others.'
                    : 'White mark = overall median.'}
                </span>
              )}
            </div>
          </>
        ) : (
          /* =============================================================== */
          /* TAB 2: LIFESTYLE — PARALLEL COORDINATES (MASS → 4 TRAITS)   */
          /* =============================================================== */
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 px-1">
              <span>
                Click one or more categories on the axes (e.g. <strong>Trees</strong> +{' '}
                <strong>1 habitat</strong> + <strong>Herbivore</strong>) to combine them
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                {activeEcoFilterList.map((f) => (
                  <button
                    key={f.axisId}
                    type="button"
                    onClick={() =>
                      setSelectedEcoFilters((prev) => {
                        const next = { ...prev };
                        delete next[f.axisId];
                        return next;
                      })
                    }
                    className="px-2.5 py-0.5 rounded bg-amber-400 text-slate-950 font-bold cursor-pointer"
                  >
                    {f.label} ×
                  </button>
                ))}

                {activeEcoFilterList.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSelectedEcoFilters({})}
                    className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-600 font-semibold cursor-pointer"
                  >
                    Clear
                  </button>
                )}

                <span className="text-slate-400 font-mono ml-1">
                  n = {filteredEcoCount}
                  {hasEcoFilters ? ` / ${ecoModel.lines.length}` : ''} species
                </span>
              </div>
            </div>

            <div ref={containerRef} className="w-full overflow-x-auto">
              <div
                className="relative min-w-[700px]"
                style={{ width: `${width}px`, height: `${H_ECO}px` }}
              >
                <canvas
                  ref={ecoCanvasRef}
                  style={{ width: `${width}px`, height: `${H_ECO}px` }}
                  className="absolute inset-0 pointer-events-none"
                />

                <svg
                  width={width}
                  height={H_ECO}
                  className="relative z-10 cursor-crosshair select-none"
                  onMouseMove={handleEcoMouseMove}
                  onMouseLeave={() => setHoveredEcoId(null)}
                >
                  <rect
                    x={0}
                    y={0}
                    width={width}
                    height={H_ECO}
                    rx={10}
                    fill="transparent"
                    stroke="#1E293B"
                    strokeWidth={1.2}
                  />

                  <g>
                    <text
                      x={ecoModel.axisX(0)}
                      y={22}
                      textAnchor="middle"
                      fill="#14120E"
                      fontSize="12"
                      fontWeight="800"
                    >
                      Body mass
                    </text>
                    <text
                      x={ecoModel.axisX(0)}
                      y={37}
                      textAnchor="middle"
                      fill="#575043"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      log₁₀ scale
                    </text>
                    <line
                      x1={ecoModel.axisX(0)}
                      y1={ECO_TOP}
                      x2={ecoModel.axisX(0)}
                      y2={ECO_BOT}
                      stroke="#575043"
                      strokeWidth="1.5"
                    />
                    {MASS_TICKS.map((tk) => {
                      const y = ecoModel.massToY(tk.v);
                      const x0 = ecoModel.axisX(0);
                      return (
                        <g key={tk.label}>
                          <line
                            x1={x0 - 5}
                            y1={y}
                            x2={x0 + 5}
                            y2={y}
                            stroke="#575043"
                            strokeWidth="1.4"
                          />
                          <text
                            x={x0 - 8}
                            y={y + 3.5}
                            textAnchor="end"
                            fill="#2B241A"
                            stroke={HALO_PARCHMENT}
                            strokeWidth="3.5"
                            paintOrder="stroke"
                            fontSize="10"
                            fontWeight="700"
                            fontFamily="monospace"
                          >
                            {tk.label}
                          </text>
                        </g>
                      );
                    })}
                  </g>

                  {ecoModel.catAxesLayout.map((ax, axIdx) => {
                    const isLastAxis = axIdx === ecoModel.catAxesLayout.length - 1;
                    return (
                      <g key={ax.id}>
                        <text
                          x={ax.x}
                          y={22}
                          textAnchor={isLastAxis ? 'end' : 'middle'}
                          fill="#14120E"
                          fontSize="12"
                          fontWeight="800"
                        >
                          {ax.label}
                        </text>
                        <text
                          x={ax.x}
                          y={37}
                          textAnchor={isLastAxis ? 'end' : 'middle'}
                          fill="#575043"
                          fontSize="10"
                          fontFamily="monospace"
                        >
                          {ax.sub}
                        </text>

                        {ax.bandList.map((band) => {
                          const isSelected = selectedEcoFilters[ax.id]?.key === band.key;
                          const labelX = isLastAxis ? ax.x - 10 : ax.x + 10;
                          const anchor = isLastAxis ? 'end' : 'start';

                          return (
                            <g
                              key={band.key}
                              className="cursor-pointer"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleEcoFilter(ax.id, band);
                              }}
                            >
                              <rect
                                x={isLastAxis ? ax.x - 115 : ax.x - 6}
                                y={band.y0}
                                width={122}
                                height={band.y1 - band.y0}
                                fill="transparent"
                              />

                              {isSelected && (
                                <line
                                  x1={ax.x}
                                  y1={band.y0}
                                  x2={ax.x}
                                  y2={band.y1}
                                  stroke="#14120E"
                                  strokeWidth={8.5}
                                  strokeLinecap="round"
                                />
                              )}

                              <line
                                x1={ax.x}
                                y1={band.y0}
                                x2={ax.x}
                                y2={band.y1}
                                stroke={
                                  isSelected
                                    ? '#FACC15'
                                    : highlightThreatened && band.ci.pct >= 30
                                    ? '#C85A17'
                                    : '#6E695F'
                                }
                                strokeWidth={isSelected ? 5.5 : 4.5}
                                strokeLinecap="round"
                              />

                              <text
                                x={labelX}
                                y={band.midY - 3}
                                textAnchor={anchor}
                                fill="#14120E"
                                stroke={HALO_PARCHMENT}
                                strokeWidth="4"
                                paintOrder="stroke"
                                fontSize="11"
                                fontWeight="800"
                              >
                                {band.label}
                              </text>
                              <text
                                x={labelX}
                                y={band.midY + 11}
                                textAnchor={anchor}
                                fill="#4A4235"
                                stroke={HALO_PARCHMENT}
                                strokeWidth="3.5"
                                paintOrder="stroke"
                                fontSize="9.5"
                                fontWeight="700"
                                fontFamily="monospace"
                              >
                                {highlightThreatened
                                  ? `${band.ci.pct.toFixed(0)}% endang. (${band.n})`
                                  : `n=${band.n}`}
                              </text>
                            </g>
                          );
                        })}
                      </g>
                    );
                  })}

                  {hoveredEcoLine && (
                    <g>
                      <polyline
                        points={hoveredEcoLine.pts.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="none"
                        stroke="#14120E"
                        strokeWidth="5.5"
                      />
                      <polyline
                        points={hoveredEcoLine.pts.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="none"
                        stroke="#FACC15"
                        strokeWidth="2.8"
                      />
                      {hoveredEcoLine.pts.map((p, idx) => (
                        <circle
                          key={`hov-${idx}`}
                          cx={p.x}
                          cy={p.y}
                          r={4.8}
                          fill="#FACC15"
                          stroke="#14120E"
                          strokeWidth="1.6"
                        />
                      ))}
                    </g>
                  )}
                </svg>
              </div>
            </div>

            <div className="min-h-[24px] text-xs text-slate-300 border-t border-slate-800 pt-2.5 flex flex-wrap items-center justify-between gap-2">
              {hoveredEcoLine ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white"
                    style={{
                      backgroundColor:
                        IUCN_META[hoveredEcoLine.sp.iucnCategory]?.color || '#475569',
                    }}
                  >
                    {IUCN_META[hoveredEcoLine.sp.iucnCategory]?.short ||
                      hoveredEcoLine.sp.iucnCategory}
                  </span>
                  <strong className="text-white">{hoveredEcoLine.sp.displayName}</strong>
                  <span className="font-mono text-amber-300">
                    • {hoveredEcoLine.labels.join(' → ')}
                  </span>
                </div>
              ) : (
                <span className="text-slate-400">
                  Hover on a line to follow one animal, or click categories on the axes to filter
                  a combination.
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </ViewFrame>
  );
});

export default View5bTraitsRecap;