import type { VirtualCard, WinPattern } from '../types/bingo';
import {
  BINGO_LETTERS,
  BINGUITO_LETTERS,
  getMissionTargetHighlightSet,
  isBinguitoCard,
  isLegacy3x3Card,
} from '../utils/bingoEngine';

interface BingoTicketGraphicProps {
  card: VirtualCard;
  drawnNumbers?: number[];
  winningIndices?: number[];
  targetPattern?: WinPattern;
  compact?: boolean;
  interactiveMarks?: Set<number>;
  onToggleMark?: (num: number) => void;
}

const COLUMN_STYLES = [
  {
    letter: 'B',
    headerBg: 'bg-gradient-to-b from-red-600 to-red-800 text-white border-red-900/40',
  },
  {
    letter: 'I',
    headerBg: 'bg-gradient-to-b from-blue-600 to-blue-800 text-white border-blue-900/40',
  },
  {
    letter: 'N',
    headerBg: 'bg-gradient-to-b from-emerald-600 to-emerald-800 text-white border-emerald-900/40',
  },
  {
    letter: 'G',
    headerBg: 'bg-gradient-to-b from-amber-500 to-amber-700 text-white border-amber-900/40',
  },
  {
    letter: 'O',
    headerBg: 'bg-gradient-to-b from-slate-700 to-slate-900 text-white border-slate-950/40',
  },
] as const;

