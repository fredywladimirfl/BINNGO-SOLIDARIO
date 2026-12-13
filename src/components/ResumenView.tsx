import { ArrowRight, Building2, Check, Copy, ExternalLink, Link2, Pencil, Play, Plus, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { HERO_BINGO_IMAGE } from '../data/demoSeed';
import type { BenefitEvent, CurrencyCode, Prize, VirtualCard, WinPattern, WorkspaceTab } from '../types/bingo';
import {
  buildEventShareUrl,
  buildTransferDetailsText,
  formatCurrency,
  getCardDefaultPrice,
  getWinPatternLabel,
  hasBankTransferInfo,
  WIN_PATTERN_DEFINITIONS,
} from '../utils/bingoEngine';

interface ResumenViewProps {
  event: BenefitEvent;
  prizes: Prize[];
  cards: VirtualCard[];
  isSignedIn: boolean;
  userEmail: string | null;
  hasCloudEvents: boolean;
  onNavigate: (tab: WorkspaceTab) => void;
  onUpdateEvent: (patch: Partial<BenefitEvent>) => Promise<void>;
  onSignIn: () => Promise<void>;
  onSeedCloudDemo: () => Promise<void>;
  onCreateNewEvent: (title: string, cause: string, cardPrice: number, goalAmount: number, currency: CurrencyCode) => Promise<void>;
  onOpenPublicPreview: () => void;
}

export function ResumenView({
  event,
  prizes,
  cards,
  isSignedIn,
  userEmail,
  hasCloudEvents,
  onNavigate,
  onUpdateEvent,
  onSignIn,
  onSeedCloudDemo,
  onCreateNewEvent,
  onOpenPublicPreview,
}: ResumenViewProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isEditingTransfer, setIsEditingTransfer] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedType, setCopiedType] = useState<'link' | 'bank' | null>(null);

  const [formTitle, setFormTitle] = useState(event.title);
  const [formCause, setFormCause] = useState(event.cause);
  const [formDate, setFormDate] = useState(event.eventDate);
  const [formCurrency, setFormCurrency] = useState<CurrencyCode>(event.currency);
  const [formCardPrice, setFormCardPrice] = useState(String(event.cardPrice));
  const [formBinguitoPrice, setFormBinguitoPrice] = useState(String(event.binguitoPrice ?? 500));
  const [formGoal, setFormGoal] = useState(String(event.goalAmount));
  const [formWinMode, setFormWinMode] = useState<WinPattern>(event.winMode);
  const [formBinguitoWinMode, setFormBinguitoWinMode] = useState<WinPattern>(event.binguitoWinMode || 'letter_x');

  const [tHolder, setTHolder] = useState(event.transferHolder || '');
  const [tRut, setTRut] = useState(event.transferRut || '');
  const [tBank, setTBank] = useState(event.transferBank || '');
  const [tAccountType, setTAccountType] = useState(event.transferAccountType || '');
  const [tAccountNumber, setTAccountNumber] = useState(event.transferAccountNumber || '');
  const [tEmail, setTEmail] = useState(event.transferEmail || '');
  const [tWhatsapp, setTWhatsapp] = useState(event.transferWhatsapp || '');

  const [newTitle, setNewTitle] = useState('');
  const [newCause, setNewCause] = useState('');
  const [newPrice, setNewPrice] = useState('1000');
  const [newGoal, setNewGoal] = useState('100000');
  const [newCurrency, setNewCurrency] = useState<CurrencyCode>('CLP');

  const paidCards = cards.filter((c) => c.status === 'paid');
  const reservedCards = cards.filter((c) => c.status === 'reserved');
  const availableCards = cards.filter((c) => c.status === 'available');

  const totalCollected = paidCards.reduce((sum, c) => sum + (c.pricePaid || getCardDefaultPrice(event, c)), 0);
  const projectedTotal =
    totalCollected + reservedCards.reduce((sum, c) => sum + getCardDefaultPrice(event, c), 0);
  const progressPct = event.goalAmount > 0 ? Math.min(100, Math.round((totalCollected / event.goalAmount) * 100)) : 0;

  const totalPrizeValue = prizes.reduce((sum, p) => sum + (p.estimatedValue || 0), 0);
  const pendingPrizes = prizes.filter((p) => p.status === 'pending').length;

  const handleOpenEdit = () => {
    setFormTitle(event.title);
    setFormCause(event.cause);
    setFormDate(event.eventDate);
    setFormCurrency(event.currency);
    setFormCardPrice(String(event.cardPrice));
    setFormBinguitoPrice(String(event.binguitoPrice ?? 500));
    setFormGoal(String(event.goalAmount));
    setFormWinMode(event.winMode);
    setFormBinguitoWinMode(event.binguitoWinMode || 'letter_x');
    setIsEditing(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    setSaving(true);
    try {
      await onUpdateEvent({
        title: formTitle.trim(),
        cause: formCause.trim(),
        eventDate: formDate.trim(),
        currency: formCurrency,
        cardPrice: Math.max(0, Number(formCardPrice) || 0),
        binguitoPrice: Math.max(0, Number(formBinguitoPrice) || 0),
        goalAmount: Math.max(0, Number(formGoal) || 0),
        winMode: formWinMode,
        binguitoWinMode: formBinguitoWinMode,
      });
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateEventSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setSaving(true);
    try {
      await onCreateNewEvent(
        newTitle.trim(),
        newCause.trim(),
        Math.max(1, Number(newPrice) || 1000),
        Math.max(10, Number(newGoal) || 100000),
        newCurrency,
      );
      setIsCreatingNew(false);
      setNewTitle('');
      setNewCause('');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenTransferEdit = () => {
    setTHolder(event.transferHolder || '');
    setTRut(event.transferRut || '');
    setTBank(event.transferBank || '');
    setTAccountType(event.transferAccountType || '');
    setTAccountNumber(event.transferAccountNumber || '');
    setTEmail(event.transferEmail || '');
    setTWhatsapp(event.transferWhatsapp || '');
    setIsEditingTransfer(true);
  };

  const handleSaveTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateEvent({
        transferHolder: tHolder.trim(),
        transferRut: tRut.trim(),
        transferBank: tBank.trim(),
        transferAccountType: tAccountType.trim(),
        transferAccountNumber: tAccountNumber.trim(),
        transferEmail: tEmail.trim(),
        transferWhatsapp: tWhatsapp.trim(),
      });
      setIsEditingTransfer(false);
    } finally {
      setSaving(false);
    }
  };

  const shareUrl = buildEventShareUrl(event.id);
  const transferConfigured = hasBankTransferInfo(event);

  const handleCopyValue = async (type: 'link' | 'bank', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedType(type);
      setTimeout(() => setCopiedType((curr) => (curr === type ? null : curr)), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-8">
      {/* Cloud persistence bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        {!isSignedIn ? (
          <>
            <p className="text-sm text-slate-700">
              Estás viendo un evento de demostración editable. Inicia sesión con Google para guardar tus premios, cartones y recaudación en tu cuenta.
            </p>
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Guardar en la nube con Google
            </button>
          </>
        ) : !hasCloudEvents ? (
          <>
            <p className="text-sm text-slate-700">
              Conectado como <span className="font-semibold text-slate-900">{userEmail}</span> · Tu cuenta aún no tiene eventos guardados.
            </p>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => void onSeedCloudDemo()}
                className="px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Cargar plantilla de ejemplo
              </button>
              <button
                type="button"
                onClick={() => setIsCreatingNew(true)}
                className="px-4 py-2 text-sm font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Crear mi beneficio
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-600">
              Sincronizado en tiempo real con <span className="font-medium text-slate-900">{userEmail}</span> · Modalidad activa: {getWinPatternLabel(event.winMode)}
            </p>
            <button
              type="button"
              onClick={() => setIsCreatingNew(true)}
              className="px-3.5 py-1.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Nuevo beneficio
            </button>
          </>
        )}
      </div>

      {/* Hero Split (2-column balanced with items-stretch) */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-3">
                Evento a beneficio · {event.eventDate || 'Fecha por confirmar'} · Bingo 5×5 {formatCurrency(event.cardPrice, event.currency)} · Binguito 5×5 {formatCurrency(event.binguitoPrice ?? 500, event.currency)}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 leading-tight mb-4 [text-wrap:balance]">
                {event.title}
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                {event.cause || 'Organiza la venta de cartones virtuales, adjunta los premios donados y conduce el sorteo con tómbola animada en tiempo real.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('sorteo')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                Ir al Sorteo en Vivo
              </button>
              <button
                type="button"
                onClick={() => onNavigate('cartones')}
                className="px-4 py-2.5 text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                Ofrecer Cartones
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleOpenEdit}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-900 border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                <Pencil className="w-4 h-4" />
                Editar Evento
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] bg-slate-100">
            {!heroImgFailed ? (
              <img
                src={HERO_BINGO_IMAGE}
                alt="Tómbola de bronce con balotas numeradas para el bingo solidario"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full lg:h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-emerald-950 to-slate-900 text-white">
                <Sparkles className="w-10 h-10 mb-3 text-amber-400" />
                <span className="font-display text-lg font-semibold text-center">{event.title}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Ingreso Recaudado</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(totalCollected, event.currency)}
          </p>
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs text-slate-600 mb-1 tabular-nums">
              <span>Meta: {formatCurrency(event.goalAmount, event.currency)}</span>
              <span className="font-semibold text-emerald-700">{progressPct}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Cartones Pagados</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {paidCards.length} <span className="text-sm font-normal text-slate-500">/ {cards.length}</span>
          </p>
          <p className="text-xs text-slate-600 mt-3 tabular-nums">
            {reservedCards.length} reservados · {availableCards.length} disponibles
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Proyección con Reservas</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(projectedTotal, event.currency)}
          </p>
          <p className="text-xs text-slate-600 mt-3 tabular-nums">
            {formatCurrency(event.cardPrice, event.currency)} por cartón virtual
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Bolsa de Premios</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(totalPrizeValue, event.currency)}
          </p>
          <p className="text-xs text-slate-600 mt-3 tabular-nums">
            {prizes.length} premios adjuntos · {pendingPrizes} por sortear
          </p>
        </div>
      </section>

      {/* Enlace Web Público & Datos para Transferencia */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-slate-900 mb-1.5">
              <Link2 className="w-4 h-4 text-red-700" />
              <h2 className="text-base font-semibold">Enlace Web para Participantes</h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-3">
              Comparte este enlace para que las personas elijan su cartón virtual, vean los premios, transfieran y sigan los números sorteados en vivo.
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono text-slate-700 truncate">
              {shareUrl}
            </div>
            {!isSignedIn && (
              <p className="text-xs text-amber-700 mt-2">
                Conecta tu cuenta de Google arriba para que el enlace cargue tus datos en tiempo real desde cualquier celular.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyValue('link', shareUrl)}
              className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedType === 'link' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {copiedType === 'link' ? 'Enlace copiado' : 'Copiar enlace web'}
            </button>
            <button
              type="button"
              onClick={onOpenPublicPreview}
              className="px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4" />
              Ver como participante
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2 text-slate-900">
                <Building2 className="w-4 h-4 text-red-700" />
                <h2 className="text-base font-semibold">Datos para Recibir Transferencias</h2>
              </div>
              {transferConfigured && (
                <button
                  type="button"
                  onClick={() => void handleCopyValue('bank', buildTransferDetailsText(event))}
                  className="text-xs font-semibold text-red-700 hover:text-red-800 flex items-center gap-1 whitespace-nowrap"
                >
                  {copiedType === 'bank' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedType === 'bank' ? 'Copiado' : 'Copiar datos'}
                </button>
              )}
            </div>

            {transferConfigured ? (
              <p className="text-sm text-slate-600 leading-relaxed">
                <strong className="text-slate-900">{event.transferBank || 'Banco'}</strong>
                {event.transferAccountType ? ` · ${event.transferAccountType}` : ''}
                {event.transferAccountNumber ? ` · N° ${event.transferAccountNumber}` : ''}
                <br />
                {event.transferHolder || ''}
                {event.transferRut ? ` · RUT ${event.transferRut}` : ''}
                {event.transferWhatsapp ? ` · WhatsApp ${event.transferWhatsapp}` : ''}
              </p>
            ) : (
              <p className="text-sm text-slate-600">
                Configura tu banco, RUT y cuenta para que los compradores puedan transferirte directamente desde el enlace web.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleOpenTransferEdit}
              className="px-4 py-2 text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              <Pencil className="w-4 h-4" />
              {transferConfigured ? 'Editar datos de transferencia' : 'Configurar transferencia'}
            </button>
          </div>
        </div>
      </section>

      {/* Bottom 2-column practical summary: Prizes + Recent Buyers */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Premios del Beneficio</h2>
            <button
              type="button"
              onClick={() => onNavigate('premios')}
              className="text-sm font-medium text-red-700 hover:text-red-800 whitespace-nowrap"
            >
              Gestionar premios
            </button>
          </div>
          {prizes.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-600 mb-4">Aún no has adjuntado premios para este evento.</p>
              <button
                type="button"
                onClick={() => onNavigate('premios')}
                className="px-4 py-2 text-sm font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg whitespace-nowrap"
              >
                Adjuntar primer premio
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {prizes.slice(0, 5).map((prize) => (
                <div key={prize.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      Ronda {prize.roundOrder}. {prize.title}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {prize.sponsor ? `Auspicio: ${prize.sponsor} · ` : ''}
                      {getWinPatternLabel(prize.winPattern)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(prize.estimatedValue, event.currency)}
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        prize.status === 'won' ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {prize.status === 'won' ? `Ganado (${prize.winnerCardCode})` : 'Por sortear'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Últimos Cartones Colocados</h2>
            <button
              type="button"
              onClick={() => onNavigate('cartones')}
              className="text-sm font-medium text-red-700 hover:text-red-800 whitespace-nowrap"
            >
              Ver todos los cartones
            </button>
          </div>
          {paidCards.length + reservedCards.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-600 mb-4">Todavía no hay cartones asignados a participantes.</p>
              <button
                type="button"
                onClick={() => onNavigate('cartones')}
                className="px-4 py-2 text-sm font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg whitespace-nowrap"
              >
                Vender o asignar cartón
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {[...paidCards, ...reservedCards].slice(0, 6).map((card) => (
                <div key={card.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {card.buyerName || 'Sin nombre'}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      <span className="font-mono">{card.code}</span>
                      {card.buyerContact ? ` · ${card.buyerContact}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(card.status === 'paid' ? card.pricePaid : getCardDefaultPrice(event, card), event.currency)}
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        card.status === 'paid' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {card.status === 'paid'
                        ? card.transferVerified
                          ? 'Pagado · Verificado'
                          : 'Pagado'
                        : 'Reservado'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Edit Event Modal */}
      {isEditing && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-semibold text-slate-900">Configurar Beneficio</h2>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nombre del beneficio</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Causa / propósito</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={formCause}
                  onChange={(e) => setFormCause(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Fecha y hora</label>
                  <input
                    type="text"
                    maxLength={64}
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Moneda</label>
                  <select
                    value={formCurrency}
                    onChange={(e) => setFormCurrency(e.target.value as CurrencyCode)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 bg-white"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="CLP">CLP ($)</option>
                    <option value="PEN">PEN (S/)</option>
                    <option value="MXN">MXN ($)</option>
                    <option value="ARS">ARS ($)</option>
                    <option value="COP">COP ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Precio Bingo 5×5</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={formCardPrice}
                    onChange={(e) => setFormCardPrice(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Precio Binguito 5×5</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={formBinguitoPrice}
                    onChange={(e) => setFormBinguitoPrice(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Meta de recaudación</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={formGoal}
                    onChange={(e) => setFormGoal(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Misión Bingo 5×5</label>
                  <select
                    value={formWinMode}
                    onChange={(e) => setFormWinMode(e.target.value as WinPattern)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 bg-white"
                  >
                    {WIN_PATTERN_DEFINITIONS.map((def) => (
                      <option key={def.id} value={def.id}>
                        {def.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Misión Binguito 5×5</label>
                  <select
                    value={formBinguitoWinMode}
                    onChange={(e) => setFormBinguitoWinMode(e.target.value as WinPattern)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 bg-white"
                  >
                    {WIN_PATTERN_DEFINITIONS.map((def) => (
                      <option key={def.id} value={def.id}>
                        {def.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Check className="w-4 h-4" />
                  {saving ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create New Benefit Event Modal */}
      {isCreatingNew && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-semibold text-slate-900">Crear Nuevo Evento a Beneficio</h2>
              <button
                type="button"
                onClick={() => setIsCreatingNew(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreateEventSubmit(e)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Título del bingo</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  placeholder="Ej. Bingo Solidario Escuela San José"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Descripción de la causa</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Destino de los fondos recaudados..."
                  value={newCause}
                  onChange={(e) => setNewCause(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Moneda</label>
                  <select
                    value={newCurrency}
                    onChange={(e) => setNewCurrency(e.target.value as CurrencyCode)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="USD">USD</option>
                    <option value="CLP">CLP</option>
                    <option value="PEN">PEN</option>
                    <option value="MXN">MXN</option>
                    <option value="ARS">ARS</option>
                    <option value="COP">COP</option>
                    <option value="EUR">EUR</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Valor cartón</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Meta</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newGoal}
                    onChange={(e) => setNewGoal(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingNew(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-60"
                >
                  {saving ? 'Creando...' : 'Crear Beneficio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bank Transfer Configuration Modal */}
      {isEditingTransfer && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-semibold text-slate-900">Datos para Transferencia Bancaria</h2>
              <button
                type="button"
                onClick={() => setIsEditingTransfer(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveTransfer(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Titular de la cuenta</label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="Nombre o agrupación"
                    value={tHolder}
                    onChange={(e) => setTHolder(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">RUT / Documento</label>
                  <input
                    type="text"
                    maxLength={32}
                    placeholder="12.345.678-9"
                    value={tRut}
                    onChange={(e) => setTRut(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Banco</label>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="Ej. BancoEstado, Banco de Chile"
                    value={tBank}
                    onChange={(e) => setTBank(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Tipo de cuenta</label>
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="CuentaRUT, Vista, Corriente"
                    value={tAccountType}
                    onChange={(e) => setTAccountType(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Número de cuenta</label>
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="00000000"
                    value={tAccountNumber}
                    onChange={(e) => setTAccountNumber(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">WhatsApp para comprobantes</label>
                  <input
                    type="text"
                    maxLength={40}
                    placeholder="+56 9 1234 5678"
                    value={tWhatsapp}
                    onChange={(e) => setTWhatsapp(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Correo para comprobantes</label>
                <input
                  type="email"
                  maxLength={100}
                  placeholder="pagos@ejemplo.cl"
                  value={tEmail}
                  onChange={(e) => setTEmail(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditingTransfer(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Check className="w-4 h-4" />
                  {saving ? 'Guardando...' : 'Guardar datos'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
