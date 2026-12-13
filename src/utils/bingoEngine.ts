import type {
  BenefitEvent,
  BinguitoWinPattern,
  CardEvaluation,
  CardFormat,
  CurrencyCode,
  PublicEvent,
  VirtualCard,
  WinPattern,
} from '../types/bingo';

export const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;
export const BINGUITO_LETTERS = ['B', 'I', 'N'] as const;
export type BingoLetter = (typeof BINGO_LETTERS)[number];
export type BinguitoLetter = (typeof BINGUITO_LETTERS)[number];

export interface WinPatternDefinition {
  id: WinPattern;
  label: string;
  shortLabel: string;
  category: 'clasicas' | 'letras' | 'columnas' | 'diagonales';
  description: string;
  patterns: number[][];
  previewCells: number[];
  secondaryPreviewCells?: number[];
}

export function isLegacy3x3Card(card: Pick<VirtualCard, 'cardType' | 'numbers'>): boolean {
  return card.numbers.length === 9 || (card.cardType === 'binguito3' && card.numbers.length !== 25);
}

export function isBinguitoCard(card: Pick<VirtualCard, 'cardType' | 'numbers'>): boolean {
  return card.cardType === 'binguito5' || card.cardType === 'binguito3' || card.numbers.length === 9;
}

export function isBinguitoFormat(format?: CardFormat): boolean {
  return format === 'binguito5' || format === 'binguito3';
}

export function getCardFormat(card: Pick<VirtualCard, 'cardType' | 'numbers'>): CardFormat {
  if (isLegacy3x3Card(card)) return 'binguito3';
  if (card.cardType === 'binguito5' || card.cardType === 'binguito3') return 'binguito5';
  return 'bingo5';
}

export function getCardDefaultPrice(
  event: Pick<BenefitEvent | PublicEvent, 'cardPrice' | 'binguitoPrice'>,
  card: Pick<VirtualCard, 'cardType' | 'numbers'>,
): number {
  if (isBinguitoCard(card)) {
    return event.binguitoPrice ?? 500;
  }
  return event.cardPrice;
}

export function getBallLetter(num: number): BingoLetter {
  if (num <= 15) return 'B';
  if (num <= 30) return 'I';
  if (num <= 45) return 'N';
  if (num <= 60) return 'G';
  return 'O';
}

export function getBallPalette(num: number): {
  letter: BingoLetter;
  bg: string;
  ring: string;
  text: string;
  accentHex: string;
} {
  if (num <= 15) {
    return {
      letter: 'B',
      bg: 'bg-red-700',
      ring: 'ring-red-300',
      text: 'text-red-700',
      accentHex: '#B91C1C',
    };
  }
  if (num <= 30) {
    return {
      letter: 'I',
      bg: 'bg-blue-700',
      ring: 'ring-blue-300',
      text: 'text-blue-700',
      accentHex: '#1D4ED8',
    };
  }
  if (num <= 45) {
    return {
      letter: 'N',
      bg: 'bg-emerald-700',
      ring: 'ring-emerald-300',
      text: 'text-emerald-700',
      accentHex: '#047857',
    };
  }
  if (num <= 60) {
    return {
      letter: 'G',
      bg: 'bg-amber-600',
      ring: 'ring-amber-300',
      text: 'text-amber-700',
      accentHex: '#D97706',
    };
  }
  return {
    letter: 'O',
    bg: 'bg-slate-800',
    ring: 'ring-slate-400',
    text: 'text-slate-800',
    accentHex: '#1E293B',
  };
}

export function getBinguitoBallPalette(num: number): {
  letter: BinguitoLetter;
  bg: string;
  ring: string;
  text: string;
  accentHex: string;
} {
  if (num <= 10) {
    return {
      letter: 'B',
      bg: 'bg-red-700',
      ring: 'ring-red-300',
      text: 'text-red-700',
      accentHex: '#B91C1C',
    };
  }
  if (num <= 20) {
    return {
      letter: 'I',
      bg: 'bg-blue-700',
      ring: 'ring-blue-300',
      text: 'text-blue-700',
      accentHex: '#1D4ED8',
    };
  }
  return {
    letter: 'N',
    bg: 'bg-emerald-700',
    ring: 'ring-emerald-300',
    text: 'text-emerald-700',
    accentHex: '#047857',
  };
}

