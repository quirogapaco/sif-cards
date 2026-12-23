import { useState, useEffect } from 'react';
import { X, Building2, Users, Package2, Settings2, Plus, Loader2, Save, UploadCloud, Link2, Search } from 'lucide-react';
import { orgService } from '../../services/orgService';
import { batchService, type BatchSummary } from '../../services/batchService';
import { userService, type OrgAdminListItem } from '../../services/userService';
import type { Organization } from '../../types/database';
import { CreateBatchModal } from '../batches/CreateBatchModal';

interface OrgDetailsModalProps {
  organization: Organization | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

type Tab = 'settings' | 'admins' | 'batches';

export function OrgDetailsModal({ organization, isOpen, onClose, onUpdate }: OrgDetailsModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>('settings');
  const [isSaving, setIsSaving] = useState(false);
  const [isCreateBatchOpen, setIsCreateBatchOpen] = useState(false);

  // Settings State
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [mode, setMode] = useState<'kv' | 'raw'>('kv');
  const [kvList, setKvList] = useState([{ key: '', value: '' }]);
  const [settingsJson, setSettingsJson] = useState('{}');

  // Data States
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [admins, setAdmins] = useState<OrgAdminListItem[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Unassigned Batches States
  const [isAssignPanelOpen, setIsAssignPanelOpen] = useState(false);
  const [unassignedBatches, setUnassignedBatches] = useState<BatchSummary[]>([]);
  const [isLoadingUnassigned, setIsLoadingUnassigned] = useState(false);
  const [assigningBatchId, setAssigningBatchId] = useState<string | null>(null);
  const [assignSearch, setAssignSearch] = useState('');
  const [batchError, setBatchError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && organization) {
      setName(organization.name);
      setLogoUrl(organization.logo_url || '');
      
      const settingsStr = JSON.stringify(organization.settings || {}, null, 2);
      setSettingsJson(settingsStr);
      
      const obj = organization.settings || {};
      const list = Object.entries(obj).map(([k, v]) => ({ key: k, value: String(v) }));
      setKvList(list.length > 0 ? list : [{ key: '', value: '' }]);
      setMode('kv');
      setActiveTab('settings');
      setIsAssignPanelOpen(false);
      setAssignSearch('');
      setBatchError(null);
      
      loadTabData('admins');
      loadTabData('batches');
    }
  }, [isOpen, organization]);

