import { supabase } from '../lib/supabase';
import type { Batch, Card } from '../types/database';

export interface CreateBatchDTO {
  name: string;
  card_type: string;
  quantity: number;
  notes?: string;
  url_prefix?: string;
  org_id?: string;
}

export interface BatchSummary extends Batch {
  cards_count?: number;
  active_count?: number;
  inactive_count?: number;
  card_type?: string;
}

interface BatchCardRow {
  status?: string;
  card_type?: string | null;
}

function mapBatchSummaries(batches: Array<Batch & { cards?: BatchCardRow[]; card_type?: string | null }>): BatchSummary[] {
  return batches.map((b) => {
    const cardsList = Array.isArray(b.cards) ? b.cards : [];
    const total = cardsList.length;
    const active = cardsList.filter((c) => c.status === 'active').length;
    const inactive = cardsList.filter((c) => c.status === 'inactive').length;
    const cardType = cardsList.find((c) => c.card_type)?.card_type;

    return {
      ...b,
      card_type: b.card_type ?? cardType ?? undefined,
      cards_count: total > 0 ? total : (b.total_quantity || 0),
      active_count: active,
      inactive_count: inactive,
    };
  });
}

export const batchService = {
  /**
   * Llama a la función RPC transaccional para crear el lote y generar sus tarjetas
   */
  async createBatch(dto: CreateBatchDTO) {
    const { data, error } = await supabase.rpc('create_batch_with_cards', {
      p_name: dto.name,
      p_card_type: dto.card_type,
      p_quantity: dto.quantity,
      p_notes: dto.notes || null,
      p_url_prefix: dto.url_prefix ? dto.url_prefix.trim() : null,
      p_org_id: dto.org_id || null,
    });

    if (error) {
      throw new Error(`Error al generar lote: ${error.message}`);
    }

    return data as { success: boolean; batch_id: string; quantity: number; prefix: string | null };
  },

  /**
   * Obtiene todos los lotes con sus contadores de tarjetas
   */
  async getAllBatches(): Promise<BatchSummary[]> {
    const { data: batches, error } = await supabase
      .from('batches')
      .select('*, cards(status, card_type)')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error al consultar lotes:', error);
      throw new Error(`Error al consultar lotes: ${error.message}`);
    }

    if (!batches || batches.length === 0) {
      return [];
    }

    return mapBatchSummaries(batches);
  },

  /**
   * Obtiene los lotes pertenecientes a una organización específica con sus contadores
   */
  async getOrgBatches(orgId: string): Promise<BatchSummary[]> {
    const { data: batches, error } = await supabase
      .from('batches')
      .select('*, cards(status, card_type)')
      .eq('org_id', orgId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error al consultar lotes de la organización:', error);
      throw new Error(`Error al consultar lotes: ${error.message}`);
    }

    if (!batches || batches.length === 0) {
      return [];
    }

    return mapBatchSummaries(batches);
  },

  /**
   * Obtiene los lotes que aún no están asignados a ninguna organización (org_id IS NULL)
   */
  async getUnassignedBatches(): Promise<BatchSummary[]> {
    const { data: batches, error } = await supabase
      .from('batches')
      .select('*, cards(status, card_type)')
      .is('org_id', null)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error al consultar lotes sin asignar:', error);
      throw new Error(`Error al consultar lotes sin asignar: ${error.message}`);
    }

    if (!batches || batches.length === 0) {
      return [];
    }

    return mapBatchSummaries(batches);
  },

  /**
   * Asigna un lote existente (sin organización) a una organización específica
   */
  async assignBatchToOrg(batchId: string, orgId: string): Promise<void> {
    const { error } = await supabase
      .from('batches')
      .update({ org_id: orgId })
      .eq('id', batchId)
      .is('org_id', null);

    if (error) {
      console.error('Error al asignar lote a la organización:', error);
      throw new Error(`Error al asignar lote: ${error.message}`);
    }
  },

  /**
   * Obtiene las tarjetas de un lote específico
   */
  async getCardsByBatchId(batchId: string): Promise<Card[]> {
    const { data, error } = await supabase
      .from('cards')
      .select('*, profile:profiles(slug), batch:batches(name, url_prefix)')
      .eq('batch_id', batchId)
      .order('serial_number', { ascending: true });

    if (error) {
      console.error('Error al cargar tarjetas:', error);
      throw new Error(`Error al cargar tarjetas del lote: ${error.message}`);
    }

    return (data || []) as Card[];
  },

  /**
   * Obtiene el inventario global de todas las tarjetas
   */
  async getAllCards(): Promise<Card[]> {
    const { data, error } = await supabase
      .from('cards')
      .select('*, profile:profiles(slug), batch:batches(name, url_prefix)')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error al cargar inventario general:', error);
      throw new Error(`Error al cargar inventario general: ${error.message}`);
    }

    return (data || []) as Card[];
  }
};