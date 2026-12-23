import { createClient } from 'npm:@supabase/supabase-js@2';
import QRCode from 'npm:qrcode@1.5.4';
import { encode as encodePng } from 'npm:fast-png@6.2.0';
import JSZip from 'npm:jszip@3.10.1';

const DEFAULT_QR_COLOR: [number, number, number, number] = [197, 160, 89, 255];
const QR_BOX_SIZE = 10;
const QR_GAP_PX = 25;
const QR_FRAME_PX = 15;
const MAX_CARDS_PER_REQUEST = 1000;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Expose-Headers': 'Content-Disposition',
};

interface CardQrInput {
  token: string;
  url: string;
}

interface GenerateQrRequestBody {
  cards?: CardQrInput[];
  color?: string;
  filename?: string;
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseColor(value?: string): [number, number, number, number] {
  const cleaned = (value ?? '').trim();
  if (!cleaned) {
    return DEFAULT_QR_COLOR;
  }

  // RGB format: "197, 160, 89" or "rgb(197, 160, 89)"
  const rgbMatch = cleaned.match(
    /^(?:rgb\(\s*)?(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*\))?$/i
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if (r <= 255 && g <= 255 && b <= 255) {
      return [r, g, b, 255];
    }
    throw new Error(`Color RGB inválido: '${value}'. Cada canal debe estar entre 0 y 255.`);
  }

  // HEX format: "#C5A059", "C5A059", "#FFF", "FFF"
  const hexCandidate = cleaned.startsWith('#') ? cleaned.slice(1) : cleaned;
  if (/^[0-9a-fA-F]{3}$/.test(hexCandidate)) {
    const r = parseInt(hexCandidate[0] + hexCandidate[0], 16);
    const g = parseInt(hexCandidate[1] + hexCandidate[1], 16);
    const b = parseInt(hexCandidate[2] + hexCandidate[2], 16);
    return [r, g, b, 255];
  }
  if (/^[0-9a-fA-F]{6}$/.test(hexCandidate)) {
    const r = parseInt(hexCandidate.slice(0, 2), 16);
    const g = parseInt(hexCandidate.slice(2, 4), 16);
    const b = parseInt(hexCandidate.slice(4, 6), 16);
    return [r, g, b, 255];
  }

  throw new Error(
    `Color no reconocido: '${value}'. Usa formato HEX (ej. #C5A059) o RGB (ej. 197, 160, 89).`
  );
}

/**
 * Replica exactamente la lógica visual de generate_qr.py:
 * - Matriz QR sin margen interno (border=0), box_size=10px, nivel M.
 * - Fondo RGBA transparente (0, 0, 0, 0).
 * - Espacio transparente de 25px entre QR y marco.
 * - Marco exterior sólido de 15px en el mismo color del QR.
 */
function createFramedQrPng(
  url: string,
  fillColor: [number, number, number, number]
): Uint8Array {
  const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
  const moduleCount = qr.modules.size;
  const qrPx = moduleCount * QR_BOX_SIZE;
  const padding = QR_GAP_PX + QR_FRAME_PX;
  const totalSize = qrPx + padding * 2;

  const rgba = new Uint8Array(totalSize * totalSize * 4);
  const [r, g, b, a] = fillColor;

  const fillRect = (x0: number, y0: number, w: number, h: number) => {
    const xEnd = Math.min(totalSize, x0 + w);
    const yEnd = Math.min(totalSize, y0 + h);
    for (let y = Math.max(0, y0); y < yEnd; y++) {
      let idx = (y * totalSize + Math.max(0, x0)) * 4;
      for (let x = Math.max(0, x0); x < xEnd; x++) {
        rgba[idx] = r;
        rgba[idx + 1] = g;
        rgba[idx + 2] = b;
        rgba[idx + 3] = a;
        idx += 4;
      }
    }
  };

  // 1. Dibujar marco exterior de 15px
  fillRect(0, 0, totalSize, QR_FRAME_PX); // Superior
  fillRect(0, totalSize - QR_FRAME_PX, totalSize, QR_FRAME_PX); // Inferior
  fillRect(0, 0, QR_FRAME_PX, totalSize); // Izquierdo
  fillRect(totalSize - QR_FRAME_PX, 0, QR_FRAME_PX, totalSize); // Derecho

  // 2. Dibujar módulos del QR centrados en (padding, padding)
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (qr.modules.get(row, col)) {
        fillRect(
          padding + col * QR_BOX_SIZE,
          padding + row * QR_BOX_SIZE,
          QR_BOX_SIZE,
          QR_BOX_SIZE
        );
      }
    }
  }

  return encodePng({
    width: totalSize,
    height: totalSize,
    data: rgba,
    channels: 4,
    depth: 8,
  });
}

function sanitizeFileSegment(input: string): string {
  return input.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'qr';
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return Response.json(
      { error: 'Método no permitido. Usa POST.' },
      { status: 405, headers: corsHeaders }
    );
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return Response.json(
        { error: 'No autorizado. Falta cabecera Authorization.' },
        { status: 401, headers: corsHeaders }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error('Variables de entorno de Supabase no configuradas en la función.');
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // 1. Verificar usuario autenticado
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return Response.json(
        { error: 'Sesión inválida o expirada.' },
        { status: 401, headers: corsHeaders }
      );
    }

    // 2. Verificar rol superadmin desde public.users (nunca user_metadata)
    const { data: userRecord, error: roleError } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (roleError || userRecord?.role !== 'superadmin') {
      return Response.json(
        { error: 'Acceso denegado. Se requiere rol superadmin.' },
        { status: 403, headers: corsHeaders }
      );
    }

    // 3. Parsear y validar payload
    const body = (await req.json()) as GenerateQrRequestBody;
    const cards = Array.isArray(body.cards) ? body.cards : [];

    if (cards.length === 0) {
      return Response.json(
        { error: 'Debes enviar al menos una tarjeta para generar su QR.' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (cards.length > MAX_CARDS_PER_REQUEST) {
      return Response.json(
        { error: `El límite máximo por solicitud es de ${MAX_CARDS_PER_REQUEST} tarjetas.` },
        { status: 400, headers: corsHeaders }
      );
    }

    const fillColor = parseColor(body.color);

    // 4. Generar los PNGs y empaquetar en ZIP nombrados por token
    const zip = new JSZip();
    let generatedCount = 0;

    for (const card of cards) {
      const token = (card.token ?? '').trim();
      const url = (card.url ?? '').trim();
      if (!token || !isHttpUrl(url)) {
        continue;
      }

      const pngBytes = createFramedQrPng(url, fillColor);
      const safeToken = sanitizeFileSegment(token);
      zip.file(`${safeToken}.png`, pngBytes);
      generatedCount++;
    }

    if (generatedCount === 0) {
      return Response.json(
        { error: 'Ninguna tarjeta tenía un token y URL HTTP/HTTPS válidos.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const zipBytes = await zip.generateAsync({ type: 'uint8array' });
    const zipBaseName = sanitizeFileSegment(
      body.filename || (cards.length === 1 ? cards[0].token : 'sif_qrs')
    );

    return new Response(zipBytes, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${zipBaseName}.zip"`,
      },
    });
  } catch (err) {
    console.error('[generate-card-qrs] Error:', err);
    return Response.json(
      { error: err instanceof Error ? err.message : 'Error interno al generar QRs.' },
      { status: 400, headers: corsHeaders }
    );
  }
});