  const loadTabData = async (tab: Tab) => {
    if (!organization) return;
    setIsLoadingData(true);
    try {
      if (tab === 'batches') {
        const data = await batchService.getOrgBatches(organization.id);
        setBatches(data);
      } else if (tab === 'admins') {
        const orgAdmins = await userService.getOrgAdminsList(organization.id);
        setAdmins(orgAdmins);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingData(false);
    }
  };

  const loadUnassignedBatches = async () => {
    setIsLoadingUnassigned(true);
    setBatchError(null);
    try {
      const data = await batchService.getUnassignedBatches();
      setUnassignedBatches(data);
    } catch (err) {
      console.error('[OrgDetailsModal] Error al cargar lotes sin asignar:', err);
      setBatchError('Ups, ocurrió un error.');
    } finally {
      setIsLoadingUnassigned(false);
    }
  };

  const handleToggleAssignPanel = () => {
    const next = !isAssignPanelOpen;
    setIsAssignPanelOpen(next);
    setAssignSearch('');
    setBatchError(null);
    if (next) {
      loadUnassignedBatches();
    }
  };

  const handleAssignBatch = async (batchId: string) => {
    if (!organization || assigningBatchId) return;
    setAssigningBatchId(batchId);
    setBatchError(null);
    try {
      await batchService.assignBatchToOrg(batchId, organization.id);
      setUnassignedBatches((prev) => prev.filter((b) => b.id !== batchId));
      await loadTabData('batches');
    } catch (err) {
      console.error('[OrgDetailsModal] Error al asignar lote:', err);
      setBatchError('Ups, ocurrió un error.');
    } finally {
      setAssigningBatchId(null);
    }
  };

  if (!isOpen || !organization) return null;

  const handleModeSwitch = (newMode: 'kv' | 'raw') => {
    if (newMode === 'raw' && mode === 'kv') {
      const obj = kvList.reduce((acc, curr) => {
        if (curr.key.trim()) acc[curr.key.trim()] = curr.value;
        return acc;
      }, {} as Record<string, string>);
      setSettingsJson(JSON.stringify(obj, null, 2));
      setMode('raw');
    } else if (newMode === 'kv' && mode === 'raw') {
      try {
        const obj = JSON.parse(settingsJson);
        const list = Object.entries(obj).map(([k, v]) => ({ key: k, value: String(v) }));
        setKvList(list.length > 0 ? list : [{ key: '', value: '' }]);
        setMode('kv');
      } catch {
        // ignore if invalid JSON
      }
    }
  };

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      let parsedSettings = {};
      if (mode === 'raw') {
        parsedSettings = JSON.parse(settingsJson);
      } else {
        parsedSettings = kvList.reduce((acc, curr) => {
          if (curr.key.trim()) acc[curr.key.trim()] = curr.value;
          return acc;
        }, {} as Record<string, string>);
      }

      await orgService.updateOrganization(organization.id, {
        name,
        logo_url: logoUrl || null,
        settings: parsedSettings
      });
      onUpdate();
    } catch (error) {
      console.error("Error saving settings", error);
      alert("Ups, ocurrió un error.");
    } finally {
      setIsSaving(false);
    }
  };

  const urlPrefix = (organization.settings as any)?.url_prefix || undefined;

  return (
    <>
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="flex h-full max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-sif-border bg-sif-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-sif-border bg-sif-surface-subtle px-6 py-4">
          <div className="flex items-center gap-4">
            {logoUrl ? (
              <img src={logoUrl} alt="logo" className="h-10 w-10 rounded-lg object-cover border border-sif-border bg-white" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sif-surface border border-sif-border">
                <Building2 className="h-5 w-5 text-sif-gold" />
              </div>
            )}
            <div>
              <h2 className="text-xl font-bold text-sif-text">{organization.name}</h2>
              <p className="text-xs text-sif-muted font-mono">{organization.id}</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-sif-muted hover:bg-sif-surface hover:text-sif-text">
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar Tabs */}
          <div className="w-64 border-r border-sif-border bg-sif-surface-subtle/30 p-4 flex flex-col gap-2">
            <button
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${activeTab === 'settings' ? 'bg-sif-surface border border-sif-gold/30 text-sif-gold shadow-sm' : 'text-sif-muted hover:text-sif-text'}`}
            >
              <Settings2 className="h-4 w-4" /> Configuración General
            </button>
            <button
              onClick={() => setActiveTab('admins')}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${activeTab === 'admins' ? 'bg-sif-surface border border-sif-gold/30 text-sif-gold shadow-sm' : 'text-sif-muted hover:text-sif-text'}`}
            >
              <Users className="h-4 w-4" /> Administradores
            </button>
            <button
              onClick={() => setActiveTab('batches')}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${activeTab === 'batches' ? 'bg-sif-surface border border-sif-gold/30 text-sif-gold shadow-sm' : 'text-sif-muted hover:text-sif-text'}`}
            >
              <Package2 className="h-4 w-4" /> Lotes y Tarjetas
            </button>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-8">
            {activeTab === 'settings' && (
              <div className="flex flex-col gap-6 max-w-2xl">
                <h3 className="text-lg font-bold text-sif-text border-b border-sif-border pb-2">Datos y Marca Blanca</h3>
                
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-sif-muted">Nombre de la Empresa</label>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-sif-border bg-sif-surface-subtle py-2.5 px-4 text-sm text-sif-text focus:border-sif-gold focus:outline-none" />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-sif-muted flex items-center gap-1.5"><UploadCloud className="h-3 w-3" /> URL del Logo</label>
                  <input type="url" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} className="w-full rounded-xl border border-sif-border bg-sif-surface-subtle py-2.5 px-4 text-sm text-sif-text focus:border-sif-gold focus:outline-none" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-sif-muted flex items-center gap-1.5"><Settings2 className="h-3 w-3" /> Variables de Entorno (JSON)</label>
                    <div className="flex items-center rounded-lg border border-sif-border bg-sif-surface p-0.5">
                      <button type="button" onClick={() => handleModeSwitch('kv')} className={`rounded-md px-2 py-1 text-[10px] font-bold ${mode === 'kv' ? 'bg-sif-surface-subtle text-sif-text' : 'text-sif-muted'}`}>Lista</button>
                      <button type="button" onClick={() => handleModeSwitch('raw')} className={`rounded-md px-2 py-1 text-[10px] font-bold ${mode === 'raw' ? 'bg-sif-surface-subtle text-sif-text' : 'text-sif-muted'}`}>Raw</button>
                    </div>
                  </div>
                  {mode === 'raw' ? (
                    <textarea value={settingsJson} onChange={(e) => setSettingsJson(e.target.value)} rows={6} className="w-full font-mono rounded-xl border border-sif-border bg-sif-surface-subtle py-2.5 px-4 text-xs text-sif-text focus:border-sif-gold focus:outline-none" />
                  ) : (
                    <div className="flex flex-col gap-2 rounded-xl border border-sif-border bg-sif-surface p-4">
                      {kvList.map((kv, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <input type="text" placeholder="Clave" value={kv.key} onChange={(e) => { const next = [...kvList]; next[i].key = e.target.value; setKvList(next); }} className="w-1/2 rounded-lg border border-sif-border bg-sif-surface-subtle px-3 py-1.5 text-xs text-sif-text focus:border-sif-gold focus:outline-none" />
                          <input type="text" placeholder="Valor" value={kv.value} onChange={(e) => { const next = [...kvList]; next[i].value = e.target.value; setKvList(next); }} className="w-1/2 rounded-lg border border-sif-border bg-sif-surface-subtle px-3 py-1.5 text-xs text-sif-text focus:border-sif-gold focus:outline-none" />
                          <button onClick={() => setKvList(kvList.filter((_, idx) => idx !== i))} className="text-sif-muted hover:text-red-400 p-1"><X className="h-3 w-3" /></button>
                        </div>
                      ))}
                      <button onClick={() => setKvList([...kvList, { key: '', value: '' }])} className="mt-2 flex items-center justify-center gap-1 rounded-lg border border-dashed border-sif-border py-2 text-xs font-semibold text-sif-muted hover:border-sif-gold/40 hover:text-sif-gold">
                        <Plus className="h-3 w-3" /> Agregar campo
                      </button>
                    </div>
                  )}
                </div>

                <div className="pt-4 flex justify-end">
                  <button onClick={handleSaveSettings} disabled={isSaving} className="flex items-center gap-2 rounded-xl bg-sif-gold px-6 py-2.5 text-sm font-bold text-black hover:opacity-90 disabled:opacity-50">
                    {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Guardar Cambios
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'admins' && (
              <div className="flex flex-col gap-6">
                <div className="flex items-center justify-between border-b border-sif-border pb-2">
                  <h3 className="text-lg font-bold text-sif-text">Administradores Asignados</h3>
                  <button className="flex items-center gap-2 rounded-lg border border-sif-gold/30 px-3 py-1.5 text-xs font-bold text-sif-gold hover:bg-sif-gold/10 transition-colors">
                    <Plus className="h-3 w-3" /> Asignar Nuevo
                  </button>
                </div>
                {isLoadingData ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-sif-gold" /></div>
                ) : admins.length === 0 ? (
                  <p className="text-sm text-sif-muted text-center py-8 border border-dashed border-sif-border rounded-xl">No hay administradores asignados a esta organización aún.</p>
                ) : (
                  <div className="grid gap-3">
                    {admins.map(admin => (
                      <div key={admin.id} className="flex items-center justify-between rounded-xl border border-sif-border bg-sif-surface p-4">
                        <div>
                          <p className="font-bold text-sif-text">{admin.display_name || 'Sin nombre'}</p>
                          <p className="text-xs text-sif-muted">{admin.email}</p>
                        </div>
                        <button className="text-xs text-red-400 hover:underline">Revocar acceso</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'batches' && (
              <div className="flex flex-col gap-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sif-border pb-3">
                  <h3 className="text-lg font-bold text-sif-text">Lotes Corporativos</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleAssignPanel}
                      className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                        isAssignPanelOpen
                          ? 'border-sif-gold bg-sif-gold/15 text-sif-gold'
                          : 'border-sif-gold/30 text-sif-gold hover:bg-sif-gold/10'
                      }`}
                    >
                      <Link2 className="h-3.5 w-3.5" /> Asignar Lote Existente
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsCreateBatchOpen(true)}
                      className="flex items-center gap-2 rounded-lg bg-sif-gold px-4 py-2 text-xs font-bold text-black hover:opacity-90 shadow-lg shadow-sif-gold/20 cursor-pointer"
                    >
                      <Package2 className="h-3.5 w-3.5" /> Crear Lote para {organization.name}
                    </button>
                  </div>
                </div>

                {batchError && (
                  <div className="rounded-xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-xs text-red-400">
                    {batchError}
                  </div>
                )}

                {/* Panel para asignar lotes existentes sin organización */}
                {isAssignPanelOpen && (
                  <div className="flex flex-col gap-3 rounded-2xl border border-sif-gold/30 bg-sif-surface-subtle/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-sif-gold">
                          Lotes Disponibles Sin Organización
                        </h4>
                        <p className="text-[11px] text-sif-muted">
                          Selecciona un lote existente para vincularlo a {organization.name}.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsAssignPanelOpen(false)}
                        className="rounded-lg p-1 text-sif-muted hover:bg-sif-surface hover:text-sif-text"
                        title="Cerrar panel"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-sif-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={assignSearch}
                        onChange={(e) => setAssignSearch(e.target.value)}
                        placeholder="Buscar lote por nombre o prefijo..."
                        className="w-full rounded-xl border border-sif-border bg-sif-surface pl-9 pr-3 py-2 text-xs text-sif-text placeholder:text-sif-muted focus:border-sif-gold focus:outline-none"
                      />
                    </div>

                    {isLoadingUnassigned ? (
                      <div className="flex justify-center py-6">
                        <Loader2 className="h-5 w-5 animate-spin text-sif-gold" />
                      </div>
                    ) : (() => {
                      const filtered = unassignedBatches.filter((b) => {
                        const q = assignSearch.toLowerCase();
                        return (
                          b.name.toLowerCase().includes(q) ||
                          (b.url_prefix || '').toLowerCase().includes(q)
                        );
                      });

                      if (filtered.length === 0) {
                        return (
                          <p className="text-xs text-sif-muted text-center py-5 border border-dashed border-sif-border rounded-xl">
                            {unassignedBatches.length === 0
                              ? 'No hay lotes sin asignar disponibles.'
                              : 'No se encontraron lotes que coincidan con la búsqueda.'}
                          </p>
                        );
                      }

                      return (
                        <div className="grid gap-2 max-h-56 overflow-y-auto pr-1">
                          {filtered.map((batch) => {
                            const isAssigning = assigningBatchId === batch.id;
                            return (
                              <div
                                key={batch.id}
                                className="flex items-center justify-between gap-3 rounded-xl border border-sif-border bg-sif-surface p-3"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <p className="text-xs font-bold text-sif-text truncate">{batch.name}</p>
                                    {batch.url_prefix && (
                                      <span className="font-mono text-[10px] text-sif-gold">/{batch.url_prefix}/*</span>
                                    )}
                                  </div>
                                  <div className="mt-1 flex items-center gap-3 text-[11px] text-sif-muted">
                                    <span>Total: {batch.cards_count}</span>
                                    <span>Activas: <strong className="text-sif-text">{batch.active_count}</strong></span>
                                    {batch.card_type && (
                                      <span className="rounded-full border border-sif-border bg-sif-surface-subtle px-2 py-0.5 text-[10px]">
                                        {batch.card_type}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={Boolean(assigningBatchId)}
                                  onClick={() => handleAssignBatch(batch.id)}
                                  className="flex shrink-0 items-center gap-1.5 rounded-lg bg-sif-gold/15 border border-sif-gold/40 px-3 py-1.5 text-xs font-bold text-sif-gold hover:bg-sif-gold hover:text-black transition-all disabled:opacity-50 cursor-pointer"
                                >
                                  {isAssigning ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Plus className="h-3.5 w-3.5" />
                                  )}
                                  <span>Asignar</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {isLoadingData ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-sif-gold" /></div>
                ) : batches.length === 0 ? (
                  <p className="text-sm text-sif-muted text-center py-8 border border-dashed border-sif-border rounded-xl">Esta empresa no tiene lotes de tarjetas asignados.</p>
                ) : (
                  <div className="grid gap-3">
                    {batches.map(batch => (
                      <div key={batch.id} className="flex flex-col gap-2 rounded-xl border border-sif-border bg-sif-surface p-4">
                        <div className="flex items-center justify-between">
                          <p className="font-bold text-sif-text">{batch.name}</p>
                          <span className="rounded-full border border-sif-border bg-sif-surface-subtle px-2 py-0.5 text-[10px] text-sif-muted">{batch.card_type}</span>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-sif-muted">
                          <span>Total: {batch.cards_count}</span>
                          <span>Activas: <strong className="text-sif-gold">{batch.active_count}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    
    <CreateBatchModal
      isOpen={isCreateBatchOpen}
      onClose={() => setIsCreateBatchOpen(false)}
      onSuccess={() => {
        loadTabData('batches');
      }}
      initialOrgId={organization.id}
      initialUrlPrefix={urlPrefix}
    />
    </>
  );
}
