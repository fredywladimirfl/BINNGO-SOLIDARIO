import type { WinPattern } from '../types/bingo';
import { getWinPatternDefinition, WIN_PATTERN_DEFINITIONS } from '../utils/bingoEngine';

interface PatternMiniGridProps {
  pattern: WinPattern;
  size?: 'xs' | 'sm' | 'md';
  tone?: 'amber' | 'red' | 'emerald';
}

export function PatternMiniGrid({
  pattern,
  size = 'sm',
  tone = 'amber',
}: PatternMiniGridProps) {
  const def = getWinPatternDefinition(pattern);
  const primarySet = new Set(def.previewCells);
  const secondarySet = new Set(def.secondaryPreviewCells || []);

  const containerSize =
    size === 'xs' ? 'w-9 h-9 p-0.5 gap-[1.5px]' : size === 'md' ? 'w-16 h-16 p-1 gap-0.5' : 'w-12 h-12 p-1 gap-[2px]';

  const activeColor =
    tone === 'red'
      ? 'bg-red-700'
      : tone === 'emerald'
        ? 'bg-emerald-700'
        : 'bg-amber-500';

  const secondaryColor =
    tone === 'red'
      ? 'bg-red-200'
      : tone === 'emerald'
        ? 'bg-emerald-200'
        : 'bg-amber-200';

  return (
    <div
      className={`grid grid-cols-5 bg-white border border-stone-300 rounded-md shrink-0 ${containerSize}`}
      aria-label={`Diagrama de misión: ${def.shortLabel}`}
    >
      {Array.from({ length: 25 }, (_, idx) => {
        const isPrimary = primarySet.has(idx);
        const isSecondary = !isPrimary && secondarySet.has(idx);
        const isCenter = idx === 12;
        return (
          <span
            key={idx}
            className={`rounded-[1.5px] ${
              isPrimary
                ? activeColor
                : isSecondary
                  ? secondaryColor
                  : isCenter
                    ? 'bg-stone-300'
                    : 'bg-stone-100'
            }`}
          />
        );
      })}
    </div>
  );
}

interface MissionSelectorGridProps {
  value: WinPattern;
  onChange: (pattern: WinPattern) => void;
  tone?: 'amber' | 'red';
}

const MISSION_GROUPS: Array<{
  key: 'clasicas' | 'letras' | 'columnas' | 'diagonales';
  title: string;
}> = [
  { key: 'letras', title: 'Figuras y Letras' },
  { key: 'columnas', title: 'Columnas' },
  { key: 'diagonales', title: 'Diagonales' },
  { key: 'clasicas', title: 'Clásicas' },
];

export function MissionSelectorGrid({ value, onChange, tone = 'red' }: MissionSelectorGridProps) {
  return (
    <div className="space-y-3">
      {MISSION_GROUPS.map((group) => {
        const items = WIN_PATTERN_DEFINITIONS.filter((d) => d.category === group.key);
        return (
          <div key={group.key}>
            <p className="text-[11px] font-semibold text-slate-500 mb-1.5">{group.title}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {items.map((def) => {
                const selected = value === def.id;
                return (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => onChange(def.id)}
                    className={`p-2 rounded-xl border text-left transition-colors flex items-center gap-2 ${
                      selected
                        ? tone === 'amber'
                          ? 'bg-amber-50 border-amber-500 ring-1 ring-amber-400 text-slate-950'
                          : 'bg-red-50 border-red-700 ring-1 ring-red-600 text-slate-950'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <PatternMiniGrid pattern={def.id} size="xs" tone={tone} />
                    <span className="text-xs font-semibold leading-tight truncate">{def.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
