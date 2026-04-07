import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, Trash2, Printer } from 'lucide-react';

type Material = {
  id: string;
  nombre: string;
  marca?: string;
  precioReferencial?: number;
  unidadComercial?: string;
  categoria?: string;
  familiaTecnica?: string;
  subfamiliaTecnica?: string;
};
type QuoteLine = {
  id: string;
  tipoItem: 'MATERIAL' | 'PARTIDA_GLOBAL';
  materialId: string;
  nombre: string;
  categoria?: string;
  unidad?: string;
  cantidad: number;
  precioUnitarioBase: number;
  descuentoPct: number;
  precioUnitarioFinal: number;
  orden?: number;
};
export default function QuoteModule() {
  const [budgetNotes, setBudgetNotes] = useState('');
  // Local API base (development). Override if needed.
  const API_BASE = 'http://127.0.0.1:3002/api';

  // Local state expected by the component
  const [materials, setMaterials] = useState<Material[]>([]);
  const [projects, setProjects] = useState<{ id: string; nombre: string }[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'edit'>('list');
  const [currentBudgetId, setCurrentBudgetId] = useState<string | null>(null);
  const [budgetName, setBudgetName] = useState<string>(`Presupuesto ${new Date().toLocaleDateString()}`);
  const [budgetProjectId, setBudgetProjectId] = useState<string>('');

  const [loading, setLoading] = useState(true);
  const [loadingBudgets, setLoadingBudgets] = useState(true);
  const [nextNameSearch, setNextNameSearch] = useState('');
  const [selectedMaterialId, setSelectedMaterialId] = useState<string | null>(null);
  const [suggestionIndex, setSuggestionIndex] = useState<number>(-1);
  
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [applyIva, setApplyIva] = useState(false);
  const [ivaPct, setIvaPct] = useState<number>(16);
  const [exporting, setExporting] = useState<null | 'csv' | 'xlsx'>(null);
  const [exportingBudget, setExportingBudget] = useState<null | 'csv' | 'xlsx'>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);
  const [globalLineDescription, setGlobalLineDescription] = useState('');
  const [globalLineAmount, setGlobalLineAmount] = useState<number>(0);

  const fieldClass = 'bg-black/70 border border-white/10 rounded px-2 py-1 text-zinc-100 focus:outline-none focus:border-dalca-red/60';

  const sortedMaterials = useMemo(() => {
    return [...materials].sort((a, b) => {
      const catA = String(a.categoria || 'SIN_CATEGORIA').toUpperCase();
      const catB = String(b.categoria || 'SIN_CATEGORIA').toUpperCase();
      if (catA !== catB) return catA.localeCompare(catB);
      return String(a.nombre || '').localeCompare(String(b.nombre || ''));
    });
  }, [materials]);

  const filteredMaterials = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return sortedMaterials;
    return sortedMaterials.filter((item) => {
      const nombre = String(item.nombre || '').toLowerCase();
      const marca = String(item.marca || '').toLowerCase();
      return nombre.includes(query) || marca.includes(query);
    });
  }, [sortedMaterials, searchTerm]);

  const allNextMatches = useMemo(() => {
    const q = String(nextNameSearch || '').trim().toLowerCase();
    if (!q) return [...sortedMaterials];
    return sortedMaterials.filter((item) => {
      const nombre = String(item.nombre || '').toLowerCase();
      const marca = String(item.marca || '').toLowerCase();
      const categoria = String(item.categoria || '').toLowerCase();
      const unidad = String(item.unidadComercial || '').toLowerCase();
      const fam = String(item.familiaTecnica || '').toLowerCase();
      const subfam = String(item.subfamiliaTecnica || '').toLowerCase();
      return (
        nombre.includes(q) ||
        marca.includes(q) ||
        categoria.includes(q) ||
        unidad.includes(q) ||
        fam.includes(q) ||
        subfam.includes(q)
      );
    });
  }, [sortedMaterials, nextNameSearch]);

  const selectedMaterial = useMemo(() => {
    if (!selectedMaterialId) return null;
    return materials.find((m) => m.id === selectedMaterialId) || null;
  }, [materials, selectedMaterialId]);

  const groupedMaterials = useMemo(() => {
    const groups = new Map<string, Material[]>();
    for (const item of filteredMaterials) {
      const key = String(item.categoria || 'SIN_CATEGORIA').toUpperCase();
      const list = groups.get(key) || [];
      list.push(item);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [filteredMaterials]);

  const loadMaterials = async () => {
    const res = await fetch(`${API_BASE}/materials`);
    if (!res.ok) throw new Error('No se pudieron cargar insumos');
    const data = await res.json();
    const mapped = (data || []).map((m: any) => ({
      id: String(m.id),
      nombre: String(m.nombre || ''),
      marca: m.marca || '',
      precioReferencial: Number(m.precioReferencial || 0),
      unidadComercial: String(m.unidadComercial || ''),
      categoria: m.categoria || '',
      familiaTecnica: m.familiaTecnica || '',
      subfamiliaTecnica: m.subfamiliaTecnica || '',
    }));
    const ordered = [...mapped].sort((a: Material, b: Material) => {
      const catA = String(a.categoria || 'SIN_CATEGORIA').toUpperCase();
      const catB = String(b.categoria || 'SIN_CATEGORIA').toUpperCase();
      if (catA !== catB) return catA.localeCompare(catB);
      return String(a.nombre || '').localeCompare(String(b.nombre || ''));
    });
    setMaterials(ordered);
  };

  const loadProjects = async () => {
    const res = await fetch(`${API_BASE}/projects`);
    if (!res.ok) throw new Error('No se pudieron cargar proyectos');
    const data = await res.json();
    const refs = (Array.isArray(data) ? data : []).map((p: any) => ({
      id: String(p.id),
      nombre: String(p.nombre || ''),
    }));
    setProjects(refs);
  };

  const loadBudgets = async () => {
    setLoadingBudgets(true);
    try {
      const res = await fetch(`${API_BASE}/budgets`);
      if (!res.ok) throw new Error('No se pudieron cargar presupuestos');
      const data = await res.json();
      const refs = (Array.isArray(data) ? data : []).map((b: any) => ({
        id: String(b.id),
        codigo: String(b.codigo || ''),
        nombre: String(b.nombre || ''),
        proyectoId: b.proyectoId ? String(b.proyectoId) : null,
        proyectoNombre: b.proyectoNombre ? String(b.proyectoNombre) : null,
        total: Number(b.total || 0),
        actualizadoEn: String(b.actualizadoEn || ''),
        estado: String(b.estado || 'BORRADOR'),
        itemsCount: Number(b.itemsCount || 0),
        ivaPct: Number(b.ivaPct || 16),
        aplicaIva: Boolean(b.aplicaIva),
        observaciones: String(b.observaciones || ''),
      }));
      setBudgets(refs);
    } finally {
      setLoadingBudgets(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        await Promise.all([loadMaterials(), loadProjects(), loadBudgets()]);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const resetBudgetEditor = () => {
    setCurrentBudgetId(null);
    setBudgetName(`Presupuesto ${new Date().toLocaleDateString()}`);
    setBudgetProjectId('');
    setBudgetNotes('');
    setApplyIva(true);
    setIvaPct(16);
    setLines([]);
    setSearchTerm('');
    setGlobalLineDescription('');
    setGlobalLineAmount(0);
    setViewMode('edit');
  };

  const openBudget = async (id: string) => {
    try {
      await ensureDbForCriticalAction();
      const res = await fetch(`${API_BASE}/budgets/${id}`);
      if (!res.ok) throw new Error('No se pudo abrir presupuesto');
      const b = await res.json();
      setCurrentBudgetId(String(b.id));
      setBudgetName(String(b.nombre || ''));
      setBudgetProjectId(String(b.proyectoId || ''));
      setBudgetNotes(String(b.observaciones || ''));
      setApplyIva(Boolean(b.aplicaIva));
      setIvaPct(Number(b.ivaPct || 16));
      setLines(
        (Array.isArray(b.items) ? b.items : []).map((item: any, idx: number) => ({
          id: String((item.id ?? item.materialId ?? `tmp`) + '-' + idx + '-' + Date.now() + '-' + Math.random().toString(36).slice(2)),
          tipoItem: String(item.tipoItem || 'MATERIAL').toUpperCase() === 'PARTIDA_GLOBAL' ? 'PARTIDA_GLOBAL' : 'MATERIAL',
          materialId: String(item.materialId || ''),
          nombre: String(item.nombreMaterial || ''),
          categoria: String(item.categoria || ''),
          unidad: String(item.unidad || ''),
          cantidad: Number(item.cantidad || 0),
          precioUnitarioBase: Number(item.precioUnitarioBase || 0),
          descuentoPct: Number(item.descuentoPct || 0),
          precioUnitarioFinal: Number(item.precioUnitarioFinal || 0),
        }))
      );
      setViewMode('edit');
    } catch (e: any) {
      alert(String(e?.message || e));
    }
  };

  const deleteBudget = async (id: string) => {
    if (!confirm('Eliminar presupuesto seleccionado?')) return;
    try {
      await ensureDbForCriticalAction();
      const res = await fetch(`${API_BASE}/budgets/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(String(payload?.error || `HTTP ${res.status}`));
      }
      await loadBudgets();
    } catch (e: any) {
      alert(String(e?.message || e));
    }
  };

  const addSelected = () => {
    if (selectedMaterialId) {
      addByMaterialId(selectedMaterialId);
      return;
    }
    if (allNextMatches.length > 0) {
      addByMaterialId(allNextMatches[0].id);
      return;
    }
    alert('No hay coincidencias para anexar');
  };

  const addByMaterialId = (id: string) => {
    const mat = materials.find((m) => m.id === id);
    if (!mat) return;
    setLines((prev) => {
      const exists = prev.find((l) => l.materialId === mat.id);
      if (exists) {
        return prev.map((l) => (l.materialId === mat.id ? { ...l, cantidad: l.cantidad + 1 } : l));
      }
      const base = Number(mat.precioReferencial || 0);
      const line: QuoteLine = {
        id: `line-${Date.now()}-${Math.random()}`,
        tipoItem: 'MATERIAL',
        materialId: mat.id,
        nombre: mat.nombre,
        categoria: mat.categoria || '',
        unidad: mat.unidadComercial || '',
        cantidad: 1,
        precioUnitarioBase: base,
        descuentoPct: 0,
        precioUnitarioFinal: base,
      };
      return [...prev, line];
    });
    setNextNameSearch('');
  };

  const selectMaterial = (id: string) => {
    const mat = materials.find((m) => m.id === id);
    if (!mat) return;
    setSelectedMaterialId(id);
    setNextNameSearch(mat.nombre);
    setSuggestionIndex(-1);
  };

  const addGlobalLine = () => {
    const descripcion = String(globalLineDescription || '').trim();
    const monto = Number(globalLineAmount || 0);
    if (!descripcion) {
      alert('Debes escribir la descripción de la partida global');
      return;
    }
    if (!Number.isFinite(monto) || monto <= 0) {
      alert('Debes indicar un monto único mayor a cero');
      return;
    }

    const line: QuoteLine = {
      id: `global-${Date.now()}-${Math.random()}`,
      tipoItem: 'PARTIDA_GLOBAL',
      materialId: '',
      nombre: descripcion,
      categoria: 'PARTIDA_GLOBAL',
      unidad: 'GLOBAL',
      cantidad: 1,
      precioUnitarioBase: monto,
      descuentoPct: 0,
      precioUnitarioFinal: monto,
    };
    setLines((prev) => [...prev, line]);
    setGlobalLineDescription('');
    setGlobalLineAmount(0);
  };

  const updateLine = (id: string, patch: Partial<QuoteLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch, precioUnitarioFinal: computeFinalPrice((patch.precioUnitarioBase ?? l.precioUnitarioBase), (patch.descuentoPct ?? l.descuentoPct)) } : l)));
  };

  const computeFinalPrice = (base: number, descuentoPct: number) => {
    const pct = Number(descuentoPct || 0);
    return Number((base * (1 - pct / 100)).toFixed(2));
  };

  const ensureDbForCriticalAction = async () => {
    const res = await fetch(`${API_BASE}/health/db`);
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || payload?.ok !== true) {
      throw new Error(String(payload?.error || 'La base de datos no está disponible'));
    }
  };

  const removeLine = (id: string) => setLines((prev) => prev.filter((l) => l.id !== id));

  const subtotal = useMemo(() => lines.reduce((s, l) => s + l.cantidad * l.precioUnitarioFinal, 0), [lines]);
  const descuentoTotal = useMemo(() => lines.reduce((s, l) => s + l.cantidad * (l.precioUnitarioBase - l.precioUnitarioFinal), 0), [lines]);
  const ivaAmount = applyIva ? Number((subtotal * (ivaPct / 100)).toFixed(2)) : 0;
  const total = Number((subtotal + ivaAmount).toFixed(2));

  const saveBudget = async () => {
    if (!budgetName.trim()) {
      alert('Debes indicar un nombre para el presupuesto');
      return;
    }

    const payload = {
      nombre: budgetName.trim(),
      proyectoId: budgetProjectId || null,
      moneda: 'USD',
      aplicaIva: applyIva,
      ivaPct,
      observaciones: budgetNotes,
      estado: 'BORRADOR',
      items: lines.map((l) => ({
        tipoItem: l.tipoItem || 'MATERIAL',
        materialId: l.materialId || null,
        nombreMaterial: l.nombre,
        categoria: l.categoria || '',
        unidad: l.unidad || '',
        cantidad: l.cantidad,
        precioUnitarioBase: l.precioUnitarioBase,
        descuentoPct: l.descuentoPct,
        precioUnitarioFinal: l.precioUnitarioFinal,
      })),
    };

    try {
      await ensureDbForCriticalAction();
      setSavingBudget(true);
      const res = await fetch(
        currentBudgetId ? `${API_BASE}/budgets/${currentBudgetId}` : `${API_BASE}/budgets`,
        {
          method: currentBudgetId ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(String(errPayload?.error || `HTTP ${res.status}`));
      }
      const saved = await res.json();
      setCurrentBudgetId(String(saved.id));
      await loadBudgets();
      alert('Presupuesto guardado correctamente');
    } catch (e: any) {
      alert(String(e?.message || e));
    } finally {
      setSavingBudget(false);
    }
  };

  const openPrint = () => {
    const title = 'Presupuesto';
    const now = new Date().toLocaleString();
    const linesHtml = lines.map((l) => `<tr><td>${l.nombre}</td><td>${l.unidad}</td><td style=\"text-align:right\">${l.cantidad}</td><td style=\"text-align:right\">${l.precioUnitarioFinal.toFixed(2)}</td><td style=\"text-align:right\">${(l.cantidad * l.precioUnitarioFinal).toFixed(2)}</td></tr>`).join('');

    const html = `<!doctype html>...`;
    const w = window.open('', '_blank');
    if (!w) return alert('No se pudo abrir ventana de impresión (bloqueador?)');
    w.document.write(html);
    w.document.close();
    w.focus();
  };

  // (component continues; omitted for brevity in patch to keep size reasonable)
  return (<div/>);
}
import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, Trash2, Printer } from 'lucide-react';

type Material = {
  id: string;
  nombre: string;
  marca?: string;
  precioReferencial?: number;
  unidadComercial?: string;
  categoria?: string;
  familiaTecnica?: string;
  subfamiliaTecnica?: string;
};
type QuoteLine = {
  id: string;
  tipoItem: 'MATERIAL' | 'PARTIDA_GLOBAL';
  materialId: string;
  nombre: string;
  categoria?: string;
  unidad?: string;
  cantidad: number;
  precioUnitarioBase: number;
  descuentoPct: number;
  precioUnitarioFinal: number;
  orden?: number;
};
export default function QuoteModule() {
  const [budgetNotes, setBudgetNotes] = useState('');
  // Local API base (development). Override if needed.
  const API_BASE = 'http://127.0.0.1:3002/api';

  // Local state expected by the component
  const [materials, setMaterials] = useState<Material[]>([]);
  const [projects, setProjects] = useState<{ id: string; nombre: string }[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'edit'>('list');
  const [currentBudgetId, setCurrentBudgetId] = useState<string | null>(null);
  const [budgetName, setBudgetName] = useState<string>(`Presupuesto ${new Date().toLocaleDateString()}`);
  const [budgetProjectId, setBudgetProjectId] = useState<string>('');

  const [loading, setLoading] = useState(true);
  const [loadingBudgets, setLoadingBudgets] = useState(true);
  const [nextNameSearch, setNextNameSearch] = useState('');
  const [selectedMaterialId, setSelectedMaterialId] = useState<string | null>(null);
  const [suggestionIndex, setSuggestionIndex] = useState<number>(-1);
  
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [applyIva, setApplyIva] = useState(false);
  const [ivaPct, setIvaPct] = useState<number>(16);
  const [exporting, setExporting] = useState<null | 'csv' | 'xlsx'>(null);
  const [exportingBudget, setExportingBudget] = useState<null | 'csv' | 'xlsx'>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);
  const [globalLineDescription, setGlobalLineDescription] = useState('');
  const [globalLineAmount, setGlobalLineAmount] = useState<number>(0);

  const fieldClass = 'bg-black/70 border border-white/10 rounded px-2 py-1 text-zinc-100 focus:outline-none focus:border-dalca-red/60';

  const sortedMaterials = useMemo(() => {
    return [...materials].sort((a, b) => {
      const catA = String(a.categoria || 'SIN_CATEGORIA').toUpperCase();
      const catB = String(b.categoria || 'SIN_CATEGORIA').toUpperCase();
      if (catA !== catB) return catA.localeCompare(catB);
      return String(a.nombre || '').localeCompare(String(b.nombre || ''));
    });
  }, [materials]);

  const filteredMaterials = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return sortedMaterials;
    return sortedMaterials.filter((item) => {
      const nombre = String(item.nombre || '').toLowerCase();
      const marca = String(item.marca || '').toLowerCase();
      return nombre.includes(query) || marca.includes(query);
    });
  }, [sortedMaterials, searchTerm]);

  const allNextMatches = useMemo(() => {
    const q = String(nextNameSearch || '').trim().toLowerCase();
    if (!q) return [...sortedMaterials];
    return sortedMaterials.filter((item) => {
      const nombre = String(item.nombre || '').toLowerCase();
      const marca = String(item.marca || '').toLowerCase();
      const categoria = String(item.categoria || '').toLowerCase();
      const unidad = String(item.unidadComercial || '').toLowerCase();
      const fam = String(item.familiaTecnica || '').toLowerCase();
      const subfam = String(item.subfamiliaTecnica || '').toLowerCase();
      return (
        nombre.includes(q) ||
        marca.includes(q) ||
        categoria.includes(q) ||
        unidad.includes(q) ||
        fam.includes(q) ||
        subfam.includes(q)
      );
    });
  }, [sortedMaterials, nextNameSearch]);

  const selectedMaterial = useMemo(() => {
    if (!selectedMaterialId) return null;
    return materials.find((m) => m.id === selectedMaterialId) || null;
  }, [materials, selectedMaterialId]);

  const groupedMaterials = useMemo(() => {
    const groups = new Map<string, Material[]>();
    for (const item of filteredMaterials) {
      const key = String(item.categoria || 'SIN_CATEGORIA').toUpperCase();
      const list = groups.get(key) || [];
      list.push(item);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [filteredMaterials]);

  const loadMaterials = async () => {
    const res = await fetch(`${API_BASE}/materials`);
    if (!res.ok) throw new Error('No se pudieron cargar insumos');
    const data = await res.json();
    const mapped = (data || []).map((m: any) => ({
      id: String(m.id),
      nombre: String(m.nombre || ''),
      marca: m.marca || '',
      precioReferencial: Number(m.precioReferencial || 0),
      unidadComercial: String(m.unidadComercial || ''),
      categoria: m.categoria || '',
      familiaTecnica: m.familiaTecnica || '',
      subfamiliaTecnica: m.subfamiliaTecnica || '',
    }));
    const ordered = [...mapped].sort((a: Material, b: Material) => {
      const catA = String(a.categoria || 'SIN_CATEGORIA').toUpperCase();
      const catB = String(b.categoria || 'SIN_CATEGORIA').toUpperCase();
      if (catA !== catB) return catA.localeCompare(catB);
      return String(a.nombre || '').localeCompare(String(b.nombre || ''));
    });
    setMaterials(ordered);
  };

  const loadProjects = async () => {
    const res = await fetch(`${API_BASE}/projects`);
    if (!res.ok) throw new Error('No se pudieron cargar proyectos');
    const data = await res.json();
    const refs = (Array.isArray(data) ? data : []).map((p: any) => ({
      id: String(p.id),
      nombre: String(p.nombre || ''),
    }));
    setProjects(refs);
  };

  const loadBudgets = async () => {
    setLoadingBudgets(true);
    try {
      const res = await fetch(`${API_BASE}/budgets`);
      if (!res.ok) throw new Error('No se pudieron cargar presupuestos');
      const data = await res.json();
      const refs = (Array.isArray(data) ? data : []).map((b: any) => ({
        id: String(b.id),
        codigo: String(b.codigo || ''),
        nombre: String(b.nombre || ''),
        proyectoId: b.proyectoId ? String(b.proyectoId) : null,
        proyectoNombre: b.proyectoNombre ? String(b.proyectoNombre) : null,
        total: Number(b.total || 0),
        actualizadoEn: String(b.actualizadoEn || ''),
        estado: String(b.estado || 'BORRADOR'),
        itemsCount: Number(b.itemsCount || 0),
        ivaPct: Number(b.ivaPct || 16),
        aplicaIva: Boolean(b.aplicaIva),
        observaciones: String(b.observaciones || ''),
      }));
      setBudgets(refs);
    } finally {
      setLoadingBudgets(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        await Promise.all([loadMaterials(), loadProjects(), loadBudgets()]);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const resetBudgetEditor = () => {
    setCurrentBudgetId(null);
    setBudgetName(`Presupuesto ${new Date().toLocaleDateString()}`);
    setBudgetProjectId('');
    setBudgetNotes('');
    setApplyIva(true);
    setIvaPct(16);
    setLines([]);
    setSearchTerm('');
    setGlobalLineDescription('');
    setGlobalLineAmount(0);
    setViewMode('edit');
  };

  const openBudget = async (id: string) => {
    try {
      await ensureDbForCriticalAction();
      const res = await fetch(`${API_BASE}/budgets/${id}`);
      if (!res.ok) throw new Error('No se pudo abrir presupuesto');
      const b = await res.json();
      setCurrentBudgetId(String(b.id));
      setBudgetName(String(b.nombre || ''));
      setBudgetProjectId(String(b.proyectoId || ''));
      setBudgetNotes(String(b.observaciones || ''));
      setApplyIva(Boolean(b.aplicaIva));
      setIvaPct(Number(b.ivaPct || 16));
      setLines(
        (Array.isArray(b.items) ? b.items : []).map((item: any, idx: number) => ({
          id: String((item.id ?? item.materialId ?? `tmp`) + '-' + idx + '-' + Date.now() + '-' + Math.random().toString(36).slice(2)),
          tipoItem: String(item.tipoItem || 'MATERIAL').toUpperCase() === 'PARTIDA_GLOBAL' ? 'PARTIDA_GLOBAL' : 'MATERIAL',
          materialId: String(item.materialId || ''),
          nombre: String(item.nombreMaterial || ''),
          categoria: String(item.categoria || ''),
          unidad: String(item.unidad || ''),
          cantidad: Number(item.cantidad || 0),
          precioUnitarioBase: Number(item.precioUnitarioBase || 0),
          descuentoPct: Number(item.descuentoPct || 0),
          precioUnitarioFinal: Number(item.precioUnitarioFinal || 0),
        }))
      );
      setViewMode('edit');
    } catch (e: any) {
      alert(String(e?.message || e));
    }
  };

  const deleteBudget = async (id: string) => {
    if (!confirm('Eliminar presupuesto seleccionado?')) return;
    try {
      await ensureDbForCriticalAction();
      const res = await fetch(`${API_BASE}/budgets/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(String(payload?.error || `HTTP ${res.status}`));
      }
      await loadBudgets();
    } catch (e: any) {
      alert(String(e?.message || e));
    }
  };

  const addSelected = () => {
    if (selectedMaterialId) {
      addByMaterialId(selectedMaterialId);
      return;
    }
    if (allNextMatches.length > 0) {
      addByMaterialId(allNextMatches[0].id);
      return;
    }
    alert('No hay coincidencias para anexar');
  };

  const addByMaterialId = (id: string) => {
    const mat = materials.find((m) => m.id === id);
    if (!mat) return;
    setLines((prev) => {
      const exists = prev.find((l) => l.materialId === mat.id);
      if (exists) {
        return prev.map((l) => (l.materialId === mat.id ? { ...l, cantidad: l.cantidad + 1 } : l));
      }
      const base = Number(mat.precioReferencial || 0);
      const line: QuoteLine = {
        id: `line-${Date.now()}-${Math.random()}`,
        tipoItem: 'MATERIAL',
        materialId: mat.id,
        nombre: mat.nombre,
        categoria: mat.categoria || '',
        unidad: mat.unidadComercial || '',
        cantidad: 1,
        precioUnitarioBase: base,
        descuentoPct: 0,
        precioUnitarioFinal: base,
      };
      return [...prev, line];
    });
    setNextNameSearch('');
  };

  const selectMaterial = (id: string) => {
    const mat = materials.find((m) => m.id === id);
    if (!mat) return;
    setSelectedMaterialId(id);
    setNextNameSearch(mat.nombre);
    setSuggestionIndex(-1);
  };

  const addGlobalLine = () => {
    const descripcion = String(globalLineDescription || '').trim();
    const monto = Number(globalLineAmount || 0);
    if (!descripcion) {
      alert('Debes escribir la descripción de la partida global');
      return;
    }
    if (!Number.isFinite(monto) || monto <= 0) {
      alert('Debes indicar un monto único mayor a cero');
      return;
    }

    const line: QuoteLine = {
      id: `global-${Date.now()}-${Math.random()}`,
      tipoItem: 'PARTIDA_GLOBAL',
      materialId: '',
      nombre: descripcion,
      categoria: 'PARTIDA_GLOBAL',
      unidad: 'GLOBAL',
      cantidad: 1,
      precioUnitarioBase: monto,
      descuentoPct: 0,
      precioUnitarioFinal: monto,
    };
    setLines((prev) => [...prev, line]);
    setGlobalLineDescription('');
    setGlobalLineAmount(0);
  };

  const updateLine = (id: string, patch: Partial<QuoteLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch, precioUnitarioFinal: computeFinalPrice((patch.precioUnitarioBase ?? l.precioUnitarioBase), (patch.descuentoPct ?? l.descuentoPct)) } : l)));
  };

  const computeFinalPrice = (base: number, descuentoPct: number) => {
    const pct = Number(descuentoPct || 0);
    return Number((base * (1 - pct / 100)).toFixed(2));
  };

  const ensureDbForCriticalAction = async () => {
    const res = await fetch(`${API_BASE}/health/db`);
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || payload?.ok !== true) {
      throw new Error(String(payload?.error || 'La base de datos no está disponible'));
    }
  };

  const removeLine = (id: string) => setLines((prev) => prev.filter((l) => l.id !== id));

  const subtotal = useMemo(() => lines.reduce((s, l) => s + l.cantidad * l.precioUnitarioFinal, 0), [lines]);
  const descuentoTotal = useMemo(() => lines.reduce((s, l) => s + l.cantidad * (l.precioUnitarioBase - l.precioUnitarioFinal), 0), [lines]);
  const ivaAmount = applyIva ? Number((subtotal * (ivaPct / 100)).toFixed(2)) : 0;
  const total = Number((subtotal + ivaAmount).toFixed(2));

  const saveBudget = async () => {
    if (!budgetName.trim()) {
      alert('Debes indicar un nombre para el presupuesto');
      return;
    }

    const payload = {
      nombre: budgetName.trim(),
      proyectoId: budgetProjectId || null,
      moneda: 'USD',
      aplicaIva: applyIva,
      ivaPct,
      observaciones: budgetNotes,
      estado: 'BORRADOR',
      items: lines.map((l) => ({
        tipoItem: l.tipoItem || 'MATERIAL',
        materialId: l.materialId || null,
        nombreMaterial: l.nombre,
        categoria: l.categoria || '',
        unidad: l.unidad || '',
        cantidad: l.cantidad,
        precioUnitarioBase: l.precioUnitarioBase,
        descuentoPct: l.descuentoPct,
        precioUnitarioFinal: l.precioUnitarioFinal,
      })),
    };

    try {
      await ensureDbForCriticalAction();
      setSavingBudget(true);
      const res = await fetch(
        currentBudgetId ? `${API_BASE}/budgets/${currentBudgetId}` : `${API_BASE}/budgets`,
        {
          method: currentBudgetId ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(String(errPayload?.error || `HTTP ${res.status}`));
      }
      const saved = await res.json();
      setCurrentBudgetId(String(saved.id));
      await loadBudgets();
      alert('Presupuesto guardado correctamente');
    } catch (e: any) {
      alert(String(e?.message || e));
    } finally {
      setSavingBudget(false);
    }
  };

  const openPrint = () => {
    const title = 'Presupuesto';
    const now = new Date().toLocaleString();
    const linesHtml = lines.map((l) => `<tr><td>${l.nombre}</td><td>${l.unidad}</td><td style="text-align:right">${l.cantidad}</td><td style="text-align:right">${l.precioUnitarioFinal.toFixed(2)}</td><td style="text-align:right">${(l.cantidad * l.precioUnitarioFinal).toFixed(2)}</td></tr>`).join('');

    const html = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <base href="${window.location.origin}/">
          <title>${title}</title>
          <style>
            /* Print layout mapped to US Letter (8.5 x 11 in). Uses provided template image as full-page background. */
            @page { size: Letter; margin: 0; }
            html, body { height: 100%; margin: 0; }
            body { margin: 0; font-family: Arial, Helvetica, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .page { width: 8.5in; height: 11in; box-sizing: border-box; position: relative; margin: 0 auto; background-image: url('/HOJA_MEBRETE_STORE_FINAL.jpg'); background-repeat: no-repeat; background-size: 8.5in 11in; background-position: center top; }
            /* Content padding must leave space for the pre-printed header and footer in the template image */
            .content { padding: 1.2in 0.6in 1.4in 0.6in; }
            table{ width:100%; border-collapse: collapse; margin-top: 0.1in; }
            th, td{ border: none; padding: 6px; font-size: 12px }
            th{ background: transparent; font-weight: 700; }
            .right{text-align:right}
            .print-btn { position: fixed; top: 12px; right: 12px; z-index: 9999; }
          </style>
        </head>
        <body>
          <div class="page">
            <div class="content">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <div><strong>${title}</strong></div>
                <div style="font-size:12px">Fecha: ${now}</div>
              </div>
              <table>
                <thead><tr><th>Material</th><th>Unidad</th><th>Cantidad</th><th>Precio Unit.</th><th>Importe</th></tr></thead>
                <tbody>
                  ${linesHtml}
                </tbody>
                <tfoot>
                  <tr><td colspan="4" class="right">Subtotal</td><td class="right">${subtotal.toFixed(2)}</td></tr>
                  <tr><td colspan="4" class="right">Descuento</td><td class="right">${descuentoTotal.toFixed(2)}</td></tr>
                  <tr><td colspan="4" class="right">IVA (${applyIva ? ivaPct + '%' : 'No'})</td><td class="right">${ivaAmount.toFixed(2)}</td></tr>
                  <tr><td colspan="4" class="right"><strong>Total</strong></td><td class="right"><strong>${total.toFixed(2)}</strong></td></tr>
                </tfoot>
              </table>
            </div>
          </div>
          <button class="print-btn" onclick="window.print()">Imprimir</button>
        </body>
      </html>
    `;

    const w = window.open('', '_blank');
    if (!w) return alert('No se pudo abrir ventana de impresión (bloqueador?)');
    w.document.write(html);
    w.document.close();
    w.focus();
  };

  const printBudget = async (id: string, autoPrint = false) => {
    try {
      const res = await fetch(`${API_BASE}/budgets/${id}`);
      if (!res.ok) throw new Error('No se pudo cargar presupuesto para imprimir');
      const b = await res.json();
      const items = Array.isArray(b.items) ? b.items : [];
      const linesHtml = items.map((item: any) => {
        const cantidad = Number(item.cantidad || 0);
        const precio = Number((item.precioUnitarioFinal ?? item.precioUnitarioBase) || 0);
        const importe = (cantidad * precio).toFixed(2);
        return `<tr><td>${String(item.nombreMaterial || '')}</td><td>${String(item.unidad || '')}</td><td style="text-align:right">${cantidad}</td><td style="text-align:right">${precio.toFixed(2)}</td><td style="text-align:right">${importe}</td></tr>`;
      }).join('');

      const title = `Presupuesto ${b.codigo || b.id} - ${b.nombre || ''}`;
      const now = new Date().toLocaleString();
      const subtotal = Number(b.subtotal || 0).toFixed(2);
      const descuento = Number(b.descuentoTotal || 0).toFixed(2);
      const iva = Number(b.ivaMonto || 0).toFixed(2);
      const total = Number(b.total || 0).toFixed(2);
      const aplicaIvaTxt = b.aplicaIva ? `${b.ivaPct || 0}%` : 'No';

      const html = `<!doctype html>
        <html>
          <head>
            <meta charset="utf-8" />
            <base href="${window.location.origin}/">
            <title>${title}</title>
            <style>
              @page { size: Letter; margin: 0.5in; }
              body { margin: 0; font-family: Arial, Helvetica, sans-serif; }
              .page { width: 8.5in; min-height: 11in; box-sizing: border-box; position: relative; }
              .header { width: 100%; text-align: center; }
              .header img { width: 100%; max-height: 1.4in; object-fit: contain; }
              .footer { width: 100%; position: absolute; bottom: 0; left: 0; text-align: center; }
              .footer img { width: 100%; max-height: 1.2in; object-fit: contain; }
              .content { padding: 1.2in 0.6in 1.6in 0.6in; }
              table{ width:100%; border-collapse: collapse; margin-top: 0.3in; }
              th, td{ border: none; padding: 6px; font-size: 12px }
              th{ background:#f4f4f4 }
              .right{text-align:right}
              .print-btn { position: fixed; top: 12px; right: 12px; z-index: 9999; }
            </style>
          </head>
          <body>
            <div class="page">
              <div class="header"><img src="/print-header.png" alt="Encabezado" onerror="this.style.display='none'"/></div>
              <div class="content">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <div><strong>${title}</strong></div>
                  <div style="font-size:12px">Fecha: ${now}</div>
                </div>
                <table>
                  <thead><tr><th>Material</th><th>Unidad</th><th>Cantidad</th><th>Precio Unit.</th><th>Importe</th></tr></thead>
                  <tbody>
                    ${linesHtml}
                  </tbody>
                  <tfoot>
                    <tr><td colspan="4" class="right">Subtotal</td><td class="right">${subtotal}</td></tr>
                    <tr><td colspan="4" class="right">Descuento</td><td class="right">${descuento}</td></tr>
                    <tr><td colspan="4" class="right">IVA (${aplicaIvaTxt})</td><td class="right">${iva}</td></tr>
                    <tr><td colspan="4" class="right"><strong>Total</strong></td><td class="right"><strong>${total}</strong></td></tr>
                  </tfoot>
                </table>
              </div>
              <div class="footer"><img src="/print-footer.png" alt="Pie de página" onerror="this.style.display='none'"/></div>
            </div>
            <button class="print-btn" onclick="window.print()">Imprimir</button>
          </body>
        </html>
      `;

      const w = window.open('', '_blank');
      if (!w) return alert('No se pudo abrir ventana de impresión (bloqueador?)');
      w.document.write(html);
      w.document.close();
      w.focus();
      if (autoPrint) setTimeout(() => { w.print(); }, 500);
    } catch (e: any) {
      alert(String(e?.message || e));
    }
  };

  const downloadExport = async (format: 'csv' | 'xlsx') => {
    try {
      await ensureDbForCriticalAction();
      setExporting(format);
      const res = await fetch(`${API_BASE}/export/materials?format=${format}`);
      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(String(errPayload?.error || `HTTP ${res.status}`));
      }

      const blob = await res.blob();
      const contentDisposition = res.headers.get('content-disposition') || '';
      const match = contentDisposition.match(/filename=\"?([^\";]+)\"?/i);
      const fileName = match?.[1] || `insumos-categorias.${format}`;

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(`No se pudo exportar ${format.toUpperCase()}: ${String(err?.message || err)}`);
    } finally {
      setExporting(null);
    }
  };

  const downloadBudgetExport = async (format: 'csv' | 'xlsx') => {
    if (!currentBudgetId) return alert('Guarda o abre un presupuesto antes de exportar');
    try {
      await ensureDbForCriticalAction();
      setExportingBudget(format);
      const res = await fetch(`${API_BASE}/export/budget/${currentBudgetId}?format=${format}`);
      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(String(errPayload?.error || `HTTP ${res.status}`));
      }
      const blob = await res.blob();
      const contentDisposition = res.headers.get('content-disposition') || '';
      const match = contentDisposition.match(/filename=\"?([^\";]+)\"?/i);
      const fileName = match?.[1] || `presupuesto-${currentBudgetId}.${format}`;

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      // Fallback: si falla la exportación en servidor, generar CSV en cliente
      try {
        if (format === 'csv') {
          const csv = generateBudgetCsv(lines);
          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
          const fileName = `presupuesto-${currentBudgetId || 'sin_id'}.csv`;
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.URL.revokeObjectURL(url);
        } else {
          const csv = generateBudgetCsv(lines);
          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
          const fileName = `presupuesto-${currentBudgetId || 'sin_id'}.csv`;
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.URL.revokeObjectURL(url);
          alert('La exportación en XLSX falló; se descargó un CSV como fallback.');
        }
      } catch (e2) {
        alert(`No se pudo exportar presupuesto: ${String(err?.message || err)}`);
      }
    } finally {
      setExportingBudget(null);
    }
  };

  // Fallback: generar CSV en cliente si la exportación del servidor falla
  const csvEscape = (value: any) => {
    if (value === null || value === undefined) return "";
    const s = String(value);
    if (s.includes('"')) return `"${s.replace(/"/g, '""')}"`;
    if (s.includes(',') || s.includes('\n')) return `"${s}"`;
    return s;
  };

  const generateBudgetCsv = (linesToExport: QuoteLine[]) => {
    const headers = [
      '#',
      'tipoItem',
      'nombreMaterial',
      'unidad',
      'cantidad',
      'precioUnitarioBase',
      'descuentoPct',
      'precioUnitarioFinal',
      'importe',
    ];
    const rows: string[] = [headers.join(',')];
    linesToExport.forEach((l, idx) => {
      const importe = Number((l.cantidad * l.precioUnitarioFinal).toFixed(2));
      const seq = (l as any).orden && Number.isFinite(Number((l as any).orden)) && Number((l as any).orden) > 0 ? String((l as any).orden) : String(idx + 1);
      const row = [
        seq,
        csvEscape(l.tipoItem || 'MATERIAL'),
        csvEscape(l.nombre),
        csvEscape(l.unidad || ''),
        String(l.cantidad),
        String(l.precioUnitarioBase),
        String(l.descuentoPct),
        String(l.precioUnitarioFinal),
        String(importe),
      ];
      rows.push(row.join(','));
    });
    // Summary rows: place label in 'Nombre' column (index 2) and value in 'Importe' (index 8)
    const emptyCols = (label: string, value: string) => {
      const cols = Array(headers.length).fill('');
      cols[2] = csvEscape(label);
      cols[8] = csvEscape(value);
      return cols.join(',');
    };
    rows.push('');
    rows.push(emptyCols('Subtotal', subtotal.toFixed(2)));
    rows.push(emptyCols('IVA', ivaAmount.toFixed(2)));
    rows.push(emptyCols('Total', total.toFixed(2)));
    return rows.join('\n');
  };

  if (viewMode === 'list') {
    return (
      <div className="p-3 text-zinc-100">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-black font-heading italic uppercase">
            Presupuestos <span className="text-dalca-red">Actuales</span>
          </h3>
          <button
            onClick={resetBudgetEditor}
            className="rounded bg-dalca-red px-4 py-2 text-[11px] font-black uppercase tracking-widest text-white hover:bg-red-600"
          >
            Nuevo presupuesto
          </button>
        </div>

        <div className="overflow-x-auto rounded border border-white/10 bg-black/50">
          <table className="min-w-full text-sm">
            <thead className="bg-black/80 text-zinc-300">
              <tr className="text-left">
                <th className="px-3 py-2 font-black uppercase tracking-widest">Codigo</th>
                <th className="px-3 py-2 font-black uppercase tracking-widest">Nombre</th>
                <th className="px-3 py-2 font-black uppercase tracking-widest">Proyecto</th>
                <th className="px-3 py-2 text-right font-black uppercase tracking-widest">Items</th>
                <th className="px-3 py-2 text-right font-black uppercase tracking-widest">Total</th>
                <th className="px-3 py-2 text-right font-black uppercase tracking-widest">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {budgets.map((b) => (
                <tr key={b.id} className="border-t border-white/5 hover:bg-white/5">
                  <td className="px-3 py-2 text-xs text-zinc-400">{b.codigo}</td>
                  <td className="px-3 py-2 font-semibold">{b.nombre}</td>
                  <td className="px-3 py-2 text-zinc-400">{b.proyectoNombre || 'Sin proyecto'}</td>
                  <td className="px-3 py-2 text-right">{Number(b.itemsCount || 0)}</td>
                  <td className="px-3 py-2 text-right font-bold">{Number(b.total || 0).toFixed(2)}</td>
                  <td className="px-3 py-2 text-right">
                    <div className="inline-flex gap-2 items-center justify-end">
                      <button
                        title="Editar"
                        onClick={() => openBudget(b.id)}
                        className="p-1 rounded border border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/15"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button
                        title="Imprimir"
                        onClick={() => printBudget(b.id)}
                        className="p-1 rounded border border-sky-500/30 text-sky-200 hover:bg-sky-500/10"
                      >
                        <Printer size={16} />
                      </button>
                      <button
                        title="Eliminar"
                        onClick={() => deleteBudget(b.id)}
                        className="p-1 rounded border border-red-500/40 text-red-300 hover:bg-red-500/10"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loadingBudgets && budgets.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-sm uppercase tracking-widest text-zinc-500">
                    No hay presupuestos creados
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 text-zinc-100">
      <button
        onClick={() => setViewMode('list')}
        title="Cerrar presupuesto"
        className="fixed top-4 right-4 z-50 rounded bg-black/70 border border-white/10 px-3 py-2 text-[11px] font-black uppercase tracking-widest text-zinc-100 hover:bg-black/80"
      >
        Cerrar
      </button>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-xl font-black font-heading italic uppercase">
          {currentBudgetId ? 'Editar' : 'Nuevo'} <span className="text-dalca-red">Presupuesto</span>
        </h3>
        <div className="flex gap-2">
          <button
            onClick={() => setViewMode('list')}
            className="rounded border border-white/20 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-zinc-300 hover:bg-white/10"
          >
            Volver al listado
          </button>
          <button
            onClick={saveBudget}
            disabled={savingBudget}
            className="rounded bg-dalca-red px-4 py-2 text-[11px] font-black uppercase tracking-widest text-white hover:bg-red-600 disabled:opacity-60"
          >
            {savingBudget ? 'Guardando...' : 'Guardar presupuesto'}
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div>
          <label className="mb-1 block text-[11px] font-black uppercase tracking-widest text-zinc-300">Nombre presupuesto</label>
          <input
            value={budgetName}
            onChange={(e) => setBudgetName(e.target.value)}
            className={`${fieldClass} h-10 w-full`}
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-black uppercase tracking-widest text-zinc-300">Proyecto asociado (opcional)</label>
          <select
            value={budgetProjectId}
            onChange={(e) => setBudgetProjectId(e.target.value)}
            className={`${fieldClass} h-10 w-full`}
            style={{ colorScheme: 'dark' }}
          >
            <option value="">Sin proyecto</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id} className="bg-black text-zinc-100">{p.nombre}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-black uppercase tracking-widest text-zinc-300">Observaciones</label>
          <input
            value={budgetNotes}
            onChange={(e) => setBudgetNotes(e.target.value)}
            className={`${fieldClass} h-10 w-full`}
            placeholder="Condiciones, alcance, notas..."
          />
        </div>
      </div>

      <div className="mt-8 mb-4 rounded border border-dalca-red/25 bg-dalca-red/10 p-4">
        <div className="mt-4 border-t border-white/10 pt-4">
          <label className="mb-1 block text-[11px] font-black uppercase tracking-widest text-zinc-300">
            Partida global (monto único)
          </label>
          <div className="flex flex-col gap-2 md:flex-row">
            <input
              type="text"
              value={globalLineDescription}
              onChange={(e) => setGlobalLineDescription(e.target.value)}
              placeholder="Ej: Suministro e instalación de pintura impermeabilizante AQUAZERO 8 AÑOS..."
              className={`${fieldClass} h-10 flex-1`}
            />
            <input
              type="number"
              min={0}
              step="0.01"
              value={globalLineAmount}
              onChange={(e) => setGlobalLineAmount(Number(e.target.value) || 0)}
              className={`${fieldClass} h-10 w-full md:w-44 text-right`}
              placeholder="Monto"
            />
            <button
              onClick={addGlobalLine}
              className="h-10 rounded border border-amber-500/40 bg-amber-500/15 px-4 text-[11px] font-black uppercase tracking-widest text-amber-200 hover:bg-amber-500/25"
            >
              Agregar línea global
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded border border-white/10 bg-black/50">
        <table className="min-w-full text-sm">
          <thead className="bg-black/80 text-zinc-300">
              <tr className="text-left">
                <th className="px-3 py-2 font-black uppercase tracking-widest" style={{ width: 40 }}>#</th>
                <th className="px-3 py-2 font-black uppercase tracking-widest" style={{ width: '50%' }}>Nombre</th>
                <th className="px-3 py-2 font-black uppercase tracking-widest" style={{ width: 110 }}>Tipo</th>
                <th className="px-3 py-2 font-black uppercase tracking-widest" style={{ width: 120 }}>Unidad</th>
                <th className="px-3 py-2 text-right font-black uppercase tracking-widest" style={{ width: 110 }}>Cantidad</th>
                <th className="px-3 py-2 text-right font-black uppercase tracking-widest">Precio base</th>
                <th className="px-3 py-2 text-right font-black uppercase tracking-widest">Desc %</th>
                <th className="px-3 py-2 text-right font-black uppercase tracking-widest">Precio final</th>
                <th className="px-3 py-2 text-right font-black uppercase tracking-widest">Importe</th>
                <th className="px-3 py-2"></th>
              </tr>
          </thead>
          <tbody>
            {lines.map((l, idx) => (
              <tr key={l.id} className="border-t border-white/5 hover:bg-white/5">
                <td className="px-3 py-2 text-zinc-400" style={{ width: 40 }}>{idx + 1}</td>
                <td className="px-3 py-2" style={{ width: '50%' }}>{l.nombre}</td>
                <td className="px-3 py-2 text-zinc-300" style={{ width: 110 }}>
                  {l.tipoItem === 'PARTIDA_GLOBAL' ? (
                    <input
                      value={l.tipoItem}
                      onChange={(e) => updateLine(l.id, { tipoItem: e.target.value as QuoteLine['tipoItem'] })}
                      className={`${fieldClass} w-full`}
                    />
                  ) : (
                    'MATERIAL'
                  )}
                </td>
                <td className="px-3 py-2 text-zinc-400" style={{ width: 120 }}>
                  {l.tipoItem === 'PARTIDA_GLOBAL' ? (
                    <input
                      value={l.unidad}
                      onChange={(e) => updateLine(l.id, { unidad: e.target.value })}
                      className={`${fieldClass} w-full`}
                    />
                  ) : (
                    l.unidad
                  )}
                </td>
                <td className="px-3 py-2 text-right" style={{ width: 110 }}>
                  <input
                    type="number"
                    value={l.cantidad}
                    min={0}
                    onChange={(e) => updateLine(l.id, { cantidad: Number(e.target.value) || 0 })}
                    className={`${fieldClass} w-16 text-right`}
                  />
                </td>
                <td className="px-3 py-2 text-right">
                  <input
                    type="number"
                    value={l.precioUnitarioBase}
                    min={0}
                    step="0.01"
                    onChange={(e) => updateLine(l.id, { precioUnitarioBase: Number(e.target.value) || 0 })}
                    className={`${fieldClass} w-24 text-right`}
                  />
                </td>
                <td className="px-3 py-2 text-right">
                  <input
                    type="number"
                    value={l.descuentoPct}
                    min={0}
                    max={100}
                    step="0.1"
                    onChange={(e) => updateLine(l.id, { descuentoPct: Number(e.target.value) || 0 })}
                    className={`${fieldClass} w-20 text-right`}
                  />
                </td>
                <td className="px-3 py-2 text-right font-bold text-emerald-300">{l.precioUnitarioFinal.toFixed(2)}</td>
                <td className="px-3 py-2 text-right font-bold">{(l.cantidad * l.precioUnitarioFinal).toFixed(2)}</td>
                <td className="px-3 py-2 text-right">
                  <button
                    onClick={() => removeLine(l.id)}
                    className="rounded border border-red-500/40 px-2 py-1 text-[10px] font-black uppercase tracking-widest text-red-300 hover:bg-red-500/15"
                  >
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
            <tr className="border-t-2 border-dalca-red/30 bg-dalca-red/5">
              <td className="px-3 py-3 text-zinc-400">{lines.length + 1}</td>
              <td className="px-3 py-3">
                <div>
                  <input
                    type="text"
                    value={nextNameSearch}
                    onChange={(e) => { setNextNameSearch(e.target.value); setSelectedMaterialId(null); setSuggestionIndex(-1); }}
                    placeholder="Filtro por nombre (dejar vacío para ver lista completa)"
                    className={`${fieldClass} h-10 w-full`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (!selectedMaterialId && allNextMatches.length > 0) {
                          setSelectedMaterialId(allNextMatches[0].id);
                          setNextNameSearch(allNextMatches[0].nombre);
                        }
                      } else if (e.key === 'Escape') {
                        setNextNameSearch('');
                        setSelectedMaterialId(null);
                        setSuggestionIndex(-1);
                      }
                    }}
                  />
                </div>
              </td>
              <td className="px-3 py-3 align-top">
                <select
                  value={selectedMaterialId || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedMaterialId(val || null);
                    const mat = materials.find((m) => m.id === val);
                    if (mat) setNextNameSearch(mat.nombre);
                  }}
                  className={`${fieldClass} h-10 w-full`}
                  disabled={loading}
                >
                  <option value="">Selecciona un insumo...</option>
                  {allNextMatches.map((m) => (
                    <option key={m.id} value={m.id}>{m.nombre} — {m.marca} — {m.categoria}</option>
                  ))}
                </select>
              </td>
              <td className="px-3 py-3 text-right font-bold text-zinc-400">
                {selectedMaterialId ? 'Seleccionado' : allNextMatches.length > 0 ? 'Resultados' : 'Vacío'}
              </td>
              <td className="px-3 py-3 text-right">
                <button
                  onClick={addSelected}
                  className="h-10 rounded bg-dalca-red px-4 text-[11px] font-black uppercase tracking-widest text-white hover:bg-red-600 disabled:opacity-50"
                  disabled={loading || (!selectedMaterialId && allNextMatches.length === 0)}
                >
                  {loading ? 'Cargando...' : 'Agregar'}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded border border-white/10 bg-black/50 p-4">
          <label className="inline-flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={applyIva} onChange={(e) => setApplyIva(e.target.checked)} />
            Aplicar IVA
          </label>
          {applyIva && (
            <div className="mt-2 inline-flex items-center gap-2 text-sm">
              <span>%</span>
              <input
                type="number"
                value={ivaPct}
                onChange={(e) => setIvaPct(Number(e.target.value) || 0)}
                className={`${fieldClass} w-20 text-right`}
              />
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={() => downloadExport('xlsx')}
              disabled={exporting !== null}
              className="rounded border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              {exporting === 'xlsx' ? 'Exportando XLSX...' : 'Exportar XLSX'}
            </button>
            <button
              onClick={() => downloadExport('csv')}
              disabled={exporting !== null}
              className="rounded border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-sky-200 hover:bg-sky-500/25 disabled:opacity-50"
            >
              {exporting === 'csv' ? 'Exportando CSV...' : 'Exportar CSV'}
            </button>
          </div>
        </div>

        <div className="rounded border border-dalca-red/30 bg-black/60 p-4 text-right">
          <div className="text-zinc-300">Subtotal: <strong className="text-white">{subtotal.toFixed(2)}</strong></div>
          <div className="text-zinc-300">Descuento: <strong className="text-amber-300">-{descuentoTotal.toFixed(2)}</strong></div>
          <div className="text-zinc-300">IVA: <strong className="text-white">{ivaAmount.toFixed(2)}</strong></div>
          <div className="mt-1 text-xl font-black">Total: <span className="text-dalca-red">{total.toFixed(2)}</span></div>
          <div className="mt-3">
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => downloadBudgetExport('xlsx')}
                disabled={exportingBudget !== null || savingBudget}
                className="rounded border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
              >
                {exportingBudget === 'xlsx' ? 'Exportando XLSX...' : 'Exportar presupuesto XLSX'}
              </button>
              <button
                onClick={() => downloadBudgetExport('csv')}
                disabled={exportingBudget !== null || savingBudget}
                className="rounded border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-sky-200 hover:bg-sky-500/25 disabled:opacity-50"
              >
                {exportingBudget === 'csv' ? 'Exportando CSV...' : 'Exportar presupuesto CSV'}
              </button>
              <button
                onClick={openPrint}
                className="rounded bg-dalca-red px-4 py-2 text-[11px] font-black uppercase tracking-widest text-white hover:bg-red-600"
              >
                Imprimir / Generar presupuesto
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