function pickUniqueRandoms(min: number, max: number, count: number): number[] {
  const pool: number[] = [];
  for (let i = min; i <= max; i++) {
    pool.push(i);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/**
 * Generates a 5x5 row-major 75-ball bingo card (used for both Bingo 5x5 and Binguito 5x5).
 * Index 12 (center N3) is 0 (LIBRE).
 */
export function generateBingoCardNumbers(): number[] {
  const colB = pickUniqueRandoms(1, 15, 5);
  const colI = pickUniqueRandoms(16, 30, 5);
  const colN = pickUniqueRandoms(31, 45, 4);
  const colG = pickUniqueRandoms(46, 60, 5);
  const colO = pickUniqueRandoms(61, 75, 5);

  const grid = new Array<number>(25).fill(0);
  let nCursor = 0;
  for (let row = 0; row < 5; row++) {
    grid[row * 5 + 0] = colB[row];
    grid[row * 5 + 1] = colI[row];
    if (row === 2) {
      grid[row * 5 + 2] = 0;
    } else {
      grid[row * 5 + 2] = colN[nCursor++];
    }
    grid[row * 5 + 3] = colG[row];
    grid[row * 5 + 4] = colO[row];
  }
  return grid;
}

/**
 * Legacy 3x3 30-ball generator kept for compatibility.
 */
export function generateBinguitoCardNumbers(): number[] {
  const colB = pickUniqueRandoms(1, 10, 3);
  const colI = pickUniqueRandoms(11, 20, 2);
  const colN = pickUniqueRandoms(21, 30, 3);

  const grid = new Array<number>(9).fill(0);
  let iCursor = 0;
  for (let row = 0; row < 3; row++) {
    grid[row * 3 + 0] = colB[row];
    if (row === 1) {
      grid[row * 3 + 1] = 0;
    } else {
      grid[row * 3 + 1] = colI[iCursor++];
    }
    grid[row * 3 + 2] = colN[row];
  }
  return grid;
}

const COL_B = [0, 5, 10, 15, 20];
const COL_I = [1, 6, 11, 16, 21];
const COL_N = [2, 7, 12, 17, 22];
const COL_G = [3, 8, 13, 18, 23];
const COL_O = [4, 9, 14, 19, 24];

const DIAG_MAIN = [0, 6, 12, 18, 24];
const DIAG_ANTI = [4, 8, 12, 16, 20];

const LINE_PATTERNS: number[][] = [
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19],
  [20, 21, 22, 23, 24],
  COL_B,
  COL_I,
  COL_N,
  COL_G,
  COL_O,
  DIAG_MAIN,
  DIAG_ANTI,
];

const FOUR_CORNERS_PATTERN = [0, 4, 20, 24];
const LETTER_X_PATTERN = [0, 4, 6, 8, 12, 16, 18, 20, 24];
const LETTER_L_PATTERN = [0, 5, 10, 15, 20, 21, 22, 23, 24];
const LETTER_C_PATTERN = [0, 1, 2, 3, 4, 5, 10, 15, 20, 21, 22, 23, 24];
const LETTER_O_PATTERN = [0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19, 20, 21, 22, 23, 24];
const LETTER_U_PATTERN = [0, 4, 5, 9, 10, 14, 15, 19, 20, 21, 22, 23, 24];
const FULL_PATTERN = Array.from({ length: 25 }, (_, i) => i);

export const WIN_PATTERN_DEFINITIONS: WinPatternDefinition[] = [
  {
    id: 'line',
    label: 'Línea Libre (fila, col. o diagonal)',
    shortLabel: 'Línea Libre',
    category: 'clasicas',
    description: 'Completa cualquier fila horizontal, columna vertical o diagonal de 5 casillas.',
    patterns: LINE_PATTERNS,
    previewCells: [5, 6, 7, 8, 9],
    secondaryPreviewCells: [15, 16, 17, 18, 19],
  },
  {
    id: 'four_corners',
    label: 'Cuatro Esquinas',
    shortLabel: '4 Esquinas',
    category: 'clasicas',
    description: 'Marca las 4 esquinas exteriores del cartón (B1, O1, B5 y O5).',
    patterns: [FOUR_CORNERS_PATTERN],
    previewCells: FOUR_CORNERS_PATTERN,
  },
  {
    id: 'full',
    label: 'Cartón Lleno (Apagón)',
    shortLabel: 'Cartón Lleno',
    category: 'clasicas',
    description: 'Completa las 25 casillas del cartón 5×5.',
    patterns: [FULL_PATTERN],
    previewCells: FULL_PATTERN,
  },
  {
    id: 'letter_x',
    label: 'Forma Letra X',
    shortLabel: 'Letra X',
    category: 'letras',
    description: 'Cruza ambas diagonales formando una X completa.',
    patterns: [LETTER_X_PATTERN],
    previewCells: LETTER_X_PATTERN,
  },
  {
    id: 'letter_l',
    label: 'Forma Letra L',
    shortLabel: 'Letra L',
    category: 'letras',
    description: 'Completa la columna B completa más toda la fila inferior.',
    patterns: [LETTER_L_PATTERN],
    previewCells: LETTER_L_PATTERN,
  },
  {
    id: 'letter_c',
    label: 'Forma Letra C',
    shortLabel: 'Letra C',
    category: 'letras',
    description: 'Completa la fila superior, columna B izquierda y fila inferior.',
    patterns: [LETTER_C_PATTERN],
    previewCells: LETTER_C_PATTERN,
  },
  {
    id: 'letter_o',
    label: 'Forma Letra O (Marco)',
    shortLabel: 'Letra O',
    category: 'letras',
    description: 'Rodea todo el borde exterior del cartón formando una O.',
    patterns: [LETTER_O_PATTERN],
    previewCells: LETTER_O_PATTERN,
  },
  {
    id: 'letter_u',
    label: 'Forma Letra U',
    shortLabel: 'Letra U',
    category: 'letras',
    description: 'Completa la columna B, la columna O y toda la base inferior.',
    patterns: [LETTER_U_PATTERN],
    previewCells: LETTER_U_PATTERN,
  },
  {
    id: 'any_column',
    label: 'Cualquier Columna (B, I, N, G u O)',
    shortLabel: 'Cualquier Col.',
    category: 'columnas',
    description: 'Gana quien complete primero cualquiera de las 5 columnas verticales.',
    patterns: [COL_B, COL_I, COL_N, COL_G, COL_O],
    previewCells: COL_B,
    secondaryPreviewCells: COL_G,
  },
  {
    id: 'col_b',
    label: 'Columna B',
    shortLabel: 'Columna B',
    category: 'columnas',
    description: 'Completa las 5 casillas verticales bajo la letra B.',
    patterns: [COL_B],
    previewCells: COL_B,
  },
  {
    id: 'col_i',
    label: 'Columna I',
    shortLabel: 'Columna I',
    category: 'columnas',
    description: 'Completa las 5 casillas verticales bajo la letra I.',
    patterns: [COL_I],
    previewCells: COL_I,
  },
  {
    id: 'col_n',
    label: 'Columna N',
    shortLabel: 'Columna N',
    category: 'columnas',
    description: 'Completa las 4 casillas de la columna N más la estrella central.',
    patterns: [COL_N],
    previewCells: COL_N,
  },
  {
    id: 'col_g',
    label: 'Columna G',
    shortLabel: 'Columna G',
    category: 'columnas',
    description: 'Completa las 5 casillas verticales bajo la letra G.',
    patterns: [COL_G],
    previewCells: COL_G,
  },
  {
    id: 'col_o',
    label: 'Columna O',
    shortLabel: 'Columna O',
    category: 'columnas',
    description: 'Completa las 5 casillas verticales bajo la letra O.',
    patterns: [COL_O],
    previewCells: COL_O,
  },
  {
    id: 'any_diagonal',
    label: 'Cualquier Diagonal (\\ o /)',
    shortLabel: 'Cualquier Diag.',
    category: 'diagonales',
    description: 'Gana quien complete cualquiera de las 2 diagonales principales.',
    patterns: [DIAG_MAIN, DIAG_ANTI],
    previewCells: DIAG_MAIN,
    secondaryPreviewCells: DIAG_ANTI,
  },
  {
    id: 'diag_main',
    label: 'Diagonal Principal (\\)',
    shortLabel: 'Diagonal \\',
    category: 'diagonales',
    description: 'De esquina superior izquierda (B1) a esquina inferior derecha (O5).',
    patterns: [DIAG_MAIN],
    previewCells: DIAG_MAIN,
  },
  {
    id: 'diag_anti',
    label: 'Diagonal Inversa (/)',
    shortLabel: 'Diagonal /',
    category: 'diagonales',
    description: 'De esquina superior derecha (O1) a esquina inferior izquierda (B5).',
    patterns: [DIAG_ANTI],
    previewCells: DIAG_ANTI,
  },
];

const WIN_PATTERN_MAP = new Map<WinPattern, WinPatternDefinition>(
  WIN_PATTERN_DEFINITIONS.map((def) => [def.id, def]),
);

export function getWinPatternDefinition(pattern: WinPattern | BinguitoWinPattern): WinPatternDefinition {
  return WIN_PATTERN_MAP.get(pattern) || WIN_PATTERN_DEFINITIONS[0];
}

export function getWinPatternLabel(pattern: WinPattern | BinguitoWinPattern): string {
  return getWinPatternDefinition(pattern).label;
}

export function getMissionTargetHighlightSet(pattern?: WinPattern | BinguitoWinPattern): Set<number> {
  if (!pattern) return new Set();
  const def = getWinPatternDefinition(pattern);
  // Highlight exact target cells on the 5x5 card when the mission has a single fixed shape
  if (def.patterns.length === 1 && pattern !== 'full') {
    return new Set(def.patterns[0]);
  }
  return new Set();
}

const BINGUITO_3X3_LINE_PATTERNS: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
const BINGUITO_3X3_FULL_PATTERN = Array.from({ length: 9 }, (_, i) => i);

function getLegacy3x3Patterns(winMode: WinPattern): number[][] {
  switch (winMode) {
    case 'full':
      return [BINGUITO_3X3_FULL_PATTERN];
    case 'four_corners':
      return [[0, 2, 6, 8]];
    case 'letter_x':
      return [[0, 2, 4, 6, 8]];
    case 'letter_l':
      return [[0, 3, 6, 7, 8]];
    case 'letter_c':
      return [[0, 1, 2, 3, 6, 7, 8]];
    case 'letter_o':
      return [[0, 1, 2, 3, 5, 6, 7, 8]];
    case 'letter_u':
      return [[0, 2, 3, 5, 6, 7, 8]];
    case 'col_b':
      return [[0, 3, 6]];
    case 'col_i':
      return [[1, 4, 7]];
    case 'col_n':
    case 'col_g':
    case 'col_o':
      return [[2, 5, 8]];
    case 'any_column':
      return [[0, 3, 6], [1, 4, 7], [2, 5, 8]];
    case 'diag_main':
      return [[0, 4, 8]];
    case 'diag_anti':
      return [[2, 4, 6]];
    case 'any_diagonal':
      return [[0, 4, 8], [2, 4, 6]];
    default:
      return BINGUITO_3X3_LINE_PATTERNS;
  }
}

export function evaluateCard(
  card: VirtualCard,
  drawnNumbers: number[],
  winMode: WinPattern | BinguitoWinPattern,
): CardEvaluation {
  const drawnSet = new Set(drawnNumbers);

  if (isLegacy3x3Card(card)) {
    const isHit = (idx: number) => idx === 4 || drawnSet.has(card.numbers[idx]);
    let matchedNumbersCount = 0;
    for (let i = 0; i < 9; i++) {
      if (i !== 4 && drawnSet.has(card.numbers[i])) {
        matchedNumbersCount++;
      }
    }

    const patterns = getLegacy3x3Patterns(winMode);
    let bestMissing = 9;
    let winningIndices: number[] = [];

    for (const pattern of patterns) {
      let missing = 0;
      for (const idx of pattern) {
        if (!isHit(idx)) missing++;
      }
      if (missing < bestMissing) bestMissing = missing;
      if (missing === 0) {
        winningIndices = Array.from(new Set([...winningIndices, ...pattern]));
      }
    }

    return {
      card,
      isWinner: bestMissing === 0,
      missingToWin: bestMissing,
      matchedNumbersCount,
      winningIndices,
    };
  }

  const isHit = (idx: number) => idx === 12 || drawnSet.has(card.numbers[idx]);

  let matchedNumbersCount = 0;
  for (let i = 0; i < 25; i++) {
    if (i !== 12 && drawnSet.has(card.numbers[i])) {
      matchedNumbersCount++;
    }
  }

  const patterns = getWinPatternDefinition(winMode).patterns;

  let bestMissing = 25;
  let winningIndices: number[] = [];

  for (const pattern of patterns) {
    let missing = 0;
    for (const idx of pattern) {
      if (!isHit(idx)) {
        missing++;
      }
    }
    if (missing < bestMissing) {
      bestMissing = missing;
    }
    if (missing === 0) {
      winningIndices = Array.from(new Set([...winningIndices, ...pattern]));
    }
  }

  return {
    card,
    isWinner: bestMissing === 0,
    missingToWin: bestMissing,
    matchedNumbersCount,
    winningIndices,
  };
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const localeMap: Record<CurrencyCode, string> = {
    USD: 'en-US',
    CLP: 'es-CL',
    PEN: 'es-PE',
    MXN: 'es-MX',
    ARS: 'es-AR',
    COP: 'es-CO',
    EUR: 'es-ES',
  };
  const zeroDecimals = currency === 'CLP' || currency === 'COP';
  try {
    return new Intl.NumberFormat(localeMap[currency] || 'es-ES', {
      style: 'currency',
      currency,
      minimumFractionDigits: zeroDecimals ? 0 : 2,
      maximumFractionDigits: zeroDecimals ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(zeroDecimals ? 0 : 2)}`;
  }
}

export function buildEventShareUrl(eventId: string, cardId?: string): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('evento', eventId);
  if (cardId) {
    url.searchParams.set('carton', cardId);
  }
  return url.toString();
}

export function hasBankTransferInfo(event: BenefitEvent | PublicEvent): boolean {
  return Boolean(
    event.transferBank?.trim() ||
      event.transferAccountNumber?.trim() ||
      event.transferRut?.trim() ||
      event.transferHolder?.trim(),
  );
}

export function buildTransferDetailsText(event: BenefitEvent | PublicEvent): string {
  const lines: string[] = [
    `Datos de transferencia · ${event.title}`,
    `Cartón Bingo 5×5: ${formatCurrency(event.cardPrice, event.currency)} · Binguito 5×5: ${formatCurrency(event.binguitoPrice ?? 500, event.currency)}`,
  ];
  if (event.transferHolder) lines.push(`Titular: ${event.transferHolder}`);
  if (event.transferRut) lines.push(`RUT: ${event.transferRut}`);
  if (event.transferBank) lines.push(`Banco: ${event.transferBank}`);
  if (event.transferAccountType) lines.push(`Tipo de cuenta: ${event.transferAccountType}`);
  if (event.transferAccountNumber) lines.push(`N° de cuenta: ${event.transferAccountNumber}`);
  if (event.transferEmail) lines.push(`Correo: ${event.transferEmail}`);
  return lines.join('\n');
}

export function buildWhatsAppTransferLink(
  event: BenefitEvent | PublicEvent,
  cardCode: string,
  buyerName: string,
  customPrice?: number,
): string | null {
  const rawPhone = (event.transferWhatsapp || '').replace(/[^\d]/g, '');
  if (!rawPhone) return null;
  const priceText = formatCurrency(customPrice ?? event.cardPrice, event.currency);
  const message =
    `Hola! Quiero confirmar el cartón *${cardCode}* (${priceText}) para *${event.title}*.\n` +
    `Nombre: ${buyerName || 'Participante'}\n` +
    `Adjunto mi comprobante de transferencia:`;
  return `https://wa.me/${rawPhone}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppShareText(event: BenefitEvent, card: VirtualCard): string {
  const isBinguito = isBinguitoCard(card);
  const is3x3 = isLegacy3x3Card(card);
  const cols = is3x3 ? 3 : 5;
  const rows: string[] = [];
  rows.push(is3x3 ? ' B   I   N' : ' B   I   N   G   O');
  for (let r = 0; r < cols; r++) {
    const rowCells: string[] = [];
    for (let c = 0; c < cols; c++) {
      const val = card.numbers[r * cols + c];
      rowCells.push(val === 0 ? ' ★ ' : String(val).padStart(2, '0') + ' ');
    }
    rows.push(rowCells.join(' '));
  }

  const unitPrice = getCardDefaultPrice(event, card);
  const buyerLine = card.buyerName ? `Participante: ${card.buyerName}\n` : '';
  const statusLine =
    card.status === 'paid'
      ? 'Estado: Pagado'
      : card.status === 'reserved'
        ? 'Estado: Reservado'
        : 'Estado: Disponible para reservar';

  const cardWebUrl = buildEventShareUrl(event.id, card.id);
  const transferBlock =
    card.status !== 'paid' && hasBankTransferInfo(event)
      ? `\n\n${buildTransferDetailsText(event)}`
      : '';

  return (
    `🎟️ *${isBinguito ? (is3x3 ? 'Binguito 3×3' : 'Binguito 5×5') : 'Cartón Virtual'} ${card.code}*\n` +
    `Evento: *${event.title}*\n` +
    `${event.eventDate ? `Fecha: ${event.eventDate}\n` : ''}` +
    `${buyerLine}` +
    `${statusLine} · Valor: ${formatCurrency(unitPrice, event.currency)}\n` +
    `Ver y marcar en vivo: ${cardWebUrl}\n\n` +
    `\`\`\`\n${rows.join('\n')}\n\`\`\`` +
    `${transferBlock}\n\n` +
    `¡Gracias por apoyar esta causa!`
  );
}

export function createSanitizedId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
