import { useState, useEffect } from 'react';
import { QrCode, Download, Loader2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { QrColorPicker } from './QrColorPicker';
import { DEFAULT_QR_HEX, parseQrColor } from '../../utils/qrColor';
import { getCardFullUrl } from '../../utils/cardUtils';
import { qrService } from '../../services/qrService';
import type { Card } from '../../types/database';

interface CardQrModalProps {
  card: Card | null;
  onClose: () => void;
}

export function CardQrModal({ card, onClose }: CardQrModalProps) {
  const [colorInput, setColorInput] = useState(DEFAULT_QR_HEX);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (card) {
      setColorInput(DEFAULT_QR_HEX);
      setError(null);
      setIsGenerating(false);
    }
  }, [card]);

  if (!card) return null;

  const parsedColor = parseQrColor(colorInput);
  const fullUrl = getCardFullUrl(card.relative_path, card.token);

  const handleDownload = async () => {
    if (!parsedColor || isGenerating) return;
    setIsGenerating(true);
    setError(null);

    try {
      await qrService.downloadSingleCardQrZip(card, parsedColor.hex);
      onClose();
    } catch (err) {
      console.error('[CardQrModal] Error al generar QR:', err);
      setError('Ups, ocurrió un error.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(card)}
      onClose={onClose}
      title="Generar QR de Tarjeta"
      maxWidth="max-w-md"
    >
      <div className="flex flex-col gap-4">
        {error && (
          <div className="rounded-xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-xs text-red-400">
            {error}
          </div>
        )}

        {/* Información de la tarjeta */}
        <div className="rounded-xl border border-sif-border bg-sif-surface-subtle p-3.5 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-sif-muted">Serie:</span>
            <span className="font-mono font-bold text-sif-text">
              {card.serial_number ?? '—'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-sif-muted">Token / Archivo:</span>
            <span className="font-mono font-semibold text-sif-gold">
              {card.token}.png
            </span>
          </div>
          <div className="pt-1 border-t border-sif-border">
            <span className="block text-[10px] uppercase tracking-wider text-sif-muted mb-0.5">
              URL destino
            </span>
            <span className="block font-mono text-[11px] text-sif-text truncate">
              {fullUrl}
            </span>
          </div>
        </div>

        {/* Vista previa del color y marco */}
        <div className="flex items-center justify-center rounded-2xl border border-sif-border bg-[repeating-conic-gradient(#1f1f24_0%_25%,#141418_0%_50%)] bg-[length:16px_16px] py-5">
          <div
            className="flex h-24 w-24 items-center justify-center p-2.5 transition-colors"
            style={{
              border: `4px solid ${parsedColor?.hex ?? DEFAULT_QR_HEX}`,
            }}
          >
            <QrCode
              className="h-14 w-14 transition-colors"
              style={{ color: parsedColor?.hex ?? DEFAULT_QR_HEX }}
            />
          </div>
        </div>

        {/* Selector de color HEX / RGB + presets */}
        <QrColorPicker
          value={colorInput}
          onChange={setColorInput}
          idPrefix="single-card-qr"
        />

        {/* Acciones */}
        <div className="flex items-center justify-end gap-3 border-t border-sif-border pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isGenerating}
            className="rounded-xl border border-sif-border px-4 py-2 text-xs font-semibold text-sif-muted transition-all hover:border-sif-gold/30 hover:text-sif-text disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!parsedColor || isGenerating}
            className="flex items-center gap-2 rounded-xl border border-sif-gold/40 px-4 py-2 text-xs font-bold transition-all disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            style={{
              background: parsedColor
                ? 'var(--sif-gold-gradient)'
                : 'var(--sif-surface-subtle)',
              color: parsedColor ? '#000' : 'var(--sif-muted)',
            }}
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Generando ZIP...
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                Descargar QR (.zip)
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
