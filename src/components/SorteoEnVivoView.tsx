import { AnimatePresence, motion } from 'motion/react';
import { Award, CheckCircle2, ChevronDown, ChevronUp, Pause, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  BenefitEvent,
  BinguitoWinPattern,
  CardFormat,
  Prize,
  VirtualCard,
  WinPattern,
} from '../types/bingo';
import {
  BINGO_LETTERS,
  BINGUITO_LETTERS,
  evaluateCard,
  formatCurrency,
  getBallPalette,
  getBinguitoBallPalette,
  getWinPatternDefinition,
  getWinPatternLabel,
  isBinguitoCard,
  isBinguitoFormat,
  isLegacy3x3Card,
  WIN_PATTERN_DEFINITIONS,
} from '../utils/bingoEngine';
import { playBallRevealChime, playBingoFanfare, playTombolaTick } from '../utils/soundFx';
import { BingoTicketGraphic } from './BingoTicketGraphic';
import { MissionSelectorGrid, PatternMiniGrid } from './PatternMiniGrid';

interface SorteoEnVivoViewProps {
  event: BenefitEvent;
  prizes: Prize[];
  cards: VirtualCard[];
  onUpdateDrawState: (
    drawnNumbers: number[],
    lastDrawnNumber: number,
    winMode?: WinPattern | BinguitoWinPattern,
    mode?: CardFormat,
  ) => Promise<void>;
  onAwardPrize: (prizeId: string, winnerCardCode: string, winnerName: string) => Promise<void>;
}

type DrawPhase = 'idle' | 'spinning' | 'revealing';

const CAGE_BALLS = [
  { id: 'b1', letter: 'B', num: 7, color: '#B91C1C', x: -28, y: -16 },
  { id: 'b2', letter: 'I', num: 24, color: '#1D4ED8', x: 24, y: -24 },
  { id: 'b3', letter: 'N', num: 39, color: '#047857', x: -12, y: 20 },
  { id: 'b4', letter: 'G', num: 52, color: '#D97706', x: 30, y: 12 },
  { id: 'b5', letter: 'O', num: 68, color: '#1E293B', x: 2, y: -32 },
  { id: 'b6', letter: 'B', num: 14, color: '#DC2626', x: -34, y: 12 },
  { id: 'b7', letter: 'G', num: 47, color: '#B45309', x: 14, y: 30 },
  { id: 'b8', letter: 'I', num: 19, color: '#2563EB', x: -16, y: -2 },
  { id: 'b9', letter: 'N', num: 33, color: '#059669', x: 18, y: -4 },
  { id: 'b10', letter: 'O', num: 73, color: '#334155', x: -4, y: 34 },
  { id: 'b11', letter: 'B', num: 3, color: '#991B1B', x: 34, y: -8 },
  { id: 'b12', letter: 'G', num: 58, color: '#CA8A04', x: -24, y: 28 },
];

const MASTER_ROW_COLORS = [
  'bg-gradient-to-b from-red-600 to-red-800 text-white',
  'bg-gradient-to-b from-blue-600 to-blue-800 text-white',
  'bg-gradient-to-b from-emerald-600 to-emerald-800 text-white',
  'bg-gradient-to-b from-amber-500 to-amber-700 text-white',
  'bg-gradient-to-b from-slate-700 to-slate-900 text-white',
] as const;

