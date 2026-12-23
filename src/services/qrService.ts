import { supabase } from '../lib/supabase';
import type { Card } from '../types/database';
import { getCardFullUrl } from '../utils/cardUtils';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.zip') ? filename : `${filename}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const qrService = {
  /**
   * Invoca la Supabase Edge Function `generate-card-qrs` y descarga el archivo .zip
   * con los QR en PNG transparente nombrados por token (`{token}.png`).
   */
  async generateAndDownloadQrZip(
    cards: Card[],
    color: string,
    zipFilename: string
  ): Promise<void> {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error('No hay una sesión activa para generar los códigos QR.');
    }

    const payload = {
      cards: cards.map((card) => ({
        token: card.token,
        url: getCardFullUrl(card.relative_path, card.token),
      })),
      color,
      filename: zipFilename,
    };

    const response = await fetch(`${SUPABASE_URL}/functions/v1/generate-card-qrs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: SUPABASE_ANON_KEY,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let errorDetail = `HTTP ${response.status}`;
      try {
        const errJson = await response.json();
        if (errJson?.error) errorDetail = errJson.error;
      } catch {
        // Ignorar si no es JSON
      }
      throw new Error(`Error en Edge Function generate-card-qrs: ${errorDetail}`);
    }

    const zipBlob = await response.blob();
    triggerBlobDownload(zipBlob, zipFilename);
  },

  async downloadBatchQrsZip(
    batchName: string,
    cards: Card[],
    color: string
  ): Promise<void> {
    const sanitizedName = batchName.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'lote';
    await this.generateAndDownloadQrZip(cards, color, `sif_qrs_${sanitizedName}`);
  },

  async downloadSingleCardQrZip(card: Card, color: string): Promise<void> {
    await this.generateAndDownloadQrZip([card], color, card.token);
  },
};
