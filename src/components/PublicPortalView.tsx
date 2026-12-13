import { ArrowLeft, Building2, Check, Copy, Gift, Search, Send, Sparkles, Ticket, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Prize, PublicEvent, PublicTicket } from '../types/bingo';
import {
  buildTransferDetailsText,
  buildWhatsAppTransferLink,
  formatCurrency,
  getBallPalette,
  getBinguitoBallPalette,
  getCardDefaultPrice,
  getWinPatternLabel,
  hasBankTransferInfo,
  isBinguitoCard,
  isLegacy3x3Card,
} from '../utils/bingoEngine';
import { BingoTicketGraphic } from './BingoTicketGraphic';
import { PatternMiniGrid } from './PatternMiniGrid';

interface PublicPortalViewProps {
  event: PublicEvent;
  prizes: Prize[];
  tickets: PublicTicket[];
  initialCardId?: string | null;
  isPreview?: boolean;
  onExitPreview?: () => void;
}

export function PublicPortalView({
  event,
  prizes,
  tickets,
  initialCardId = null,
  isPreview = false,
  onExitPreview,
}: PublicPortalViewProps) {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(initialCardId);
  const [formatFilter, setFormatFilter] = useState<'all' | 'bingo5' | 'binguito'>('all');
  const [searchCode, setSearchCode] = useState('');
  const [manualMarksByCard, setManualMarksByCard] = useState<Record<string, number[]>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [buyerName, setBuyerName] = useState('');
  const [reserveModalTicket, setReserveModalTicket] = useState<PublicTicket | null>(null);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  const activeTicket = useMemo(() => {
    if (!selectedCardId) return null;
    return tickets.find((t) => t.id === selectedCardId || t.code.toLowerCase() === selectedCardId.toLowerCase()) || null;
  }, [tickets, selectedCardId]);

  const hasBinguitoTickets = useMemo(() => tickets.some((t) => isBinguitoCard(t)), [tickets]);
  const isLegacy3x3Only = useMemo(() => {
    const bgt = tickets.filter((t) => isBinguitoCard(t));
    return bgt.length > 0 && bgt.every((t) => isLegacy3x3Card(t));
  }, [tickets]);

  const availableTickets = useMemo(() => {
    const q = searchCode.trim().toLowerCase();
    return tickets.filter((t) => {
      if (formatFilter === 'bingo5' && isBinguitoCard(t)) return false;
      if (formatFilter === 'binguito' && !isBinguitoCard(t)) return false;
      if (!q) return t.status === 'available';
      return t.code.toLowerCase().includes(q) || t.buyerAlias.toLowerCase().includes(q);
    });
  }, [tickets, searchCode, formatFilter]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 2000);
    } catch {
      // Ignore clipboard failures cleanly
    }
  };

  const toggleManualMark = (cardId: string, num: number) => {
    setManualMarksByCard((prev) => {
      const current = new Set(prev[cardId] || []);
      if (current.has(num)) {
        current.delete(num);
      } else {
        current.add(num);
      }
      return { ...prev, [cardId]: Array.from(current) };
    });
  };

  const transferAvailable = hasBankTransferInfo(event);
  const transferText = buildTransferDetailsText(event);
  const recentBalls = [...event.drawnNumbers].reverse().slice(0, 6);
  const recentBinguitoBalls = [...(event.binguitoDrawnNumbers || [])].reverse().slice(0, 6);
  const sortedPrizes = [...prizes].sort((a, b) => a.roundOrder - b.roundOrder);

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900 flex flex-col">
      {isPreview && onExitPreview && (
        <div className="bg-slate-900 text-white px-4 py-2.5">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs sm:text-sm">
              Vista previa del enlace web público para participantes y transferencias
            </span>
            <button
              type="button"
              onClick={onExitPreview}
              className="px-3 py-1.5 text-xs font-semibold bg-white text-slate-900 hover:bg-slate-100 rounded-md whitespace-nowrap flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Volver al panel organizador
            </button>
          </div>
        </div>
      )}

      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-red-700 mb-0.5">
              Bingo a beneficio · {event.eventDate || 'Fecha por confirmar'}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
              {event.title}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {activeTicket && (
              <button
                type="button"
                onClick={() => setSelectedCardId(null)}
                className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                Ver evento y cartones
              </button>
            )}
            <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
              Bingo {formatCurrency(event.cardPrice, event.currency)} · Binguito {formatCurrency(event.binguitoPrice ?? 500, event.currency)}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Live Drawn Numbers Strip (always visible when draw has started) */}
        {(event.drawnNumbers.length > 0 || (event.binguitoDrawnNumbers?.length || 0) > 0) && (
          <section className="bg-[#0F3D2E] text-white rounded-2xl p-5 space-y-3">
            {event.drawnNumbers.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-emerald-100/80 mb-1">
                    Bingo 5×5 en curso · {getWinPatternLabel(event.winMode)}
                  </p>
                  <p className="font-mono text-lg font-bold tabular-nums">
                    {event.drawnNumbers.length} de 75 balotas cantadas
                  </p>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto">
                  {recentBalls.map((num, idx) => {
                    const pal = getBallPalette(num);
                    return (
                      <div
                        key={num}
                        className={`w-11 h-11 rounded-full ${pal.bg} border ${
                          idx === 0 ? 'border-amber-300 ring-2 ring-amber-300/70' : 'border-white/30'
                        } flex items-center justify-center shrink-0`}
                      >
                        <div className="w-8 h-8 rounded-full bg-white flex flex-col items-center justify-center">
                          <span className={`text-[9px] font-bold leading-none ${pal.text}`}>{pal.letter}</span>
                          <span className="font-mono text-xs font-bold text-slate-900 leading-none tabular-nums">
                            {num}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(event.binguitoDrawnNumbers?.length || 0) > 0 && (
              <div
                className={`flex flex-wrap items-center justify-between gap-4 ${
                  event.drawnNumbers.length > 0 ? 'pt-3 border-t border-emerald-800/70' : ''
                }`}
              >
                <div>
                  <p className="text-xs text-amber-200/90 mb-1">
                    {isLegacy3x3Only ? 'Binguito 3×3' : 'Binguito 5×5'} en curso · {getWinPatternLabel(event.binguitoWinMode || 'letter_x')}
                  </p>
                  <p className="font-mono text-base font-bold tabular-nums">
                    {event.binguitoDrawnNumbers?.length || 0} de {isLegacy3x3Only ? 30 : 75} balotas cantadas
                  </p>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto">
                  {recentBinguitoBalls.map((num, idx) => {
                    const pal = isLegacy3x3Only ? getBinguitoBallPalette(num) : getBallPalette(num);
                    return (
                      <div
                        key={`bgt-${num}`}
                        className={`w-10 h-10 rounded-full ${pal.bg} border ${
                          idx === 0 ? 'border-amber-300 ring-2 ring-amber-300/70' : 'border-white/30'
                        } flex items-center justify-center shrink-0`}
                      >
                        <div className="w-7 h-7 rounded-full bg-white flex flex-col items-center justify-center">
                          <span className={`text-[8px] font-bold leading-none ${pal.text}`}>{pal.letter}</span>
                          <span className="font-mono text-[11px] font-bold text-slate-900 leading-none tabular-nums">
                            {num}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Single Interactive Card View */}
        {activeTicket ? (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Tu {isBinguitoCard(activeTicket) ? (isLegacy3x3Card(activeTicket) ? 'Binguito 3×3' : 'Binguito 5×5') : 'Cartón Virtual'}{' '}
                    <span className="font-mono">{activeTicket.code}</span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Misión activa:{' '}
                    <strong className="text-slate-800">
                      {getWinPatternLabel(
                        isBinguitoCard(activeTicket) ? event.binguitoWinMode || 'letter_x' : event.winMode,
                      )}
                    </strong>
                  </p>
                </div>
                <PatternMiniGrid
                  pattern={isBinguitoCard(activeTicket) ? event.binguitoWinMode || 'letter_x' : event.winMode}
                  size="xs"
                  tone={isBinguitoCard(activeTicket) ? 'amber' : 'red'}
                />
              </div>

              <BingoTicketGraphic
                card={{
                  id: activeTicket.id,
                  ownerId: activeTicket.ownerId,
                  eventId: activeTicket.eventId,
                  code: activeTicket.code,
                  cardType: activeTicket.cardType,
                  numbers: activeTicket.numbers,
                  status: activeTicket.status,
                  buyerName: activeTicket.buyerAlias,
                  buyerContact: '',
                  pricePaid: activeTicket.status === 'paid' ? getCardDefaultPrice(event, activeTicket) : 0,
                }}
                drawnNumbers={
                  isBinguitoCard(activeTicket) ? event.binguitoDrawnNumbers || [] : event.drawnNumbers
                }
                targetPattern={
                  isBinguitoCard(activeTicket) ? event.binguitoWinMode || 'letter_x' : event.winMode
                }
                interactiveMarks={new Set(manualMarksByCard[activeTicket.id] || [])}
                onToggleMark={(num) => toggleManualMark(activeTicket.id, num)}
              />

              <div className="flex items-center justify-between text-xs text-slate-600 px-1">
                <span>
                  {activeTicket.status === 'paid'
                    ? 'Cartón confirmado y pagado para participar en el sorteo.'
                    : activeTicket.status === 'reserved'
                      ? 'Cartón reservado · Completa tu transferencia para confirmarlo.'
                      : 'Cartón disponible · Transfiere y envía tu comprobante para apartarlo.'}
                </span>
                {(manualMarksByCard[activeTicket.id]?.length || 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => setManualMarksByCard((prev) => ({ ...prev, [activeTicket.id]: [] }))}
                    className="text-red-700 hover:underline shrink-0 ml-2"
                  >
                    Limpiar marcas
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-5">
              {activeTicket.status !== 'paid' && transferAvailable && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center gap-2.5 text-slate-900">
                    <Building2 className="w-5 h-5 text-red-700" />
                    <h3 className="text-base font-semibold">Pagar por Transferencia Bancaria</h3>
                  </div>
                  <p className="text-sm text-slate-600">
                    Transfiere{' '}
                    <strong className="font-mono text-slate-900">
                      {formatCurrency(getCardDefaultPrice(event, activeTicket), event.currency)}
                    </strong>{' '}
                    por este {isBinguitoCard(activeTicket) ? 'Binguito' : 'cartón'} y envía tu comprobante para habilitarlo.
                  </p>

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl p-4">
                    {event.transferHolder && (
                      <div className="col-span-2">
                        <dt className="text-xs text-slate-500">Titular</dt>
                        <dd className="font-medium text-slate-900">{event.transferHolder}</dd>
                      </div>
                    )}
                    {event.transferRut && (
                      <div>
                        <dt className="text-xs text-slate-500">RUT</dt>
                        <dd className="font-mono font-medium text-slate-900 tabular-nums">{event.transferRut}</dd>
                      </div>
                    )}
                    {event.transferBank && (
                      <div>
                        <dt className="text-xs text-slate-500">Banco</dt>
                        <dd className="font-medium text-slate-900">{event.transferBank}</dd>
                      </div>
                    )}
                    {event.transferAccountType && (
                      <div>
                        <dt className="text-xs text-slate-500">Tipo de cuenta</dt>
                        <dd className="font-medium text-slate-900">{event.transferAccountType}</dd>
                      </div>
                    )}
                    {event.transferAccountNumber && (
                      <div>
                        <dt className="text-xs text-slate-500">N° de cuenta</dt>
                        <dd className="font-mono font-semibold text-slate-900 tabular-nums">{event.transferAccountNumber}</dd>
                      </div>
                    )}
                    {event.transferEmail && (
                      <div className="col-span-2">
                        <dt className="text-xs text-slate-500">Correo para comprobante</dt>
                        <dd className="font-medium text-slate-900">{event.transferEmail}</dd>
                      </div>
                    )}
                  </dl>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleCopy('single-transfer', transferText)}
                      className="px-4 py-2 text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {copiedKey === 'single-transfer' ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                      {copiedKey === 'single-transfer' ? 'Datos copiados' : 'Copiar datos'}
                    </button>

                    {(() => {
                      const waLink = buildWhatsAppTransferLink(
                        event,
                        activeTicket.code,
                        activeTicket.buyerAlias || buyerName,
                        getCardDefaultPrice(event, activeTicket),
                      );
                      if (!waLink) return null;
                      return (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <Send className="w-4 h-4" />
                          Enviar comprobante por WhatsApp
                        </a>
                      );
                    })()}
                  </div>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <h3 className="text-base font-semibold text-slate-900 mb-3">Premios en Juego</h3>
                <div className="divide-y divide-slate-200">
                  {sortedPrizes.map((p) => (
                    <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          Ronda {p.roundOrder}. {p.title}
                        </p>
                        <p className="text-xs text-slate-500">{getWinPatternLabel(p.winPattern)}</p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums shrink-0">
                        {formatCurrency(p.estimatedValue, event.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* Event Overview + Transfer Box */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-2">
                    {tickets.filter((t) => t.status === 'available').length} cartones disponibles
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mb-3 [text-wrap:balance]">
                    Apoya esta causa y elige tu cartón virtual
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-4">
                    {event.cause || 'Elige uno o más cartones disponibles abajo, realiza la transferencia bancaria y envía tu comprobante para quedar habilitado en el sorteo.'}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center gap-3">
                      <PatternMiniGrid pattern={event.winMode} size="xs" tone="red" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-500">Misión Bingo 5×5</p>
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {getWinPatternLabel(event.winMode)}
                        </p>
                      </div>
                    </div>
                    {hasBinguitoTickets && (
                      <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 flex items-center gap-3">
                        <PatternMiniGrid pattern={event.binguitoWinMode || 'letter_x'} size="xs" tone="amber" />
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-amber-800">Misión Binguito 5×5</p>
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {getWinPatternLabel(event.binguitoWinMode || 'letter_x')}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span>1. Elige tu cartón</span>
                  <span aria-hidden="true">·</span>
                  <span>2. Transfiere {formatCurrency(event.cardPrice, event.currency)} (o {formatCurrency(event.binguitoPrice ?? 500, event.currency)} Binguito)</span>
                  <span aria-hidden="true">·</span>
                  <span>3. Envía el comprobante y juega en vivo</span>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-red-700" />
                      <h3 className="text-base font-semibold text-slate-900">Datos para Transferencia</h3>
                    </div>
                    {transferAvailable && (
                      <button
                        type="button"
                        onClick={() => void handleCopy('hero-transfer', transferText)}
                        className="text-xs font-semibold text-red-700 hover:text-red-800 flex items-center gap-1 whitespace-nowrap"
                      >
                        {copiedKey === 'hero-transfer' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedKey === 'hero-transfer' ? 'Copiado' : 'Copiar'}
                      </button>
                    )}
                  </div>

                  {transferAvailable ? (
                    <dl className="space-y-1.5 text-sm">
                      {event.transferHolder && (
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-500">Titular</dt>
                          <dd className="font-medium text-slate-900 text-right">{event.transferHolder}</dd>
                        </div>
                      )}
                      {event.transferRut && (
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-500">RUT</dt>
                          <dd className="font-mono font-medium text-slate-900 tabular-nums">{event.transferRut}</dd>
                        </div>
                      )}
                      {event.transferBank && (
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-500">Banco</dt>
                          <dd className="font-medium text-slate-900 text-right">{event.transferBank}</dd>
                        </div>
                      )}
                      {event.transferAccountType && (
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-500">Cuenta</dt>
                          <dd className="font-medium text-slate-900 text-right">{event.transferAccountType}</dd>
                        </div>
                      )}
                      {event.transferAccountNumber && (
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-500">Número</dt>
                          <dd className="font-mono font-semibold text-slate-900 tabular-nums">{event.transferAccountNumber}</dd>
                        </div>
                      )}
                      {event.transferEmail && (
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-500">Correo</dt>
                          <dd className="font-medium text-slate-900 text-right truncate">{event.transferEmail}</dd>
                        </div>
                      )}
                    </dl>
                  ) : (
                    <p className="text-sm text-slate-500">
                      El organizador aún no ha cargado los datos bancarios de transferencia.
                    </p>
                  )}
                </div>

                {transferAvailable && event.transferAccountNumber && (
                  <button
                    type="button"
                    onClick={() => void handleCopy('acct-num', event.transferAccountNumber || '')}
                    className="mt-4 w-full py-2 px-3 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center justify-center gap-1.5"
                  >
                    {copiedKey === 'acct-num' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'acct-num' ? 'Número de cuenta copiado' : 'Copiar número de cuenta'}
                  </button>
                )}
              </div>
            </section>

            {/* Prizes Showcase */}
            {sortedPrizes.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-slate-900">Premios del Beneficio</h2>
                  <span className="text-xs text-slate-500">{sortedPrizes.length} premios en juego</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {sortedPrizes.map((prize) => {
                    const imgFailed = !prize.imageUrl || failedImages.has(prize.id);
                    return (
                      <article key={prize.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="aspect-[4/3] bg-slate-100">
                          {!imgFailed ? (
                            <img
                              src={prize.imageUrl}
                              alt={prize.title}
                              referrerPolicy="no-referrer"
                              onError={() => setFailedImages((prev) => new Set(prev).add(prize.id))}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-slate-500">
                              <Gift className="w-7 h-7 mb-1.5 text-red-700" />
                              <span className="text-xs font-medium text-center">{prize.title}</span>
                            </div>
                          )}
                        </div>
                        <div className="p-3.5">
                          <p className="text-[11px] font-medium text-slate-500 tabular-nums">
                            Ronda {prize.roundOrder} · {formatCurrency(prize.estimatedValue, event.currency)}
                          </p>
                          <h3 className="text-sm font-semibold text-slate-900 mt-0.5 line-clamp-1">{prize.title}</h3>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Virtual Cards Picker */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Elige tu Cartón Virtual
                  </h2>
                  <p className="text-xs text-slate-500">
                    Selecciona un cartón disponible para transferir o busca tu código asignado para jugar en vivo
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {hasBinguitoTickets && (
                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                      {(
                        [
                          { key: 'all', label: 'Todos' },
                          { key: 'bingo5', label: 'Bingo 5×5' },
                          { key: 'binguito', label: 'Binguito 5×5' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setFormatFilter(tab.key)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                            formatFilter === tab.key
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="relative min-w-[220px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchCode}
                      onChange={(e) => setSearchCode(e.target.value)}
                      placeholder="Buscar código (ej. BNG-001)..."
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                  </div>
                </div>
              </div>

              {availableTickets.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                  <Ticket className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm text-slate-600">
                    {searchCode
                      ? 'No encontramos un cartón con ese código.'
                      : 'Todos los cartones publicados ya fueron reservados o vendidos.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {availableTickets.map((ticket) => {
                    const ticketPrice = getCardDefaultPrice(event, ticket);
                    const ticketIsBinguito = isBinguitoCard(ticket);
                    return (
                      <div key={ticket.id} className="space-y-2">
                        <BingoTicketGraphic
                          card={{
                            id: ticket.id,
                            ownerId: ticket.ownerId,
                            eventId: ticket.eventId,
                            code: ticket.code,
                            cardType: ticket.cardType,
                            numbers: ticket.numbers,
                            status: ticket.status,
                            buyerName: ticket.buyerAlias,
                            buyerContact: '',
                            pricePaid: 0,
                          }}
                          drawnNumbers={ticketIsBinguito ? event.binguitoDrawnNumbers || [] : event.drawnNumbers}
                          compact
                        />
                        <div className="flex items-center gap-2">
                          {ticket.status === 'available' ? (
                            <button
                              type="button"
                              onClick={() => setReserveModalTicket(ticket)}
                              className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg whitespace-nowrap ${
                                ticketIsBinguito
                                  ? 'text-slate-950 bg-amber-400 hover:bg-amber-300'
                                  : 'text-white bg-red-700 hover:bg-red-800'
                              }`}
                            >
                              Elegir y transferir ({formatCurrency(ticketPrice, event.currency)})
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSelectedCardId(ticket.id)}
                              className="flex-1 py-2 px-3 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap flex items-center justify-center gap-1.5"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                              Abrir mi cartón en vivo
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Reserve & Transfer Instruction Modal */}
      {reserveModalTicket && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Reservar {isBinguitoCard(reserveModalTicket) ? 'Binguito' : 'Cartón'}{' '}
                  <span className="font-mono">{reserveModalTicket.code}</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Monto a transferir: {formatCurrency(getCardDefaultPrice(event, reserveModalTicket), event.currency)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReserveModalTicket(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tu nombre completo</label>
              <input
                type="text"
                maxLength={80}
                placeholder="Ej. Carolina Muñoz"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>

            {transferAvailable && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">Datos para transferir</span>
                  <button
                    type="button"
                    onClick={() => void handleCopy('modal-transfer', transferText)}
                    className="text-red-700 font-semibold flex items-center gap-1"
                  >
                    {copiedKey === 'modal-transfer' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'modal-transfer' ? 'Copiado' : 'Copiar datos'}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-slate-700 leading-relaxed">{transferText}</pre>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              {(() => {
                const waUrl = buildWhatsAppTransferLink(
                  event,
                  reserveModalTicket.code,
                  buyerName.trim(),
                  getCardDefaultPrice(event, reserveModalTicket),
                );
                if (!waUrl) return null;
                return (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg flex items-center justify-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    Enviar comprobante por WhatsApp
                  </a>
                );
              })()}

              <button
                type="button"
                onClick={() => {
                  setSelectedCardId(reserveModalTicket.id);
                  setReserveModalTicket(null);
                }}
                className="w-full py-2.5 px-4 text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Abrir cartón {reserveModalTicket.code} para marcar en vivo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