export function SorteoEnVivoView({
  event,
  prizes,
  cards,
  onUpdateDrawState,
  onAwardPrize,
}: SorteoEnVivoViewProps) {
  const [gameMode, setGameMode] = useState<'bingo5' | 'binguito5'>('bingo5');
  const [missionPickerOpen, setMissionPickerOpen] = useState(false);
  const [drawPhase, setDrawPhase] = useState<DrawPhase>('idle');
  const [flickerNumber, setFlickerNumber] = useState<number | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [fastMode, setFastMode] = useState(false);
  const [autoDraw, setAutoDraw] = useState(false);
  const [includeReserved, setIncludeReserved] = useState(false);
  const [selectedPrizeId, setSelectedPrizeId] = useState<string>(() => {
    const firstPending = [...prizes].sort((a, b) => a.roundOrder - b.roundOrder).find((p) => p.status === 'pending');
    return firstPending?.id || prizes[0]?.id || '';
  });
  const [inspectWinnerCardId, setInspectWinnerCardId] = useState<string | null>(null);
  const [awarding, setAwarding] = useState(false);

  const spinIntervalRef = useRef<number | null>(null);
  const revealTimeoutRef = useRef<number | null>(null);
  const phaseTimeoutRef = useRef<number | null>(null);
  const fanfarePlayedForCountRef = useRef<number>(0);

  const isBinguito = gameMode === 'binguito5';
  const allBinguitoCards = useMemo(() => cards.filter((c) => isBinguitoCard(c)), [cards]);
  const isLegacy3x3Draw =
    isBinguito && allBinguitoCards.length > 0 && allBinguitoCards.every((c) => isLegacy3x3Card(c));
  const maxBall = isLegacy3x3Draw ? 30 : 75;
  const currentDrawnNumbers = useMemo(
    () => (isBinguito ? event.binguitoDrawnNumbers || [] : event.drawnNumbers),
    [isBinguito, event.binguitoDrawnNumbers, event.drawnNumbers],
  );
  const currentLastDrawn = isBinguito ? event.binguitoLastDrawnNumber || 0 : event.lastDrawnNumber;
  const currentWinMode: WinPattern = isBinguito ? event.binguitoWinMode || 'letter_x' : event.winMode;
  const activePatternDef = getWinPatternDefinition(currentWinMode);

  const drawnSet = useMemo(() => new Set(currentDrawnNumbers), [currentDrawnNumbers]);

  const remainingNumbers = useMemo(() => {
    const list: number[] = [];
    for (let n = 1; n <= maxBall; n++) {
      if (!drawnSet.has(n)) list.push(n);
    }
    return list;
  }, [drawnSet, maxBall]);

  const modePrizes = useMemo(() => {
    const sorted = [...prizes].sort((a, b) => a.roundOrder - b.roundOrder);
    const matching = sorted.filter((p) =>
      isBinguito ? isBinguitoFormat(p.gameType) : !isBinguitoFormat(p.gameType),
    );
    return matching.length > 0 ? matching : sorted;
  }, [prizes, isBinguito]);

  const activePrize = useMemo(() => {
    return (
      modePrizes.find((p) => p.id === selectedPrizeId) ||
      modePrizes.find((p) => p.status === 'pending') ||
      modePrizes[0] ||
      null
    );
  }, [modePrizes, selectedPrizeId]);

  const activeCards = useMemo(() => {
    return cards.filter(
      (c) =>
        (isBinguito ? isBinguitoCard(c) : !isBinguitoCard(c)) &&
        (c.status === 'paid' || (includeReserved && c.status === 'reserved')),
    );
  }, [cards, isBinguito, includeReserved]);

  const evaluations = useMemo(() => {
    return activeCards
      .map((card) => evaluateCard(card, currentDrawnNumbers, currentWinMode))
      .sort((a, b) => a.missingToWin - b.missingToWin || b.matchedNumbersCount - a.matchedNumbersCount);
  }, [activeCards, currentDrawnNumbers, currentWinMode]);

  const winners = useMemo(() => evaluations.filter((e) => e.isWinner), [evaluations]);
  const nearWinners = useMemo(
    () => evaluations.filter((e) => !e.isWinner && e.missingToWin <= 2).slice(0, 6),
    [evaluations],
  );

  // Stop timers cleanly on unmount
  useEffect(() => {
    return () => {
      if (spinIntervalRef.current) window.clearInterval(spinIntervalRef.current);
      if (revealTimeoutRef.current) window.clearTimeout(revealTimeoutRef.current);
      if (phaseTimeoutRef.current) window.clearTimeout(phaseTimeoutRef.current);
    };
  }, []);

  const handleSwitchGameMode = (nextMode: 'bingo5' | 'binguito5') => {
    if (nextMode === gameMode) return;
    setAutoDraw(false);
    if (spinIntervalRef.current) window.clearInterval(spinIntervalRef.current);
    if (revealTimeoutRef.current) window.clearTimeout(revealTimeoutRef.current);
    if (phaseTimeoutRef.current) window.clearTimeout(phaseTimeoutRef.current);
    setFlickerNumber(null);
    setDrawPhase('idle');
    setInspectWinnerCardId(null);
    setGameMode(nextMode);
    const matchingPrize = [...prizes]
      .sort((a, b) => a.roundOrder - b.roundOrder)
      .find(
        (p) =>
          (nextMode === 'binguito5' ? isBinguitoFormat(p.gameType) : !isBinguitoFormat(p.gameType)) &&
          p.status === 'pending',
      );
    if (matchingPrize) {
      setSelectedPrizeId(matchingPrize.id);
    }
  };

  // Pause auto-draw & play fanfare when a winner is detected
  useEffect(() => {
    if (winners.length > 0) {
      setAutoDraw(false);
      if (fanfarePlayedForCountRef.current !== winners.length) {
        fanfarePlayedForCountRef.current = winners.length;
        playBingoFanfare(soundEnabled);
      }
    } else {
      fanfarePlayedForCountRef.current = 0;
    }
  }, [winners.length, soundEnabled]);

  const triggerDrawBall = useCallback(() => {
    if (drawPhase !== 'idle' || remainingNumbers.length === 0) return;

    const chosen = remainingNumbers[Math.floor(Math.random() * remainingNumbers.length)];
    const spinDuration = fastMode ? 520 : 1250;
    const tickStep = fastMode ? 55 : 75;

    setDrawPhase('spinning');
    setFlickerNumber(remainingNumbers[Math.floor(Math.random() * remainingNumbers.length)]);
    playTombolaTick(soundEnabled);

    if (spinIntervalRef.current) window.clearInterval(spinIntervalRef.current);
    spinIntervalRef.current = window.setInterval(() => {
      const randSample = remainingNumbers[Math.floor(Math.random() * remainingNumbers.length)];
      setFlickerNumber(randSample);
      playTombolaTick(soundEnabled);
    }, tickStep);

    if (revealTimeoutRef.current) window.clearTimeout(revealTimeoutRef.current);
    revealTimeoutRef.current = window.setTimeout(() => {
      if (spinIntervalRef.current) {
        window.clearInterval(spinIntervalRef.current);
        spinIntervalRef.current = null;
      }
      setFlickerNumber(null);
      setDrawPhase('revealing');
      playBallRevealChime(soundEnabled);

      const nextDrawn = [...currentDrawnNumbers, chosen];
      void onUpdateDrawState(nextDrawn, chosen, currentWinMode, gameMode);

      if (phaseTimeoutRef.current) window.clearTimeout(phaseTimeoutRef.current);
      phaseTimeoutRef.current = window.setTimeout(() => {
        setDrawPhase('idle');
      }, 650);
    }, spinDuration);
  }, [drawPhase, remainingNumbers, fastMode, soundEnabled, currentDrawnNumbers, currentWinMode, gameMode, onUpdateDrawState]);

  // Auto-draw interval
  useEffect(() => {
    if (!autoDraw || drawPhase !== 'idle' || remainingNumbers.length === 0 || winners.length > 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      triggerDrawBall();
    }, fastMode ? 1800 : 3200);
    return () => window.clearTimeout(timer);
  }, [autoDraw, drawPhase, remainingNumbers.length, winners.length, fastMode, triggerDrawBall]);

  const handleResetDraw = async () => {
    setAutoDraw(false);
    if (spinIntervalRef.current) window.clearInterval(spinIntervalRef.current);
    if (revealTimeoutRef.current) window.clearTimeout(revealTimeoutRef.current);
    if (phaseTimeoutRef.current) window.clearTimeout(phaseTimeoutRef.current);
    setFlickerNumber(null);
    setDrawPhase('idle');
    await onUpdateDrawState([], 0, currentWinMode, gameMode);
  };

  const handleSelectPrize = async (prizeId: string) => {
    setSelectedPrizeId(prizeId);
    const p = prizes.find((item) => item.id === prizeId);
    if (p && p.winPattern !== currentWinMode) {
      await onUpdateDrawState(currentDrawnNumbers, currentLastDrawn, p.winPattern, gameMode);
    }
  };

  const handleAwardWinner = async (card: VirtualCard) => {
    if (!activePrize) return;
    setAwarding(true);
    try {
      await onAwardPrize(activePrize.id, card.code, card.buyerName || 'Participante sin nombre');
      playBingoFanfare(soundEnabled);
    } finally {
      setAwarding(false);
    }
  };

  const displayBallNumber =
    drawPhase === 'spinning' && flickerNumber !== null
      ? flickerNumber
      : currentLastDrawn > 0
        ? currentLastDrawn
        : null;

  const displayPalette = displayBallNumber
    ? isLegacy3x3Draw
      ? getBinguitoBallPalette(displayBallNumber)
      : getBallPalette(displayBallNumber)
    : null;
  const recentBalls = [...currentDrawnNumbers].reverse().slice(0, 8);
  const inspectedWinner = winners.find((w) => w.card.id === inspectWinnerCardId) || winners[0] || null;
  const activeCageBalls = useMemo(
    () =>
      isLegacy3x3Draw
        ? CAGE_BALLS.map((b, i) => ({
            ...b,
            num: ((b.num - 1) % 30) + 1,
            color: i % 3 === 0 ? '#B91C1C' : i % 3 === 1 ? '#1D4ED8' : '#047857',
          }))
        : CAGE_BALLS,
    [isLegacy3x3Draw],
  );

  return (
    <div className="space-y-6">
      {/* Top Round Controls Bar + Bingo/Binguito Mode Selector + Visual Mission Picker */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <span className="block text-xs font-medium text-slate-500 mb-1">Tipo de sorteo</span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => handleSwitchGameMode('bingo5')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    !isBinguito ? 'bg-red-700 text-white shadow-xs' : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Bingo 5×5 (1–75)
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchGameMode('binguito5')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    isBinguito ? 'bg-amber-500 text-slate-950 shadow-xs' : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Binguito 5×5 ({isLegacy3x3Draw ? '1–30' : '1–75'})
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="prize-select" className="block text-xs font-medium text-slate-500 mb-1">
                Premio en juego
              </label>
              <select
                id="prize-select"
                value={activePrize?.id || ''}
                onChange={(e) => void handleSelectPrize(e.target.value)}
                className="px-3 py-1.5 text-sm font-medium text-slate-900 border border-slate-300 rounded-lg bg-white max-w-xs"
              >
                {prizes.length === 0 && <option value="">Sin premios adjuntos</option>}
                {[...prizes]
                  .sort((a, b) => a.roundOrder - b.roundOrder)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {isBinguitoFormat(p.gameType) ? '[Binguito] ' : ''}Ronda {p.roundOrder}: {p.title}{' '}
                      {p.status === 'won' ? '(Adjudicado)' : ''}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label htmlFor="pattern-select" className="block text-xs font-medium text-slate-500 mb-1">
                Misión para ganar
              </label>
              <div className="flex items-center gap-2">
                <PatternMiniGrid
                  pattern={currentWinMode}
                  size="xs"
                  tone={isBinguito ? 'amber' : 'red'}
                />
                <select
                  id="pattern-select"
                  value={currentWinMode}
                  onChange={(e) =>
                    void onUpdateDrawState(
                      currentDrawnNumbers,
                      currentLastDrawn,
                      e.target.value as WinPattern,
                      gameMode,
                    )
                  }
                  className="px-3 py-1.5 text-sm font-medium text-slate-900 border border-slate-300 rounded-lg bg-white"
                >
                  {WIN_PATTERN_DEFINITIONS.map((def) => (
                    <option key={def.id} value={def.id}>
                      {def.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setMissionPickerOpen((v) => !v)}
                  className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap flex items-center gap-1"
                >
                  Ver figuras
                  {missionPickerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFastMode((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                fastMode
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              {fastMode ? 'Velocidad rápida' : 'Velocidad normal'}
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap flex items-center gap-1.5"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {soundEnabled ? 'Sonido activo' : 'Silenciado'}
            </button>

            <button
              type="button"
              onClick={() => void handleResetDraw()}
              disabled={currentDrawnNumbers.length === 0 && drawPhase === 'idle'}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap flex items-center gap-1.5 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {isBinguito ? 'Reiniciar Binguito' : 'Reiniciar Tómbola'}
            </button>
          </div>
        </div>

        {missionPickerOpen && (
          <div className="pt-4 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Selector visual de misiones 5×5 ({isBinguito ? 'Binguito' : 'Bingo Principal'})
                </h3>
                <p className="text-xs text-slate-500">{activePatternDef.description}</p>
              </div>
              <span className="text-xs font-semibold text-slate-700">
                Activa: {activePatternDef.shortLabel}
              </span>
            </div>
            <MissionSelectorGrid
              value={currentWinMode}
              tone={isBinguito ? 'amber' : 'red'}
              onChange={(nextPattern) => {
                void onUpdateDrawState(currentDrawnNumbers, currentLastDrawn, nextPattern, gameMode);
              }}
            />
          </div>
        )}
      </div>

      {/* Main Draw Arena: Animated Tombola + 75-Ball Master Board */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Animated Mechanical Brass Tombola & Spotlight Ball Reveal */}
        <section
          className="lg:col-span-5 text-white rounded-2xl border border-emerald-950 p-6 flex flex-col justify-between relative overflow-hidden shadow-lg"
          style={{
            background:
              'radial-gradient(circle at 50% 25%, #165B43 0%, #0D3A2A 58%, #072219 100%)',
          }}
        >
          {/* Subtle brass top rim accent */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-600 via-amber-300 to-amber-600 opacity-80"
          />

          <div className="flex items-center justify-between gap-2 mb-3 relative z-10">
            <div>
              <h2 className="font-display text-xl font-bold text-white tracking-wide">
                {isBinguito ? (isLegacy3x3Draw ? 'Tómbola Binguito 3×3' : 'Tómbola Binguito 5×5') : 'Tómbola en Vivo'}
              </h2>
              <p className="text-xs text-emerald-100/80 tabular-nums">
                {currentDrawnNumbers.length} de {maxBall} balotas extraídas · Misión: {activePatternDef.shortLabel}
              </p>
            </div>
            {activePrize && (
              <div className="text-right">
                <p className="text-[11px] text-amber-300 font-medium">Premio Ronda {activePrize.roundOrder}</p>
                <p className="text-xs font-semibold text-white truncate max-w-[160px]">{activePrize.title}</p>
              </div>
            )}
          </div>

          {/* Center Tombola Cage + Chute + Ball Launch Pedestal */}
          <div className="my-2 flex flex-col items-center justify-center relative z-10">
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              {/* Detailed Mechanical Brass & Mahogany Tombola */}
              <div className="flex flex-col items-center justify-center py-1">
                <div className="relative w-48 h-48 flex items-center justify-center select-none">
                  {/* Back A-Frame Stand & Exit Chute (SVG) */}
                  <svg
                    viewBox="0 0 220 220"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="brassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#FDE68A" />
                        <stop offset="45%" stopColor="#D97706" />
                        <stop offset="100%" stopColor="#78350F" />
                      </linearGradient>
                      <linearGradient id="mahoganyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#7C2D12" />
                        <stop offset="100%" stopColor="#29120A" />
                      </linearGradient>
                      <radialGradient id="drumDepth" cx="45%" cy="38%" r="60%">
                        <stop offset="0%" stopColor="#134E3A" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#041811" stopOpacity="0.92" />
                      </radialGradient>
                    </defs>

                    {/* Mahogany Wooden Base */}
                    <rect x="36" y="192" width="148" height="14" rx="5" fill="url(#mahoganyGrad)" stroke="#92400E" strokeWidth="1.2" />
                    <rect x="52" y="186" width="116" height="7" rx="2" fill="url(#brassGrad)" />

                    {/* Brass A-Frame Support Legs */}
                    <path d="M58 186 L42 106 L52 106 L72 186 Z" fill="url(#brassGrad)" />
                    <path d="M162 186 L178 106 L168 106 L148 186 Z" fill="url(#brassGrad)" />

                    {/* Brass Exit Chute under Drum */}
                    <path
                      d="M114 166 Q142 182 182 176 L185 184 Q138 192 106 172 Z"
                      fill="url(#brassGrad)"
                      opacity="0.95"
                    />

                    {/* Drum Interior Shadow Backdrop */}
                    <circle cx="110" cy="102" r="64" fill="url(#drumDepth)" />

                    {/* Side Axle Bearing Hubs */}
                    <circle cx="42" cy="102" r="7" fill="url(#brassGrad)" stroke="#451A03" strokeWidth="1.5" />
                    <circle cx="178" cy="102" r="7" fill="url(#brassGrad)" stroke="#451A03" strokeWidth="1.5" />
                  </svg>

                  {/* Rotating Drum Container with Tumbling Balls */}
                  <motion.div
                    animate={drawPhase === 'spinning' ? { rotate: 360 } : { rotate: 0 }}
                    transition={
                      drawPhase === 'spinning'
                        ? { repeat: Infinity, duration: fastMode ? 0.45 : 0.85, ease: 'linear' }
                        : { duration: 0.45, ease: 'easeOut' }
                    }
                    className="relative w-32 h-32 -mt-2 rounded-full flex items-center justify-center overflow-hidden"
                  >
                    {/* Tumbling Numbered Balls inside Drum */}
                    {activeCageBalls.map((ball, index) => (
                      <motion.div
                        key={ball.id}
                        animate={
                          drawPhase === 'spinning'
                            ? {
                                x: [ball.x, -ball.x * 0.95, ball.y * 0.9, ball.x],
                                y: [ball.y, ball.x * 0.9, -ball.y * 0.95, ball.y],
                                scale: [0.95, 1.12, 0.88, 0.95],
                              }
                            : {
                                x: ball.x * 0.85,
                                y: ball.y * 0.65 + 14,
                                scale: 0.95,
                              }
                        }
                        transition={
                          drawPhase === 'spinning'
                            ? {
                                repeat: Infinity,
                                duration: (fastMode ? 0.28 : 0.44) + index * 0.035,
                                ease: 'easeInOut',
                              }
                            : { duration: 0.45 }
                        }
                        style={{
                          background: `radial-gradient(circle at 30% 25%, #ffffff55 0%, ${ball.color} 55%, #090d16 100%)`,
                        }}
                        className="absolute w-6 h-6 rounded-full border border-white/40 shadow-md flex items-center justify-center"
                      >
                        <span className="w-3.5 h-3.5 rounded-full bg-white text-[8px] font-mono font-bold text-slate-900 flex items-center justify-center tabular-nums">
                          {ball.num}
                        </span>
                      </motion.div>
                    ))}

                    {/* Front Curved Brass Wire Cage Overlay */}
                    <svg
                      viewBox="0 0 128 128"
                      className="absolute inset-0 w-full h-full pointer-events-none"
                      aria-hidden="true"
                    >
                      <circle cx="64" cy="64" r="61" fill="none" stroke="#FBBF24" strokeWidth="3.5" opacity="0.95" />
                      <circle cx="64" cy="64" r="56" fill="none" stroke="#FEF3C7" strokeWidth="1" opacity="0.45" />
                      <ellipse cx="64" cy="64" rx="61" ry="26" fill="none" stroke="#F59E0B" strokeWidth="1.5" opacity="0.65" />
                      <ellipse cx="64" cy="64" rx="26" ry="61" fill="none" stroke="#F59E0B" strokeWidth="1.5" opacity="0.65" />
                      <line x1="64" y1="3" x2="64" y2="125" stroke="#FDE68A" strokeWidth="1.2" opacity="0.5" />
                      <line x1="3" y1="64" x2="125" y2="64" stroke="#FDE68A" strokeWidth="1.2" opacity="0.5" />
                      <line x1="20" y1="20" x2="108" y2="108" stroke="#F59E0B" strokeWidth="1" opacity="0.4" />
                      <line x1="108" y1="20" x2="20" y2="108" stroke="#F59E0B" strokeWidth="1" opacity="0.4" />
                      {/* Specular glass/wire sheen */}
                      <path d="M24 30 A48 48 0 0 1 92 22" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.28" />
                    </svg>
                  </motion.div>

                  {/* Rotating Brass Crank Handle on Right Side */}
                  <motion.div
                    animate={drawPhase === 'spinning' ? { rotate: 360 } : { rotate: 0 }}
                    transition={
                      drawPhase === 'spinning'
                        ? { repeat: Infinity, duration: fastMode ? 0.35 : 0.7, ease: 'linear' }
                        : { duration: 0.4 }
                    }
                    className="absolute right-2 top-[88px] w-8 h-8 pointer-events-none origin-left"
                  >
                    <div className="w-7 h-1.5 bg-gradient-to-r from-amber-300 to-amber-600 rounded-full mt-3 shadow" />
                    <div className="absolute right-0 top-1.5 w-3 h-4 rounded-sm bg-amber-900 border border-amber-400" />
                  </motion.div>
                </div>

                <span className="text-[11px] font-medium text-emerald-100/85 mt-1">
                  {drawPhase === 'spinning' ? 'Girando tómbola...' : 'Tómbola mecánica lista'}
                </span>
              </div>

              {/* Spotlight Pedestal & 3D Ball Launch */}
              <div className="flex flex-col items-center justify-center py-2 relative min-h-[190px]">
                {/* Warm Overhead Spotlight Cone */}
                <div
                  aria-hidden="true"
                  className="absolute -top-2 w-40 h-44 pointer-events-none"
                  style={{
                    background:
                      'radial-gradient(ellipse at 50% 15%, rgba(253, 230, 138, 0.22) 0%, rgba(253, 230, 138, 0.04) 55%, transparent 75%)',
                  }}
                />

                <AnimatePresence mode="wait">
                  {displayBallNumber && displayPalette ? (
                    <motion.div
                      key={drawPhase === 'spinning' ? 'spinning-preview' : `ball-${displayBallNumber}`}
                      initial={
                        drawPhase === 'spinning'
                          ? { scale: 0.94, opacity: 0.85 }
                          : { scale: 0.25, x: -48, y: 24, rotate: -140, opacity: 0 }
                      }
                      animate={
                        drawPhase === 'spinning'
                          ? { scale: [0.95, 1.04, 0.95], opacity: 1 }
                          : { scale: 1, x: 0, y: 0, rotate: 0, opacity: 1 }
                      }
                      exit={{ scale: 0.85, opacity: 0 }}
                      transition={
                        drawPhase === 'spinning'
                          ? { repeat: Infinity, duration: 0.2 }
                          : { type: 'spring', stiffness: 260, damping: 16 }
                      }
                      className="relative flex items-center justify-center"
                    >
                      {/* Expanding celebration halo rings on final reveal */}
                      {drawPhase !== 'spinning' && (
                        <>
                          <motion.span
                            key={`ring1-${displayBallNumber}`}
                            initial={{ scale: 0.75, opacity: 0.9 }}
                            animate={{ scale: 1.6, opacity: 0 }}
                            transition={{ duration: 0.85, ease: 'easeOut' }}
                            className="absolute inset-0 rounded-full border-2 border-amber-300 pointer-events-none"
                          />
                          <motion.span
                            key={`ring2-${displayBallNumber}`}
                            initial={{ scale: 0.82, opacity: 0.7 }}
                            animate={{ scale: 1.9, opacity: 0 }}
                            transition={{ duration: 1.05, ease: 'easeOut', delay: 0.08 }}
                            className="absolute inset-0 rounded-full border border-white/75 pointer-events-none"
                          />
                        </>
                      )}

                      {/* 3D Realistic Bingo Ball */}
                      <div
                        style={{
                          background: `radial-gradient(circle at 28% 24%, #ffffff66 0%, ${displayPalette.accentHex} 48%, #070b12 100%)`,
                          boxShadow: '0 18px 34px rgba(0, 0, 0, 0.55), inset 0 -6px 14px rgba(0,0,0,0.45)',
                        }}
                        className="w-36 h-36 rounded-full border-2 border-white/35 flex items-center justify-center relative"
                      >
                        {/* Curved top specular highlight */}
                        <div className="absolute top-3.5 left-6 w-8 h-4 bg-white/40 rounded-full -rotate-25 blur-[0.5px] pointer-events-none" />
                        {/* Double-ring white center medallion */}
                        <div className="w-22 h-22 rounded-full bg-white shadow-inner flex flex-col items-center justify-center border-2 border-stone-200 ring-2 ring-black/15">
                          <span className={`text-sm font-display font-bold leading-none ${displayPalette.text}`}>
                            {displayPalette.letter}
                          </span>
                          <span className="font-mono text-4xl font-bold text-slate-900 leading-none mt-0.5 tabular-nums">
                            {displayBallNumber}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="w-36 h-36 rounded-full border-2 border-dashed border-amber-300/45 bg-emerald-950/40 flex flex-col items-center justify-center text-center p-4 shadow-inner">
                      <Sparkles className="w-6 h-6 text-amber-300 mb-1.5" />
                      <span className="text-xs text-emerald-100/85 leading-snug">Presiona Sacar Balota</span>
                    </div>
                  )}
                </AnimatePresence>

                {/* Brass & Felt Dish Pedestal Shadow */}
                <div
                  aria-hidden="true"
                  className="w-28 h-3 rounded-full bg-black/45 border border-amber-400/25 -mt-1 blur-[0.5px]"
                />

                <p className="text-xs font-semibold text-amber-200 mt-2.5 h-4 tracking-wide">
                  {drawPhase === 'spinning'
                    ? 'Seleccionando número ganador...'
                    : displayBallNumber && displayPalette
                      ? `Balota ${displayPalette.letter}-${displayBallNumber}`
                      : 'Esperando primera extracción'}
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3 relative z-10 mt-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={drawPhase !== 'idle' || remainingNumbers.length === 0}
                onClick={triggerDrawBall}
                className="flex-1 py-3 px-5 text-sm font-bold text-slate-950 bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap flex items-center justify-center gap-2 shadow-md border border-amber-200/60"
              >
                <Play className="w-4 h-4 fill-current" />
                {drawPhase === 'spinning'
                  ? 'Girando tómbola...'
                  : remainingNumbers.length === 0
                    ? 'Todas extraídas'
                    : 'Sacar Balota'}
              </button>

              <button
                type="button"
                disabled={remainingNumbers.length === 0 || winners.length > 0}
                onClick={() => setAutoDraw((v) => !v)}
                className={`py-3 px-4 text-sm font-semibold rounded-xl border transition-colors whitespace-nowrap flex items-center gap-1.5 disabled:opacity-50 ${
                  autoDraw
                    ? 'bg-red-700 border-red-500 text-white'
                    : 'bg-emerald-900/80 border-emerald-700 text-emerald-50 hover:bg-emerald-800/80'
                }`}
              >
                {autoDraw ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {autoDraw ? 'Pausar' : 'Auto'}
              </button>
            </div>

            {/* Recent Balls Chute Rail */}
            <div className="bg-emerald-950/70 border border-amber-400/20 rounded-xl p-3">
              <p className="text-[11px] font-medium text-emerald-100/75 mb-2">Últimas balotas en riel</p>
              {recentBalls.length === 0 ? (
                <p className="text-xs text-emerald-100/60 py-1">Aún no ha salido ninguna balota en esta ronda.</p>
              ) : (
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  <AnimatePresence initial={false} mode="popLayout">
                    {recentBalls.map((num, idx) => {
                      const pal = isLegacy3x3Draw ? getBinguitoBallPalette(num) : getBallPalette(num);
                      return (
                        <motion.div
                          key={num}
                          layout
                          initial={{ scale: 0.4, opacity: 0, x: -16 }}
                          animate={{ scale: 1, opacity: 1, x: 0 }}
                          exit={{ scale: 0.6, opacity: 0 }}
                          transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                          style={{
                            background: `radial-gradient(circle at 30% 25%, #ffffff44 0%, ${pal.accentHex} 55%, #090d16 100%)`,
                          }}
                          className={`shrink-0 w-10 h-10 rounded-full border ${
                            idx === 0 ? 'border-amber-300 ring-2 ring-amber-300/60' : 'border-white/30'
                          } flex items-center justify-center shadow`}
                        >
                          <div className="w-7 h-7 rounded-full bg-white flex flex-col items-center justify-center">
                            <span className={`text-[8px] font-bold leading-none ${pal.text}`}>{pal.letter}</span>
                            <span className="font-mono text-[11px] font-bold text-slate-900 leading-none tabular-nums">
                              {num}
                            </span>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right: 75-Ball (or legacy 30-Ball) Master Board */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <PatternMiniGrid
                  pattern={currentWinMode}
                  size="sm"
                  tone={isBinguito ? 'amber' : 'red'}
                />
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {isBinguito
                      ? isLegacy3x3Draw
                        ? 'Tablero Oficial Binguito 1–30'
                        : 'Tablero Oficial Binguito 1–75'
                      : 'Tablero Oficial 1–75'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Misión: <strong className="text-slate-800">{activePatternDef.label}</strong>
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                {currentDrawnNumbers.length} / {maxBall} marcadas
              </span>
            </div>

            {isLegacy3x3Draw ? (
              <div className="space-y-4 py-2">
                {BINGUITO_LETTERS.map((letter, rowIdx) => {
                  const start = rowIdx * 10 + 1;
                  const nums = Array.from({ length: 10 }, (_, i) => start + i);
                  return (
                    <div key={letter} className="flex items-center gap-2.5">
                      <div
                        className={`w-11 h-11 shrink-0 rounded-lg font-display font-bold text-lg flex items-center justify-center shadow-xs ${MASTER_ROW_COLORS[rowIdx]}`}
                      >
                        {letter}
                      </div>
                      <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 flex-1">
                        {nums.map((n) => {
                          const isCalled = drawnSet.has(n);
                          const isLatest = currentLastDrawn === n;
                          return (
                            <motion.div
                              key={n}
                              animate={isLatest ? { scale: [1, 1.15, 1] } : { scale: 1 }}
                              transition={{ duration: 0.35 }}
                              className={`h-11 rounded-lg font-mono text-sm font-bold tabular-nums flex items-center justify-center border transition-colors ${
                                isLatest
                                  ? 'bg-red-700 text-white border-red-800 ring-2 ring-amber-400 shadow-sm'
                                  : isCalled
                                    ? 'bg-emerald-700 text-white border-emerald-800'
                                    : 'bg-stone-50 text-slate-500 border-stone-200'
                              }`}
                            >
                              {n}
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {BINGO_LETTERS.map((letter, rowIdx) => {
                  const start = rowIdx * 15 + 1;
                  const nums = Array.from({ length: 15 }, (_, i) => start + i);
                  return (
                    <div key={letter} className="flex items-center gap-2">
                      <div
                        className={`w-9 h-9 shrink-0 rounded-lg font-display font-bold text-base flex items-center justify-center shadow-xs ${MASTER_ROW_COLORS[rowIdx]}`}
                      >
                        {letter}
                      </div>
                      <div className="grid grid-cols-8 sm:grid-cols-15 gap-1.5 flex-1">
                        {nums.map((n) => {
                          const isCalled = drawnSet.has(n);
                          const isLatest = currentLastDrawn === n;
                          return (
                            <motion.div
                              key={n}
                              animate={isLatest ? { scale: [1, 1.15, 1] } : { scale: 1 }}
                              transition={{ duration: 0.35 }}
                              className={`h-9 rounded-md font-mono text-xs font-semibold tabular-nums flex items-center justify-center border transition-colors ${
                                isLatest
                                  ? 'bg-red-700 text-white border-red-800 ring-2 ring-amber-400 shadow-sm'
                                  : isCalled
                                    ? 'bg-emerald-700 text-white border-emerald-800'
                                    : 'bg-stone-50 text-slate-500 border-stone-200'
                              }`}
                            >
                              {n}
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <span>
              Evaluando {activeCards.length} {isBinguito ? 'Binguitos' : 'cartones 5×5'} activos · Misión:{' '}
              <strong className="text-slate-900">{getWinPatternLabel(currentWinMode)}</strong>
            </span>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeReserved}
                onChange={(e) => setIncludeReserved(e.target.checked)}
                className="rounded border-slate-300 text-red-700 focus:ring-red-600"
              />
              Incluir cartones reservados en la verificación
            </label>
          </div>
        </section>
      </div>

      {/* Automatic Winner Celebration Panel */}
      {winners.length > 0 && inspectedWinner && (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="bg-white border-2 border-amber-400 rounded-2xl p-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-2.5 text-amber-700">
                <Trophy className="w-6 h-6" />
                <span className="text-sm font-bold tracking-wide">
                  {isBinguito ? '¡BINGUITO DETECTADO!' : '¡BINGO DETECTADO!'} ({winners.length}{' '}
                  {winners.length === 1 ? 'cartón ganador' : 'cartones ganadores'})
                </span>
              </div>

              <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                {inspectedWinner.card.buyerName || 'Participante'} · {isBinguito ? 'Binguito' : 'Cartón'}{' '}
                {inspectedWinner.card.code}
              </h3>

              <p className="text-sm text-slate-600">
                Completó el patrón <strong>{getWinPatternLabel(currentWinMode)}</strong> con{' '}
                {inspectedWinner.matchedNumbersCount} aciertos en el cartón.
                {inspectedWinner.card.buyerContact ? ` Contacto: ${inspectedWinner.card.buyerContact}.` : ''}
              </p>

              {winners.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  {winners.map((w) => (
                    <button
                      key={w.card.id}
                      type="button"
                      onClick={() => setInspectWinnerCardId(w.card.id)}
                      className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg border ${
                        inspectedWinner.card.id === w.card.id
                          ? 'bg-amber-500 text-white border-amber-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {w.card.code} · {w.card.buyerName || 'Sin nombre'}
                    </button>
                  ))}
                </div>
              )}

              {activePrize && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Premio de la ronda actual</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {activePrize.title} ({formatCurrency(activePrize.estimatedValue, event.currency)})
                    </p>
                  </div>
                  {activePrize.status === 'won' ? (
                    <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Adjudicado a {activePrize.winnerCardCode}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={awarding}
                      onClick={() => void handleAwardWinner(inspectedWinner.card)}
                      className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                    >
                      <Award className="w-4 h-4" />
                      {awarding ? 'Registrando...' : 'Adjudicar Premio al Ganador'}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 max-w-sm mx-auto w-full">
              <BingoTicketGraphic
                card={inspectedWinner.card}
                drawnNumbers={currentDrawnNumbers}
                winningIndices={inspectedWinner.winningIndices}
                targetPattern={currentWinMode}
              />
            </div>
          </div>
        </motion.section>
      )}

      {/* Near Winners / Live Card Monitor */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {isBinguito ? 'Monitor de Binguitos 5×5 Activos' : 'Monitor de Cartones 5×5 Activos'}
            </h2>
            <p className="text-xs text-slate-500">
              Cartones pagados ordenados por cercanía a completar la misión ({activePatternDef.shortLabel})
            </p>
          </div>
          <span className="text-xs font-medium text-slate-600 tabular-nums">
            {nearWinners.length} por salir (faltan 1–2 balotas)
          </span>
        </div>

        {evaluations.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            No hay {isBinguito ? 'Binguitos' : 'cartones 5×5'} pagados para monitorear todavía. Marca al menos uno como Pagado en la pestaña Cartones (o gira la tómbola libremente).
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {evaluations.slice(0, 8).map((ev) => (
              <div key={ev.card.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    <span className="font-mono font-semibold mr-2">{ev.card.code}</span>
                    {ev.card.buyerName || 'Sin comprador'}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {ev.matchedNumbersCount} aciertos · {ev.card.status === 'paid' ? 'Pagado' : 'Reservado'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  {ev.isWinner ? (
                    <span className="text-xs font-bold text-amber-700">
                      {isBinguito ? '¡BINGUITO!' : '¡BINGO!'}
                    </span>
                  ) : ev.missingToWin === 1 ? (
                    <span className="text-xs font-semibold text-red-700 tabular-nums">Falta 1 balota</span>
                  ) : (
                    <span className="text-xs text-slate-600 tabular-nums">Faltan {ev.missingToWin} balotas</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