export function BingoTicketGraphic({
  card,
  drawnNumbers = [],
  winningIndices = [],
  targetPattern,
  compact = false,
  interactiveMarks,
  onToggleMark,
}: BingoTicketGraphicProps) {
  const isBinguito = isBinguitoCard(card);
  const is3x3 = isLegacy3x3Card(card);
  const letters = is3x3 ? BINGUITO_LETTERS : BINGO_LETTERS;
  const freeIndex = is3x3 ? 4 : 12;
  const gridColsCount = is3x3 ? 3 : 5;

  const drawnSet = new Set(drawnNumbers);
  const winningSet = new Set(winningIndices);
  const targetSet = !is3x3 ? getMissionTargetHighlightSet(targetPattern) : new Set<number>();

  const statusLabel =
    card.status === 'paid'
      ? 'Pagado'
      : card.status === 'reserved'
        ? 'Reservado'
        : 'Disponible';

  return (
    <div
      className={`border rounded-xl overflow-hidden shadow-[0_2px_10px_rgba(15,23,42,0.06)] relative ${
        isBinguito ? 'bg-[#FFFDF4] border-amber-300' : 'bg-[#FFFDF7] border-stone-300'
      }`}
    >
      {/* Top Perforated Ticket Stub */}
      <div
        className={`relative px-4 py-2.5 border-b border-dashed flex items-center justify-between gap-2 ${
          isBinguito
            ? 'border-amber-300 bg-gradient-to-b from-amber-50 to-[#FDF6E2]'
            : 'border-stone-300 bg-gradient-to-b from-stone-50 to-[#F8F4EA]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute -left-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-[#F8F9FA] border ${
            isBinguito ? 'border-amber-300' : 'border-stone-300'
          }`}
        />
        <span
          aria-hidden="true"
          className={`absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-[#F8F9FA] border ${
            isBinguito ? 'border-amber-300' : 'border-stone-300'
          }`}
        />

        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-xs sm:text-sm font-bold tracking-wider text-slate-900 tabular-nums">
            {card.code}
          </span>
          <span className="text-stone-300" aria-hidden="true">|</span>
          <span className={`text-[11px] font-semibold truncate ${isBinguito ? 'text-amber-800' : 'text-stone-500'}`}>
            {isBinguito ? (is3x3 ? 'Binguito 3×3' : 'Binguito 5×5') : 'Serie Oficial'}
          </span>
        </div>

        <span
          className={`text-xs font-semibold truncate max-w-[55%] ${
            card.status === 'paid'
              ? 'text-emerald-800'
              : card.status === 'reserved'
                ? 'text-amber-700'
                : 'text-stone-500'
          }`}
        >
          {statusLabel}
          {card.buyerName ? ` · ${card.buyerName}` : ''}
        </span>
      </div>

      {/* Inner Printed Frame */}
      <div className={compact ? 'p-2.5' : 'p-4'}>
        <div className="border border-stone-300/90 rounded-lg p-1.5 bg-white shadow-inner">
          {/* B I N G O Color-Coded Header Tiles */}
          <div className={`grid gap-1.5 mb-1.5 ${is3x3 ? 'grid-cols-3' : 'grid-cols-5'}`}>
            {letters.map((letter, colIdx) => {
              const colStyle = COLUMN_STYLES[colIdx];
              return (
                <div
                  key={letter}
                  className={`text-center font-display font-bold tracking-wider rounded-md border shadow-xs select-none ${
                    colStyle.headerBg
                  } ${compact ? 'text-sm py-1' : 'text-lg py-1.5'}`}
                >
                  {letter}
                </div>
              );
            })}
          </div>

          {/* 5x5 (or legacy 3x3) Number Grid */}
          <div className={`grid gap-1.5 ${is3x3 ? 'grid-cols-3' : 'grid-cols-5'}`}>
            {card.numbers.map((num, idx) => {
              const colIdx = idx % gridColsCount;
              const rowIdx = Math.floor(idx / gridColsCount);
              const isFree = idx === freeIndex || num === 0;
              const isWinningCell = winningSet.has(idx);
              const isCalled = !isFree && drawnSet.has(num);
              const isManualMarked = !isFree && interactiveMarks?.has(num);
              const highlighted = isWinningCell || isCalled || isManualMarked;
              const isMissionTarget = !isFree && !highlighted && targetSet.has(idx);
              const isAlternate = (rowIdx + colIdx) % 2 === 1;

              return (
                <button
                  key={`${card.id}_${idx}`}
                  type="button"
                  disabled={isFree || !onToggleMark}
                  onClick={() => !isFree && onToggleMark?.(num)}
                  className={`relative aspect-square rounded-md flex flex-col items-center justify-center font-mono tabular-nums transition-transform duration-150 overflow-hidden select-none ${
                    is3x3
                      ? compact
                        ? 'text-base font-bold'
                        : 'text-xl font-bold'
                      : compact
                        ? 'text-xs font-bold'
                        : 'text-base font-bold'
                  } ${
                    isWinningCell
                      ? 'bg-amber-400 text-slate-950 border border-amber-600 ring-2 ring-amber-300 shadow-sm'
                      : isFree
                        ? 'bg-gradient-to-br from-red-700 via-red-700 to-red-900 text-amber-200 border border-red-900/50 shadow-inner'
                        : highlighted
                          ? 'bg-emerald-50 text-white border border-emerald-700/40'
                          : isMissionTarget
                            ? 'bg-amber-50/90 text-slate-950 border-2 border-amber-400/90'
                            : isAlternate
                              ? 'bg-stone-100/80 text-slate-900 border border-stone-200'
                              : 'bg-white text-slate-900 border border-stone-200'
                  } ${
                    onToggleMark && !isFree
                      ? 'hover:border-slate-500 hover:scale-[1.03] active:scale-95 cursor-pointer'
                      : 'cursor-default'
                  }`}
                  aria-label={isFree ? 'Casilla libre' : `Número ${num}`}
                >
                  {!isFree && highlighted && !isWinningCell && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-1 rounded-full opacity-90 shadow-inner ${
                        isCalled ? 'bg-emerald-700' : 'bg-red-700'
                      }`}
                      style={{
                        backgroundImage:
                          'radial-gradient(circle at 32% 30%, rgba(255,255,255,0.24), transparent 62%)',
                      }}
                    />
                  )}

                  {isFree ? (
                    <div className="flex flex-col items-center justify-center leading-none">
                      <svg
                        viewBox="0 0 24 24"
                        className={
                          is3x3 || !compact
                            ? 'w-5 h-5 fill-amber-300'
                            : 'w-4 h-4 fill-amber-300'
                        }
                        aria-hidden="true"
                      >
                        <path d="M12 2.4l2.76 5.59 6.17.9-4.46 4.35 1.05 6.14L12 16.48l-5.52 2.9 1.05-6.14L3.07 8.89l6.17-.9L12 2.4z" />
                      </svg>
                      {(!compact || is3x3) && (
                        <span className="text-[8px] font-sans font-bold tracking-wider text-amber-100 mt-0.5">
                          LIBRE
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="relative z-10 leading-none">{num}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Subtle ticket footer mark */}
        <div className="mt-2 flex items-center justify-between px-1 text-[10px] text-stone-500 font-medium">
          <span>{isBinguito ? 'Binguito Misiones' : 'Bingo a Beneficio'}</span>
          <span className="font-mono tabular-nums">
            {is3x3 ? '3×3 · 30 Balotas' : '5×5 · 75 Balotas'}
          </span>
        </div>
      </div>
    </div>
  );
}
