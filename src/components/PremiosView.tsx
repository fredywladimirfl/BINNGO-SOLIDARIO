import { Gift, Pencil, Plus, RotateCcw, Trash2, Trophy, X } from 'lucide-react';
import { useState } from 'react';
import { PRIZE_IMAGES } from '../data/demoSeed';
import type { BenefitEvent, CardFormat, Prize, WinPattern } from '../types/bingo';
import { formatCurrency, getWinPatternLabel, isBinguitoFormat, WIN_PATTERN_DEFINITIONS } from '../utils/bingoEngine';
import { PatternMiniGrid } from './PatternMiniGrid';

interface PremiosViewProps {
  event: BenefitEvent;
  prizes: Prize[];
  onAddPrize: (input: Omit<Prize, 'id' | 'ownerId' | 'eventId' | 'status' | 'winnerCardCode' | 'winnerName'>) => Promise<void>;
  onUpdatePrize: (prizeId: string, patch: Partial<Prize>) => Promise<void>;
  onDeletePrize: (prizeId: string) => Promise<void>;
}

export function PremiosView({
  event,
  prizes,
  onAddPrize,
  onUpdatePrize,
  onDeletePrize,
}: PremiosViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPrize, setEditingPrize] = useState<Prize | null>(null);
  const [saving, setSaving] = useState(false);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sponsor, setSponsor] = useState('');
  const [estimatedValue, setEstimatedValue] = useState('50000');
  const [roundOrder, setRoundOrder] = useState(String(prizes.length + 1));
  const [winPattern, setWinPattern] = useState<WinPattern>('line');
  const [gameType, setGameType] = useState<CardFormat>('bingo5');
  const [imageUrl, setImageUrl] = useState(PRIZE_IMAGES[0].url);

  const openCreate = () => {
    setEditingPrize(null);
    setTitle('');
    setDescription('');
    setSponsor('');
    setEstimatedValue('50000');
    setRoundOrder(String(prizes.length + 1));
    setWinPattern('line');
    setGameType('bingo5');
    setImageUrl(PRIZE_IMAGES[0].url);
    setModalOpen(true);
  };

  const openEdit = (prize: Prize) => {
    setEditingPrize(prize);
    setTitle(prize.title);
    setDescription(prize.description);
    setSponsor(prize.sponsor);
    setEstimatedValue(String(prize.estimatedValue));
    setRoundOrder(String(prize.roundOrder));
    setWinPattern(prize.winPattern);
    setGameType(prize.gameType || 'bingo5');
    setImageUrl(prize.imageUrl);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        sponsor: sponsor.trim(),
        estimatedValue: Math.max(0, Number(estimatedValue) || 0),
        roundOrder: Math.max(1, Math.round(Number(roundOrder) || 1)),
        winPattern,
        gameType,
        imageUrl: imageUrl.trim(),
      };

      if (editingPrize) {
        await onUpdatePrize(editingPrize.id, payload);
      } else {
        await onAddPrize(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const sortedPrizes = [...prizes].sort((a, b) => a.roundOrder - b.roundOrder);
  const totalValue = sortedPrizes.reduce((acc, p) => acc + p.estimatedValue, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Premios Adjuntos al Beneficio
          </h1>
          <p className="text-sm text-slate-600 mt-1 tabular-nums">
            {sortedPrizes.length} premios registrados · Valor total estimado {formatCurrency(totalValue, event.currency)}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2.5 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Adjuntar Premio
        </button>
      </div>

      {sortedPrizes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Gift className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-slate-900 mb-1">Aún no hay premios cargados</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto mb-5">
            Adjunta los premios donados o adquiridos para cada ronda del bingo. Los compradores verán qué premio se juega en cada modalidad.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg whitespace-nowrap"
          >
            Adjuntar primer premio
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedPrizes.map((prize) => {
            const imgFailed = !prize.imageUrl || failedImages.has(prize.id);
            return (
              <article
                key={prize.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                    {!imgFailed ? (
                      <img
                        src={prize.imageUrl}
                        alt={prize.title}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => new Set(prev).add(prize.id))}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600">
                        <Gift className="w-9 h-9 mb-2 text-red-700" />
                        <span className="font-display text-base font-semibold text-slate-900 text-center">
                          {prize.title}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <p className="text-xs font-medium text-slate-500 mb-1 tabular-nums">
                          {isBinguitoFormat(prize.gameType)
                            ? prize.gameType === 'binguito3'
                              ? 'Binguito 3×3'
                              : 'Binguito 5×5'
                            : 'Bingo 5×5'}{' '}
                          · Ronda {prize.roundOrder} · Valor {formatCurrency(prize.estimatedValue, event.currency)}
                        </p>
                        <p className="text-xs font-semibold text-red-700">{getWinPatternLabel(prize.winPattern)}</p>
                      </div>
                      <PatternMiniGrid
                        pattern={prize.winPattern}
                        size="xs"
                        tone={isBinguitoFormat(prize.gameType) ? 'amber' : 'red'}
                      />
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900 mb-1.5">{prize.title}</h2>
                    <p className="text-sm text-slate-600 leading-relaxed mb-3">
                      {prize.description || 'Premio oficial del sorteo a beneficio.'}
                    </p>
                    {prize.sponsor && (
                      <p className="text-xs text-slate-500">
                        Auspiciador: <span className="font-medium text-slate-700">{prize.sponsor}</span>
                      </p>
                    )}

                    {prize.status === 'won' && (
                      <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2 text-emerald-700 font-medium min-w-0">
                          <Trophy className="w-4 h-4 shrink-0" />
                          <span className="truncate">
                            Ganador: {prize.winnerName || 'Sin nombre'} ({prize.winnerCardCode})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdatePrize(prize.id, {
                              status: 'pending',
                              winnerCardCode: '',
                              winnerName: '',
                            })
                          }
                          className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 shrink-0"
                          title="Volver a poner en juego"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reabrir
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      prize.status === 'won' ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {prize.status === 'won' ? 'Adjudicado' : 'Pendiente de sorteo'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(prize)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 rounded-md flex items-center gap-1 whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeletePrize(prize.id)}
                      className="px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md flex items-center gap-1 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Quitar
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-semibold text-slate-900">
                {editingPrize ? 'Editar Premio' : 'Adjuntar Nuevo Premio'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nombre del premio</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  placeholder="Ej. Canasta Gourmet Artesanal"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Descripción</label>
                <textarea
                  rows={2}
                  maxLength={300}
                  placeholder="Detalle de lo que incluye el premio..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Auspiciador / Donante</label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="Ej. Familia Rojas"
                    value={sponsor}
                    onChange={(e) => setSponsor(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Valor estimado ({event.currency})</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={estimatedValue}
                    onChange={(e) => setEstimatedValue(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Tipo de sorteo</label>
                  <select
                    value={gameType === 'binguito3' ? 'binguito5' : gameType}
                    onChange={(e) => setGameType(e.target.value as CardFormat)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="bingo5">Bingo 5×5</option>
                    <option value="binguito5">Binguito 5×5</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Orden de ronda</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={roundOrder}
                    onChange={(e) => setRoundOrder(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Misión / figura</label>
                  <div className="flex items-center gap-2">
                    <PatternMiniGrid
                      pattern={winPattern}
                      size="xs"
                      tone={isBinguitoFormat(gameType) ? 'amber' : 'red'}
                    />
                    <select
                      value={winPattern}
                      onChange={(e) => setWinPattern(e.target.value as WinPattern)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {WIN_PATTERN_DEFINITIONS.map((def) => (
                        <option key={def.id} value={def.id}>
                          {def.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Fotografía del premio</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
                  {PRIZE_IMAGES.map((img) => (
                    <button
                      key={img.url}
                      type="button"
                      onClick={() => setImageUrl(img.url)}
                      className={`text-left border rounded-lg overflow-hidden transition-all ${
                        imageUrl === img.url ? 'border-red-700 ring-2 ring-red-200' : 'border-slate-200'
                      }`}
                    >
                      <img
                        src={img.url}
                        alt={img.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-14 object-cover"
                      />
                      <span className="block text-[11px] font-medium text-slate-700 px-1.5 py-1 truncate">
                        {img.label}
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className={`text-xs font-medium px-2.5 py-1 rounded border ${
                    imageUrl === ''
                      ? 'border-red-700 text-red-700 bg-red-50'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Usar tarjeta tipográfica sin fotografía
                </button>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-60"
                >
                  {saving ? 'Guardando...' : editingPrize ? 'Guardar cambios' : 'Adjuntar Premio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
