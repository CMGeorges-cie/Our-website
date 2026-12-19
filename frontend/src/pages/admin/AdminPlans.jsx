import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { Save, Trash2, Plus, FileDown, FilePlus2, Ruler } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { adminApi } from '@/lib/api';

// ==== HELPERS MESURES (fonctions pures, testables) ====
// ---------- Mesures avec fractions (ex. « 74 3/8 ») ----------
// Accepte : "32", "74 3/8", "30 1/8", "2 1/4", "3/8", "74.5", "74,5",
// et la notation pieds-pouces : "12'", "6'2", "6' 2 1/2", "144 po", "32\""
export function parseMeasure(raw) {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).trim().replace(',', '.').replace(/\s*(po|in)\s*$/i, '');
  if (!s) return null;
  // Notation pieds : 12' ou 6'2 1/2 (le reste après l'apostrophe = pouces)
  const feet = s.match(/^(-?\d+(?:\.\d+)?)\s*'\s*(.*)$/);
  if (feet) {
    const ft = parseFloat(feet[1]);
    const rest = feet[2].replace(/"$/, '').trim();
    if (!rest) return ft * 12;
    const inches = parseMeasure(rest);
    return inches === null ? null : ft * 12 + inches;
  }
  s = s.replace(/"$/, '').trim();
  if (!s) return null;
  const mixed = s.match(/^(-?\d+(?:\.\d+)?)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const den = parseFloat(mixed[3]);
    if (!den) return null;
    const whole = parseFloat(mixed[1]);
    const frac = parseFloat(mixed[2]) / den;
    return whole >= 0 ? whole + frac : whole - frac;
  }
  const fracOnly = s.match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (fracOnly) {
    const den = parseFloat(fracOnly[2]);
    return den ? parseFloat(fracOnly[1]) / den : null;
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

function gcd(a, b) { return b ? gcd(b, a % b) : a; }

// Décimal -> fraction mixte au 1/16 près, réduite (74.375 -> 74 3/8)
export function formatMeasure(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  let whole = Math.floor(abs);
  let sixteenths = Math.round((abs - whole) * 16);
  if (sixteenths === 16) { whole += 1; sixteenths = 0; }
  if (sixteenths === 0) return `${sign}${whole}"`;
  const g = gcd(sixteenths, 16);
  const num = sixteenths / g;
  const den = 16 / g;
  return whole > 0 ? `${sign}${whole} ${num}/${den}"` : `${sign}${num}/${den}"`;
}

// ---------- Conversions de mesures ----------
// Pouces -> centimètres (1 po = 2,54 cm exactement)
export function inchesToCm(v) { return v === null || v === undefined ? null : v * 2.54; }
export function formatCm(v) {
  const cm = inchesToCm(v);
  if (cm === null || !Number.isFinite(cm)) return '—';
  return `${cm.toFixed(1).replace('.', ',')} cm`;
}
// Pouces décimales -> pieds-pouces avec fraction (144 -> 12' 0", 74.375 -> 6' 2 3/8")
export function formatFeetInches(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const ft = Math.floor(abs / 12);
  const rest = abs - ft * 12;
  return `${sign}${ft}' ${formatMeasure(rest)}`;
}

// Pouces décimales -> texte court (74.375 -> « 74,375 »)
export function formatDecimalInches(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')} po`.replace('.', ',');
}

// Une ligne complète de conversions pour une mesure (fiche PDF)
export function conversionRow(labelText, v) {
  const cm = inchesToCm(v);
  return {
    label: labelText,
    frac: formatMeasure(v),
    dec: formatDecimalInches(v),
    feet: formatFeetInches(v),
    cm: cm === null ? '—' : `${cm.toFixed(2).replace('.', ',')} cm`,
    mm: cm === null ? '—' : `${Math.round(cm * 10)} mm`,
    m: cm === null ? '—' : `${(cm / 100).toFixed(3).replace('.', ',')} m`,
  };
}

// ---------- Salle / Pièce : géométrie des ouvertures ----------
// Murs : « nord » et « sud » longent la longueur (axe ouest-est),
// « est » et « ouest » longent la largeur (axe nord-sud).
// Coin de référence des positions : coin OUEST pour nord/sud,
// coin NORD pour est/ouest (toujours depuis le début du mur en vue de dessus).
export const WALL_LABELS = { nord: 'Nord', sud: 'Sud', est: 'Est', ouest: 'Ouest' };
export const WALL_REFERENCE = {
  nord: 'depuis le coin ouest',
  sud: 'depuis le coin ouest',
  est: 'depuis le coin nord',
  ouest: 'depuis le coin nord',
};

export function wallLengthInches(wall, lengthIn, widthIn) {
  if (lengthIn === null || widthIn === null) return null;
  return wall === 'nord' || wall === 'sud' ? lengthIn : widthIn;
}

// Début de l'ouverture le long de son mur (en pouces, depuis le coin de
// référence). Mode « centre » : le centre de l'ouverture = centre du mur.
export function openingStartInches(opening, wallLen) {
  const w = opening.widthInches;
  if (wallLen === null || w === null || w <= 0) return null;
  if (opening.position_mode === 'centre') return (wallLen - w) / 2;
  return opening.positionInches;
}

// Normalise une ouverture saisie : valeurs décimales + début/fin sur le mur.
export function computeOpening(rawOpening, lengthIn, widthIn) {
  const wallLen = wallLengthInches(rawOpening.wall, lengthIn, widthIn);
  const o = {
    ...rawOpening,
    widthInches: parseMeasure(rawOpening.width),
    heightInches: parseMeasure(rawOpening.height),
    sillInches: rawOpening.kind === 'fenetre' ? parseMeasure(rawOpening.sill_height) : null,
    positionInches: rawOpening.position_mode === 'centre' ? null : parseMeasure(rawOpening.position),
    wallLengthInches: wallLen,
  };
  o.startInches = openingStartInches(o, wallLen);
  o.endInches = o.startInches !== null && o.widthInches !== null ? o.startInches + o.widthInches : null;
  o.remainingInches = o.endInches !== null && wallLen !== null ? wallLen - o.endInches : null;
  o.valid = o.startInches !== null && o.widthInches > 0 && o.heightInches !== null && o.heightInches > 0
    && o.startInches >= 0 && o.endInches <= wallLen + 1e-9;
  return o;
}
// ---------- Symboles électricité et plomberie (v3) ----------
// placement : « mur » (position le long du mur depuis son coin de référence,
// offset = hauteur depuis le plancher), « plafond » ou « plancher »
// (position depuis le mur ouest, offset depuis le mur nord).
export const SYMBOL_TYPES = [
  { kind: 'prise', label: 'Prise', code: 'PR', category: 'electricite', placement: 'mur', offset: '12' },
  { kind: 'prise_ddft', label: 'Prise DDFT', code: 'DF', category: 'electricite', placement: 'mur', offset: '42' },
  { kind: 'interrupteur', label: 'Interrupteur', code: 'IN', category: 'electricite', placement: 'mur', offset: '48' },
  { kind: 'luminaire_plafond', label: 'Luminaire plafond', code: 'LU', category: 'electricite', placement: 'plafond', offset: '' },
  { kind: 'encastre', label: 'Encastré', code: 'EN', category: 'electricite', placement: 'plafond', offset: '' },
  { kind: 'prise_tv', label: 'Prise TV', code: 'TV', category: 'electricite', placement: 'mur', offset: '48' },
  { kind: 'lavabo', label: 'Lavabo', code: 'LA', category: 'plomberie', placement: 'mur', offset: '32' },
  { kind: 'toilette', label: 'Toilette', code: 'WC', category: 'plomberie', placement: 'mur', offset: '0' },
  { kind: 'bain', label: 'Bain', code: 'BA', category: 'plomberie', placement: 'plancher', offset: '' },
  { kind: 'douche', label: 'Douche', code: 'DO', category: 'plomberie', placement: 'plancher', offset: '' },
  { kind: 'evier', label: 'Évier', code: 'EV', category: 'plomberie', placement: 'mur', offset: '36' },
  { kind: 'drain', label: 'Drain', code: 'DR', category: 'plomberie', placement: 'plancher', offset: '' },
  { kind: 'laveuse', label: 'Laveuse', code: 'LV', category: 'plomberie', placement: 'mur', offset: '42' },
  { kind: 'chauffe_eau', label: 'Chauffe-eau', code: 'CE', category: 'plomberie', placement: 'plancher', offset: '' },
];
export const symbolType = (kind) => SYMBOL_TYPES.find((s) => s.kind === kind) || SYMBOL_TYPES[0];

export function computeSymbol(raw, lengthIn, widthIn, ceilingIn) {
  const s = {
    ...raw,
    positionInches: parseMeasure(raw.position),
    offsetInches: parseMeasure(raw.offset),
  };
  if (s.placement === 'mur') {
    const wallLen = wallLengthInches(s.wall, lengthIn, widthIn);
    s.valid = s.positionInches !== null && wallLen !== null
      && s.positionInches >= 0 && s.positionInches <= wallLen + 1e-9
      && (s.offsetInches === null || (ceilingIn !== null && s.offsetInches >= 0 && s.offsetInches <= ceilingIn + 1e-9));
  } else {
    s.valid = s.positionInches !== null && s.offsetInches !== null
      && lengthIn !== null && widthIn !== null
      && s.positionInches >= 0 && s.positionInches <= lengthIn + 1e-9
      && s.offsetInches >= 0 && s.offsetInches <= widthIn + 1e-9;
  }
  return s;
}

// ---------- Matériaux calculés depuis le plan (v3) ----------
// Hypothèses affichées à l'écran et sur la fiche : plancher +10 % de perte,
// peinture à 350 pi²/gal par couche, apprêt + 2 couches (3 applications).
export const PAINT_COVERAGE_SQFT_PER_GAL = 350;
export const PAINT_APPLICATIONS = 3;
export const FLOOR_WASTE = 1.10;

const roundQty = (v, decimals = 1) => {
  const f = 10 ** decimals;
  return Math.round(v * f) / f;
};
export function formatQty(v) {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return String(roundQty(v, 2)).replace('.', ',');
}

export function computeRoomMaterials(L, D, H, openings, symbols) {
  if (L === null || D === null || H === null || L <= 0 || D <= 0 || H <= 0) return [];
  const floorSqFt = (L * D) / 144;
  const perimeterFt = (2 * (L + D)) / 12;
  const validOpenings = (openings || []).filter((o) => o.valid);
  const openingsSqFt = validOpenings.reduce((sum, o) => sum + (o.widthInches * o.heightInches) / 144, 0);
  const wallsGrossSqFt = perimeterFt * (H / 12);
  const wallsNetSqFt = Math.max(0, wallsGrossSqFt - openingsSqFt);
  const doorWidthsIn = validOpenings.filter((o) => o.kind === 'porte')
    .reduce((sum, o) => sum + o.widthInches, 0);
  const baseboardFt = Math.max(0, perimeterFt - doorWidthsIn / 12);
  const casingFt = validOpenings.reduce((sum, o) => sum + (
    o.kind === 'porte'
      ? (2 * o.heightInches + o.widthInches) / 12
      : (2 * (o.widthInches + o.heightInches)) / 12
  ), 0);
  const lines = [
    {
      description: 'Revêtement de plancher (avec 10 % de perte)',
      quantity: roundQty(floorSqFt * FLOOR_WASTE, 1), unit: 'pi²',
      detail: `${formatQty(floorSqFt)} pi² nets × 1,10`,
    },
    {
      description: 'Peinture des murs (apprêt + 2 couches)',
      quantity: roundQty((wallsNetSqFt * PAINT_APPLICATIONS) / PAINT_COVERAGE_SQFT_PER_GAL, 2), unit: 'gal',
      detail: `${formatQty(wallsNetSqFt)} pi² nets (ouvertures déduites) × 3 couches ÷ 350 pi²/gal`,
    },
    {
      description: 'Peinture du plafond (apprêt + 2 couches)',
      quantity: roundQty((floorSqFt * PAINT_APPLICATIONS) / PAINT_COVERAGE_SQFT_PER_GAL, 2), unit: 'gal',
      detail: `${formatQty(floorSqFt)} pi² × 3 couches ÷ 350 pi²/gal`,
    },
    {
      description: 'Plinthes (nettes des portes)',
      quantity: roundQty(baseboardFt, 1), unit: 'pi lin.',
      detail: `Périmètre ${formatQty(perimeterFt)} pi moins les ouvertures de portes`,
    },
  ];
  if (validOpenings.length > 0) {
    lines.push({
      description: 'Cadrages de portes et fenêtres',
      quantity: roundQty(casingFt, 1), unit: 'pi lin.',
      detail: `${validOpenings.length} ouverture(s) : 2 montants + traverse (porte), pourtour complet (fenêtre)`,
    });
  }
  // Appareils comptés depuis les symboles placés sur le plan.
  const counts = {};
  (symbols || []).forEach((s) => { counts[s.kind] = (counts[s.kind] || 0) + 1; });
  SYMBOL_TYPES.forEach((t) => {
    if (counts[t.kind]) {
      lines.push({
        description: t.label, quantity: counts[t.kind], unit: 'unité',
        detail: t.category === 'electricite' ? 'Compté depuis les symboles électricité du plan' : 'Compté depuis les symboles plomberie du plan',
      });
    }
  });
  return lines;
}

export function computeDoorMaterials(W, H, hingeCount) {
  if (W === null || H === null || W <= 0 || H <= 0) return [];
  const lines = [];
  if (hingeCount > 0) {
    lines.push({
      description: 'Pentures', quantity: hingeCount, unit: 'unité',
      detail: 'Nombre de pentures cotées sur le plan',
    });
  }
  lines.push({
    description: 'Cadrage de porte (2 montants + traverse)',
    quantity: roundQty((2 * H + W) / 12, 1), unit: 'pi lin.',
    detail: `2 × ${formatMeasure(H)} + ${formatMeasure(W)}`,
  });
  lines.push({
    description: 'Poignée / serrure', quantity: 1, unit: 'unité',
    detail: 'Centre de poignée coté sur le plan',
  });
  return lines;
}

// ---------- Soumission : totaux TPS / TVQ (v3) ----------
export const TPS_RATE = 0.05;
export const TVQ_RATE = 0.09975;
const roundMoney = (v) => Math.round(v * 100) / 100;

export function parseMoney(raw) {
  if (raw === null || raw === undefined || raw === '') return 0;
  const n = parseFloat(String(raw).replace(/\s/g, '').replace(',', '.').replace('$', ''));
  return Number.isFinite(n) ? n : 0;
}

export function quoteLineAmount(line) {
  return roundMoney(parseMoney(line.quantity) * parseMoney(line.unit_price));
}

export function computeQuoteTotals(lines) {
  const subtotal = roundMoney((lines || []).reduce((sum, l) => sum + quoteLineAmount(l), 0));
  const tps = roundMoney(subtotal * TPS_RATE);
  const tvq = roundMoney(subtotal * TVQ_RATE);
  return { subtotal, tps, tvq, total: roundMoney(subtotal + tps + tvq) };
}

export function formatMoney(v) {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `${v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} $`;
}
// ==== FIN HELPERS MESURES ====

const EXAMPLE = {
  name: 'Plan de porte',
  client_name: '',
  width: '32',
  height: '74 3/8',
  handle_from_bottom: '30 1/8',
  handle_from_edge: '2 1/4',
  hinge_side: 'left',
  opening_direction: '',
  hinges: [
    { reference: 'top', value: '7' },
    { reference: 'top', value: '38 5/8' },
    { reference: 'bottom', value: '1 1/2' },
  ],
  notes: '',
};

// Exemple chiffré : pièce 12 pi x 10 pi, plafond 8 pi, porte 32 po sur le
// mur sud à 24 po du coin ouest, fenêtre 48 x 36 po (seuil 36 po) centrée
// sur le mur nord.
const EXAMPLE_ROOM = {
  name: 'Plan de salle',
  client_name: '',
  length: '144',
  width: '120',
  ceiling_height: '96',
  openings: [
    {
      kind: 'porte', wall: 'sud', position_mode: 'coin', position: '24',
      width: '32', height: '80', sill_height: '', direction: 'in_left',
    },
    {
      kind: 'fenetre', wall: 'nord', position_mode: 'centre', position: '',
      width: '48', height: '36', sill_height: '36', direction: '',
    },
  ],
  symbols: [],
  notes: '',
};

// ---------- Gabarits prêts (v3) ----------
// Dimensions, ouvertures et symboles préplacés, entièrement modifiables
// après chargement. Mesures en pouces (fractions acceptées ensuite).
const sym = (kind, placement, wall, position, offset) => ({ kind, placement, wall, position, offset });
const ROOM_TEMPLATES = [
  {
    key: 'bain', label: 'Salle de bain 5 × 8 pi', hint: 'Bain, lavabo, toilette, DDFT',
    form: {
      name: 'Salle de bain', client_name: '', length: '96', width: '60', ceiling_height: '96',
      openings: [
        { kind: 'porte', wall: 'sud', position_mode: 'coin', position: '6', width: '30', height: '80', sill_height: '', direction: 'in_left' },
        { kind: 'fenetre', wall: 'nord', position_mode: 'coin', position: '60', width: '24', height: '36', sill_height: '48', direction: '' },
      ],
      symbols: [
        sym('bain', 'plancher', null, '30', '30'),
        sym('lavabo', 'mur', 'nord', '24', '32'),
        sym('toilette', 'mur', 'nord', '54', '0'),
        sym('prise_ddft', 'mur', 'nord', '38', '42'),
        sym('interrupteur', 'mur', 'sud', '42', '48'),
        sym('luminaire_plafond', 'plafond', null, '48', '30'),
        sym('drain', 'plancher', null, '30', '30'),
      ],
      notes: '',
    },
  },
  {
    key: 'cuisine', label: 'Cuisine 10 × 12 pi', hint: 'Évier sous fenêtre, encastrés',
    form: {
      name: 'Cuisine', client_name: '', length: '144', width: '120', ceiling_height: '96',
      openings: [
        { kind: 'porte', wall: 'sud', position_mode: 'coin', position: '24', width: '32', height: '80', sill_height: '', direction: 'in_left' },
        { kind: 'fenetre', wall: 'nord', position_mode: 'centre', position: '', width: '48', height: '36', sill_height: '36', direction: '' },
      ],
      symbols: [
        sym('evier', 'mur', 'nord', '72', '36'),
        sym('prise_ddft', 'mur', 'nord', '48', '42'),
        sym('prise_ddft', 'mur', 'nord', '96', '42'),
        sym('prise', 'mur', 'est', '60', '12'),
        sym('interrupteur', 'mur', 'sud', '62', '48'),
        sym('luminaire_plafond', 'plafond', null, '72', '60'),
        sym('encastre', 'plafond', null, '36', '30'),
        sym('encastre', 'plafond', null, '108', '30'),
        sym('drain', 'plancher', null, '72', '12'),
      ],
      notes: '',
    },
  },
  {
    key: 'mur-tele', label: 'Mur télé Signature', hint: 'Prise TV centrée, fils cachés',
    form: {
      name: 'Mur télé Signature', client_name: '', length: '144', width: '120', ceiling_height: '96',
      openings: [
        { kind: 'porte', wall: 'ouest', position_mode: 'coin', position: '24', width: '32', height: '80', sill_height: '', direction: 'in_left' },
        { kind: 'fenetre', wall: 'est', position_mode: 'centre', position: '', width: '48', height: '48', sill_height: '30', direction: '' },
      ],
      symbols: [
        sym('prise_tv', 'mur', 'nord', '72', '48'),
        sym('prise', 'mur', 'nord', '60', '18'),
        sym('prise', 'mur', 'nord', '84', '18'),
        sym('interrupteur', 'mur', 'sud', '24', '48'),
        sym('encastre', 'plafond', null, '48', '60'),
        sym('encastre', 'plafond', null, '96', '60'),
      ],
      notes: 'Mur nord : mur télé Signature, fils cachés dans le mur.',
    },
  },
  {
    key: 'garde-robe', label: 'Garde-robe walk-in 6 × 8 pi', hint: 'Luminaire central, prise',
    form: {
      name: 'Garde-robe walk-in', client_name: '', length: '96', width: '72', ceiling_height: '96',
      openings: [
        { kind: 'porte', wall: 'sud', position_mode: 'coin', position: '33', width: '30', height: '80', sill_height: '', direction: 'in_right' },
      ],
      symbols: [
        sym('luminaire_plafond', 'plafond', null, '48', '36'),
        sym('interrupteur', 'mur', 'sud', '69', '48'),
        sym('prise', 'mur', 'ouest', '36', '12'),
      ],
      notes: '',
    },
  },
];

const DIRECTION_OPTIONS = [
  { value: 'in_left', label: "S'ouvre vers l'intérieur, pentures au début" },
  { value: 'in_right', label: "S'ouvre vers l'intérieur, pentures à la fin" },
  { value: 'out_left', label: "S'ouvre vers l'extérieur, pentures au début" },
  { value: 'out_right', label: "S'ouvre vers l'extérieur, pentures à la fin" },
  { value: 'sliding', label: 'Coulissante (pas de battant)' },
  { value: '', label: 'À confirmer' },
];
const directionLabel = (v) => (DIRECTION_OPTIONS.find((d) => d.value === v) || {}).label || 'À confirmer';

const field = 'bg-gray-800 border-gray-700 text-white';
const sel = 'h-10 w-full rounded-md bg-gray-800 border border-gray-700 text-white px-3 text-sm';
const label = 'block text-xs font-medium text-gray-400 mb-1';

// ---------- Convertisseur de mesures (visible dans l'outil) ----------
function MeasureConverter() {
  const [raw, setRaw] = useState('74 3/8');
  const v = parseMeasure(raw);
  const cm = inchesToCm(v);
  return (
    <section className="bg-gray-900 border border-gray-800 rounded-2xl p-4" data-testid="plan-converter">
      <h3 className="text-sm font-bold text-white mb-3">Convertisseur de mesures</h3>
      <label className={label}>Mesure en pouces (fractions acceptées, ex. 74 3/8 ou 6'2)</label>
      <Input data-testid="converter-input" className={field} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="74 3/8" />
      {v !== null ? (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-3 text-center">
          <div className="bg-gray-800 rounded-lg p-2"><span className="block text-[11px] text-gray-400">Pouces (fraction)</span><strong className="text-white text-sm">{formatMeasure(v)}</strong></div>
          <div className="bg-gray-800 rounded-lg p-2"><span className="block text-[11px] text-gray-400">Pouces (décimal)</span><strong className="text-white text-sm">{v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')} po</strong></div>
          <div className="bg-gray-800 rounded-lg p-2"><span className="block text-[11px] text-gray-400">Pieds-pouces</span><strong className="text-white text-sm">{formatFeetInches(v)}</strong></div>
          <div className="bg-gray-800 rounded-lg p-2"><span className="block text-[11px] text-gray-400">Centimètres</span><strong className="text-white text-sm">{cm.toFixed(2).replace('.', ',')} cm</strong></div>
          <div className="bg-gray-800 rounded-lg p-2"><span className="block text-[11px] text-gray-400">Millimètres / Mètres</span><strong className="text-white text-sm">{Math.round(cm * 10)} mm · {(cm / 100).toFixed(3).replace('.', ',')} m</strong></div>
        </div>
      ) : (
        <p className="text-sm text-red-400 mt-2">Mesure non reconnue. Exemples valides : 32, 74 3/8, 2 1/4, 6'2.</p>
      )}
    </section>
  );
}

export default function AdminPlans() {
  const [planType, setPlanType] = useState('porte');
  const [form, setForm] = useState(EXAMPLE);
  const [roomForm, setRoomForm] = useState(EXAMPLE_ROOM);
  const [roomView, setRoomView] = useState('dessus');
  const [editingId, setEditingId] = useState(null);
  const [plans, setPlans] = useState([]);
  const [saving, setSaving] = useState(false);
  const [quoteLines, setQuoteLines] = useState([]);
  const [newSymbolKind, setNewSymbolKind] = useState('prise');

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setHinge = (i, patch) =>
    setForm((f) => ({ ...f, hinges: f.hinges.map((h, j) => (j === i ? { ...h, ...patch } : h)) }));
  const setRoom = (k, v) => setRoomForm((f) => ({ ...f, [k]: v }));
  const setOpening = (i, patch) =>
    setRoomForm((f) => ({ ...f, openings: f.openings.map((o, j) => (j === i ? { ...o, ...patch } : o)) }));
  const setSymbol = (i, patch) =>
    setRoomForm((f) => ({ ...f, symbols: (f.symbols || []).map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const setQuoteLine = (i, patch) =>
    setQuoteLines((lines) => lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const loadPlans = async () => {
    try {
      const res = await adminApi.getPlans();
      setPlans(Array.isArray(res.data) ? res.data : []);
    } catch (_) {
      // Liste non critique : le formulaire reste utilisable hors-ligne visuelle.
      setPlans([]);
    }
  };
  useEffect(() => { loadPlans(); }, []);

  // ---------- Porte : cotes calculées ----------
  const calc = useMemo(() => {
    const W = parseMeasure(form.width);
    const H = parseMeasure(form.height);
    const handleBottom = parseMeasure(form.handle_from_bottom);
    const handleEdge = parseMeasure(form.handle_from_edge);
    const hinges = (form.hinges || []).map((h, i) => {
      const v = parseMeasure(h.value);
      if (v === null || H === null) return { ...h, index: i, inches: v, fromTop: null, fromBottom: null };
      const fromTop = h.reference === 'bottom' ? H - v : v;
      return { ...h, index: i, inches: v, fromTop, fromBottom: H - fromTop };
    });
    const sorted = [...hinges].filter((h) => h.fromTop !== null).sort((a, b) => a.fromTop - b.fromTop);
    const entraxes = [];
    for (let i = 1; i < sorted.length; i += 1) entraxes.push(sorted[i].fromTop - sorted[i - 1].fromTop);
    return {
      W, H, handleBottom, handleEdge, hinges, sorted, entraxes,
      handleFromTop: H !== null && handleBottom !== null ? H - handleBottom : null,
      valid: W !== null && W > 0 && H !== null && H > 0,
    };
  }, [form]);

  // ---------- Salle : cotes calculées ----------
  const roomCalc = useMemo(() => {
    const L = parseMeasure(roomForm.length);
    const D = parseMeasure(roomForm.width);
    const H = parseMeasure(roomForm.ceiling_height);
    const openings = (roomForm.openings || []).map((o, i) => ({ ...computeOpening(o, L, D), index: i }));
    const symbols = (roomForm.symbols || []).map((s, i) => ({ ...computeSymbol(s, L, D, H), index: i }));
    return {
      L, D, H, openings, symbols,
      areaSqFt: L !== null && D !== null ? (L * D) / 144 : null,
      areaSqM: L !== null && D !== null ? (L * D * 0.00064516) : null,
      valid: L !== null && L > 0 && D !== null && D > 0 && H !== null && H > 0,
      openingsValid: openings.every((o) => o.valid),
    };
  }, [roomForm]);

  // ---------- Matériaux + soumission (v3) ----------
  const materials = useMemo(() => {
    if (planType === 'salle') {
      return roomCalc.valid
        ? computeRoomMaterials(roomCalc.L, roomCalc.D, roomCalc.H, roomCalc.openings, roomCalc.symbols)
        : [];
    }
    return calc.valid
      ? computeDoorMaterials(calc.W, calc.H, calc.sorted.length)
      : [];
  }, [planType, roomCalc, calc]);

  const quoteTotals = useMemo(() => computeQuoteTotals(quoteLines), [quoteLines]);

  const normalizedQuoteLines = () => quoteLines
    .filter((l) => String(l.description || '').trim() !== '' || parseMoney(l.quantity) !== 0)
    .map((l) => ({
      description: String(l.description || '').trim(),
      quantity: parseMoney(l.quantity),
      unit: String(l.unit || '').trim(),
      unit_price: Math.max(0, parseMoney(l.unit_price)),
      amount: quoteLineAmount(l),
      kind: l.kind || 'materiau',
    }));

  const generateQuote = () => {
    if (materials.length === 0) { toast.error('Aucun matériau calculé : vérifiez les mesures du plan'); return; }
    setQuoteLines([
      ...materials.map((m) => ({
        description: m.description,
        quantity: String(m.quantity).replace('.', ','),
        unit: m.unit,
        unit_price: '',
        kind: 'materiau',
      })),
      { description: 'Main-d’œuvre', quantity: '', unit: 'h', unit_price: '', kind: 'main_oeuvre' },
    ]);
    toast.success('Soumission générée : prix unitaires à remplir');
  };

  const payloadPorte = () => ({
    name: form.name.trim() || 'Plan de porte',
    client_name: form.client_name.trim(),
    plan_type: 'porte',
    width: form.width, height: form.height,
    width_inches: calc.W, height_inches: calc.H,
    handle_from_bottom: form.handle_from_bottom,
    handle_from_bottom_inches: calc.handleBottom,
    handle_from_edge: form.handle_from_edge,
    handle_from_edge_inches: calc.handleEdge,
    hinge_side: form.hinge_side,
    opening_direction: form.opening_direction,
    hinges: calc.hinges
      .filter((h) => String(h.value).trim() !== '')
      .map((h) => ({ reference: h.reference, value: h.value, inches: h.inches ?? 0 })),
    quote_lines: normalizedQuoteLines(),
    notes: form.notes,
  });

  const payloadRoom = () => ({
    name: roomForm.name.trim() || 'Plan de salle',
    client_name: roomForm.client_name.trim(),
    plan_type: 'salle',
    // Colonnes historiques : longueur et plafond (le détail vit dans `room`).
    width: roomForm.length, height: roomForm.ceiling_height,
    width_inches: roomCalc.L, height_inches: roomCalc.H,
    room: {
      length: roomForm.length, width: roomForm.width, ceiling_height: roomForm.ceiling_height,
      length_inches: roomCalc.L, width_inches: roomCalc.D, ceiling_inches: roomCalc.H,
      openings: roomCalc.openings.map((o) => ({
        kind: o.kind, wall: o.wall, position_mode: o.position_mode, position: o.position,
        position_inches: o.positionInches, width: o.width, width_inches: o.widthInches ?? 0,
        height: o.height, height_inches: o.heightInches ?? 0,
        sill_height: o.sill_height || '', sill_inches: o.sillInches, direction: o.direction || '',
      })),
      symbols: roomCalc.symbols.map((s) => ({
        kind: s.kind, placement: s.placement,
        wall: s.placement === 'mur' ? (s.wall || 'sud') : null,
        position: s.position || '', position_inches: s.positionInches,
        offset: s.offset || '', offset_inches: s.offsetInches,
      })),
    },
    quote_lines: normalizedQuoteLines(),
    notes: roomForm.notes,
  });

  const currentValid = planType === 'salle' ? roomCalc.valid : calc.valid;

  const save = async () => {
    if (planType === 'salle') {
      if (!roomCalc.valid) { toast.error('Longueur, largeur et plafond valides requis (ex. 144, 120 et 96, ou 12\', 10\', 8\')'); return; }
      if (!roomCalc.openingsValid) { toast.error('Une ouverture dépasse son mur ou a des mesures invalides : vérifiez ses cotes'); return; }
      if (!roomCalc.symbols.every((s) => s.valid)) { toast.error('Un symbole est hors de la pièce ou a des mesures invalides : vérifiez ses positions'); return; }
    } else if (!calc.valid) { toast.error('Largeur et hauteur valides requises (ex. 32 et 74 3/8)'); return; }
    setSaving(true);
    try {
      const body = planType === 'salle' ? payloadRoom() : payloadPorte();
      if (editingId) {
        await adminApi.updatePlan(editingId, body);
        toast.success('Plan mis à jour');
      } else {
        const res = await adminApi.createPlan(body);
        setEditingId(res.data?.id || null);
        toast.success('Plan enregistré');
      }
      loadPlans();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Enregistrement impossible : vérifiez la connexion au serveur");
    } finally { setSaving(false); }
  };

  const loadPlan = (p) => {
    setEditingId(p.id);
    setQuoteLines((p.quote_lines || []).map((l) => ({
      description: l.description || '',
      quantity: l.quantity === null || l.quantity === undefined ? '' : String(l.quantity).replace('.', ','),
      unit: l.unit || '',
      unit_price: l.unit_price ? String(l.unit_price).replace('.', ',') : '',
      kind: l.kind || 'materiau',
    })));
    if (p.plan_type === 'salle') {
      const r = p.room || {};
      setPlanType('salle');
      setRoomForm({
        name: p.name || '', client_name: p.client_name || '',
        length: r.length || p.width || '', width: r.width || '', ceiling_height: r.ceiling_height || p.height || '',
        openings: (r.openings && r.openings.length ? r.openings : []).map((o) => ({
          kind: o.kind || 'porte', wall: o.wall || 'sud', position_mode: o.position_mode || 'coin',
          position: o.position || '', width: o.width || '', height: o.height || '',
          sill_height: o.sill_height || '', direction: o.direction || '',
        })),
        symbols: ((r.symbols) || []).map((s) => ({
          kind: s.kind || 'prise', placement: s.placement || 'mur', wall: s.wall || 'sud',
          position: s.position || '', offset: s.offset || '',
        })),
        notes: p.notes || '',
      });
    } else {
      setPlanType('porte');
      setForm({
        name: p.name || '', client_name: p.client_name || '',
        width: p.width || '', height: p.height || '',
        handle_from_bottom: p.handle_from_bottom || '', handle_from_edge: p.handle_from_edge || '',
        hinge_side: p.hinge_side || 'left', opening_direction: p.opening_direction || '',
        hinges: (p.hinges && p.hinges.length ? p.hinges : EXAMPLE.hinges).map((h) => ({ reference: h.reference || 'top', value: h.value || '' })),
        notes: p.notes || '',
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const removePlan = async (p) => {
    if (!window.confirm(`Supprimer le plan « ${p.name || 'Sans nom'} » ? Cette action est irréversible.`)) return;
    try {
      await adminApi.deletePlan(p.id);
      toast.success('Plan supprimé');
      if (editingId === p.id) { setEditingId(null); setForm(EXAMPLE); setRoomForm(EXAMPLE_ROOM); setQuoteLines([]); }
      loadPlans();
    } catch (err) { toast.error(err.response?.data?.detail || 'Suppression impossible'); }
  };

  const newPlan = () => {
    setEditingId(null);
    setQuoteLines([]);
    if (planType === 'salle') setRoomForm({ ...EXAMPLE_ROOM, name: '', client_name: '' });
    else setForm({ ...EXAMPLE, name: '', client_name: '' });
  };

  const loadTemplate = (tpl) => {
    setEditingId(null);
    setQuoteLines([]);
    setPlanType('salle');
    // Copie profonde : le gabarit reste intact pour le prochain usage.
    setRoomForm(JSON.parse(JSON.stringify(tpl.form)));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast.success(`Gabarit chargé : ${tpl.label} (tout est modifiable)`);
  };

  const addSymbol = () => {
    const t = symbolType(newSymbolKind);
    const centrePos = roomCalc.L !== null ? String(Math.round(roomCalc.L / 2)) : '24';
    const centreOffset = t.placement === 'mur'
      ? t.offset
      : (roomCalc.D !== null ? String(Math.round(roomCalc.D / 2)) : '24');
    setRoomForm((f) => ({
      ...f,
      symbols: [...(f.symbols || []), {
        kind: t.kind, placement: t.placement, wall: 'sud',
        position: centrePos, offset: centreOffset,
      }],
    }));
  };

  // ---------- Porte : aperçu SVG à l'échelle ----------
  const svg = useMemo(() => {
    if (!calc.valid) return null;
    const VB_W = 480; const VB_H = 640;
    const scale = Math.min(260 / calc.W, 470 / calc.H);
    const dw = calc.W * scale; const dh = calc.H * scale;
    const x0 = (VB_W - dw) / 2; const y0 = 78;
    const hingeX = form.hinge_side === 'left' ? x0 : x0 + dw - 12;
    const handleSideLeft = form.hinge_side !== 'left';
    const handleX = calc.handleEdge !== null
      ? (handleSideLeft ? x0 + calc.handleEdge * scale : x0 + dw - calc.handleEdge * scale)
      : (handleSideLeft ? x0 + 14 : x0 + dw - 14);
    const handleY = calc.handleBottom !== null ? y0 + dh - calc.handleBottom * scale : y0 + dh / 2;
    return { VB_W, VB_H, scale, dw, dh, x0, y0, hingeX, handleX, handleY };
  }, [calc, form.hinge_side]);

  // ---------- Salle : géométrie de la vue de dessus ----------
  const topGeom = useMemo(() => {
    if (!roomCalc.valid) return null;
    const VB_W = 640; const VB_H = 560;
    const scale = Math.min((VB_W - 190) / roomCalc.L, (VB_H - 180) / roomCalc.D);
    const dw = roomCalc.L * scale; const dh = roomCalc.D * scale;
    const x0 = 78; const y0 = 84;
    // Origine (coin de référence), direction le long du mur, normale vers l'intérieur
    const walls = {
      nord: { ox: x0, oy: y0, dx: 1, dy: 0, nx: 0, ny: 1 },
      sud: { ox: x0, oy: y0 + dh, dx: 1, dy: 0, nx: 0, ny: -1 },
      ouest: { ox: x0, oy: y0, dx: 0, dy: 1, nx: 1, ny: 0 },
      est: { ox: x0 + dw, oy: y0, dx: 0, dy: 1, nx: -1, ny: 0 },
    };
    const pointAt = (wall, tIn, inwardPx = 0) => {
      const w = walls[wall];
      return { x: w.ox + w.dx * tIn * scale + w.nx * inwardPx, y: w.oy + w.dy * tIn * scale + w.ny * inwardPx };
    };
    return { VB_W, VB_H, scale, dw, dh, x0, y0, walls, pointAt };
  }, [roomCalc]);

  // Numérotation d'affichage : P1, P2... pour les portes, F1, F2... pour les fenêtres
  const openingCode = (o) => {
    const same = roomCalc.openings.filter((x) => x.kind === o.kind && x.index <= o.index).length;
    return `${o.kind === 'porte' ? 'P' : 'F'}${same}`;
  };

  // Marqueur d'un symbole : cercle ambre = électricité, carré bleu = plomberie.
  const renderSymbolMarker = (x, y, s, key) => {
    const t = symbolType(s.kind);
    const elec = t.category === 'electricite';
    const fill = elec ? '#fef3c7' : '#dbeafe';
    const stroke = elec ? '#b45309' : '#2563eb';
    return (
      <g key={key}>
        {elec
          ? <circle cx={x} cy={y} r="11" fill={fill} stroke={stroke} strokeWidth="1.6" strokeDasharray={s.placement === 'plafond' ? '3 2' : undefined} />
          : <rect x={x - 11} y={y - 11} width="22" height="22" rx="4" fill={fill} stroke={stroke} strokeWidth="1.6" />}
        <text x={x} y={y + 3.5} textAnchor="middle" fontSize="9" fontWeight="700" fill="#111">{t.code}</text>
      </g>
    );
  };

  const symbolLegendItems = () => {
    const counts = {};
    roomCalc.symbols.forEach((s) => { counts[s.kind] = (counts[s.kind] || 0) + 1; });
    return SYMBOL_TYPES.filter((t) => counts[t.kind]).map((t) => ({ ...t, count: counts[t.kind] }));
  };

  const renderTopView = () => {
    if (!topGeom) return null;
    const g = topGeom;
    return (
      <svg viewBox={`0 0 ${g.VB_W} ${g.VB_H}`} className="w-full h-auto" role="img" aria-label="Plan de la salle vu de dessus">
        {/* Cote longueur (au-dessus, au-delà de la ligne de position du mur nord) */}
        <line x1={g.x0} y1={g.y0 - 46} x2={g.x0 + g.dw} y2={g.y0 - 46} stroke="#111" strokeWidth="1.5" />
        <line x1={g.x0} y1={g.y0 - 54} x2={g.x0} y2={g.y0 - 38} stroke="#111" strokeWidth="1.5" />
        <line x1={g.x0 + g.dw} y1={g.y0 - 54} x2={g.x0 + g.dw} y2={g.y0 - 38} stroke="#111" strokeWidth="1.5" />
        <text x={g.x0 + g.dw / 2} y={g.y0 - 56} textAnchor="middle" fontSize="16" fontWeight="700" fill="#111">{`Longueur ${formatMeasure(roomCalc.L)} · ${formatCm(roomCalc.L)}`}</text>
        {/* Cote largeur (à droite) */}
        <line x1={g.x0 + g.dw + 46} y1={g.y0} x2={g.x0 + g.dw + 46} y2={g.y0 + g.dh} stroke="#111" strokeWidth="1.5" />
        <line x1={g.x0 + g.dw + 38} y1={g.y0} x2={g.x0 + g.dw + 54} y2={g.y0} stroke="#111" strokeWidth="1.5" />
        <line x1={g.x0 + g.dw + 38} y1={g.y0 + g.dh} x2={g.x0 + g.dw + 54} y2={g.y0 + g.dh} stroke="#111" strokeWidth="1.5" />
        <text x={g.x0 + g.dw + 62} y={g.y0 + g.dh / 2} textAnchor="middle" fontSize="16" fontWeight="700" fill="#111" transform={`rotate(-90 ${g.x0 + g.dw + 62} ${g.y0 + g.dh / 2})`}>{`Largeur ${formatMeasure(roomCalc.D)} · ${formatCm(roomCalc.D)}`}</text>
        {/* Boussole */}
        <g>
          <line x1={g.VB_W - 34} y1={g.y0 - 58} x2={g.VB_W - 34} y2={g.y0 - 34} stroke="#111" strokeWidth="1.5" />
          <path d={`M ${g.VB_W - 39} ${g.y0 - 52} L ${g.VB_W - 34} ${g.y0 - 62} L ${g.VB_W - 29} ${g.y0 - 52} Z`} fill="#111" />
          <text x={g.VB_W - 34} y={g.y0 - 18} textAnchor="middle" fontSize="13" fontWeight="700" fill="#111">N</text>
        </g>
        {/* Murs */}
        <rect x={g.x0} y={g.y0} width={g.dw} height={g.dh} fill="#f8fafc" stroke="#111" strokeWidth="5" />
        <text x={g.x0 + g.dw / 2} y={g.y0 + g.dh / 2 - 6} textAnchor="middle" fontSize="14" fontWeight="600" fill="#334155">{roomForm.name || 'Salle'}</text>
        <text x={g.x0 + g.dw / 2} y={g.y0 + g.dh / 2 + 16} textAnchor="middle" fontSize="12" fill="#64748b">{`Surface ${roomCalc.areaSqFt !== null ? roomCalc.areaSqFt.toFixed(1).replace('.', ',') : '—'} pi² · ${roomCalc.areaSqM !== null ? roomCalc.areaSqM.toFixed(2).replace('.', ',') : '—'} m²`}</text>
        {/* Ouvertures */}
        {roomCalc.openings.filter((o) => o.valid).map((o) => {
          const w = g.walls[o.wall];
          const a = g.pointAt(o.wall, o.startInches);
          const b = g.pointAt(o.wall, o.endInches);
          const mid = g.pointAt(o.wall, o.startInches + o.widthInches / 2, 18);
          const code = openingCode(o);
          // Ligne de cote de position : du coin de référence au début de l'ouverture
          const p0 = g.pointAt(o.wall, 0, -18);
          const p1 = g.pointAt(o.wall, o.startInches, -18);
          const pMid = g.pointAt(o.wall, o.startInches / 2, -30);
          const elements = [
            <line key="gap" x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#fff" strokeWidth="7" />,
          ];
          if (o.startInches > 0.01) {
            elements.push(<line key="pos" x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="#b45309" strokeWidth="1" />);
            elements.push(<text key="pos-t" x={pMid.x} y={pMid.y} textAnchor="middle" fontSize="10.5" fill="#b45309">{formatMeasure(o.startInches)}</text>);
          }
          if (o.kind === 'fenetre') {
            const a2 = g.pointAt(o.wall, o.startInches, 3.5);
            const b2 = g.pointAt(o.wall, o.endInches, 3.5);
            const a3 = g.pointAt(o.wall, o.startInches, -3.5);
            const b3 = g.pointAt(o.wall, o.endInches, -3.5);
            elements.push(<line key="w1" x1={a2.x} y1={a2.y} x2={b2.x} y2={b2.y} stroke="#2563eb" strokeWidth="1.6" />);
            elements.push(<line key="w2" x1={a3.x} y1={a3.y} x2={b3.x} y2={b3.y} stroke="#2563eb" strokeWidth="1.6" />);
            elements.push(<line key="w3" x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#2563eb" strokeWidth="1" />);
          } else if (o.direction === 'sliding') {
            const a2 = g.pointAt(o.wall, o.startInches, 6);
            const b2 = g.pointAt(o.wall, o.endInches, 6);
            elements.push(<line key="leaf" x1={a2.x} y1={a2.y} x2={b2.x} y2={b2.y} stroke="#111" strokeWidth="2.5" />);
          } else if (o.direction && o.direction !== '') {
            const hingeAtStart = o.direction.endsWith('_left');
            const swingIn = o.direction.startsWith('in');
            const hinge = hingeAtStart ? a : b;
            const closed = {
              x: hinge.x + (hingeAtStart ? w.dx : -w.dx) * o.widthInches * g.scale,
              y: hinge.y + (hingeAtStart ? w.dy : -w.dy) * o.widthInches * g.scale,
            };
            const openVec = swingIn ? { x: w.nx, y: w.ny } : { x: -w.nx, y: -w.ny };
            const open = { x: hinge.x + openVec.x * o.widthInches * g.scale, y: hinge.y + openVec.y * o.widthInches * g.scale };
            const closedVec = { x: closed.x - hinge.x, y: closed.y - hinge.y };
            const cross = closedVec.x * openVec.y - closedVec.y * openVec.x;
            const sweep = cross > 0 ? 1 : 0;
            elements.push(<path key="arc" d={`M ${closed.x} ${closed.y} A ${o.widthInches * g.scale} ${o.widthInches * g.scale} 0 0 ${sweep} ${open.x} ${open.y}`} fill="none" stroke="#111" strokeWidth="1.2" />);
            elements.push(<line key="leaf" x1={hinge.x} y1={hinge.y} x2={open.x} y2={open.y} stroke="#111" strokeWidth="2.5" />);
          } else {
            elements.push(<line key="leaf" x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#111" strokeWidth="2.5" />);
          }
          elements.push(<text key="lbl" x={mid.x} y={mid.y} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={o.kind === 'fenetre' ? '#2563eb' : '#111'}>{`${code} · ${formatMeasure(o.widthInches)}`}</text>);
          return <g key={o.index}>{elements}</g>;
        })}
        {/* Symboles électricité et plomberie */}
        {roomCalc.symbols.filter((s) => s.valid).map((s) => {
          let pt;
          if (s.placement === 'mur') pt = g.pointAt(s.wall || 'sud', s.positionInches, 16);
          else pt = { x: g.x0 + s.positionInches * g.scale, y: g.y0 + s.offsetInches * g.scale };
          return renderSymbolMarker(pt.x, pt.y, s, `sym-${s.index}`);
        })}
      </svg>
    );
  };

  // ---------- Salle : élévations (vues de l'intérieur, mur par mur) ----------
  const elevationStart = (wall, o) => {
    // Vue de l'intérieur : nord et est se lisent depuis le coin de référence,
    // sud et ouest sont inversés (le coin de référence apparaît à droite).
    if (wall === 'nord' || wall === 'est') return o.startInches;
    return o.wallLengthInches - o.endInches;
  };

  const renderElevation = (wall) => {
    const wallLen = wallLengthInches(wall, roomCalc.L, roomCalc.D);
    if (wallLen === null || roomCalc.H === null) return null;
    const VB_W = 640; const VB_H = 300;
    const scale = Math.min((VB_W - 130) / wallLen, 185 / roomCalc.H);
    const ww = wallLen * scale; const wh = roomCalc.H * scale;
    const x0 = (VB_W - ww) / 2; const y0 = 56; const yFloor = y0 + wh;
    const ops = roomCalc.openings.filter((o) => o.valid && o.wall === wall);
    return (
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="w-full h-auto" role="img" aria-label={`Élévation du mur ${WALL_LABELS[wall]}`}>
        <line x1={x0} y1={y0 - 24} x2={x0 + ww} y2={y0 - 24} stroke="#111" strokeWidth="1.5" />
        <text x={x0 + ww / 2} y={y0 - 32} textAnchor="middle" fontSize="14" fontWeight="700" fill="#111">{`Mur ${formatMeasure(wallLen)} · ${formatCm(wallLen)}`}</text>
        <line x1={x0 + ww + 26} y1={y0} x2={x0 + ww + 26} y2={yFloor} stroke="#111" strokeWidth="1.5" />
        <text x={x0 + ww + 40} y={y0 + wh / 2} textAnchor="middle" fontSize="13" fontWeight="700" fill="#111" transform={`rotate(-90 ${x0 + ww + 40} ${y0 + wh / 2})`}>{`Plafond ${formatMeasure(roomCalc.H)}`}</text>
        <rect x={x0} y={y0} width={ww} height={wh} fill="#f8fafc" stroke="#111" strokeWidth="2.5" />
        <line x1={x0 - 14} y1={yFloor} x2={x0 + ww + 14} y2={yFloor} stroke="#111" strokeWidth="3" />
        {ops.map((o) => {
          const ex = x0 + elevationStart(wall, o) * scale;
          const ow = o.widthInches * scale;
          const code = openingCode(o);
          if (o.kind === 'porte') {
            const oh = o.heightInches * scale;
            return (
              <g key={o.index}>
                <rect x={ex} y={yFloor - oh} width={ow} height={oh} fill="#fff" stroke="#111" strokeWidth="2" />
                <circle cx={ex + (elevationStart(wall, o) === o.startInches ? ow - 7 : 7)} cy={yFloor - oh / 2} r="3" fill="#111" />
                <text x={ex + ow / 2} y={yFloor - oh - 8} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#111">{`${code} · ${formatMeasure(o.widthInches)} × ${formatMeasure(o.heightInches)}`}</text>
                <line x1={x0} y1={yFloor + 22} x2={ex} y2={yFloor + 22} stroke="#b45309" strokeWidth="1" />
                {elevationStart(wall, o) > 0.01 && <text x={x0 + elevationStart(wall, o) * scale / 2} y={yFloor + 36} textAnchor="middle" fontSize="10.5" fill="#b45309">{formatMeasure(elevationStart(wall, o))}</text>}
              </g>
            );
          }
          const sill = o.sillInches || 0;
          const wy = yFloor - (sill + o.heightInches) * scale;
          const oh = o.heightInches * scale;
          return (
            <g key={o.index}>
              <rect x={ex} y={wy} width={ow} height={oh} fill="#dbeafe" stroke="#2563eb" strokeWidth="2" />
              <line x1={ex + ow / 2} y1={wy} x2={ex + ow / 2} y2={wy + oh} stroke="#2563eb" strokeWidth="1" />
              <line x1={ex} y1={wy + oh / 2} x2={ex + ow} y2={wy + oh / 2} stroke="#2563eb" strokeWidth="1" />
              <text x={ex + ow / 2} y={wy - 8} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#2563eb">{`${code} · ${formatMeasure(o.widthInches)} × ${formatMeasure(o.heightInches)}`}</text>
              <text x={ex + ow + 6} y={yFloor - sill * scale - oh / 2 + 4} fontSize="10.5" fill="#2563eb">{`seuil ${formatMeasure(sill)}`}</text>
            </g>
          );
        })}
        {/* Symboles : ceux du mur à leur hauteur réelle; plafond/plancher
            projetés sur les élévations nord et sud. */}
        {roomCalc.symbols.filter((s) => s.valid).map((s) => {
          if (s.placement === 'mur') {
            if ((s.wall || 'sud') !== wall) return null;
            const ex = x0 + elevationStart(wall, { startInches: s.positionInches, endInches: s.positionInches, wallLengthInches: wallLen }) * scale;
            const ey = yFloor - (s.offsetInches ?? 12) * scale;
            return renderSymbolMarker(ex, Math.min(Math.max(ey, y0 + 12), yFloor - 12), s, `sym-${s.index}`);
          }
          if (wall !== 'nord' && wall !== 'sud') return null;
          const ex = x0 + s.positionInches * scale;
          const ey = s.placement === 'plafond' ? y0 + 14 : yFloor - 14;
          return renderSymbolMarker(ex, ey, s, `sym-${s.index}`);
        })}
        {ops.length === 0 && roomCalc.symbols.length === 0 && <text x={x0 + ww / 2} y={y0 + wh / 2} textAnchor="middle" fontSize="12" fill="#64748b">Aucune ouverture sur ce mur</text>}
      </svg>
    );
  };

  // ---------- Salle : coupe verticale (hauteurs réelles, éléments projetés) ----------
  const renderSection = () => {
    if (!roomCalc.valid) return null;
    const VB_W = 640; const VB_H = 340;
    const scale = Math.min((VB_W - 170) / roomCalc.L, 210 / roomCalc.H);
    const ww = roomCalc.L * scale; const wh = roomCalc.H * scale;
    const x0 = 60; const yFloor = 70 + wh; const y0 = yFloor - wh;
    const door = roomCalc.openings.find((o) => o.valid && o.kind === 'porte');
    const win = roomCalc.openings.find((o) => o.valid && o.kind === 'fenetre');
    return (
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="w-full h-auto" role="img" aria-label="Coupe verticale de la salle">
        <text x={x0} y={30} fontSize="13" fill="#334155">Coupe A–A : hauteurs réelles, porte et fenêtre projetées sur le plan de coupe</text>
        <rect x={x0} y={y0} width={ww} height={wh} fill="#f8fafc" stroke="#111" strokeWidth="2" />
        <line x1={x0 - 12} y1={yFloor} x2={x0 + ww + 12} y2={yFloor} stroke="#111" strokeWidth="3.5" />
        <line x1={x0} y1={y0} x2={x0 + ww} y2={y0} stroke="#111" strokeWidth="3" />
        <line x1={x0 + ww + 30} y1={y0} x2={x0 + ww + 30} y2={yFloor} stroke="#111" strokeWidth="1.5" />
        <text x={x0 + ww + 46} y={yFloor - wh / 2} textAnchor="middle" fontSize="13" fontWeight="700" fill="#111" transform={`rotate(-90 ${x0 + ww + 46} ${yFloor - wh / 2})`}>{`Plafond ${formatMeasure(roomCalc.H)} · ${formatCm(roomCalc.H)}`}</text>
        {door && (
          <g>
            <rect x={x0 + 26} y={yFloor - door.heightInches * scale} width={door.widthInches * scale} height={door.heightInches * scale} fill="#fff" stroke="#111" strokeWidth="2" />
            <text x={x0 + 26 + (door.widthInches * scale) / 2} y={yFloor - door.heightInches * scale - 8} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#111">{`${openingCode(door)} · porte ${formatMeasure(door.heightInches)}`}</text>
          </g>
        )}
        {win && (
          <g>
            <rect x={x0 + ww - 26 - win.widthInches * scale} y={yFloor - ((win.sillInches || 0) + win.heightInches) * scale} width={win.widthInches * scale} height={win.heightInches * scale} fill="#dbeafe" stroke="#2563eb" strokeWidth="2" />
            <line x1={x0 + ww - 26 - win.widthInches * scale} y1={yFloor - (win.sillInches || 0) * scale} x2={x0 + ww - 26} y2={yFloor - (win.sillInches || 0) * scale} stroke="#2563eb" strokeWidth="1.2" strokeDasharray="4 3" />
            <text x={x0 + ww - 26 - (win.widthInches * scale) / 2} y={yFloor - ((win.sillInches || 0) + win.heightInches) * scale - 8} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#2563eb">{`${openingCode(win)} · fenêtre ${formatMeasure(win.heightInches)}, seuil ${formatMeasure(win.sillInches || 0)}`}</text>
          </g>
        )}
        {!door && !win && <text x={x0 + ww / 2} y={y0 + wh / 2} textAnchor="middle" fontSize="12" fill="#64748b">Ajoutez une porte ou une fenêtre pour la voir en coupe</text>}
      </svg>
    );
  };

  // ---------- Salle : aperçu 3D (isométrique SVG, sans librairie 3D) ----------
  const renderIso = () => {
    if (!roomCalc.valid) return null;
    const { L, D, H } = roomCalc;
    const s = Math.min(300 / (L + D), 150 / H) * 1.55;
    const cos = Math.cos(Math.PI / 6); const sin = Math.sin(Math.PI / 6);
    const ox = 320; const oy = 108;
    // Point 3D (x = est, y = sud, z = hauteur) -> point SVG isométrique
    const P = (x, y, z) => ({ x: ox + (x - y) * cos * s, y: oy + (x + y) * sin * s - z * s });
    const poly = (pts, fill, stroke, extra = {}) => (
      <polygon points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill={fill} stroke={stroke} strokeWidth="1.5" {...extra} />
    );
    const openingQuad = (o, fill, stroke, dashed) => {
      let pts;
      const z0 = o.kind === 'fenetre' ? (o.sillInches || 0) : 0;
      const z1 = z0 + o.heightInches;
      if (o.wall === 'nord') pts = [P(o.startInches, 0, z0), P(o.endInches, 0, z0), P(o.endInches, 0, z1), P(o.startInches, 0, z1)];
      else if (o.wall === 'ouest') pts = [P(0, o.startInches, z0), P(0, o.endInches, z0), P(0, o.endInches, z1), P(0, o.startInches, z1)];
      else if (o.wall === 'sud') pts = [P(o.startInches, D, z0), P(o.endInches, D, z0), P(o.endInches, D, z1), P(o.startInches, D, z1)];
      else pts = [P(L, o.startInches, z0), P(L, o.endInches, z0), P(L, o.endInches, z1), P(L, o.startInches, z1)];
      return poly(pts, fill, stroke, dashed ? { strokeDasharray: '5 4', fillOpacity: 0.25 } : { fillOpacity: 0.9 });
    };
    const backWalls = roomCalc.openings.filter((o) => o.valid && (o.wall === 'nord' || o.wall === 'ouest'));
    const frontWalls = roomCalc.openings.filter((o) => o.valid && (o.wall === 'sud' || o.wall === 'est'));
    return (
      <svg viewBox="0 0 640 430" className="w-full h-auto" role="img" aria-label="Aperçu 3D isométrique de la salle">
        <text x="320" y="24" textAnchor="middle" fontSize="13" fill="#334155">Aperçu 3D (isométrique) — murs pleins : nord et ouest; murs sud et est en contour</text>
        {/* Plancher */}
        {poly([P(0, 0, 0), P(L, 0, 0), P(L, D, 0), P(0, D, 0)], '#e2e8f0', '#111')}
        {/* Mur nord (fond, y=0) et mur ouest (fond, x=0) */}
        {poly([P(0, 0, 0), P(L, 0, 0), P(L, 0, H), P(0, 0, H)], '#f1f5f9', '#111')}
        {poly([P(0, 0, 0), P(0, D, 0), P(0, D, H), P(0, 0, H)], '#e8edf3', '#111')}
        {backWalls.map((o) => <g key={o.index}>{openingQuad(o, o.kind === 'fenetre' ? '#93c5fd' : '#fff', o.kind === 'fenetre' ? '#2563eb' : '#111', false)}</g>)}
        {/* Murs sud et est : contours seulement pour voir l'intérieur */}
        {poly([P(0, D, 0), P(L, D, 0), P(L, D, H), P(0, D, H)], 'none', '#94a3b8', { strokeDasharray: '6 4' })}
        {poly([P(L, 0, 0), P(L, D, 0), P(L, D, H), P(L, 0, H)], 'none', '#94a3b8', { strokeDasharray: '6 4' })}
        {frontWalls.map((o) => <g key={o.index}>{openingQuad(o, o.kind === 'fenetre' ? '#93c5fd' : '#fff', o.kind === 'fenetre' ? '#2563eb' : '#111', true)}</g>)}
        <text x="320" y="416" textAnchor="middle" fontSize="12" fill="#64748b">{`${formatMeasure(L)} × ${formatMeasure(D)} · plafond ${formatMeasure(H)} · ${formatCm(L)} × ${formatCm(D)}`}</text>
      </svg>
    );
  };

  // ---------- Porte : dessin SVG (partagé aperçu écran + fiche PDF) ----------
  const renderDoorSvg = () => {
    if (!svg) return null;
    // Étiquette de poignée : placée à l'intérieur de la porte, du côté libre
    // (à gauche de la poignée si elle est à droite, et inversement), pour ne
    // jamais toucher le bord de la porte ni la ligne de cote de la hauteur.
    // Si la porte est trop étroite, repli sous la poignée, centrée mais
    // bornée à l'intérieur de la porte.
    const handleLabel = `Poignée ${formatMeasure(calc.handleBottom)} du bas`;
    const handleLabelW = handleLabel.length * 6.9;
    const handleOnRight = svg.handleX > svg.x0 + svg.dw / 2;
    let handleLabelX; let handleLabelAnchor; let handleLabelY;
    if (handleOnRight && svg.handleX - 16 - handleLabelW >= svg.x0 + 8) {
      handleLabelX = svg.handleX - 16; handleLabelAnchor = 'end'; handleLabelY = svg.handleY + 4;
    } else if (!handleOnRight && svg.handleX + 16 + handleLabelW <= svg.x0 + svg.dw - 8) {
      handleLabelX = svg.handleX + 16; handleLabelAnchor = 'start'; handleLabelY = svg.handleY + 4;
    } else {
      handleLabelX = Math.min(Math.max(svg.handleX, svg.x0 + handleLabelW / 2 + 6), svg.x0 + svg.dw - handleLabelW / 2 - 6);
      handleLabelAnchor = 'middle'; handleLabelY = svg.handleY + 30;
    }
    return (
        <svg viewBox={`0 0 ${svg.VB_W} ${svg.VB_H}`} className="w-full h-auto" role="img" aria-label="Aperçu du plan de porte à l'échelle">
          <line x1={svg.x0} y1={svg.y0 - 28} x2={svg.x0 + svg.dw} y2={svg.y0 - 28} stroke="#111" strokeWidth="1.5" />
          <line x1={svg.x0} y1={svg.y0 - 36} x2={svg.x0} y2={svg.y0 - 20} stroke="#111" strokeWidth="1.5" />
          <line x1={svg.x0 + svg.dw} y1={svg.y0 - 36} x2={svg.x0 + svg.dw} y2={svg.y0 - 20} stroke="#111" strokeWidth="1.5" />
          <text x={svg.x0 + svg.dw / 2} y={svg.y0 - 38} textAnchor="middle" fontSize="17" fontWeight="700" fill="#111">{`Largeur ${formatMeasure(calc.W)}`}</text>
          <line x1={svg.x0 + svg.dw + 30} y1={svg.y0} x2={svg.x0 + svg.dw + 30} y2={svg.y0 + svg.dh} stroke="#111" strokeWidth="1.5" />
          <line x1={svg.x0 + svg.dw + 22} y1={svg.y0} x2={svg.x0 + svg.dw + 38} y2={svg.y0} stroke="#111" strokeWidth="1.5" />
          <line x1={svg.x0 + svg.dw + 22} y1={svg.y0 + svg.dh} x2={svg.x0 + svg.dw + 38} y2={svg.y0 + svg.dh} stroke="#111" strokeWidth="1.5" />
          <text x={svg.x0 + svg.dw + 48} y={svg.y0 + svg.dh / 2} textAnchor="middle" fontSize="17" fontWeight="700" fill="#111" transform={`rotate(-90 ${svg.x0 + svg.dw + 48} ${svg.y0 + svg.dh / 2})`}>{`Hauteur ${formatMeasure(calc.H)}`}</text>
          <rect x={svg.x0} y={svg.y0} width={svg.dw} height={svg.dh} fill="#f8fafc" stroke="#111" strokeWidth="3" />
          {calc.sorted.map((h, i) => {
            const y = svg.y0 + h.fromTop * svg.scale;
            const labelX = form.hinge_side === 'left' ? svg.x0 + 18 : svg.x0 + svg.dw - 18;
            const anchor = form.hinge_side === 'left' ? 'start' : 'end';
            return (
              <g key={i}>
                <rect x={svg.hingeX} y={y - 11} width="12" height="22" fill="#d4af37" stroke="#111" strokeWidth="1.5" />
                <text x={labelX} y={y + 4} textAnchor={anchor} fontSize="12.5" fill="#111">{`P${i + 1} ${formatMeasure(h.fromTop)} du haut`}</text>
              </g>
            );
          })}
          <circle cx={svg.handleX} cy={svg.handleY} r="9" fill="#fff" stroke="#111" strokeWidth="2.5" />
          <circle cx={svg.handleX} cy={svg.handleY} r="2.5" fill="#111" />
          <text x={handleLabelX} y={handleLabelY} textAnchor={handleLabelAnchor} fontSize="12.5" fill="#111">{handleLabel}</text>
          {form.notes ? <text x={svg.VB_W / 2} y={svg.VB_H - 12} textAnchor="middle" fontSize="12" fill="#555">{form.notes}</text> : null}
        </svg>
    );
  };

  // ---------- Fiche PDF (vue d'impression dédiée, via le portail du body) ----------
  // Le bouton « Exporter en PDF » ouvre l'aperçu d'impression du navigateur
  // sur cette feuille seulement; l'utilisateur y choisit « Enregistrer en PDF ».
  const exportPdf = () => {
    if (!currentValid) { toast.error('Plan incomplet : vérifiez les mesures avant l\'export'); return; }
    const prevTitle = document.title;
    const planName = (planType === 'salle' ? roomForm.name : form.name) || 'plan';
    document.title = `Fiche de plan - ${planName} - Deco Touche`;
    const restore = () => { document.title = prevTitle; window.removeEventListener('afterprint', restore); };
    window.addEventListener('afterprint', restore);
    window.setTimeout(restore, 120000);
    window.print();
  };

  const renderPrintSheet = () => {
    if (!currentValid || typeof document === 'undefined') return null;
    const today = new Date().toLocaleDateString('fr-CA', { year: 'numeric', month: 'long', day: 'numeric' });
    const isRoom = planType === 'salle';
    const projName = (isRoom ? roomForm.name : form.name) || (isRoom ? 'Plan de salle' : 'Plan de porte');
    const clientName = (isRoom ? roomForm.client_name : form.client_name) || '';
    const notes = isRoom ? roomForm.notes : form.notes;
    const convRows = isRoom
      ? [conversionRow('Longueur', roomCalc.L), conversionRow('Largeur', roomCalc.D), conversionRow('Hauteur de plafond', roomCalc.H)]
      : [conversionRow('Largeur', calc.W), conversionRow('Hauteur', calc.H),
        ...(calc.handleBottom !== null ? [conversionRow('Centre de poignée — du bas', calc.handleBottom)] : []),
        ...(calc.handleEdge !== null ? [conversionRow('Centre de poignée — du bord', calc.handleEdge)] : [])];
    const th = { border: '1px solid #111', padding: '5px 8px', textAlign: 'left', background: '#f1f5f9', fontSize: '12px' };
    const td = { border: '1px solid #111', padding: '5px 8px', fontSize: '12px' };
    const head = (subtitle) => (
      <div style={{ borderBottom: '2.5px solid #111', paddingBottom: '8px', marginBottom: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <strong style={{ fontSize: '17px' }}>Déco Touché — Fiche de plan</strong>
          <span style={{ fontSize: '12px' }}>{today}</span>
        </div>
        <div style={{ fontSize: '13px', marginTop: '4px' }}>
          <strong>{projName}</strong>{clientName ? ` — Client : ${clientName}` : ''} · {isRoom ? 'Salle / Pièce' : 'Porte'}{subtitle ? ` · ${subtitle}` : ''}
        </div>
      </div>
    );
    const convTable = (
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead><tr>{['Mesure', 'Pouces (fraction)', 'Pouces (décimal)', 'Pieds-pouces', 'Centimètres', 'Millimètres', 'Mètres'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>
          {convRows.map((r) => (
            <tr key={r.label}><td style={td}>{r.label}</td><td style={td}>{r.frac}</td><td style={td}>{r.dec}</td><td style={td}>{r.feet}</td><td style={td}>{r.cm}</td><td style={td}>{r.mm}</td><td style={td}>{r.m}</td></tr>
          ))}
        </tbody>
      </table>
    );
    const notesBlock = notes ? (
      <div style={{ marginTop: '16px' }}>
        <h3 style={{ fontSize: '14px', margin: '0 0 6px' }}>Notes</h3>
        <p style={{ fontSize: '12.5px', margin: 0 }}>{notes}</p>
      </div>
    ) : null;
    const legendItems = isRoom ? symbolLegendItems() : [];
    const legendBlock = legendItems.length > 0 ? (
      <div style={{ marginTop: '16px' }}>
        <h3 style={{ fontSize: '14px', margin: '0 0 6px' }}>Légende des symboles (électricité et plomberie)</h3>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <tbody>
            {legendItems.map((t) => (
              <tr key={t.kind}>
                <td style={{ ...td, width: '60px' }}><strong>{t.code}</strong></td>
                <td style={td}>{t.label} ({t.category === 'electricite' ? 'électricité' : 'plomberie'})</td>
                <td style={{ ...td, width: '70px' }}>× {t.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ fontSize: '11px', margin: '6px 0 0' }}>Cercle ambre : électricité. Carré bleu : plomberie. Cercle en pointillés : au plafond.</p>
      </div>
    ) : null;
    const materialsPage = materials.length > 0 ? (
      <div className="pps-page">
        {head('Matériaux calculés')}
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead><tr>{['Matériau', 'Quantité estimée', 'Base du calcul'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {materials.map((m) => (
              <tr key={m.description}>
                <td style={td}>{m.description}</td>
                <td style={td}><strong>{formatQty(m.quantity)} {m.unit}</strong></td>
                <td style={td}>{m.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ fontSize: '11px', margin: '8px 0 0' }}>Estimations depuis le plan : plancher avec 10 % de perte, peinture à 350 pi²/gal par couche (apprêt + 2 couches), plinthes nettes des portes. À confirmer sur place avant achat.</p>
        {legendBlock}
      </div>
    ) : null;
    const quotePage = quoteLines.length > 0 ? (
      <div className="pps-page">
        {head('Soumission')}
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead><tr>{['Description', 'Quantité', 'Unité', 'Prix unitaire', 'Montant'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {quoteLines.map((l, i) => (
              <tr key={i}>
                <td style={td}>{l.description}</td>
                <td style={td}>{formatQty(parseMoney(l.quantity))}</td>
                <td style={td}>{l.unit}</td>
                <td style={td}>{parseMoney(l.unit_price) > 0 ? formatMoney(parseMoney(l.unit_price)) : 'À remplir'}</td>
                <td style={td}>{formatMoney(quoteLineAmount(l))}</td>
              </tr>
            ))}
            <tr><td style={td} colSpan="4">Sous-total</td><td style={td}><strong>{formatMoney(quoteTotals.subtotal)}</strong></td></tr>
            <tr><td style={td} colSpan="4">TPS (5 %)</td><td style={td}>{formatMoney(quoteTotals.tps)}</td></tr>
            <tr><td style={td} colSpan="4">TVQ (9,975 %)</td><td style={td}>{formatMoney(quoteTotals.tvq)}</td></tr>
            <tr><td style={td} colSpan="4"><strong>Total</strong></td><td style={td}><strong>{formatMoney(quoteTotals.total)}</strong></td></tr>
          </tbody>
        </table>
        {quoteTotals.subtotal === 0 && <p style={{ fontSize: '11px', margin: '8px 0 0' }}>Prix unitaires à remplir avant envoi au client.</p>}
      </div>
    ) : null;
    return createPortal(
      <div className="plan-print-sheet" data-testid="plan-print-sheet" aria-hidden="true">
        <style>{`
          .plan-print-sheet { display: none; }
          @media print {
            body > *:not(.plan-print-sheet) { display: none !important; }
            .plan-print-sheet { display: block !important; color: #111; background: #fff; font-family: Arial, Helvetica, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .plan-print-sheet .pps-page { page-break-after: always; break-after: page; }
            .plan-print-sheet .pps-page:last-child { page-break-after: auto; break-after: auto; }
            @page { size: A4; margin: 12mm; }
          }
        `}</style>
        {!isRoom && (
          <>
            <div className="pps-page">
              {head('Plan coté')}
              {renderDoorSvg()}
            </div>
            <div className="pps-page">
              {head('Cotes calculées et conversions')}
              <h3 style={{ fontSize: '14px', margin: '0 0 6px' }}>Cotes calculées</h3>
              <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                <tbody>
                  <tr><td style={td}>Dimensions de la porte</td><td style={td}><strong>{formatMeasure(calc.W)} × {formatMeasure(calc.H)}</strong> · {formatCm(calc.W)} × {formatCm(calc.H)}</td></tr>
                  <tr><td style={td}>Côté des pentures</td><td style={td}>{form.hinge_side === 'left' ? 'Pentures à gauche' : 'Pentures à droite'}</td></tr>
                  <tr><td style={td}>Sens d'ouverture</td><td style={td}>{form.opening_direction === 'tirant' ? "Tirant (s'ouvre vers moi)" : form.opening_direction === 'poussant' ? "Poussant (s'ouvre vers l'intérieur)" : 'À confirmer'}</td></tr>
                  {calc.sorted.map((h, i) => (
                    <tr key={i}><td style={td}>Penture {i + 1}</td><td style={td}><strong>{formatMeasure(h.fromTop)}</strong> du haut · <strong>{formatMeasure(h.fromBottom)}</strong> du bas</td></tr>
                  ))}
                  {calc.entraxes.map((e, i) => (
                    <tr key={`e${i}`}><td style={td}>Entraxe pentures {i + 1}–{i + 2}</td><td style={td}><strong>{formatMeasure(e)}</strong></td></tr>
                  ))}
                  {calc.handleFromTop !== null && (
                    <tr><td style={td}>Centre de poignée</td><td style={td}><strong>{formatMeasure(calc.handleBottom)}</strong> du bas · <strong>{formatMeasure(calc.handleFromTop)}</strong> du haut{calc.handleEdge !== null ? <> · <strong>{formatMeasure(calc.handleEdge)}</strong> du bord</> : null}</td></tr>
                  )}
                </tbody>
              </table>
              <h3 style={{ fontSize: '14px', margin: '18px 0 6px' }}>Conversions principales</h3>
              {convTable}
              {notesBlock}
            </div>
          </>
        )}
        {isRoom && (
          <>
            <div className="pps-page">
              {head('Plan vu de dessus')}
              {renderTopView()}
            </div>
            <div className="pps-page">
              {head('Élévations des 4 murs')}
              <div>
                {['nord', 'sud', 'est', 'ouest'].map((wall) => (
                  <div key={wall} style={{ marginBottom: '10px' }}>
                    <h4 style={{ fontSize: '13px', margin: '0 0 4px' }}>{`Élévation — mur ${WALL_LABELS[wall]} (vue de l'intérieur)`}</h4>
                    {renderElevation(wall)}
                  </div>
                ))}
              </div>
            </div>
            <div className="pps-page">
              {head('Coupe verticale et aperçu 3D')}
              {renderSection()}
              <div style={{ marginTop: '12px' }}>{renderIso()}</div>
            </div>
            <div className="pps-page">
              {head('Cotes calculées et conversions')}
              <h3 style={{ fontSize: '14px', margin: '0 0 6px' }}>Cotes calculées</h3>
              <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                <tbody>
                  <tr><td style={td}>Dimensions de la salle</td><td style={td}><strong>{formatMeasure(roomCalc.L)} × {formatMeasure(roomCalc.D)}</strong>, plafond <strong>{formatMeasure(roomCalc.H)}</strong> · {formatCm(roomCalc.L)} × {formatCm(roomCalc.D)}, plafond {formatCm(roomCalc.H)}</td></tr>
                  <tr><td style={td}>Surface</td><td style={td}><strong>{roomCalc.areaSqFt !== null ? `${roomCalc.areaSqFt.toFixed(1).replace('.', ',')} pi²` : '—'}</strong> · <strong>{roomCalc.areaSqM !== null ? `${roomCalc.areaSqM.toFixed(2).replace('.', ',')} m²` : '—'}</strong></td></tr>
                  {roomCalc.openings.map((o) => (
                    <tr key={o.index}>
                      <td style={td}>{openingCode(o)} — {o.kind === 'porte' ? 'Porte' : 'Fenêtre'}, mur {WALL_LABELS[o.wall].toLowerCase()}</td>
                      <td style={td}>{o.valid ? <><strong>{formatMeasure(o.widthInches)} × {formatMeasure(o.heightInches)}</strong>{o.position_mode === 'centre' ? ' · centrée sur le mur' : ` · début à ${formatMeasure(o.startInches)} ${WALL_REFERENCE[o.wall]}, fin à ${formatMeasure(o.endInches)}, reste ${formatMeasure(o.remainingInches)}`}{o.kind === 'fenetre' ? ` · seuil à ${formatMeasure(o.sillInches || 0)} du plancher, haut à ${formatMeasure((o.sillInches || 0) + o.heightInches)}` : ''}{o.kind === 'porte' && o.direction ? ` · ${directionLabel(o.direction).toLowerCase()}` : ''} · {formatCm(o.widthInches)} × {formatCm(o.heightInches)}</> : 'Mesures invalides ou ouverture qui dépasse son mur'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h3 style={{ fontSize: '14px', margin: '18px 0 6px' }}>Conversions principales</h3>
              {convTable}
              {notesBlock}
            </div>
          </>
        )}
        {materialsPage}
        {quotePage}
      </div>,
      document.body,
    );
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6" data-testid="admin-plans">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Ruler className="h-5 w-5 text-gold-500" /> Faire un plan — {planType === 'salle' ? 'Salle / Pièce' : 'Porte'}
        </h2>
        <Button onClick={newPlan} variant="ghost" className="text-gold-500" data-testid="plan-new">
          <FilePlus2 className="h-4 w-4 mr-1" /> Nouveau
        </Button>
      </div>

      {/* Type de plan */}
      <div className="grid grid-cols-2 gap-2" data-testid="plan-type-switch">
        <Button type="button" onClick={() => setPlanType('porte')} className={planType === 'porte' ? 'bg-gold-500 hover:bg-gold-600 text-black font-semibold h-11' : 'bg-gray-800 hover:bg-gray-700 text-gray-200 h-11'} data-testid="plan-type-porte">Porte</Button>
        <Button type="button" onClick={() => setPlanType('salle')} className={planType === 'salle' ? 'bg-gold-500 hover:bg-gold-600 text-black font-semibold h-11' : 'bg-gray-800 hover:bg-gray-700 text-gray-200 h-11'} data-testid="plan-type-salle">Salle / Pièce</Button>
      </div>

      {/* Gabarits prêts (v3) */}
      <section className="bg-gray-900 border border-gray-800 rounded-2xl p-4" data-testid="room-templates">
        <h3 className="text-sm font-bold text-white mb-1">Gabarits prêts</h3>
        <p className="text-xs text-gray-500 mb-3">Dimensions, ouvertures et symboles préplacés. Tout reste modifiable après le chargement.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {ROOM_TEMPLATES.map((tpl) => (
            <button
              key={tpl.key} type="button" onClick={() => loadTemplate(tpl)}
              data-testid={`template-${tpl.key}`}
              className="text-left bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-xl px-3 py-3 min-h-[52px]"
            >
              <span className="block text-sm font-semibold text-white">{tpl.label}</span>
              <span className="block text-xs text-gray-400">{tpl.hint}</span>
            </button>
          ))}
        </div>
      </section>

      <MeasureConverter />

      {planType === 'porte' && (
      <section className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-4">
        <div>
          <label className={label}>Nom du projet</label>
          <Input data-testid="plan-name" className={field} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Plan de porte" />
        </div>
        <div>
          <label className={label}>Client (optionnel)</label>
          <Input data-testid="plan-client" className={field} value={form.client_name} onChange={(e) => set('client_name', e.target.value)} placeholder="Nom du client" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>Largeur (po)</label>
            <Input data-testid="plan-width" className={field} inputMode="text" value={form.width} onChange={(e) => set('width', e.target.value)} placeholder="32" />
          </div>
          <div>
            <label className={label}>Hauteur (po)</label>
            <Input data-testid="plan-height" className={field} inputMode="text" value={form.height} onChange={(e) => set('height', e.target.value)} placeholder="74 3/8" />
          </div>
        </div>
        <p className="text-[11px] text-gray-500">Fractions acceptées : écrivez par exemple 74 3/8, 30 1/8 ou 2 1/4.</p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>Centre de poignée — du bas (po)</label>
            <Input data-testid="plan-handle-bottom" className={field} value={form.handle_from_bottom} onChange={(e) => set('handle_from_bottom', e.target.value)} placeholder="30 1/8" />
          </div>
          <div>
            <label className={label}>Centre de poignée — du bord (po)</label>
            <Input data-testid="plan-handle-edge" className={field} value={form.handle_from_edge} onChange={(e) => set('handle_from_edge', e.target.value)} placeholder="2 1/4" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>Côté des pentures</label>
            <select data-testid="plan-hinge-side" className={sel} value={form.hinge_side} onChange={(e) => set('hinge_side', e.target.value)}>
              <option value="left">Pentures à gauche</option>
              <option value="right">Pentures à droite</option>
            </select>
          </div>
          <div>
            <label className={label}>Sens d'ouverture</label>
            <select data-testid="plan-opening" className={sel} value={form.opening_direction} onChange={(e) => set('opening_direction', e.target.value)}>
              <option value="">À confirmer</option>
              <option value="tirant">Tirant (s'ouvre vers moi)</option>
              <option value="poussant">Poussant (s'ouvre vers l'intérieur)</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <label className={label}>Pentures (3 maximum)</label>
          {form.hinges.map((h, i) => (
            <div key={i} className="flex gap-2 items-center">
              <span className="text-sm text-gray-400 w-16 shrink-0">Penture {i + 1}</span>
              <Input data-testid={`plan-hinge-${i}`} className={field} value={h.value} onChange={(e) => setHinge(i, { value: e.target.value })} placeholder="7" />
              <select data-testid={`plan-hinge-ref-${i}`} className="h-10 rounded-md bg-gray-800 border border-gray-700 text-white px-2 text-sm shrink-0" value={h.reference} onChange={(e) => setHinge(i, { reference: e.target.value })}>
                <option value="top">du haut</option>
                <option value="bottom">du bas</option>
              </select>
              {form.hinges.length > 1 && (
                <button type="button" aria-label="Retirer la penture" className="text-gray-500 hover:text-red-400 p-1" onClick={() => setForm((f) => ({ ...f, hinges: f.hinges.filter((_, j) => j !== i) }))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          {form.hinges.length < 3 && (
            <Button type="button" variant="ghost" className="text-gold-500 px-0" onClick={() => setForm((f) => ({ ...f, hinges: [...f.hinges, { reference: 'top', value: '' }] }))}>
              <Plus className="h-4 w-4 mr-1" /> Ajouter une penture
            </Button>
          )}
        </div>

        <div>
          <label className={label}>Notes</label>
          <Input data-testid="plan-notes" className={field} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Ex. vérifier si les cotes de pentures sont au centre ou au bord de l'entaille" />
        </div>
        {!calc.valid && <p className="text-sm text-red-400">Entrez une largeur et une hauteur valides pour voir le plan et enregistrer.</p>}
      </section>
      )}

      {planType === 'salle' && (
      <section className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-4" data-testid="room-form">
        <div>
          <label className={label}>Nom du projet</label>
          <Input data-testid="room-name" className={field} value={roomForm.name} onChange={(e) => setRoom('name', e.target.value)} placeholder="Plan de salle" />
        </div>
        <div>
          <label className={label}>Client (optionnel)</label>
          <Input data-testid="room-client" className={field} value={roomForm.client_name} onChange={(e) => setRoom('client_name', e.target.value)} placeholder="Nom du client" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={label}>Longueur (ouest-est)</label>
            <Input data-testid="room-length" className={field} value={roomForm.length} onChange={(e) => setRoom('length', e.target.value)} placeholder="144 ou 12'" />
          </div>
          <div>
            <label className={label}>Largeur (nord-sud)</label>
            <Input data-testid="room-width" className={field} value={roomForm.width} onChange={(e) => setRoom('width', e.target.value)} placeholder="120 ou 10'" />
          </div>
          <div>
            <label className={label}>Hauteur de plafond</label>
            <Input data-testid="room-ceiling" className={field} value={roomForm.ceiling_height} onChange={(e) => setRoom('ceiling_height', e.target.value)} placeholder="96 ou 8'" />
          </div>
        </div>
        <p className="text-[11px] text-gray-500">Mesures en pouces avec fractions (144, 74 3/8) ou en pieds (12', 6'2). Les murs nord et sud longent la longueur; les murs est et ouest longent la largeur.</p>

        <div className="space-y-3">
          <label className={label}>Portes et fenêtres</label>
          {roomForm.openings.map((o, i) => {
            const co = roomCalc.openings[i];
            return (
              <div key={i} className="border border-gray-800 rounded-xl p-3 space-y-3 bg-gray-950/40" data-testid={`opening-${i}`}>
                <div className="flex gap-2 items-center">
                  <select data-testid={`opening-kind-${i}`} className="h-10 rounded-md bg-gray-800 border border-gray-700 text-white px-2 text-sm" value={o.kind} onChange={(e) => setOpening(i, { kind: e.target.value })}>
                    <option value="porte">Porte</option>
                    <option value="fenetre">Fenêtre</option>
                  </select>
                  <select data-testid={`opening-wall-${i}`} className="h-10 flex-1 rounded-md bg-gray-800 border border-gray-700 text-white px-2 text-sm" value={o.wall} onChange={(e) => setOpening(i, { wall: e.target.value })}>
                    <option value="nord">Mur nord</option>
                    <option value="sud">Mur sud</option>
                    <option value="est">Mur est</option>
                    <option value="ouest">Mur ouest</option>
                  </select>
                  <button type="button" aria-label="Retirer l'ouverture" className="text-gray-500 hover:text-red-400 p-1" onClick={() => setRoomForm((f) => ({ ...f, openings: f.openings.filter((_, j) => j !== i) }))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={label}>Position</label>
                    <select data-testid={`opening-posmode-${i}`} className={sel} value={o.position_mode} onChange={(e) => setOpening(i, { position_mode: e.target.value })}>
                      <option value="coin">{WALL_REFERENCE[o.wall]}</option>
                      <option value="centre">Centrée sur le mur</option>
                    </select>
                  </div>
                  <div>
                    <label className={label}>Distance du coin (po)</label>
                    <Input data-testid={`opening-pos-${i}`} className={field} value={o.position} disabled={o.position_mode === 'centre'} onChange={(e) => setOpening(i, { position: e.target.value })} placeholder="24" />
                  </div>
                  <div>
                    <label className={label}>Largeur (po)</label>
                    <Input data-testid={`opening-width-${i}`} className={field} value={o.width} onChange={(e) => setOpening(i, { width: e.target.value })} placeholder={o.kind === 'porte' ? '32' : '48'} />
                  </div>
                  <div>
                    <label className={label}>Hauteur (po)</label>
                    <Input data-testid={`opening-height-${i}`} className={field} value={o.height} onChange={(e) => setOpening(i, { height: e.target.value })} placeholder={o.kind === 'porte' ? '80' : '36'} />
                  </div>
                  {o.kind === 'fenetre' && (
                    <div>
                      <label className={label}>Hauteur du seuil, du plancher (po)</label>
                      <Input data-testid={`opening-sill-${i}`} className={field} value={o.sill_height} onChange={(e) => setOpening(i, { sill_height: e.target.value })} placeholder="36" />
                    </div>
                  )}
                  {o.kind === 'porte' && (
                    <div>
                      <label className={label}>Sens d'ouverture</label>
                      <select data-testid={`opening-direction-${i}`} className={sel} value={o.direction} onChange={(e) => setOpening(i, { direction: e.target.value })}>
                        {DIRECTION_OPTIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                      </select>
                    </div>
                  )}
                </div>
                {co && !co.valid && <p className="text-xs text-red-400">Ouverture invalide ou qui dépasse son mur (mur de {co.wallLengthInches !== null ? formatMeasure(co.wallLengthInches) : '—'}). Vérifiez la position et la largeur.</p>}
                {co && co.valid && <p className="text-xs text-gray-500">{`Début à ${formatMeasure(co.startInches)} du coin de référence · fin à ${formatMeasure(co.endInches)} · reste ${formatMeasure(co.remainingInches)} jusqu'à l'autre coin.`}</p>}
              </div>
            );
          })}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="text-gold-500 px-0" onClick={() => setRoomForm((f) => ({ ...f, openings: [...f.openings, { kind: 'porte', wall: 'sud', position_mode: 'coin', position: '', width: '32', height: '80', sill_height: '', direction: 'in_left' }] }))}>
              <Plus className="h-4 w-4 mr-1" /> Ajouter une porte
            </Button>
            <Button type="button" variant="ghost" className="text-gold-500 px-0" onClick={() => setRoomForm((f) => ({ ...f, openings: [...f.openings, { kind: 'fenetre', wall: 'nord', position_mode: 'centre', position: '', width: '48', height: '36', sill_height: '36', direction: '' }] }))}>
              <Plus className="h-4 w-4 mr-1" /> Ajouter une fenêtre
            </Button>
          </div>
        </div>

        {/* Symboles électricité et plomberie (v3) */}
        <div className="space-y-3" data-testid="room-symbols">
          <label className={label}>Symboles électricité et plomberie</label>
          {(roomForm.symbols || []).map((s, i) => {
            const cs = roomCalc.symbols[i];
            const t = symbolType(s.kind);
            return (
              <div key={i} className="border border-gray-800 rounded-xl p-3 space-y-3 bg-gray-950/40" data-testid={`symbol-${i}`}>
                <div className="flex gap-2 items-center">
                  <span className={`flex items-center justify-center w-8 h-8 shrink-0 text-[10px] font-bold text-black ${t.category === 'electricite' ? 'rounded-full bg-amber-200' : 'rounded-md bg-blue-200'}`}>{t.code}</span>
                  <select data-testid={`symbol-kind-${i}`} className="h-10 flex-1 rounded-md bg-gray-800 border border-gray-700 text-white px-2 text-sm" value={s.kind} onChange={(e) => setSymbol(i, { kind: e.target.value })}>
                    {SYMBOL_TYPES.map((st) => <option key={st.kind} value={st.kind}>{st.label}</option>)}
                  </select>
                  <button type="button" aria-label="Retirer le symbole" className="text-gray-500 hover:text-red-400 p-1" onClick={() => setRoomForm((f) => ({ ...f, symbols: (f.symbols || []).filter((_, j) => j !== i) }))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={label}>Emplacement</label>
                    <select data-testid={`symbol-placement-${i}`} className={sel} value={s.placement} onChange={(e) => setSymbol(i, { placement: e.target.value, wall: s.wall || 'sud' })}>
                      <option value="mur">Sur un mur</option>
                      <option value="plafond">Au plafond</option>
                      <option value="plancher">Au plancher</option>
                    </select>
                  </div>
                  {s.placement === 'mur' ? (
                    <div>
                      <label className={label}>Mur</label>
                      <select data-testid={`symbol-wall-${i}`} className={sel} value={s.wall || 'sud'} onChange={(e) => setSymbol(i, { wall: e.target.value })}>
                        <option value="nord">Mur nord</option>
                        <option value="sud">Mur sud</option>
                        <option value="est">Mur est</option>
                        <option value="ouest">Mur ouest</option>
                      </select>
                    </div>
                  ) : <div />}
                  <div>
                    <label className={label}>{s.placement === 'mur' ? `Position le long du mur, ${WALL_REFERENCE[s.wall || 'sud']} (po)` : 'Position depuis le mur ouest (po)'}</label>
                    <Input data-testid={`symbol-pos-${i}`} className={field} value={s.position} onChange={(e) => setSymbol(i, { position: e.target.value })} placeholder="24" />
                  </div>
                  <div>
                    <label className={label}>{s.placement === 'mur' ? 'Hauteur depuis le plancher (po)' : 'Distance depuis le mur nord (po)'}</label>
                    <Input data-testid={`symbol-offset-${i}`} className={field} value={s.offset} onChange={(e) => setSymbol(i, { offset: e.target.value })} placeholder={s.placement === 'mur' ? '48' : '30'} />
                  </div>
                </div>
                {cs && !cs.valid && <p className="text-xs text-red-400">Symbole hors de la pièce ou positions invalides. Vérifiez la position et {s.placement === 'mur' ? 'la hauteur' : 'la distance du mur nord'}.</p>}
              </div>
            );
          })}
          <div className="flex gap-2 items-center">
            <select data-testid="symbol-new-kind" className="h-11 flex-1 rounded-md bg-gray-800 border border-gray-700 text-white px-2 text-sm" value={newSymbolKind} onChange={(e) => setNewSymbolKind(e.target.value)}>
              {SYMBOL_TYPES.map((st) => <option key={st.kind} value={st.kind}>{st.label}</option>)}
            </select>
            <Button type="button" variant="ghost" className="text-gold-500 shrink-0" onClick={addSymbol} data-testid="symbol-add">
              <Plus className="h-4 w-4 mr-1" /> Ajouter
            </Button>
          </div>
          <p className="text-[11px] text-gray-500">Les symboles se dessinent sur le plan vu de dessus et les élévations, et sont comptés dans les matériaux. Cercle ambre : électricité. Carré bleu : plomberie.</p>
        </div>

        <div>
          <label className={label}>Notes</label>
          <Input data-testid="room-notes" className={field} value={roomForm.notes} onChange={(e) => setRoom('notes', e.target.value)} placeholder="Notes sur la pièce" />
        </div>
        {!roomCalc.valid && <p className="text-sm text-red-400">Entrez une longueur, une largeur et un plafond valides pour voir les vues et enregistrer.</p>}
      </section>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <Button onClick={save} disabled={saving || !currentValid} className="flex-1 bg-gold-500 hover:bg-gold-600 text-black font-semibold h-12 text-base" data-testid="plan-save">
          <Save className="h-5 w-5 mr-2" /> {editingId ? 'Mettre à jour le plan' : 'Enregistrer le plan'}
        </Button>
        <Button onClick={exportPdf} disabled={!currentValid} variant="outline" className="h-12 border-gray-700 text-gray-300" data-testid="plan-export-pdf">
          <FileDown className="h-5 w-5 mr-2" /> Exporter en PDF
        </Button>
      </div>

      {/* Porte : aperçu SVG */}
      {planType === 'porte' && svg && (
        <section className="bg-white rounded-2xl p-3" data-testid="plan-preview">
          {renderDoorSvg()}
        </section>
      )}

      {/* Porte : cotes calculées */}
      {planType === 'porte' && calc.valid && (
        <section className="bg-gray-900 border border-gray-800 rounded-2xl p-4" data-testid="plan-computed">
          <h3 className="text-sm font-bold text-white mb-3">Cotes calculées</h3>
          <ul className="space-y-1.5 text-sm text-gray-300">
            <li>Dimensions : <strong className="text-white">{formatMeasure(calc.W)} × {formatMeasure(calc.H)}</strong> · en métrique : <strong className="text-white">{formatCm(calc.W)} × {formatCm(calc.H)}</strong> · {formatFeetInches(calc.W)} × {formatFeetInches(calc.H)}</li>
            {calc.sorted.map((h, i) => (
              <li key={i}>Penture {i + 1} : <strong className="text-white">{formatMeasure(h.fromTop)}</strong> du haut · <strong className="text-white">{formatMeasure(h.fromBottom)}</strong> du bas</li>
            ))}
            {calc.entraxes.map((e, i) => (
              <li key={`e${i}`}>Entraxe pentures {i + 1}–{i + 2} : <strong className="text-white">{formatMeasure(e)}</strong></li>
            ))}
            {calc.handleFromTop !== null && (
              <li>Centre de poignée : <strong className="text-white">{formatMeasure(calc.handleBottom)}</strong> du bas · <strong className="text-white">{formatMeasure(calc.handleFromTop)}</strong> du haut{calc.handleEdge !== null && <> · <strong className="text-white">{formatMeasure(calc.handleEdge)}</strong> du bord</>}</li>
            )}
          </ul>
        </section>
      )}

      {/* Salle : vues multiples */}
      {planType === 'salle' && roomCalc.valid && (
        <section className="space-y-3" data-testid="room-views">
          <div className="grid grid-cols-4 gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1">
            {[
              { key: 'dessus', label: 'Plan (dessus)' },
              { key: 'elevations', label: 'Élévations' },
              { key: 'coupe', label: 'Coupe' },
              { key: 'iso', label: 'Aperçu 3D' },
            ].map((t) => (
              <button key={t.key} type="button" onClick={() => setRoomView(t.key)} data-testid={`room-view-${t.key}`} className={`rounded-lg px-1 py-2 text-xs sm:text-sm font-medium ${roomView === t.key ? 'bg-gold-500 text-black' : 'text-gray-300 hover:bg-gray-800'}`}>{t.label}</button>
            ))}
          </div>
          <div className="bg-white rounded-2xl p-3">
            {roomView === 'dessus' && (
              <>
                {renderTopView()}
                {symbolLegendItems().length > 0 && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2 border-t border-gray-200" data-testid="symbol-legend">
                    {symbolLegendItems().map((t) => (
                      <span key={t.kind} className="text-xs text-gray-700">
                        <strong>{t.code}</strong> : {t.label} × {t.count}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
            {roomView === 'elevations' && (
              <div className="space-y-4">
                {['nord', 'sud', 'est', 'ouest'].map((wall) => (
                  <div key={wall}>
                    <h4 className="text-sm font-bold text-gray-900 mb-1">{`Élévation — mur ${WALL_LABELS[wall]} (vue de l'intérieur)`}</h4>
                    {renderElevation(wall)}
                  </div>
                ))}
              </div>
            )}
            {roomView === 'coupe' && renderSection()}
            {roomView === 'iso' && renderIso()}
          </div>
        </section>
      )}

      {/* Salle : cotes calculées */}
      {planType === 'salle' && roomCalc.valid && (
        <section className="bg-gray-900 border border-gray-800 rounded-2xl p-4" data-testid="room-computed">
          <h3 className="text-sm font-bold text-white mb-3">Cotes calculées — salle</h3>
          <ul className="space-y-1.5 text-sm text-gray-300">
            <li>Dimensions : <strong className="text-white">{formatMeasure(roomCalc.L)} × {formatMeasure(roomCalc.D)}</strong>, plafond <strong className="text-white">{formatMeasure(roomCalc.H)}</strong></li>
            <li>En métrique : <strong className="text-white">{formatCm(roomCalc.L)} × {formatCm(roomCalc.D)}</strong>, plafond <strong className="text-white">{formatCm(roomCalc.H)}</strong> · en pieds : {formatFeetInches(roomCalc.L)} × {formatFeetInches(roomCalc.D)}, plafond {formatFeetInches(roomCalc.H)}</li>
            <li>Surface : <strong className="text-white">{roomCalc.areaSqFt !== null ? `${roomCalc.areaSqFt.toFixed(1).replace('.', ',')} pi²` : '—'}</strong> · <strong className="text-white">{roomCalc.areaSqM !== null ? `${roomCalc.areaSqM.toFixed(2).replace('.', ',')} m²` : '—'}</strong></li>
            {roomCalc.openings.map((o) => (
              <li key={o.index}>
                <strong className="text-white">{openingCode(o)}</strong> — {o.kind === 'porte' ? 'Porte' : 'Fenêtre'} sur le mur {WALL_LABELS[o.wall].toLowerCase()} :{' '}
                {o.valid ? (
                  <>
                    <strong className="text-white">{formatMeasure(o.widthInches)} × {formatMeasure(o.heightInches)}</strong>
                    {o.position_mode === 'centre' ? ' · centrée sur le mur' : ` · début à ${formatMeasure(o.startInches)} ${WALL_REFERENCE[o.wall]}`}
                    {` · fin à ${formatMeasure(o.endInches)} · reste ${formatMeasure(o.remainingInches)}`}
                    {o.kind === 'fenetre' && ` · seuil à ${formatMeasure(o.sillInches || 0)} du plancher (haut de fenêtre à ${formatMeasure((o.sillInches || 0) + o.heightInches)})`}
                    {o.kind === 'porte' && o.direction ? ` · ${directionLabel(o.direction).toLowerCase()}` : ''}
                    {` · ${formatCm(o.widthInches)} × ${formatCm(o.heightInches)}`}
                  </>
                ) : ' mesures invalides ou ouverture qui dépasse son mur'}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Matériaux calculés + soumission (v3) */}
      {currentValid && materials.length > 0 && (
        <section className="bg-gray-900 border border-gray-800 rounded-2xl p-4" data-testid="plan-materials">
          <h3 className="text-sm font-bold text-white mb-1">Matériaux calculés depuis le plan</h3>
          <p className="text-xs text-gray-500 mb-3">Estimations : plancher avec 10 % de perte, peinture à 350 pi²/gal par couche (apprêt + 2 couches), plinthes nettes des portes. À confirmer sur place avant achat.</p>
          <ul className="divide-y divide-gray-800">
            {materials.map((m) => (
              <li key={m.description} className="py-2 flex items-baseline justify-between gap-3">
                <span className="text-sm text-gray-200">
                  {m.description}
                  <span className="block text-xs text-gray-500">{m.detail}</span>
                </span>
                <strong className="text-white text-sm shrink-0">{formatQty(m.quantity)} {m.unit}</strong>
              </li>
            ))}
          </ul>
          <Button type="button" onClick={generateQuote} className="w-full mt-3 bg-gold-500 hover:bg-gold-600 text-black font-semibold h-12" data-testid="quote-generate">
            Générer la soumission depuis les matériaux
          </Button>
          <p className="text-[11px] text-gray-500 mt-2">Les prix unitaires restent vides : à remplir par vous, aucun prix inventé. Régénérer remplace les lignes actuelles.</p>
        </section>
      )}

      {quoteLines.length > 0 && (
        <section className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-3" data-testid="plan-quote">
          <h3 className="text-sm font-bold text-white">Soumission</h3>
          {quoteLines.map((l, i) => (
            <div key={i} className="border border-gray-800 rounded-xl p-3 space-y-2 bg-gray-950/40" data-testid={`quote-line-${i}`}>
              <div className="flex gap-2 items-center">
                <Input data-testid={`quote-desc-${i}`} className={`${field} flex-1`} value={l.description} onChange={(e) => setQuoteLine(i, { description: e.target.value })} placeholder="Description" />
                <button type="button" aria-label="Retirer la ligne" className="text-gray-500 hover:text-red-400 p-1 shrink-0" onClick={() => setQuoteLines((lines) => lines.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className={label}>Quantité</label>
                  <Input data-testid={`quote-qty-${i}`} className={field} inputMode="decimal" value={l.quantity} onChange={(e) => setQuoteLine(i, { quantity: e.target.value })} placeholder="0" />
                </div>
                <div>
                  <label className={label}>Unité</label>
                  <Input data-testid={`quote-unit-${i}`} className={field} value={l.unit} onChange={(e) => setQuoteLine(i, { unit: e.target.value })} placeholder="pi²" />
                </div>
                <div>
                  <label className={label}>Prix unitaire ($)</label>
                  <Input data-testid={`quote-price-${i}`} className={field} inputMode="decimal" value={l.unit_price} onChange={(e) => setQuoteLine(i, { unit_price: e.target.value })} placeholder="À remplir" />
                </div>
                <div>
                  <label className={label}>Montant</label>
                  <p className="h-10 flex items-center text-sm font-semibold text-white" data-testid={`quote-amount-${i}`}>{formatMoney(quoteLineAmount(l))}</p>
                </div>
              </div>
            </div>
          ))}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="text-gold-500 px-0" onClick={() => setQuoteLines((lines) => [...lines, { description: '', quantity: '', unit: '', unit_price: '', kind: 'autre' }])} data-testid="quote-add-line">
              <Plus className="h-4 w-4 mr-1" /> Ligne libre
            </Button>
            <Button type="button" variant="ghost" className="text-gold-500 px-0" onClick={() => setQuoteLines((lines) => [...lines, { description: 'Main-d’œuvre', quantity: '', unit: 'h', unit_price: '', kind: 'main_oeuvre' }])} data-testid="quote-add-labour">
              <Plus className="h-4 w-4 mr-1" /> Main-d’œuvre
            </Button>
          </div>
          <div className="border-t border-gray-800 pt-3 space-y-1 text-sm" data-testid="quote-totals">
            <p className="flex justify-between text-gray-300"><span>Sous-total</span><strong className="text-white">{formatMoney(quoteTotals.subtotal)}</strong></p>
            <p className="flex justify-between text-gray-300"><span>TPS (5 %)</span><span>{formatMoney(quoteTotals.tps)}</span></p>
            <p className="flex justify-between text-gray-300"><span>TVQ (9,975 %)</span><span>{formatMoney(quoteTotals.tvq)}</span></p>
            <p className="flex justify-between text-base text-white font-bold"><span>Total</span><span>{formatMoney(quoteTotals.total)}</span></p>
          </div>
          <p className="text-[11px] text-gray-500">Les lignes sont enregistrées avec le plan et incluses dans la fiche PDF. Enregistrez le plan pour les conserver.</p>
        </section>
      )}

      {/* Plans enregistrés */}
      <section className="bg-gray-900 border border-gray-800 rounded-2xl p-4" data-testid="plan-list">
        <h3 className="text-sm font-bold text-white mb-3">Plans enregistrés</h3>
        {plans.length === 0 && <p className="text-sm text-gray-500">Aucun plan enregistré pour le moment. Le premier enregistrement se fait avec le bouton ci-dessus.</p>}
        <ul className="divide-y divide-gray-800">
          {plans.map((p) => (
            <li key={p.id} className="py-3 flex items-center gap-2">
              <button className="flex-1 text-left" onClick={() => loadPlan(p)} data-testid={`plan-open-${p.id}`}>
                <span className="block text-sm font-medium text-white">{p.name}{p.client_name ? ` — ${p.client_name}` : ''}</span>
                <span className="block text-xs text-gray-500">
                  {p.plan_type === 'salle'
                    ? `Salle · ${(p.room && p.room.length) || p.width} × ${(p.room && p.room.width) || ''} po, plafond ${(p.room && p.room.ceiling_height) || p.height} po · ${p.created_at ? new Date(p.created_at).toLocaleDateString('fr-CA') : ''}`
                    : `Porte · ${p.width} × ${p.height} po · ${p.created_at ? new Date(p.created_at).toLocaleDateString('fr-CA') : ''}`}
                </span>
              </button>
              <button aria-label="Supprimer le plan" className="text-gray-500 hover:text-red-400 p-2" onClick={() => removePlan(p)} data-testid={`plan-delete-${p.id}`}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Fiche PDF : feuille d'impression dédiée (invisible à l'écran) */}
      {renderPrintSheet()}
    </div>
  );
}
