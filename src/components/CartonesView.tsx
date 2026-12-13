import { Check, CheckCircle2, Copy, Download, ExternalLink, Eye, FileCheck2, Link2, Paperclip, Plus, Printer, RotateCcw, Search, Trash2, UserPlus, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { BenefitEvent, CardFormat, CardStatus, VirtualCard } from '../types/bingo';
import {
  buildEventShareUrl,
  buildWhatsAppShareText,
  formatCurrency,
  getCardDefaultPrice,
  isBinguitoCard,
} from '../utils/bingoEngine';
import { BingoTicketGraphic } from './BingoTicketGraphic';

interface CartonesViewProps {
  event: BenefitEvent;
  cards: VirtualCard[];
  onGenerateBatch: (count: number, format: CardFormat) => Promise<void>;
  onUpdateCard: (cardId: string, patch: Partial<VirtualCard>) => Promise<void>;
  onDeleteCard: (cardId: string) => Promise<void>;
  onRestoreAvailable: () => Promise<void>;
  onOpenCardPreview: (cardId: string) => void;
  externalSellModalCardId?: string | null;
  onClearExternalSell?: () => void;
}

interface ReceiptPreview {
  url: string;
  fileName: string;
  isImage: boolean;
}

export function CartonesView({
  event,
  cards,
  onGenerateBatch,
  onUpdateCard,
  onDeleteCard,
  onRestoreAvailable,
  onOpenCardPreview,
  externalSellModalCardId,
  onClearExternalSell,
}: CartonesViewProps) {
  const [filter, setFilter] = useState<'all' | CardStatus>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | 'bingo5' | 'binguito'>('all');
  const [search, setSearch] = useState('');
  const [batchGenerating, setBatchGenerating] = useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const [sellTarget, setSellTarget] = useState<VirtualCard | null>(null);
  const [previewTarget, setPreviewTarget] = useState<VirtualCard | null>(null);
  const [receiptViewerCard, setReceiptViewerCard] = useState<VirtualCard | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  const [buyerName, setBuyerName] = useState('');
  const [buyerContact, setBuyerContact] = useState('');
  const [cardStatus, setCardStatus] = useState<CardStatus>('paid');
  const [pricePaid, setPricePaid] = useState(String(event.cardPrice));
  const [transferRef, setTransferRef] = useState('');
  const [transferVerified, setTransferVerified] = useState(false);
  const [receiptPreviews, setReceiptPreviews] = useState<Record<string, ReceiptPreview>>({});
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSellCard = useMemo(() => {
    if (sellTarget) return sellTarget;
    if (externalSellModalCardId) {
      return cards.find((c) => c.id === externalSellModalCardId) || cards.find((c) => c.status === 'available') || null;
    }
    return null;
  }, [sellTarget, externalSellModalCardId, cards]);

  const openSellModal = (card: VirtualCard) => {
    const defaultPrice = getCardDefaultPrice(event, card);
    setBuyerName(card.buyerName || '');
    setBuyerContact(card.buyerContact || '');
    setCardStatus(card.status === 'available' ? 'paid' : card.status);
    setPricePaid(String(card.pricePaid > 0 ? card.pricePaid : defaultPrice));
    setTransferRef(card.transferRef || '');
    setTransferVerified(Boolean(card.transferVerified));
    setSellTarget(card);
  };

  const closeSellModal = () => {
    setSellTarget(null);
    onClearExternalSell?.();
  };

  const handleAttachReceiptFile = (cardId: string, file: File | undefined) => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const isImage = file.type.startsWith('image/');
    setReceiptPreviews((prev) => {
      const old = prev[cardId];
      if (old?.url) URL.revokeObjectURL(old.url);
      return {
        ...prev,
        [cardId]: { url: objectUrl, fileName: file.name, isImage },
      };
    });
    if (!transferRef.trim()) {
      setTransferRef(file.name.slice(0, 80));
    }
  };

  const handleSaveSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSellCard) return;
    setSaving(true);
    try {
      const nextStatus = cardStatus;
      await onUpdateCard(activeSellCard.id, {
        status: nextStatus,
        buyerName: nextStatus === 'available' ? '' : buyerName.trim(),
        buyerContact: nextStatus === 'available' ? '' : buyerContact.trim(),
        pricePaid: nextStatus === 'paid' ? Math.max(0, Number(pricePaid) || 0) : 0,
        transferRef: nextStatus === 'available' ? '' : transferRef.trim(),
        transferVerified: nextStatus === 'available' ? false : transferVerified,
      });
      closeSellModal();
    } finally {
      setSaving(false);
    }
  };

  const handleCopyWhatsApp = async (card: VirtualCard) => {
    const text = buildWhatsAppShareText(event, card);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(card.id);
      setTimeout(() => setCopiedId((curr) => (curr === card.id ? null : curr)), 2000);
    } catch {
      // Fallback if clipboard blocked
      setPreviewTarget(card);
    }
  };

  const handleCopyCardLink = async (card: VirtualCard) => {
    const url = buildEventShareUrl(event.id, card.id);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLinkId(card.id);
      setTimeout(() => setCopiedLinkId((curr) => (curr === card.id ? null : curr)), 2000);
    } catch {
      onOpenCardPreview(card.id);
    }
  };

  const handleExportCsv = () => {
    const header = ['Codigo', 'Estado', 'Comprador', 'Contacto', 'Monto Pagado'];
    const rows = cards.map((c) => [
      c.code,
      c.status === 'paid' ? 'Pagado' : c.status === 'reserved' ? 'Reservado' : 'Disponible',
      `"${(c.buyerName || '').replace(/"/g, '""')}"`,
      `"${(c.buyerContact || '').replace(/"/g, '""')}"`,
      String(c.pricePaid || 0),
    ]);
    const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cartones_${event.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
      if (formatFilter === 'bingo5' && isBinguitoCard(c)) return false;
      if (formatFilter === 'binguito' && !isBinguitoCard(c)) return false;
      if (filter !== 'all' && c.status !== filter) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.buyerName.toLowerCase().includes(q) ||
        c.buyerContact.toLowerCase().includes(q)
      );
    });
  }, [cards, filter, formatFilter, search]);

  const counts = useMemo(
    () => ({
      all: cards.length,
      available: cards.filter((c) => c.status === 'available').length,
      reserved: cards.filter((c) => c.status === 'reserved').length,
      paid: cards.filter((c) => c.status === 'paid').length,
      bingo5: cards.filter((c) => !isBinguitoCard(c)).length,
      binguito: cards.filter((c) => isBinguitoCard(c)).length,
    }),
    [cards],
  );

  const handleGenerate = async (n: number, format: CardFormat) => {
    setBatchGenerating(true);
    try {
      await onGenerateBatch(n, format);
    } finally {
      setBatchGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Cartones Virtuales y Binguitos
          </h1>
          <p className="text-sm text-slate-600 mt-1 tabular-nums">
            Bingo 5×5 {formatCurrency(event.cardPrice, event.currency)} · Binguito 5×5 {formatCurrency(event.binguitoPrice ?? 500, event.currency)} · {counts.available} disponibles · {counts.paid} pagados
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={batchGenerating}
            onClick={() => void handleGenerate(5, 'bingo5')}
            className="px-3.5 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1.5 disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            +5 Cartones 5×5
          </button>
          <button
            type="button"
            disabled={batchGenerating}
            onClick={() => void handleGenerate(6, 'binguito5')}
            className="px-3.5 py-2 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1.5 disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            +6 Binguitos 5×5
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
          {counts.paid + counts.reserved > 0 && (
            <button
              type="button"
              onClick={() => setConfirmRestoreOpen(true)}
              className="px-3.5 py-2 text-sm font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Restaurar disponibles
            </button>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                { key: 'all', label: `Todos (${counts.all})` },
                { key: 'bingo5', label: `Bingo 5×5 (${counts.bingo5})` },
                { key: 'binguito', label: `Binguitos 5×5 (${counts.binguito})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFormatFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  formatFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                { key: 'all', label: 'Todos' },
                { key: 'available', label: `Disponibles (${counts.available})` },
                { key: 'reserved', label: `Reservados (${counts.reserved})` },
                { key: 'paid', label: `Pagados (${counts.paid})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  filter === tab.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar código o comprador..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
          />
        </div>
      </div>

      {filteredCards.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm text-slate-600 mb-4">No hay cartones que coincidan con este filtro.</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void handleGenerate(5, 'bingo5')}
              className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg whitespace-nowrap"
            >
              Generar 5 cartones 5×5
            </button>
            <button
              type="button"
              onClick={() => void handleGenerate(6, 'binguito5')}
              className="px-4 py-2 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg whitespace-nowrap"
            >
              Generar 6 Binguitos 5×5
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCards.map((card) => (
            <div key={card.id} className="space-y-2">
              <BingoTicketGraphic
                card={card}
                drawnNumbers={isBinguitoCard(card) ? (event.binguitoDrawnNumbers || []) : event.drawnNumbers}
                compact
              />
              {card.status !== 'available' && (
                <div className="px-1 flex items-center justify-between text-xs text-slate-600 gap-2">
                  <span className="truncate">
                    {card.transferVerified ? (
                      <span className="text-emerald-700 font-medium">Comprobante verificado</span>
                    ) : (
                      <span className="text-amber-700 font-medium">Comprobante por verificar</span>
                    )}
                    {card.transferRef ? ` · Ref: ${card.transferRef}` : ''}
                  </span>
                  {(receiptPreviews[card.id] || card.transferRef) && (
                    <button
                      type="button"
                      onClick={() => setReceiptViewerCard(card)}
                      className="text-slate-700 hover:text-slate-900 underline shrink-0"
                    >
                      Ver comprobante
                    </button>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openSellModal(card)}
                    className="px-2.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md flex items-center gap-1 whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    {card.status === 'available' ? 'Ofrecer / Vender' : 'Editar venta'}
                  </button>
                  {card.status === 'reserved' && (
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateCard(card.id, {
                          status: 'paid',
                          pricePaid: getCardDefaultPrice(event, card),
                          transferVerified: true,
                        })
                      }
                      className="px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 rounded-md flex items-center gap-1 whitespace-nowrap"
                      title="Verificar transferencia y cobrar"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verificar y Cobrar
                    </button>
                  )}
                  {card.status === 'paid' && !card.transferVerified && (
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateCard(card.id, {
                          transferVerified: true,
                        })
                      }
                      className="px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 rounded-md flex items-center gap-1 whitespace-nowrap"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      Verificar
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyCardLink(card)}
                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-md"
                    title="Copiar enlace web del cartón"
                  >
                    {copiedLinkId === card.id ? (
                      <Check className="w-4 h-4 text-emerald-700" />
                    ) : (
                      <Link2 className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyWhatsApp(card)}
                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-md"
                    title="Copiar mensaje y cartón para WhatsApp"
                  >
                    {copiedId === card.id ? (
                      <Check className="w-4 h-4 text-emerald-700" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTarget(card)}
                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-md"
                    title="Ver cartón completo e imprimir"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  {card.status === 'available' && (
                    <button
                      type="button"
                      onClick={() => void onDeleteCard(card.id)}
                      className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                      title="Eliminar cartón disponible"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sell / Assign Virtual Card Modal */}
      {activeSellCard && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Asignar {isBinguitoCard(activeSellCard) ? 'Binguito' : 'Cartón'}{' '}
                  <span className="font-mono">{activeSellCard.code}</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Precio sugerido: {formatCurrency(getCardDefaultPrice(event, activeSellCard), event.currency)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeSellModal}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveSale(e)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Estado del cartón</label>
                <select
                  value={cardStatus}
                  onChange={(e) => setCardStatus(e.target.value as CardStatus)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="paid">Pagado (suma a recaudación)</option>
                  <option value="reserved">Reservado (pendiente de pago)</option>
                  <option value="available">Liberar como disponible</option>
                </select>
              </div>

              {cardStatus !== 'available' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Nombre del participante</label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      placeholder="Ej. María Fernanda Torres"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">WhatsApp o correo (opcional)</label>
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="+56 9 ... o correo"
                      value={buyerContact}
                      onChange={(e) => setBuyerContact(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  {cardStatus === 'paid' && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Monto abonado ({event.currency})</label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        required
                        value={pricePaid}
                        onChange={(e) => setPricePaid(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                  )}

                  {/* Transfer Receipt Attachment & Quick Verification */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        Comprobante de transferencia
                      </span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,.pdf"
                        className="hidden"
                        onChange={(e) => {
                          handleAttachReceiptFile(activeSellCard.id, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-md flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        Adjuntar comprobante
                      </button>
                    </div>

                    <div>
                      <input
                        type="text"
                        maxLength={80}
                        placeholder="N° de operación, banco o referencia..."
                        value={transferRef}
                        onChange={(e) => setTransferRef(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>

                    {receiptPreviews[activeSellCard.id] && (
                      <div className="bg-white border border-slate-200 rounded-lg p-2 flex items-center gap-3">
                        {receiptPreviews[activeSellCard.id].isImage ? (
                          <img
                            src={receiptPreviews[activeSellCard.id].url}
                            alt="Vista previa del comprobante"
                            className="w-12 h-12 rounded object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded bg-slate-100 flex items-center justify-center shrink-0">
                            <Paperclip className="w-5 h-5 text-slate-500" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-slate-900 truncate">
                            {receiptPreviews[activeSellCard.id].fileName}
                          </p>
                          <p className="text-[11px] text-slate-500">Adjunto listo para verificación</p>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={transferVerified}
                          onChange={(e) => setTransferVerified(e.target.checked)}
                          className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                        />
                        Marcar comprobante como verificado
                      </label>

                      {!transferVerified && (
                        <button
                          type="button"
                          onClick={() => {
                            setTransferVerified(true);
                            setCardStatus('paid');
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 rounded-md flex items-center gap-1 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verificar ahora
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeSellModal}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-60"
                >
                  {saving ? 'Guardando...' : 'Guardar cartón'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable & Shareable Virtual Ticket Preview Modal */}
      {previewTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">{event.title}</h2>
                <p className="text-xs text-slate-500">
                  {event.eventDate} · Cartón oficial {previewTarget.code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTarget(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <BingoTicketGraphic
              card={previewTarget}
              drawnNumbers={
                isBinguitoCard(previewTarget)
                  ? event.binguitoDrawnNumbers || []
                  : event.drawnNumbers
              }
              targetPattern={
                isBinguitoCard(previewTarget)
                  ? event.binguitoWinMode || 'letter_x'
                  : event.winMode
              }
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void handleCopyWhatsApp(previewTarget)}
                className="flex-1 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                {copiedId === previewTarget.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedId === previewTarget.id ? 'Copiado para WhatsApp' : 'Copiar para WhatsApp'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = previewTarget.id;
                  setPreviewTarget(null);
                  onOpenCardPreview(id);
                }}
                className="px-3.5 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4" />
                Enlace web
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                Imprimir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Restore All Cards Modal */}
      {confirmRestoreOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-2">
              Restaurar todos los cartones a disponibles
            </h2>
            <p className="text-sm text-slate-600 mb-5 leading-relaxed">
              Esta acción liberará los {counts.paid + counts.reserved} cartones vendidos o reservados, borrando el comprador y dejando todos los cartones disponibles nuevamente.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmRestoreOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={async () => {
                  setRestoring(true);
                  try {
                    await onRestoreAvailable();
                    setConfirmRestoreOpen(false);
                    setFilter('available');
                  } finally {
                    setRestoring(false);
                  }
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-60"
              >
                {restoring ? 'Restaurando...' : 'Sí, restaurar todos'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bank Transfer Receipt Viewer Modal */}
      {receiptViewerCard && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Comprobante · <span className="font-mono">{receiptViewerCard.code}</span>
                </h2>
                <p className="text-xs text-slate-500">
                  {receiptViewerCard.buyerName || 'Sin comprador'} ·{' '}
                  {receiptViewerCard.transferVerified ? (
                    <span className="text-emerald-700 font-semibold">Verificado</span>
                  ) : (
                    <span className="text-amber-700 font-semibold">Por verificar</span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptViewerCard(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {receiptViewerCard.transferRef && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                    N° de operación o referencia
                  </p>
                  <p className="text-sm font-mono text-slate-900 mt-0.5 break-all">
                    {receiptViewerCard.transferRef}
                  </p>
                </div>
              )}

              {receiptPreviews[receiptViewerCard.id] ? (
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                  {receiptPreviews[receiptViewerCard.id].isImage ? (
                    <img
                      src={receiptPreviews[receiptViewerCard.id].url}
                      alt={`Comprobante ${receiptViewerCard.code}`}
                      className="w-full max-h-80 object-contain bg-slate-900/5"
                    />
                  ) : (
                    <div className="p-6 flex items-center gap-3">
                      <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        <Paperclip className="w-5 h-5 text-slate-600" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {receiptPreviews[receiptViewerCard.id].fileName}
                        </p>
                        <a
                          href={receiptPreviews[receiptViewerCard.id].url}
                          download={receiptPreviews[receiptViewerCard.id].fileName}
                          className="text-xs font-medium text-red-700 hover:underline inline-block mt-0.5"
                        >
                          Descargar archivo adjunto
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-5 text-center">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    La referencia de transferencia está guardada en el registro. La vista previa de imagen local solo se conserva durante la sesión en que se adjuntó el archivo.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                {!receiptViewerCard.transferVerified && (
                  <button
                    type="button"
                    onClick={async () => {
                      const target = receiptViewerCard;
                      await onUpdateCard(target.id, {
                        status: 'paid',
                        pricePaid: target.pricePaid > 0 ? target.pricePaid : getCardDefaultPrice(event, target),
                        transferVerified: true,
                      });
                      setReceiptViewerCard(null);
                    }}
                    className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Marcar como verificado
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReceiptViewerCard(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
