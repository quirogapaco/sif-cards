import { QR_COLOR_PRESETS, parseQrColor } from '../../utils/qrColor';

interface QrColorPickerProps {
  value: string;
  onChange: (value: string) => void;
  idPrefix?: string;
}

export function QrColorPicker({ value, onChange, idPrefix = 'qr-color' }: QrColorPickerProps) {
  const parsed = parseQrColor(value);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`${idPrefix}-input`}
          className="text-[11px] font-semibold uppercase tracking-wider text-sif-muted"
        >
          Color del QR (HEX o RGB)
        </label>
        {parsed && (
          <span className="font-mono text-[10px] text-sif-muted">
            {parsed.hex} · RGB({parsed.rgbString})
          </span>
        )}
      </div>

      {/* Colores predeterminados: Dorado, Blanco, Negro */}
      <div className="grid grid-cols-3 gap-2">
        {QR_COLOR_PRESETS.map((preset) => {
          const isSelected = parsed?.hex === preset.hex;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(preset.hex)}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                isSelected
                  ? 'border-sif-gold bg-sif-gold/15 text-sif-text ring-1 ring-sif-gold/40'
                  : 'border-sif-border bg-sif-surface-subtle text-sif-muted hover:border-sif-gold/40 hover:text-sif-text'
              }`}
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-white/25 shrink-0 shadow-xs"
                style={{ backgroundColor: preset.hex }}
              />
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>

      {/* Input manual HEX o RGB + Selector nativo */}
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label="Selector visual de color QR"
          value={parsed?.hex ?? '#C5A059'}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-10 w-11 shrink-0 cursor-pointer rounded-xl border border-sif-border bg-sif-surface-subtle p-1"
        />
        <input
          id={`${idPrefix}-input`}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Ej. #C5A059 o 197, 160, 89"
          autoComplete="off"
          spellCheck={false}
          className={`flex-1 rounded-xl border bg-sif-surface-subtle px-3.5 py-2 text-xs font-mono text-sif-text placeholder:text-sif-muted focus:outline-none focus:ring-1 transition-colors ${
            parsed
              ? 'border-sif-border focus:border-sif-gold/50 focus:ring-sif-gold/30'
              : 'border-red-500/50 focus:border-red-500 focus:ring-red-500/30'
          }`}
        />
      </div>

      {!parsed && (
        <p className="text-[11px] text-red-400">
          Formato inválido. Ingresa un HEX (ej. #C5A059) o RGB (ej. 197, 160, 89).
        </p>
      )}
    </div>
  );
}
