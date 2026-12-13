export type CurrencyCode = 'USD' | 'CLP' | 'PEN' | 'MXN' | 'ARS' | 'COP' | 'EUR';

export type WinPattern =
  | 'line'
  | 'four_corners'
  | 'full'
  | 'letter_x'
  | 'letter_l'
  | 'letter_c'
  | 'letter_o'
  | 'letter_u'
  | 'any_column'
  | 'col_b'
  | 'col_i'
  | 'col_n'
  | 'col_g'
  | 'col_o'
  | 'any_diagonal'
  | 'diag_main'
  | 'diag_anti';

export type BinguitoWinPattern = WinPattern;

export type CardFormat = 'bingo5' | 'binguito5' | 'binguito3';

export type EventStatus = 'selling' | 'live' | 'archived';

export type PrizeStatus = 'pending' | 'won';

export type CardStatus = 'available' | 'reserved' | 'paid';

export type WorkspaceTab = 'resumen' | 'premios' | 'cartones' | 'sorteo';

export interface TransferInfo {
  transferHolder?: string;
  transferRut?: string;
  transferBank?: string;
  transferAccountType?: string;
  transferAccountNumber?: string;
  transferEmail?: string;
  transferWhatsapp?: string;
}

export interface BenefitEvent extends TransferInfo {
  id: string;
  ownerId: string;
  title: string;
  cause: string;
  eventDate: string;
  currency: CurrencyCode;
  cardPrice: number;
  goalAmount: number;
  winMode: WinPattern;
  status: EventStatus;
  drawnNumbers: number[];
  lastDrawnNumber: number;
  binguitoPrice?: number;
  binguitoWinMode?: BinguitoWinPattern;
  binguitoDrawnNumbers?: number[];
  binguitoLastDrawnNumber?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicEvent extends TransferInfo {
  id: string;
  ownerId: string;
  title: string;
  cause: string;
  eventDate: string;
  currency: CurrencyCode;
  cardPrice: number;
  winMode: WinPattern;
  status: EventStatus;
  drawnNumbers: number[];
  lastDrawnNumber: number;
  binguitoPrice?: number;
  binguitoWinMode?: BinguitoWinPattern;
  binguitoDrawnNumbers?: number[];
  binguitoLastDrawnNumber?: number;
  updatedAt?: unknown;
}

export interface Prize {
  id: string;
  ownerId: string;
  eventId: string;
  title: string;
  description: string;
  sponsor: string;
  estimatedValue: number;
  roundOrder: number;
  winPattern: WinPattern;
  gameType?: CardFormat;
  imageUrl: string;
  status: PrizeStatus;
  winnerCardCode: string;
  winnerName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VirtualCard {
  id: string;
  ownerId: string;
  eventId: string;
  code: string;
  cardType?: CardFormat;
  numbers: number[]; // 25 items (5x5, idx 12 = 0) or legacy 9 items (3x3, idx 4 = 0)
  status: CardStatus;
  buyerName: string;
  buyerContact: string;
  pricePaid: number;
  transferRef?: string;
  transferVerified?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicTicket {
  id: string;
  ownerId: string;
  eventId: string;
  code: string;
  cardType?: CardFormat;
  numbers: number[];
  status: CardStatus;
  buyerAlias: string;
  updatedAt?: unknown;
}

export interface CardEvaluation {
  card: VirtualCard;
  isWinner: boolean;
  missingToWin: number;
  matchedNumbersCount: number;
  winningIndices: number[];
}
