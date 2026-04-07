import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import {
    LayoutDashboard,
    Building2,
    Target,
    Package,
    Hammer,
    CheckCircle2,
    Truck,
    Users,
    Plus,
    X,
    Edit3,
    Trash2,
    Search,
    Filter,
    ChevronDown,
    ChevronRight,
    MoreVertical,
    AlertCircle,
    Activity,
    Calculator,
    Maximize2,
    Copy,
    ArrowLeft,
    Construction,
    Calendar,
    DollarSign,
    ArrowRight,
    Box,
    FileText,
    TrendingUp,
    Terminal,
    History,
    GripHorizontal
} from 'lucide-react';

import QuoteModule from './components/QuoteModule';
import TitleLastRed from './components/TitleLastRed';

const API_URL = 'http://127.0.0.1:3002/api';
const API_URL_FALLBACK = API_URL.includes('127.0.0.1')
    ? API_URL.replace('127.0.0.1', 'localhost')
    : API_URL;

function App() {
    // Estado principal
    const [activeTab, setActiveTab] = useState('expert');

    // Log de Eventos
    const [logs, setLogs] = useState<{ id: string, msg: string, time: string, type: 'info' | 'success' | 'error' | 'warning' }[]>([]);
    const logEndRef = useRef<HTMLDivElement>(null);

    // Log de eventos
    const addLog = (msg: string, type: 'info' | 'success' | 'error' | 'warning' = 'info') => {
        console.log('Event Log:', msg, type);
        setLogs(prev => [...prev, {
            id: Date.now().toString(),
            msg,
            time: new Date().toLocaleTimeString(),
            type
        }]);
    };

    // Agregar un manejador de errores global
    React.useEffect(() => {
        const handleError = (event: ErrorEvent) => {
            console.error('Error global capturado:', event.error);
            addLog(`Error JavaScript: ${event.error.message}`, 'error');
        };

        window.addEventListener('error', handleError);
        return () => window.removeEventListener('error', handleError);
    }, []);
    const [projects, setProjects] = useState<any[]>([]);
    const [materials, setMaterials] = useState<any[]>([]);
    const [materialTechCatalog, setMaterialTechCatalog] = useState<any[]>([]);
    const [equipment, setEquipment] = useState<any[]>([]);
    const [templates, setTemplates] = useState<any[]>([]);
    const [personal, setPersonal] = useState<any[]>([]);
    const [distribuidores, setDistribuidores] = useState<any[]>([]);
    const [especialidades, setEspecialidades] = useState<any[]>([]);
    const [categories, setCategories] = useState<string[]>(['IMPERMEABILIZANTE', 'ADITIVO', 'SELLADOR', 'EPÓXICO']);
    const [materialCategoriesMaster, setMaterialCategoriesMaster] = useState<any[]>([]);
    const [materialFamiliesMaster, setMaterialFamiliesMaster] = useState<any[]>([]);
    const [materialSubfamiliesMaster, setMaterialSubfamiliesMaster] = useState<any[]>([]);
    const [materialRolesMaster, setMaterialRolesMaster] = useState<any[]>([]);
    const [taxonomyDraft, setTaxonomyDraft] = useState({
        categoryName: '',
        categoryDescription: '',
        familyName: '',
        familyCategoryId: '',
        familyDescription: '',
        subfamilyName: '',
        subfamilyFamilyId: '',
        subfamilyDescription: '',
        roleCode: '',
        roleDescription: '',
    });
    const [materialBrands, setMaterialBrands] = useState<string[]>([]);
    const [templateToolCategoryFilter, setTemplateToolCategoryFilter] = useState<string>('ALL');

    const pointerDragMaterialRef = useRef<{ materialId: string; subgroupKey: string; subgroupItems: any[] } | null>(null);
    const pointerOverMaterialRef = useRef<{ materialId: string; subgroupKey: string } | null>(null);
    const materialSubgroupItemsRef = useRef<Record<string, any[]>>({});
    const materialReorderInFlightRef = useRef<boolean>(false);
    const materialReorderPendingRef = useRef<any[] | null>(null);
    const previousUserSelectRef = useRef<string>('');
    const [pointerDraggingMaterialId, setPointerDraggingMaterialId] = useState<string | null>(null);
    const [pointerOverMaterialId, setPointerOverMaterialId] = useState<string | null>(null);
    const [templateSupplyCategoryFilter, setTemplateSupplyCategoryFilter] = useState<string>('ALL');
    const [templateToolBatchSelection, setTemplateToolBatchSelection] = useState<string[]>([]);
    const [showTemplateSupplySelector, setShowTemplateSupplySelector] = useState(false);
    const [templateSupplyDraftId, setTemplateSupplyDraftId] = useState<string>('');
    const [templateSupplyAddTarget, setTemplateSupplyAddTarget] = useState<'BASE' | 'DEPENDIENTE'>('BASE');
    const [templateSupplyReviewFilter, setTemplateSupplyReviewFilter] = useState<'ALL' | 'MANUAL' | 'SUGERIDO'>('ALL');
    const [templateSupplyManualMaterialIds, setTemplateSupplyManualMaterialIds] = useState<string[]>([]);
    const [showTemplateToolSelector, setShowTemplateToolSelector] = useState(false);
    const [templateToolDraftId, setTemplateToolDraftId] = useState<string>('');
    const [showTemplatePersonalSelector, setShowTemplatePersonalSelector] = useState(false);
    const [templatePersonalDraftId, setTemplatePersonalDraftId] = useState<string>('');
    const [loading, setLoading] = useState(true);
    const [slashMenu, setSlashMenu] = useState<{ active: boolean, x: number, y: number }>({ active: false, x: 0, y: 0 });

    // Estados para ocultar/mostrar paneles
    const [showSidebar, setShowSidebar] = useState(true);
    const [showEventLog, setShowEventLog] = useState(true);

    // Modales
    const [showProjectModal, setShowProjectModal] = useState(false);
    const [showSpaceModal, setShowSpaceModal] = useState(false);
    const [showTaskModal, setShowTaskModal] = useState(false);
    const [showActivityModal, setShowActivityModal] = useState(false);
    const [showStaffModal, setShowStaffModal] = useState(false);
    const [showEquipmentModal, setShowEquipmentModal] = useState(false);
    const [showMaterialModal, setShowMaterialModal] = useState(false);
    const [showDistributorModal, setShowDistributorModal] = useState(false);
    const [showSuministroModal, setShowSuministroModal] = useState<any>(null); // materialId to add price
    const [templateModalMode, setTemplateModalMode] = useState<'create' | 'view' | 'edit'>('create');
    const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);

    // Selection state
    const [selectedProject, setSelectedProject] = useState<any>(null);
    const [selectedSpace, setSelectedSpace] = useState<any>(null); // Nueva unidad de obra seleccionada
    const [selectedSpaceForManagement, setSelectedSpaceForManagement] = useState<any>(null); // Unidad para gestión específica
    const [selectedTask, setSelectedTask] = useState<any>(null); // Tarea seleccionada para edición
    const [projectAnalysis, setProjectAnalysis] = useState<any>(null);
    const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null);

    // Context Menu state
    const [contextMenu, setContextMenu] = useState<{ active: boolean, x: number, y: number, module: string }>({ active: false, x: 0, y: 0, module: '' });

    // Forms
    const [newProject, setNewProject] = useState({
        nombre: '',
        cliente: '',
        ubicacion: '',
        telefonoCliente: '',
        cargoCliente: '',
        encargadoDalca: '',
        horarioSemanalDiurno: false,
        horarioSemanalNocturno: false,
        horarioFindeDiurno: false,
        horarioFindeNocturno: false,
        diasSeleccionados: [false, false, false, false, false, false, false, false] // LUN a DOM (7 elementos)
    });
    const [similarProjects, setSimilarProjects] = useState<any[]>([]);
    const [newSpace, setNewSpace] = useState({ nombre: '', area: '', perimetro: '', ancho: '', largo: '', perimetroModificado: false, subGeometrias: [{ nombre: '', ancho: '', largo: '' }] });
    const [spaceSegments, setSpaceSegments] = useState<Record<string, any[]>>({});
    const [newTask, setNewTask] = useState({ nombre: '', duracionDias: '1', templateId: '' });
    const [newActivity, setNewActivity] = useState({ nombre: '', descripcion: '', categoria: '' });
    const [equiposTrabajo, setEquiposTrabajo] = useState<string[]>(['GESTION', 'SUPERVISION', 'OPERATIVO']);
    const [nivelesTecnicos, setNivelesTecnicos] = useState<string[]>(['MASTER', 'JOURNEYMAN', 'APPRENTICE']);
    const [newStaff, setNewStaff] = useState({
        nombre: '',
        carnet: '',
        equipo: 'OPERATIVO',
        nivel: 'JOURNEYMAN',
        especialidadId: '',
        certificacion: '',
        puntuacion: '5',
        costoDia: '0'
    });
    const [newMaterial, setNewMaterial] = useState({
        nombre: '', marca: '', categoria: '', unidadComercial: '',
        familiaTecnica: '', subfamiliaTecnica: '', rolRecetaSugerido: '', tiposDependenciaPermitidos: '', dependeDeMaterialBaseId: '',
        materialTecnicoId: '', prioridadProveedor: '99', precioReferencial: '0',
        contenidoNeto: '0', unidadMedida: 'KG', pesoBruto: '0',
        tipoRendimiento: 'M2_UNIDAD',
        rendimientoTeorico: '0', desperdicioSugerido: '0.05'
    });
    const [newEquipment, setNewEquipment] = useState({
        codigo: '',
        nombre: '',
        categoria: '',
        tarifaDiaria: '0',
        tipoPertenencia: 'ALQUILADO',
        descripcion: ''
    });
    const [editingEquipment, setEditingEquipment] = useState<any>(null);
    const [equipmentSearch, setEquipmentSearch] = useState('');
    const [newDistributor, setNewDistributor] = useState({
        nombre: '', origen: 'NACIONAL', contactoNombre: '',
        telefono: '', email: '', ubicacionBase: ''
    });
    const [editingDistributor, setEditingDistributor] = useState<any>(null);
    const [expandedMaterialFamilies, setExpandedMaterialFamilies] = useState<Set<string>>(new Set());
    const [expandedEquipmentCategories, setExpandedEquipmentCategories] = useState<Set<string>>(new Set());
    const [newSuministro, setNewSuministro] = useState({ distribuidorId: '', precioUnitario: '0' });
    const [editingMaterial, setEditingMaterial] = useState<any>(null);
    const [editingMaterialDependencies, setEditingMaterialDependencies] = useState<any[]>([]);
    const [editingMaterialCompatibility, setEditingMaterialCompatibility] = useState<any[]>([]);

    // Modulo experto (D2-D6) visible en UI
    const [expertRecommendationInput, setExpertRecommendationInput] = useState({
        trafico: 'VEHICULAR',
        exposicionUV: 'ALTA',
        exposicionAgua: 'ALTA',
        exposicionQuimica: 'MEDIA',
        topN: 3,
    });
    const [expertVariablesInput, setExpertVariablesInput] = useState({
        area: 120,
        espesor: 0.03,
        dosificacion: '1:3',
        aditivoPct: 0.008,
    });
    const [expertValidationInput, setExpertValidationInput] = useState({
        area: 85,
        espesorMm: 1.5,
        humedadPct: 9.2,
        pendientePct: 0.5,
        temperaturaC: 42,
        trafico: 'VEHICULAR',
        exposicionUV: 'ALTA',
        exposicionAgua: 'ALTA',
        exposicionQuimica: 'MEDIA',
    });
    const [expertCommercialInput, setExpertCommercialInput] = useState(`[
  { "materialTecnicoId": "mt-primer-epoxico", "cantidad": 2, "unidad": "L" },
  { "materialTecnicoId": "mt-plastificante-cementicio", "cantidad": 4, "unidad": "kg" }
]`);
    const [expertApplyTaskId, setExpertApplyTaskId] = useState('');

    const [expertRecommendationResult, setExpertRecommendationResult] = useState<any>(null);
    const [expertVariablesResult, setExpertVariablesResult] = useState<any>(null);
    const [expertValidationResult, setExpertValidationResult] = useState<any>(null);
    const [expertCommercialResult, setExpertCommercialResult] = useState<any>(null);
    const [expertApplyResult, setExpertApplyResult] = useState<any>(null);
    const [expertTaskResources, setExpertTaskResources] = useState<any[]>([]);
    const [expertTaskTraces, setExpertTaskTraces] = useState<any[]>([]);
    const [expertMigrationStatus, setExpertMigrationStatus] = useState<any>(null);
    const [dbHealth, setDbHealth] = useState<{ state: 'checking' | 'online' | 'offline'; latencyMs: number | null; checkedAt: string | null; detail: string | null }>({
        state: 'checking',
        latencyMs: null,
        checkedAt: null,
        detail: null,
    });
    const dbHealthPrevStateRef = useRef<'checking' | 'online' | 'offline' | null>(null);
    const [expertProjectId, setExpertProjectId] = useState('');
    const [expertProjectDiagnostics, setExpertProjectDiagnostics] = useState<any[]>([]);

    const tabLabels: Record<string, string> = {
        dashboard: 'Tablero Ejecutivo',
        projects: 'Proyectos',
        activities: 'Constructor de Sistemas',
        materials: 'Insumos',
        categorization: 'Categorización',
        equipment: 'Herramientas/Equipos',
        personal: 'Talento Humano',
        distributors: 'Distribuidores',
        expert: 'Diagnóstico Experto',
        templates: 'Servicios',
        presupuesto: 'Presupuesto'
    };

    const dependenciaCalculoOptions = [
        { value: 'POR_RESULTADO_BASE', label: 'Por resultado base' },
        { value: 'RELACION_INSUMO', label: 'Relacion insumo-insumo' },
        { value: 'RENDIMIENTO_AREA', label: 'Rendimiento por area' },
        { value: 'RELACION_ESTEQUIOMETRICA', label: 'Relacion estequiometrica' },
        { value: 'RENDIMIENTO_UNIDAD', label: 'Rendimiento por unidad' },
        { value: 'MANUAL', label: 'Manual' },
    ] as const;

    const normalizeTipoDependenciaCalculo = (value: any): string => {
        const allowed = dependenciaCalculoOptions.map((option) => option.value);
        const normalized = String(value || '').trim().toUpperCase();
        return allowed.includes(normalized as any) ? normalized : 'POR_RESULTADO_BASE';
    };

    const normalizeUpperLabel = (value: any): string => String(value || '').trim().toUpperCase();

    const allowedDependencyTypeValues: Set<string> = new Set(
        dependenciaCalculoOptions.map((option) => option.value)
    );

    const parseAllowedDependencyTypes = (rawValue: any): string[] => {
        const unique = new Set<string>();
        String(rawValue || '')
            .split(',')
            .map((token) => normalizeUpperLabel(token))
            .filter((token) => !!token && allowedDependencyTypeValues.has(token))
            .forEach((token) => unique.add(token));
        return Array.from(unique);
    };

    const serializeAllowedDependencyTypes = (rawValue: any): string =>
        parseAllowedDependencyTypes(rawValue).join(',');

    const toggleAllowedDependencyType = (rawValue: any, typeValue: string): string => {
        const normalized = normalizeUpperLabel(typeValue);
        if (!allowedDependencyTypeValues.has(normalized)) {
            return serializeAllowedDependencyTypes(rawValue);
        }

        const current = parseAllowedDependencyTypes(rawValue);
        if (current.includes(normalized)) {
            return current.filter((item) => item !== normalized).join(',');
        }
        return [...current, normalized].join(',');
    };

    const normalizeMaterialRecipeRole = (material: any): string =>
        normalizeUpperLabel(material?.rolRecetaSugerido || material?.rolRecetaRef?.nombre || '');

    const materialAllowsInsumoRelation = (material: any): boolean => {
        const allowedTypes = parseAllowedDependencyTypes(material?.tiposDependenciaPermitidos);
        return allowedTypes.includes('RELACION_INSUMO') || allowedTypes.includes('RELACION_ESTEQUIOMETRICA');
    };

    const materialMatchesTemplateSupplyTarget = (material: any, target: 'BASE' | 'DEPENDIENTE'): boolean => {
        const role = normalizeMaterialRecipeRole(material);
        const allowsRelation = materialAllowsInsumoRelation(material);

        if (target === 'BASE') {
            if (role) return role === 'BASE';
            return !allowsRelation;
        }

        return allowsRelation;
    };

    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    const fetchWithRetry = async (url: string, init?: RequestInit, retries = 2, delayMs = 250) => {
        let lastErr: any = null;
        for (let attempt = 0; attempt <= retries; attempt++) {
            try {
                return await fetch(url, init);
            } catch (err: any) {
                lastErr = err;
                if (attempt < retries) {
                    await wait(delayMs * (attempt + 1));
                }
            }
        }
        throw lastErr;
    };

    const expertFetch = async (path: string, init: RequestInit) => {
        const primary = `${API_URL}${path}`;
        const fallback = `${API_URL_FALLBACK}${path}`;
        try {
            return await fetchWithRetry(primary, init);
        } catch {
            if (API_URL_FALLBACK !== API_URL) {
                return await fetchWithRetry(fallback, init);
            }
            throw new Error('No se pudo conectar con API experto.');
        }
    };

    const apiFetchJson = async (path: string, init?: RequestInit) => {
        const primary = `${API_URL}${path}`;
        const fallback = `${API_URL_FALLBACK}${path}`;

        try {
            const response = await fetchWithRetry(primary, init);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status} en ${path}`);
            }
            return await response.json();
        } catch (primaryErr: any) {
            if (API_URL_FALLBACK !== API_URL) {
                try {
                    const fallbackResponse = await fetchWithRetry(fallback, init);
                    if (!fallbackResponse.ok) {
                        throw new Error(`HTTP ${fallbackResponse.status} en fallback ${path}`);
                    }
                    return await fallbackResponse.json();
                } catch (fallbackErr: any) {
                    const pMsg = String(primaryErr?.message || primaryErr || 'Error de red en host primario');
                    const fMsg = String(fallbackErr?.message || fallbackErr || 'Error de red en host fallback');
                    throw new Error(`No se pudo conectar con API en ${path} (127.0.0.1/localhost). Detalle: ${pMsg} | ${fMsg}`);
                }
            }
            throw new Error(`No se pudo conectar con API general en ${path}`);
        }
    };

    const apiFetchWithFallback = async (path: string, init?: RequestInit) => {
        const primary = `${API_URL}${path}`;
        const fallback = `${API_URL_FALLBACK}${path}`;

        try {
            return await fetchWithRetry(primary, init);
        } catch (primaryErr: any) {
            if (API_URL_FALLBACK !== API_URL) {
                try {
                    return await fetchWithRetry(fallback, init);
                } catch (fallbackErr: any) {
                    const pMsg = String(primaryErr?.message || primaryErr || 'Error de red en host primario');
                    const fMsg = String(fallbackErr?.message || fallbackErr || 'Error de red en host fallback');
                    throw new Error(`No se pudo conectar con API en ${path} (127.0.0.1/localhost). Detalle: ${pMsg} | ${fMsg}`);
                }
            }
            throw new Error(`No se pudo conectar con API en ${path}`);
        }
    };

    const findAnyTaskId = (projectId?: string) => {
        for (const p of projects || []) {
            if (projectId && String(p?.id) !== String(projectId)) continue;
            for (const s of p?.espacios || []) {
                for (const t of s?.tareas || []) {
                    if (t?.id) return String(t.id);
                }
            }
        }
        return '';
    };

    const loadExpertProjectDiagnostics = async (projectId: string) => {
        if (!projectId) {
            setExpertProjectDiagnostics([]);
            return;
        }
        const res = await expertFetch(`/projects/${projectId}/expert/diagnostics`, { method: 'GET' });
        const data = await res.json();
        if (!res.ok) {
            addLog(`No se pudo cargar diagnosticos de proyecto: ${data?.error || 'Error desconocido'}`, 'error');
            return;
        }
        setExpertProjectDiagnostics(Array.isArray(data) ? data : []);
    };

    const filteredEquipment = useMemo(() => {
        const query = equipmentSearch.trim().toLowerCase();
        if (!query) return equipment;

        return equipment.filter((tool: any) => {
            const values = [
                tool?.codigo,
                tool?.nombre,
                tool?.categoria,
                tool?.tipoPertenencia,
                tool?.descripcion,
            ]
                .filter(Boolean)
                .map((value) => String(value).toLowerCase());

            return values.some((value) => value.includes(query));
        });
    }, [equipment, equipmentSearch]);

    const groupedEquipment = useMemo(() => {
        const grouped = new Map<string, any[]>();

        filteredEquipment.forEach((tool: any) => {
            const category = String(tool?.categoria || 'SIN_CATEGORIA').toUpperCase();
            const current = grouped.get(category) || [];
            current.push(tool);
            grouped.set(category, current);
        });

        return Array.from(grouped.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    }, [filteredEquipment]);

    const formatEquipmentCategoryLabel = (category: string) =>
        String(category || 'SIN_CATEGORIA').replace(/_/g, ' ');

    const materialCategoryOptions = useMemo(() => {
        const base = Array.isArray(categories) ? categories : [];
        const fromMaterials = (materials || [])
            .map((item: any) => String(item?.categoria || '').trim())
            .filter((value: string) => !!value);
        return Array.from(new Set([...base, ...fromMaterials]))
            .map((value) => String(value).toUpperCase())
            .sort((a, b) => a.localeCompare(b));
    }, [categories, materials]);

    const materialBrandOptions = useMemo(() => {
        const base = Array.isArray(materialBrands) ? materialBrands : [];
        const fromMaterials = (materials || [])
            .map((item: any) => String(item?.marca || '').trim())
            .filter((value: string) => !!value)
            .map((value: string) => value.replace(/\s+/g, ' ').toUpperCase());

        return Array.from(new Set([...base.map((value: string) => String(value || '').trim().replace(/\s+/g, ' ').toUpperCase()), ...fromMaterials]))
            .filter((value: string) => !!value)
            .sort((a, b) => a.localeCompare(b));
    }, [materialBrands, materials]);

    const materialFamilyOptions = useMemo(() => {
        const base = (materialFamiliesMaster || [])
            .map((item: any) => String(item?.nombre || '').trim())
            .filter((value: string) => !!value)
            .map((value: string) => value.toUpperCase());

        return Array.from(
            new Set(
                [...base, ...(materials || [])
                    .map((item: any) => String(item?.familiaTecnica || '').trim())
                    .filter((value: string) => !!value)
                    .map((value: string) => value.toUpperCase())]
            )
        ).sort((a, b) => a.localeCompare(b));
    }, [materials, materialFamiliesMaster]);

    const materialSubfamilyOptions = useMemo(() => {
        const base = (materialSubfamiliesMaster || [])
            .map((item: any) => String(item?.nombre || '').trim())
            .filter((value: string) => !!value)
            .map((value: string) => value.toUpperCase());

        return Array.from(
            new Set(
                [...base, ...(materials || [])
                    .map((item: any) => String(item?.subfamiliaTecnica || '').trim())
                    .filter((value: string) => !!value)
                    .map((value: string) => value.toUpperCase())]
            )
        ).sort((a, b) => a.localeCompare(b));
    }, [materials, materialSubfamiliesMaster]);

    const roleOptions = useMemo(() => {
        const defaults = [
            'BASE',
            'IMPRIMANTE',
            'SELLADOR_JUNTAS',
            'CAPA_BASE',
            'ESPOLVOREO',
            'CAPA_MEDIA',
            'CAPA_FINAL',
            'DEPENDIENTE',
            'MODIFICADOR',
            'REFUERZO',
            'ACABADO',
            'COMPLEMENTARIO'
        ];
        const fromMaster = (materialRolesMaster || [])
            .map((item: any) => String(item?.codigo || item?.nombre || '').trim().toUpperCase())
            .filter((value: string) => !!value);
        return Array.from(new Set([...defaults, ...fromMaster])).sort((a, b) => a.localeCompare(b));
    }, [materialRolesMaster]);

    const materialStructureGroups = useMemo(() => {
        const deriveMaterialStructure = (material: any) => {
            const categoria = normalizeUpperLabel(material?.categoria || '');
            const nombre = normalizeUpperLabel(material?.nombre || '');
            const unidad = normalizeUpperLabel(material?.unidadComercial || '');

            const familyFromDb = normalizeUpperLabel(material?.familiaTecnica || '');
            const subfamilyFromDb = normalizeUpperLabel(material?.subfamiliaTecnica || '');
            const roleFromDb = normalizeUpperLabel(material?.rolRecetaSugerido || '');

            let family = familyFromDb;
            if (!family) {
                if (categoria.includes('CEMENT') || nombre.includes('CEMENT')) family = 'CEMENTANTE';
                else if (categoria.includes('ADIT')) family = 'ADITIVO';
                else if (categoria.includes('IMPER')) family = 'IMPERMEABILIZACION';
                else if (categoria.includes('SELL')) family = 'SELLADO_PROTECCION';
                else if (categoria.includes('MALLA') || nombre.includes('MALLA') || nombre.includes('FIBRA')) family = 'REFUERZO';
                else family = categoria || 'OTROS';
            }

            let subfamily = subfamilyFromDb;
            if (!subfamily) {
                if (family === 'CEMENTANTE') subfamily = nombre.includes('BLANCO') ? 'CEMENTO_BLANCO' : 'CEMENTO_PORTLAND';
                else if (family === 'ADITIVO') {
                    if (nombre.includes('PLAST')) subfamily = 'PLASTIFICANTE';
                    else if (nombre.includes('ACELER')) subfamily = 'ACELERANTE';
                    else if (nombre.includes('RETARD')) subfamily = 'RETARDANTE';
                    else if (nombre.includes('FIBRA')) subfamily = 'FIBRA';
                    else subfamily = 'ADITIVO_GENERAL';
                } else if (family === 'IMPERMEABILIZACION') {
                    if (unidad.includes('ROLLO')) subfamily = 'MEMBRANA';
                    else if (categoria.includes('SELL')) subfamily = 'SELLADOR';
                    else subfamily = 'IMPERMEABILIZANTE_GENERAL';
                } else {
                    subfamily = categoria || 'GENERAL';
                }
            }

            let role = roleFromDb;
            if (!role) {
                if (family === 'CEMENTANTE') role = 'BASE';
                else if (family === 'ADITIVO') role = 'MODIFICADOR';
                else if (family === 'REFUERZO') role = 'REFUERZO';
                else if (family === 'IMPERMEABILIZACION' || family === 'SELLADO_PROTECCION') role = 'ACABADO';
                else role = 'COMPLEMENTARIO';
            }

            return { family, subfamily, role };
        };

        const grouped = new Map<string, Map<string, any[]>>();
        for (const material of materials || []) {
            const structure = deriveMaterialStructure(material);
            const family = structure.family || 'OTROS';
            const subfamily = structure.subfamily || 'GENERAL';

            if (!grouped.has(family)) grouped.set(family, new Map<string, any[]>());
            const subMap = grouped.get(family)!;
            if (!subMap.has(subfamily)) subMap.set(subfamily, []);
            subMap.get(subfamily)!.push({ ...material, __structure: structure });
        }

        return Array.from(grouped.entries())
            .map(([family, subMap]) => {
                const subfamilies = Array.from(subMap.entries())
                    .map(([subfamily, items]) => ({
                        subfamily,
                        total: items.length,
                        items: items.sort((a: any, b: any) => {
                            const orderA = Number(a?.ordenCatalogo ?? 0);
                            const orderB = Number(b?.ordenCatalogo ?? 0);
                            if (orderA !== orderB) return orderA - orderB;
                            return String(a?.nombre || '').localeCompare(String(b?.nombre || ''));
                        }),
                    }))
                    .sort((a, b) => a.subfamily.localeCompare(b.subfamily));

                return {
                    family,
                    total: subfamilies.reduce((acc, item) => acc + item.total, 0),
                    subfamilies,
                };
            })
            .sort((a, b) => a.family.localeCompare(b.family));
    }, [materials]);

    const materialStructureGroupsSafe = useMemo(() => {
        if (materialStructureGroups.length > 0) return materialStructureGroups;
        if (!Array.isArray(materials) || materials.length === 0) return [] as any[];

        const fallbackItems = [...materials]
            .sort((a: any, b: any) => {
                const orderA = Number(a?.ordenCatalogo ?? 0);
                const orderB = Number(b?.ordenCatalogo ?? 0);
                if (orderA !== orderB) return orderA - orderB;
                return String(a?.nombre || '').localeCompare(String(b?.nombre || ''));
            })
            .map((item: any) => ({
                ...item,
                __structure: item?.__structure || {
                    family: 'CATALOGO',
                    subfamily: 'GENERAL',
                    role: normalizeUpperLabel(item?.rolRecetaSugerido || ''),
                },
            }));

        return [{
            family: 'CATALOGO',
            total: fallbackItems.length,
            subfamilies: [{ subfamily: 'GENERAL', total: fallbackItems.length, items: fallbackItems }],
        }];
    }, [materialStructureGroups, materials]);

    const editingMaterialTecnicoId = String(editingMaterial?.materialTecnicoId || '').trim();

    const editingMaterialTechMeta = useMemo(() => {
        if (!editingMaterialTecnicoId) return null;
        return (materialTechCatalog || []).find((item: any) => String(item?.id || '') === editingMaterialTecnicoId) || null;
    }, [materialTechCatalog, editingMaterialTecnicoId]);

    const editingMaterialCommercialOptions = useMemo(() => {
        if (!editingMaterialTecnicoId) return [] as any[];

        const getBestPrice = (material: any) => {
            const rows = Array.isArray(material?.distribuidores) ? material.distribuidores : [];
            const prices = rows
                .map((row: any) => Number(row?.precioUnitario ?? row?.precioCompraUSD ?? 0))
                .filter((price: number) => Number.isFinite(price) && price > 0);
            if (prices.length > 0) return Math.min(...prices);
            const ref = Number(material?.precioReferencial ?? 0);
            return Number.isFinite(ref) && ref > 0 ? ref : 0;
        };

        return (materials || [])
            .filter((item: any) => String(item?.materialTecnicoId || '').trim() === editingMaterialTecnicoId)
            .map((item: any) => ({ ...item, __bestPrice: getBestPrice(item) }))
            .sort((a: any, b: any) => {
                const aTox = String(a?.marca || '').toUpperCase().includes('TOXEMENT') ? 1 : 0;
                const bTox = String(b?.marca || '').toUpperCase().includes('TOXEMENT') ? 1 : 0;
                if (aTox !== bTox) return bTox - aTox;
                if (Number(a.__bestPrice || 0) !== Number(b.__bestPrice || 0)) {
                    const pa = Number(a.__bestPrice || 0) || Number.MAX_SAFE_INTEGER;
                    const pb = Number(b.__bestPrice || 0) || Number.MAX_SAFE_INTEGER;
                    return pa - pb;
                }
                return String(a?.nombre || '').localeCompare(String(b?.nombre || ''));
            });
    }, [materials, editingMaterialTecnicoId]);

    useEffect(() => {
        let cancelled = false;

        const loadMaterialTechRelations = async () => {
            if (!editingMaterialTecnicoId) {
                setEditingMaterialDependencies([]);
                setEditingMaterialCompatibility([]);
                return;
            }

            const [depRes, compRes] = await Promise.allSettled([
                apiFetchJson(`/material-tech/${editingMaterialTecnicoId}/dependencies`),
                apiFetchJson(`/material-tech/${editingMaterialTecnicoId}/compatibility`),
            ]);

            if (cancelled) return;

            setEditingMaterialDependencies(
                depRes.status === 'fulfilled' && Array.isArray(depRes.value) ? depRes.value : []
            );
            setEditingMaterialCompatibility(
                compRes.status === 'fulfilled' && Array.isArray(compRes.value) ? compRes.value : []
            );
        };

        void loadMaterialTechRelations();
        return () => {
            cancelled = true;
        };
    }, [editingMaterialTecnicoId]);

    const breadcrumbSegments = ['Pantalla Principal'];
    if (activeTab && tabLabels[activeTab]) {
        breadcrumbSegments.push(tabLabels[activeTab]);
    }
    if (activeTab === 'projects') {
        if (selectedProject?.nombre) breadcrumbSegments.push(selectedProject.nombre);
        if (selectedSpaceForManagement?.nombre) breadcrumbSegments.push(selectedSpaceForManagement.nombre);
        else if (selectedSpace?.nombre) breadcrumbSegments.push(selectedSpace.nombre);
        if (selectedTask?.nombre) breadcrumbSegments.push(selectedTask.nombre);
    }
    const screenPathTitle = breadcrumbSegments
        .map((segment, index) => `${index + 1}.${segment}`)
        .join(' / ');

    // --- React Hook Form para Tareas (Asignación) ---
    const {
        register: registerTask,
        control: controlTask,
        handleSubmit: handleSubmitTask,
        watch: watchTask,
        reset: resetTask,
        setValue: setTaskValue,
    } = useForm({
        defaultValues: {
            nombre: '',
            duracionDias: '1',
            templateId: '',
            valoresDinamicosTempo: {} as Record<string, number>,
            recursosTempo: [] as { tipo: 'material' | 'equipo'; recursoId: string; cantidad: string }[],
            personalTempo: [] as { personalId: string; cantidad: string }[]
        }
    });

    const {
        fields: taskResourceFields,
        append: appendTaskResource,
        remove: removeTaskResource,
    } = useFieldArray({
        control: controlTask,
        name: 'recursosTempo'
    });

    const {
        fields: taskPersonalFields,
        append: appendTaskPersonal,
        remove: removeTaskPersonal,
    } = useFieldArray({
        control: controlTask,
        name: 'personalTempo'
    });

    // --- React Hook Form para Actividades (Plantillas) ---
    const {
        register: registerActivity,
        control: controlActivity,
        handleSubmit: handleSubmitActivity,
        watch: watchActivity,
        reset: resetActivity,
        setValue: setActivityValue,
        formState: { errors: errorsActivity }
    } = useForm({
        defaultValues: {
            nombre: '',
            descripcion: '',
            categoria: '',
            arquetipo: 'AREA',
            rendimientoM2Dia: '1.0',
            formulaVolumenBase: 'Area',
            variablesJSON: [] as { id: string, label: string }[],
            insumosDinamicos: [] as {
                materialId: string,
                formulaConsumo: string,
                tipoDependenciaCalculo: string,
                dependeDeMaterialId?: string,
                ordenCalculo?: number,
            }[],
            herramientasMinimas: [] as { equipoId: string, formulaConsumo: string }[],
            personalRequerido: [] as { equipo: string, nivel: string, cantidad: string }[]
        }
    });

    const { fields: configFields, append: appendConfig, remove: removeConfig } = useFieldArray({
        control: controlActivity,
        name: 'variablesJSON'
    });

    const {
        fields: templateSupplyFields,
        append: appendTemplateSupply,
        remove: removeTemplateSupply,
        update: updateTemplateSupply,
    } = useFieldArray({
        control: controlActivity,
        name: 'insumosDinamicos'
    });

    const {
        fields: templateToolFields,
        append: appendTemplateTool,
        remove: removeTemplateTool,
    } = useFieldArray({
        control: controlActivity,
        name: 'herramientasMinimas'
    });

    const {
        fields: templatePersonalFields,
        append: appendTemplatePersonal,
        remove: removeTemplatePersonal,
    } = useFieldArray({
        control: controlActivity,
        name: 'personalRequerido'
    });

    const arquetipoWatch = watchActivity('arquetipo');
    const watchVariablesJSON = watchActivity('variablesJSON');
    const watchFormulaBase = watchActivity('formulaVolumenBase');
    const watchTemplateSupplies = watchActivity('insumosDinamicos') as {
        materialId: string,
        formulaConsumo: string,
        tipoDependenciaCalculo?: string,
        dependeDeMaterialId?: string,
        ordenCalculo?: number,
    }[];
    const watchTemplateTools = watchActivity('herramientasMinimas') as { equipoId: string, formulaConsumo: string }[];
    const watchTemplatePersonal = watchActivity('personalRequerido') as { equipo: string, nivel: string, cantidad: string }[];

    const materialIndexById = useMemo(() => {
        const map = new Map<string, any>();
        for (const material of materials || []) {
            map.set(String(material?.id || ''), material);
        }
        return map;
    }, [materials]);

    const templateSuppliesAddedPreview = useMemo(() => {
        const rows = Array.isArray(watchTemplateSupplies) ? watchTemplateSupplies : [];

        return rows
            .map((row: any, index: number) => {
                const materialId = String(row?.materialId || '').trim();
                const material = materials.find((m: any) => m.id === materialId);
                return {
                    index,
                    materialId,
                    nombre: material?.nombre || 'Insumo sin seleccionar',
                    categoria: material?.categoria || 'SIN_CATEGORIA',
                    familiaTecnica: material?.familiaTecnica || null,
                    subfamiliaTecnica: material?.subfamiliaTecnica || null,
                    formulaConsumo: String(row?.formulaConsumo || 'ResultadoBase'),
                    tipoDependenciaCalculo: normalizeTipoDependenciaCalculo(row?.tipoDependenciaCalculo),
                    dependeDeMaterialId: String(row?.dependeDeMaterialId || '').trim(),
                    ordenCalculo: Number(row?.ordenCalculo ?? index + 1),
                };
            })
            .filter((row: any) => !!row.materialId);
    }, [watchTemplateSupplies, materials]);

    const templateSuppliesCategorySummary = useMemo(() => {
        const counter: Record<string, number> = {};
        for (const row of templateSuppliesAddedPreview) {
            const category = String(row?.categoria || 'SIN_CATEGORIA').trim() || 'SIN_CATEGORIA';
            counter[category] = (counter[category] || 0) + 1;
        }

        return Object.entries(counter)
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([categoria, total]) => ({ categoria, total }));
    }, [templateSuppliesAddedPreview]);

    const templateSuppliesDependencyGraph = useMemo(() => {
        const rows = [...templateSuppliesAddedPreview].sort((a: any, b: any) => {
            const orderA = Number(a?.ordenCalculo || 0);
            const orderB = Number(b?.ordenCalculo || 0);
            if (orderA !== orderB) return orderA - orderB;
            return String(a?.nombre || '').localeCompare(String(b?.nombre || ''));
        });

        const byMaterialId = new Map<string, any>();
        rows.forEach((row: any) => byMaterialId.set(String(row.materialId), row));

        return rows.map((row: any) => {
            const parent = row.dependeDeMaterialId
                ? byMaterialId.get(String(row.dependeDeMaterialId))
                : null;

            return {
                materialId: row.materialId,
                ordenCalculo: row.ordenCalculo,
                node: row.nombre,
                dependsOn: parent?.nombre || null,
                isBroken: !!row.dependeDeMaterialId && !parent,
            };
        });
    }, [templateSuppliesAddedPreview]);

    const templateSupplyBaseRows = useMemo(() => {
        return templateSuppliesAddedPreview.filter((row: any) => {
            const hasParent = String(row?.dependeDeMaterialId || '').trim().length > 0;
            const relationType = normalizeTipoDependenciaCalculo(row?.tipoDependenciaCalculo);
            return !hasParent && relationType !== 'RELACION_INSUMO' && relationType !== 'RELACION_ESTEQUIOMETRICA';
        });
    }, [templateSuppliesAddedPreview]);

    const templateSupplyDependentRows = useMemo(() => {
        return templateSuppliesAddedPreview.filter((row: any) => {
            const hasParent = String(row?.dependeDeMaterialId || '').trim().length > 0;
            const relationType = normalizeTipoDependenciaCalculo(row?.tipoDependenciaCalculo);
            return hasParent || relationType === 'RELACION_INSUMO' || relationType === 'RELACION_ESTEQUIOMETRICA';
        });
    }, [templateSuppliesAddedPreview]);

    const getTemplateSupplyTarget = (row: any): 'BASE' | 'DEPENDIENTE' => {
        const hasParent = String(row?.dependeDeMaterialId || '').trim().length > 0;
        const relationType = normalizeTipoDependenciaCalculo(row?.tipoDependenciaCalculo);
        return hasParent || relationType === 'RELACION_INSUMO' || relationType === 'RELACION_ESTEQUIOMETRICA'
            ? 'DEPENDIENTE'
            : 'BASE';
    };

    const getTemplateSupplySuggestion = (row: any) => {
        const target = getTemplateSupplyTarget(row);
        return {
            formulaConsumo: 'ResultadoBase',
            tipoDependenciaCalculo: target === 'DEPENDIENTE' ? 'RELACION_INSUMO' : 'POR_RESULTADO_BASE',
            dependeDeMaterialId: target === 'DEPENDIENTE' ? String(templateSupplyBaseRows[0]?.materialId || '') : '',
        };
    };

    const markTemplateSupplyManual = (row: any) => {
        const materialId = String(row?.materialId || '').trim();
        if (!materialId) return;
        setTemplateSupplyManualMaterialIds((previous) => (
            previous.includes(materialId) ? previous : [...previous, materialId]
        ));
    };

    const unmarkTemplateSupplyManual = (row: any) => {
        const materialId = String(row?.materialId || '').trim();
        if (!materialId) return;
        setTemplateSupplyManualMaterialIds((previous) => previous.filter((id) => id !== materialId));
    };

    const handleRemoveTemplateSupplyRow = (row: any) => {
        unmarkTemplateSupplyManual(row);
        removeTemplateSupply(row.index);
    };

    const isTemplateSupplyManual = (row: any): boolean => {
        const materialId = String(row?.materialId || '').trim();
        if (!materialId) return false;
        return templateSupplyManualMaterialIds.includes(materialId);
    };

    const templateSupplyManualCount = useMemo(
        () => templateSuppliesAddedPreview.filter((row: any) => isTemplateSupplyManual(row)).length,
        [templateSuppliesAddedPreview, templateSupplyManualMaterialIds]
    );

    const templateSupplySuggestedCount = useMemo(
        () => Math.max(0, templateSuppliesAddedPreview.length - templateSupplyManualCount),
        [templateSuppliesAddedPreview.length, templateSupplyManualCount]
    );

    const applyTemplateSupplyFilter = (rows: any[]) => {
        if (templateSupplyReviewFilter === 'ALL') return rows;
        if (templateSupplyReviewFilter === 'MANUAL') {
            return rows.filter((row: any) => isTemplateSupplyManual(row));
        }
        return rows.filter((row: any) => !isTemplateSupplyManual(row));
    };

    const templateSupplyBaseRowsVisible = useMemo(
        () => applyTemplateSupplyFilter(templateSupplyBaseRows),
        [templateSupplyBaseRows, templateSupplyReviewFilter, templateSupplyManualMaterialIds]
    );

    const templateSupplyDependentRowsVisible = useMemo(
        () => applyTemplateSupplyFilter(templateSupplyDependentRows),
        [templateSupplyDependentRows, templateSupplyReviewFilter, templateSupplyManualMaterialIds]
    );

    const templateSupplyDefaultParent = useMemo(() => {
        const parentId = String(templateSupplyBaseRows[0]?.materialId || '').trim();
        if (!parentId) return null;
        return materialIndexById.get(parentId) || null;
    }, [templateSupplyBaseRows, materialIndexById]);

    const templateSupplyDefaultParentFamily = useMemo(
        () => normalizeUpperLabel(templateSupplyDefaultParent?.familiaTecnica || ''),
        [templateSupplyDefaultParent]
    );

    const templateToolsAddedPreview = useMemo(() => {
        const rows = Array.isArray(watchTemplateTools) ? watchTemplateTools : [];

        return rows
            .map((row: any, index: number) => {
                const equipoId = String(row?.equipoId || '').trim();
                const equipo = equipment.find((eq: any) => eq.id === equipoId);
                return {
                    index,
                    equipoId,
                    nombre: equipo?.nombre || 'Herramienta sin seleccionar',
                    categoria: equipo?.categoria || 'SIN_CATEGORIA',
                    formulaConsumo: String(row?.formulaConsumo || '1'),
                };
            })
            .filter((row: any) => !!row.equipoId);
    }, [watchTemplateTools, equipment]);

    const selectedSupplyIds = useMemo(() => {
        const rows = Array.isArray(watchTemplateSupplies) ? watchTemplateSupplies : [];
        return new Set(
            rows
                .map((row: any) => String(row?.materialId || '').trim())
                .filter((id) => !!id)
        );
    }, [watchTemplateSupplies]);

    const selectedToolIds = useMemo(() => {
        const rows = Array.isArray(watchTemplateTools) ? watchTemplateTools : [];
        return new Set(
            rows
                .map((row: any) => String(row?.equipoId || '').trim())
                .filter((id) => !!id)
        );
    }, [watchTemplateTools]);

    type FormulaToken = {
        type: 'number' | 'identifier' | 'operator' | 'paren';
        value: string;
    };

    type FormulaAnalysis = {
        valid: boolean;
        syntaxError: string | null;
        variablesDetected: string[];
        undefinedVariables: string[];
        operationSteps: string[];
        previewResult: number | null;
    };

    const tokenizeFormula = (expression: string): FormulaToken[] => {
        const tokens: FormulaToken[] = [];
        let index = 0;

        while (index < expression.length) {
            const char = expression[index];

            if (char === ' ' || char === '\t' || char === '\n') {
                index += 1;
                continue;
            }

            if ((char >= '0' && char <= '9') || char === '.') {
                let start = index;
                let dotCount = 0;
                while (index < expression.length) {
                    const current = expression[index];
                    if (current === '.') dotCount += 1;
                    if (!((current >= '0' && current <= '9') || current === '.')) break;
                    index += 1;
                }
                if (dotCount > 1) {
                    throw new Error(`Número inválido en posición ${start + 1}`);
                }
                tokens.push({ type: 'number', value: expression.slice(start, index) });
                continue;
            }

            if ((char >= 'A' && char <= 'Z') || (char >= 'a' && char <= 'z') || char === '_') {
                let start = index;
                while (index < expression.length) {
                    const current = expression[index];
                    const isLetter = (current >= 'A' && current <= 'Z') || (current >= 'a' && current <= 'z');
                    const isNumber = current >= '0' && current <= '9';
                    if (!(isLetter || isNumber || current === '_')) break;
                    index += 1;
                }
                tokens.push({ type: 'identifier', value: expression.slice(start, index) });
                continue;
            }

            if ('+-*/^'.includes(char)) {
                tokens.push({ type: 'operator', value: char });
                index += 1;
                continue;
            }

            if (char === '(' || char === ')') {
                tokens.push({ type: 'paren', value: char });
                index += 1;
                continue;
            }

            throw new Error(`Carácter inválido "${char}" en posición ${index + 1}`);
        }

        return tokens;
    };

    const analyzeFormula = (expression: string, variableDefs: { id: string }[] = []): FormulaAnalysis => {
        const variableNames = (variableDefs || []).map((v) => v.id).filter(Boolean);
        const builtinVariables = ['Area', 'Perimetro', 'ResultadoBase', 'Volumen'];

        if (!expression || !expression.trim()) {
            return {
                valid: false,
                syntaxError: 'La fórmula está vacía',
                variablesDetected: [],
                undefinedVariables: [],
                operationSteps: [],
                previewResult: null,
            };
        }

        try {
            const tokens = tokenizeFormula(expression);
            const variablesDetected = Array.from(
                new Set(tokens.filter((t) => t.type === 'identifier').map((t) => t.value))
            );
            const undefinedVariables = variablesDetected.filter(
                (name) => !variableNames.includes(name) && !builtinVariables.includes(name)
            );

            const precedence: Record<string, number> = {
                '+': 1,
                '-': 1,
                '*': 2,
                '/': 2,
                '^': 3,
                'u-': 4,
            };
            const associativity: Record<string, 'left' | 'right'> = {
                '+': 'left',
                '-': 'left',
                '*': 'left',
                '/': 'left',
                '^': 'right',
                'u-': 'right',
            };

            const outputQueue: FormulaToken[] = [];
            const operatorStack: FormulaToken[] = [];

            for (let index = 0; index < tokens.length; index += 1) {
                const token = tokens[index];

                if (token.type === 'number' || token.type === 'identifier') {
                    outputQueue.push(token);
                    continue;
                }

                if (token.type === 'operator') {
                    let operatorValue = token.value;
                    const prev = tokens[index - 1];
                    const isUnaryMinus =
                        token.value === '-' &&
                        (!prev || (prev.type === 'operator') || (prev.type === 'paren' && prev.value === '('));

                    if (isUnaryMinus) operatorValue = 'u-';
                    const normalized: FormulaToken = { ...token, value: operatorValue };

                    while (operatorStack.length > 0) {
                        const top = operatorStack[operatorStack.length - 1];
                        if (top.type !== 'operator') break;

                        const topPrecedence = precedence[top.value];
                        const currentPrecedence = precedence[normalized.value];
                        const currentAssoc = associativity[normalized.value];

                        const shouldPop =
                            (currentAssoc === 'left' && currentPrecedence <= topPrecedence) ||
                            (currentAssoc === 'right' && currentPrecedence < topPrecedence);

                        if (!shouldPop) break;
                        outputQueue.push(operatorStack.pop() as FormulaToken);
                    }
                    operatorStack.push(normalized);
                    continue;
                }

                if (token.type === 'paren' && token.value === '(') {
                    operatorStack.push(token);
                    continue;
                }

                if (token.type === 'paren' && token.value === ')') {
                    let foundOpen = false;
                    while (operatorStack.length > 0) {
                        const top = operatorStack.pop() as FormulaToken;
                        if (top.type === 'paren' && top.value === '(') {
                            foundOpen = true;
                            break;
                        }
                        outputQueue.push(top);
                    }
                    if (!foundOpen) {
                        throw new Error('Paréntesis de cierre sin apertura correspondiente');
                    }
                }
            }

            while (operatorStack.length > 0) {
                const top = operatorStack.pop() as FormulaToken;
                if (top.type === 'paren') {
                    throw new Error('Paréntesis de apertura sin cierre correspondiente');
                }
                outputQueue.push(top);
            }

            const sampleValues: Record<string, number> = {
                Area: 10,
                Perimetro: 12,
                ResultadoBase: 1,
                Volumen: 5,
            };
            variableNames.forEach((name) => {
                if (!(name in sampleValues)) sampleValues[name] = 1;
            });
            variablesDetected.forEach((name) => {
                if (!(name in sampleValues)) sampleValues[name] = 1;
            });

            const evalStack: number[] = [];
            const traceStack: string[] = [];
            const operationSteps: string[] = [];

            outputQueue.forEach((token) => {
                if (token.type === 'number') {
                    const parsed = Number(token.value);
                    if (Number.isNaN(parsed)) {
                        throw new Error(`Número inválido: ${token.value}`);
                    }
                    evalStack.push(parsed);
                    traceStack.push(token.value);
                    return;
                }

                if (token.type === 'identifier') {
                    evalStack.push(sampleValues[token.value] ?? 1);
                    traceStack.push(token.value);
                    return;
                }

                if (token.type === 'operator') {
                    if (token.value === 'u-') {
                        const operand = evalStack.pop();
                        const operandTrace = traceStack.pop();
                        if (operand === undefined || operandTrace === undefined) {
                            throw new Error('Operador unario inválido');
                        }
                        const result = -operand;
                        evalStack.push(result);
                        traceStack.push(`(-${operandTrace})`);
                        operationSteps.push(`Aplicar negación: -(${operandTrace})`);
                        return;
                    }

                    const right = evalStack.pop();
                    const left = evalStack.pop();
                    const rightTrace = traceStack.pop();
                    const leftTrace = traceStack.pop();
                    if (
                        right === undefined ||
                        left === undefined ||
                        rightTrace === undefined ||
                        leftTrace === undefined
                    ) {
                        throw new Error(`Expresión incompleta cerca de operador ${token.value}`);
                    }

                    let result = 0;
                    if (token.value === '+') result = left + right;
                    if (token.value === '-') result = left - right;
                    if (token.value === '*') result = left * right;
                    if (token.value === '/') {
                        if (right === 0) throw new Error('División por cero en vista previa');
                        result = left / right;
                    }
                    if (token.value === '^') result = left ** right;

                    evalStack.push(result);
                    traceStack.push(`(${leftTrace} ${token.value} ${rightTrace})`);
                    operationSteps.push(`Resolver ${leftTrace} ${token.value} ${rightTrace}`);
                }
            });

            if (evalStack.length !== 1) {
                throw new Error('La fórmula no se pudo resolver completamente');
            }

            return {
                valid: undefinedVariables.length === 0,
                syntaxError: null,
                variablesDetected,
                undefinedVariables,
                operationSteps,
                previewResult: evalStack[0],
            };
        } catch (error: any) {
            return {
                valid: false,
                syntaxError: error.message || 'Error de sintaxis en fórmula',
                variablesDetected: [],
                undefinedVariables: [],
                operationSteps: [],
                previewResult: null,
            };
        }
    };

    const formulaAnalysis = useMemo(
        () => analyzeFormula(watchFormulaBase, watchVariablesJSON || []),
        [watchFormulaBase, watchVariablesJSON]
    );

    const toHumanVariableLabel = (variableId: string): string => {
        return variableId
            .replace(/_/g, ' ')
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/^./, (match) => match.toUpperCase());
    };

    const autogenerateVariablesFromFormula = () => {
        if (!watchFormulaBase || !watchFormulaBase.trim()) {
            addLog('Escribe primero una fórmula base para detectar variables', 'info');
            return;
        }

        if (formulaAnalysis.syntaxError) {
            addLog(`No se pueden sugerir variables: ${formulaAnalysis.syntaxError}`, 'error');
            return;
        }

        const pendingVariables = formulaAnalysis.undefinedVariables || [];
        if (pendingVariables.length === 0) {
            addLog('La fórmula no tiene variables nuevas por crear', 'success');
            return;
        }

        pendingVariables.forEach((variableId) => {
            appendConfig({
                id: variableId,
                label: toHumanVariableLabel(variableId)
            });
        });

        addLog(`Variables creadas desde fórmula: ${pendingVariables.join(', ')}`, 'success');
    };

    const handleCreateActivityRHF = async (data: any) => {
        const formulaCheck = analyzeFormula(data.formulaVolumenBase, data.variablesJSON || []);
        if (formulaCheck.syntaxError) {
            addLog(`Error de fórmula: ${formulaCheck.syntaxError}`, 'error');
            return;
        }
        if (formulaCheck.undefinedVariables.length > 0) {
            addLog(`Error: Variables no definidas en fórmula: ${formulaCheck.undefinedVariables.join(', ')}`, 'error');
            return;
        }

        // Validar variables usadas en la fórmula
        const formula = data.formulaVolumenBase;
        const variableRegex = /[A-Za-z_][A-Za-z0-9_]*/g;
        const reservedVars = ['Math', 'Area', 'Perimetro', 'ResultadoBase'];
        const matchedVars = formula.match(variableRegex) || [];
        const usedVars = Array.from(new Set(matchedVars.filter((v: string) => !reservedVars.includes(v)))) as string[];
        const definedVars = data.variablesJSON.map((f: any) => f.id) as string[];
        const undefinedVars = usedVars.filter(v => !definedVars.includes(v));

        function levenshtein(a: string, b: string) {
            const matrix = Array.from({ length: a.length + 1 }, (_, i) => [i]);
            for (let j = 1; j <= b.length; j++) matrix[0][j] = j;
            for (let i = 1; i <= a.length; i++) {
                for (let j = 1; j <= b.length; j++) {
                    if (a[i - 1] === b[j - 1]) matrix[i][j] = matrix[i - 1][j - 1];
                    else matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
                }
            }
            return matrix[a.length][b.length];
        }

        if (undefinedVars.length > 0) {
            let msg = `Error: La fórmula usa variables no definidas: ${undefinedVars.join(', ')}`;
            undefinedVars.forEach(undef => {
                const suggestions = definedVars
                    .map((def: string) => ({ def, dist: levenshtein(undef, def) }))
                    .filter((x: any) => x.dist > 0 && x.dist <= 2)
                    .sort((a: any, b: any) => a.dist - b.dist)
                    .map((x: any) => x.def);
                if (suggestions.length > 0) {
                    msg += `\n¿Quizás quiso decir: ${suggestions.join(', ')} para '${undef}'?`;
                }
            });
            addLog(msg, 'error');
            return;
        }

        const isEditingTemplate = templateModalMode === 'edit' && editingTemplateId;
        addLog(`${isEditingTemplate ? 'Actualizando' : 'Creando'} plantilla paramétrica: ${data.nombre}...`, 'info');
        try {
            const normalizedTemplateSupplies = (Array.isArray(watchTemplateSupplies) ? watchTemplateSupplies : [])
                .filter((row: any) => String(row?.materialId || '').trim())
                .map((row: any, index: number) => ({
                    materialId: String(row?.materialId || '').trim(),
                    formulaConsumo: String(row?.formulaConsumo || 'ResultadoBase').trim() || 'ResultadoBase',
                    tipoDependenciaCalculo: normalizeTipoDependenciaCalculo(row?.tipoDependenciaCalculo),
                    dependeDeMaterialId: String(row?.dependeDeMaterialId || '').trim(),
                    ordenCalculo: Number.isFinite(Number(row?.ordenCalculo))
                        ? Math.max(1, Math.floor(Number(row.ordenCalculo)))
                        : index + 1,
                }));

            const validateTemplateSuppliesBeforeSave = (rows: any[]) => {
                const errors: string[] = [];

                const seen = new Set<string>();
                for (const row of rows) {
                    const id = String(row?.materialId || '').trim();
                    if (!id) continue;
                    if (seen.has(id)) {
                        errors.push('Hay insumos duplicados en la receta (mismo material agregado más de una vez).');
                        break;
                    }
                    seen.add(id);
                }

                const relationTypes = new Set(['RELACION_INSUMO', 'RELACION_ESTEQUIOMETRICA']);
                const isRelationType = (value: any) => relationTypes.has(normalizeTipoDependenciaCalculo(value));
                const hasParent = (value: any) => String(value || '').trim().length > 0;

                const byMaterialId = new Map<string, any>();
                rows.forEach((row) => {
                    const id = String(row?.materialId || '').trim();
                    if (id) byMaterialId.set(id, row);
                });

                const isBaseRow = (row: any) => !hasParent(row?.dependeDeMaterialId) && !isRelationType(row?.tipoDependenciaCalculo);
                const baseIds = new Set(rows.filter(isBaseRow).map((row) => String(row.materialId)));

                for (const row of rows) {
                    const rowId = String(row?.materialId || '').trim();
                    const parentId = String(row?.dependeDeMaterialId || '').trim();
                    const relation = isRelationType(row?.tipoDependenciaCalculo);
                    const parentPresent = hasParent(parentId);

                    if (isBaseRow(row) && parentPresent) {
                        errors.push(`El insumo base ${rowId} no debe tener "Depende de" definido.`);
                    }

                    if ((relation || parentPresent) && !parentPresent) {
                        errors.push(`Falta "Depende de" en el insumo dependiente ${rowId}.`);
                        continue;
                    }

                    if (parentPresent) {
                        if (!byMaterialId.has(parentId)) {
                            errors.push(`La dependencia del insumo ${rowId} apunta a un material que no está en la receta (${parentId}).`);
                            continue;
                        }
                        if (!baseIds.has(parentId)) {
                            errors.push(`El insumo ${rowId} depende de ${parentId}, pero ${parentId} no es un insumo base.`);
                        }
                        if (parentId === rowId) {
                            errors.push(`El insumo ${rowId} no puede depender de sí mismo.`);
                        }
                    }
                }

                // Cycle detection (using dependeDeMaterialId edges)
                const visiting = new Set<string>();
                const visited = new Set<string>();

                const dfs = (nodeId: string): boolean => {
                    if (visiting.has(nodeId)) return true;
                    if (visited.has(nodeId)) return false;
                    visiting.add(nodeId);
                    const node = byMaterialId.get(nodeId);
                    const parentId = String(node?.dependeDeMaterialId || '').trim();
                    if (parentId && byMaterialId.has(parentId)) {
                        if (dfs(parentId)) return true;
                    }
                    visiting.delete(nodeId);
                    visited.add(nodeId);
                    return false;
                };

                for (const id of byMaterialId.keys()) {
                    if (dfs(id)) {
                        errors.push('Se detectó un ciclo en las dependencias de insumos (A depende de B y B depende de A).');
                        break;
                    }
                }

                return { ok: errors.length === 0, errors };
            };

            const supplyValidation = validateTemplateSuppliesBeforeSave(normalizedTemplateSupplies);
            if (!supplyValidation.ok) {
                supplyValidation.errors.forEach((msg) => addLog(`Validación de insumos: ${msg}`, 'error'));
                return;
            }

            const herramientasFromForm = Array.isArray(data.herramientasMinimas)
                ? data.herramientasMinimas
                    .map((tool: any) => ({
                        equipoId: String(tool?.equipoId || '').trim(),
                        formulaConsumo: String(tool?.formulaConsumo || '1').trim() || '1'
                    }))
                    .filter((tool: any) => tool.equipoId)
                : [];

            const herramientasFromQueue = (Array.isArray(templateToolBatchSelection) ? templateToolBatchSelection : [])
                .map((equipoId) => ({
                    equipoId: String(equipoId || '').trim(),
                    formulaConsumo: 'ResultadoBase'
                }))
                .filter((tool: any) => tool.equipoId);

            const herramientasMinimas = [...herramientasFromForm, ...herramientasFromQueue]
                .filter((tool: any, index: number, self: any[]) =>
                    self.findIndex((row: any) => row.equipoId === tool.equipoId) === index
                );

            const payload = {
                ...data,
                insumosDinamicos: normalizedTemplateSupplies,
                variablesJSON: JSON.stringify(data.variablesJSON),
                rendimientoM2Dia: Number(data.rendimientoM2Dia) || 1,
                herramientasMinimas,
                personalRequerido: Array.isArray(data.personalRequerido)
                    ? data.personalRequerido
                        .map((row: any) => ({
                            equipo: String(row?.equipo || '').trim().toUpperCase(),
                            nivel: String(row?.nivel || '').trim().toUpperCase(),
                            cantidad: Math.max(1, Number(row?.cantidad || 1)),
                        }))
                        .filter((row: any) => row.equipo && row.nivel)
                    : []
            };

            const res = await fetch(isEditingTemplate ? `${API_URL}/templates/${editingTemplateId}` : `${API_URL}/templates`, {
                method: isEditingTemplate ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                const savedTemplate = await res.json();

                addLog(`Plantilla ${isEditingTemplate ? 'actualizada' : 'creada'} correctamente`, 'success');
                if (Array.isArray(savedTemplate?.warnings) && savedTemplate.warnings.length > 0) {
                    savedTemplate.warnings.forEach((warning: string) => {
                        addLog(`Advertencia de coherencia: ${warning}`, 'warning');
                    });
                }

                // Actualizar catálogo local de plantillas sin salir de la pantalla
                setTemplates(prev => {
                    if (!Array.isArray(prev)) return [savedTemplate];
                    if (isEditingTemplate) {
                        return prev.map(t => (String(t.id) === String(savedTemplate.id) ? savedTemplate : t));
                    }
                    // Nueva plantilla: anexar al listado
                    if (prev.some(t => String(t.id) === String(savedTemplate.id))) return prev;
                    return [...prev, savedTemplate];
                });

                // Refrescar el formulario con la respuesta del servidor (normalizada)
                setTemplateToolBatchSelection([]);
                setShowTemplateSupplySelector(false);
                setTemplateSupplyDraftId('');
                setTemplateSupplyManualMaterialIds([]);
                setShowTemplateToolSelector(false);
                setTemplateToolDraftId('');
                setShowTemplatePersonalSelector(false);
                setTemplatePersonalDraftId('');
                openTemplateModal(savedTemplate, 'edit');
            } else {
                const rawError = await res.text();
                let errorData: any = null;
                try {
                    errorData = rawError ? JSON.parse(rawError) : null;
                } catch {
                    errorData = null;
                }

                const mainError = errorData?.error || rawError || 'Respuesta inválida';
                addLog(`Error al ${isEditingTemplate ? 'actualizar' : 'crear'} plantilla: ${mainError}`, 'error');

                if (Array.isArray(errorData?.details) && errorData.details.length > 0) {
                    errorData.details.forEach((detail: string) => {
                        addLog(`Detalle backend: ${detail}`, 'error');
                    });
                }
            }
        } catch (err: any) {
            const isNetworkError = err?.message?.includes('Failed to fetch');
            if (isNetworkError) {
                addLog('Error de conexión con API (3002). Verifica backend activo y recarga la pantalla.', 'error');
            } else {
                addLog(`Error crítico al crear actividad paramétrica: ${err.message}`, 'error');
            }
        }
    };

    const openCreateTemplateModal = () => {
        setTemplateModalMode('create');
        setEditingTemplateId(null);
        setTemplateToolCategoryFilter('ALL');
        setTemplateToolBatchSelection([]);
        setTemplateSupplyManualMaterialIds([]);
        resetActivity();
        setShowActivityModal(true);
    };

    const openTemplateModal = (template: any, mode: 'view' | 'edit') => {
        let variables = [];
        try {
            variables = typeof template.variablesJSON === 'string'
                ? JSON.parse(template.variablesJSON || '[]')
                : (template.variablesJSON || []);
        } catch {
            variables = [];
        }

        const insumos = Array.isArray(template.insumosDinamicos)
            ? template.insumosDinamicos.map((ins: any) => ({
                materialId: ins.materialId || ins.material?.id || '',
                formulaConsumo: ins.formulaConsumo || 'ResultadoBase',
                tipoDependenciaCalculo: normalizeTipoDependenciaCalculo(ins.tipoDependenciaCalculo),
                dependeDeMaterialId: ins.dependeDeMaterialId || '',
                ordenCalculo: Number(ins.ordenCalculo ?? 0),
            }))
            : [];

        const herramientasMinimas = Array.isArray(template.herramientasMinimas)
            ? template.herramientasMinimas.map((tool: any) => ({
                equipoId: tool.equipoId || tool.equipo?.id || '',
                formulaConsumo: tool.formulaConsumo || '1'
            }))
            : [];

        const personalRequerido = Array.isArray(template.personalRequerido)
            ? template.personalRequerido.map((row: any) => ({
                equipo: String(row?.equipo || row?.personal?.equipo || 'OPERATIVO').toUpperCase(),
                nivel: String(row?.nivel || row?.personal?.nivel || 'JOURNEYMAN').toUpperCase(),
                cantidad: String(row?.cantidad ?? 1),
            }))
            : Array.isArray(template.personalMinimo)
                ? template.personalMinimo.map((row: any) => ({
                    equipo: String(row?.personal?.equipo || 'OPERATIVO').toUpperCase(),
                    nivel: String(row?.personal?.nivel || 'JOURNEYMAN').toUpperCase(),
                    cantidad: String(row?.cantidad ?? 1),
                }))
                : [];

        resetActivity({
            nombre: template.nombre || '',
            descripcion: template.descripcion || '',
            categoria: template.categoria || '',
            arquetipo: template.arquetipo || 'AREA',
            rendimientoM2Dia: String(template.rendimientoM2Dia ?? '1.0'),
            formulaVolumenBase: template.formulaVolumenBase || 'Area',
            variablesJSON: variables,
            insumosDinamicos: insumos,
            herramientasMinimas,
            personalRequerido,
        });

        setTemplateToolCategoryFilter('ALL');
        setTemplateToolBatchSelection([]);
        setTemplateSupplyManualMaterialIds([]);
        setTemplateModalMode(mode);
        setEditingTemplateId(template.id);
        setShowActivityModal(true);
    };

    const closeTemplateModal = () => {
        setShowActivityModal(false);
        setTemplateModalMode('create');
        setEditingTemplateId(null);
        setTemplateToolCategoryFilter('ALL');
        setTemplateToolBatchSelection([]);
        setTemplateSupplyManualMaterialIds([]);
        resetActivity();
    };

    const toggleTemplateToolBatchSelection = (equipoId: string) => {
        setTemplateToolBatchSelection((previous) => {
            if (previous.includes(equipoId)) {
                return previous.filter((id) => id !== equipoId);
            }

            return [...previous, equipoId];
        });
    };

    const appendTemplateToolsBatch = () => {
        const selectedIds = Array.isArray(templateToolBatchSelection) ? templateToolBatchSelection : [];
        if (selectedIds.length === 0) {
            addLog('Selecciona al menos una herramienta para incluir por lote.', 'error');
            return;
        }

        const currentRows = Array.isArray(watchTemplateTools) ? watchTemplateTools : [];
        const existingIds = new Set(
            currentRows
                .map((row: any) => String(row?.equipoId || '').trim())
                .filter(Boolean)
        );

        const toAppend = selectedIds.filter((id) => !existingIds.has(id));

        toAppend.forEach((equipoId) => {
            appendTemplateTool({ equipoId, formulaConsumo: 'ResultadoBase' });
        });

        setTemplateToolBatchSelection([]);

        if (toAppend.length > 0) {
            addLog(`Herramientas añadidas por lote: ${toAppend.length}`, 'success');
            return;
        }

        addLog('Las herramientas seleccionadas ya estaban en la plantilla.', 'info');
    };

    const openMaterialEditorFromTemplate = (materialId: string) => {
        const material = materials.find((item: any) => String(item?.id) === String(materialId || ''));
        if (!material) {
            addLog('No se encontró el insumo para editar.', 'error');
            return;
        }

        openMaterialDetail(material);
        setActiveTab('materials');
    };

    const openEquipmentEditorFromTemplate = (equipoId: string) => {
        const equipo = equipment.find((item: any) => String(item?.id) === String(equipoId || ''));
        if (!equipo) {
            addLog('No se encontró el recurso para editar.', 'error');
            return;
        }

        setEditingEquipment(equipo);
        setShowEquipmentModal(true);
    };

    const handleDeleteTemplate = async (template: any) => {
        const firstCheck = confirm(`Vas a eliminar la plantilla maestra "${template.nombre}". ¿Deseas continuar?`);
        if (!firstCheck) return;
        const secondCheck = confirm(`Confirmación final: esta acción es irreversible. ¿Eliminar "${template.nombre}" definitivamente?`);
        if (!secondCheck) return;

        addLog(`Eliminando plantilla maestra: ${template.nombre}...`, 'info');
        try {
            const res = await fetch(`${API_URL}/templates/${template.id}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                addLog('Plantilla eliminada correctamente', 'success');
                loadInitialData();
            } else {
                const err = await res.json().catch(() => ({}));
                addLog(`No se pudo eliminar plantilla: ${err.error || 'Error desconocido'}`, 'error');
            }
        } catch (err: any) {
            addLog(`Error crítico al eliminar plantilla: ${err.message}`, 'error');
        }
    };

    // --- Lógica de Asignación con React Hook Form ---
    const watchTemplateId = watchTask('templateId');
    const watchTaskVariables = watchTask('valoresDinamicosTempo') as Record<string, any>;
    const watchTaskResources = watchTask('recursosTempo') as { tipo: 'material' | 'equipo'; recursoId: string; cantidad: string }[];
    const watchTaskPersonal = watchTask('personalTempo') as { personalId: string; cantidad: string }[];
    const selectedTemplate = templates.find(t => t.id === watchTemplateId);
    const isEditingTask = !!selectedTask?.id;
    const lastAutoLoadedTemplateIdRef = useRef<string | null>(null);

    useEffect(() => {
        if (!showTaskModal) {
            lastAutoLoadedTemplateIdRef.current = null;
            return;
        }

        if (isEditingTask) return;

        if (!selectedTemplate?.id) {
            lastAutoLoadedTemplateIdRef.current = null;
            return;
        }

        if (lastAutoLoadedTemplateIdRef.current === selectedTemplate.id) return;
        lastAutoLoadedTemplateIdRef.current = selectedTemplate.id;

        const hasManualResources = Array.isArray(watchTaskResources)
            ? watchTaskResources.some((resource) => (resource?.recursoId || '').toString().trim())
            : false;

        if (!hasManualResources) {
            const formulaScope: Record<string, number> = {
                ...taskScopeForAutoCalc,
                ResultadoBase: toSafeNumber(taskBaseQuantityForAutoCalc, 0),
            };

            const templateToolRows = Array.isArray((selectedTemplate as any)?.herramientasMinimas)
                ? (selectedTemplate as any).herramientasMinimas
                : [];

            const recursosBase = templateToolRows
                .filter((row: any) => !!(row?.equipoId || row?.equipo?.id))
                .map((row: any) => {
                    const recursoId = String(row.equipoId || row?.equipo?.id);
                    const formulaConsumo = String(row?.formulaConsumo || '1');
                    const cantidad = Math.max(0.0001, toSafeNumber(evaluateFormulaUnsafe(formulaConsumo, formulaScope, 1), 1));

                    return {
                        tipo: 'equipo' as const,
                        recursoId,
                        cantidad: String(Number(cantidad.toFixed(4))),
                    };
                });

            if (recursosBase.length === 0) {
                const templateEquipos = Array.isArray((selectedTemplate as any)?.equipos)
                    ? (selectedTemplate as any).equipos
                    : (selectedTemplate as any)?.equipo
                        ? [(selectedTemplate as any).equipo]
                        : [];

                const recursosFallback = templateEquipos
                    .filter((eq: any) => !!eq?.id)
                    .map((eq: any) => ({
                        tipo: 'equipo' as const,
                        recursoId: String(eq.id),
                        cantidad: '1',
                    }));

                setTaskValue('recursosTempo', recursosFallback as any, { shouldDirty: true, shouldTouch: true });
            } else {
                setTaskValue('recursosTempo', recursosBase as any, { shouldDirty: true, shouldTouch: true });
            }
        }

        const hasManualPersonal = Array.isArray(watchTaskPersonal)
            ? watchTaskPersonal.some((row) => (row?.personalId || '').toString().trim())
            : false;

        if (!hasManualPersonal) {
            const templatePersonalRequerido = Array.isArray((selectedTemplate as any)?.personalRequerido)
                ? (selectedTemplate as any).personalRequerido
                : Array.isArray((selectedTemplate as any)?.personalMinimo)
                    ? (selectedTemplate as any).personalMinimo.map((row: any) => ({
                        equipo: row?.personal?.equipo,
                        nivel: row?.personal?.nivel,
                        cantidad: row?.cantidad,
                    }))
                    : [];

            const personalBase = templatePersonalRequerido
                .map((row: any) => {
                    const equipo = String(row?.equipo || '').toUpperCase();
                    const nivel = String(row?.nivel || '').toUpperCase();
                    const personMatch = personal.find((p: any) =>
                        String(p?.equipo || '').toUpperCase() === equipo &&
                        String(p?.nivel || '').toUpperCase() === nivel
                    );

                    if (!personMatch?.id) return null;

                    return {
                        personalId: String(personMatch.id),
                        cantidad: String(Math.max(1, Number(row?.cantidad || 1))),
                    };
                })
                .filter(Boolean);

            setTaskValue('personalTempo', personalBase as any, { shouldDirty: true, shouldTouch: true });
        }
    }, [showTaskModal, isEditingTask, selectedTemplate, watchTaskResources, watchTaskPersonal, setTaskValue]);

    const normalizeVariableKey = (value: any): string => {
        return (value || '')
            .toString()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
    };

    const parseFormulaNumericInput = (value: any): number => {
        if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
        const normalized = String(value ?? '').trim().replace(',', '.');
        if (!normalized) return NaN;
        const parsed = Number(normalized);
        return Number.isFinite(parsed) ? parsed : NaN;
    };

    const hasReferentialAdjustmentInTask = (task: any): boolean => {
        if (!task) return false;

        try {
            const parsed = typeof task.valoresDinamicos === 'string'
                ? JSON.parse(task.valoresDinamicos || '{}')
                : (task.valoresDinamicos || {});

            return Number(parsed?._hasReferencialAjustado || 0) === 1;
        } catch {
            return false;
        }
    };

    const parseTemplateVariables = (rawVariables: any): { id: string, label: string, key: string }[] => {
        if (!rawVariables) return [];

        let parsed = rawVariables;
        if (typeof rawVariables === 'string') {
            try {
                parsed = JSON.parse(rawVariables);
            } catch {
                return [];
            }
        }

        if (!Array.isArray(parsed)) return [];

        return parsed
            .filter((item: any) => item && typeof item.id === 'string' && item.id.trim())
            .map((item: any) => ({
                id: item.id.trim(),
                label: (item.label || item.id || '').toString().trim(),
                key: normalizeVariableKey(item.id)
            }))
            .filter((item: any) => !!item.key);
    };

    const variablesTemplate = useMemo(
        () => parseTemplateVariables(selectedTemplate?.variablesJSON),
        [selectedTemplate]
    );

    const missingTemplateVariables = useMemo(() => {
        return variablesTemplate.filter((variable) => {
            const currentValue = watchTaskVariables?.[variable.key] ?? watchTaskVariables?.[variable.id];
            return currentValue === undefined || currentValue === null || currentValue === '';
        });
    }, [variablesTemplate, watchTaskVariables]);

    const watchTaskVariablesSignature = useMemo(() => {
        try {
            return JSON.stringify(watchTaskVariables || {});
        } catch {
            return '{}';
        }
    }, [watchTaskVariables]);

    const resolveVariableValue = (
        source: Record<string, any> | undefined,
        variable: { id: string; key: string }
    ) => {
        if (!source) return undefined;

        const direct = source[variable.key] ?? source[variable.id] ?? source[normalizeVariableKey(variable.id)];
        if (direct !== undefined) return direct;

        const targetKey = normalizeVariableKey(variable.id);
        for (const [entryKey, entryValue] of Object.entries(source)) {
            if (normalizeVariableKey(entryKey) === targetKey) {
                return entryValue;
            }
        }

        return undefined;
    };

    const selectedTemplateFormulaAnalysis = useMemo(
        () => analyzeFormula(selectedTemplate?.formulaVolumenBase || '', variablesTemplate),
        [selectedTemplate, variablesTemplate]
    );

    const normalizeTipoRendimientoValue = (value: any): string => {
        const allowed = ['M2_UNIDAD', 'ML_UNIDAD', 'M3_UNIDAD', 'DOSIS_CEMENTO_PCT', 'MANUAL'];
        const normalized = (value || '').toString().trim().toUpperCase();
        return allowed.includes(normalized) ? normalized : 'M2_UNIDAD';
    };

    const normalizeResultUnitLabel = (value: any): string => {
        const raw = String(value || '').trim();
        if (!raw) return '';

        const compact = raw.toUpperCase().replace(/\s+/g, '');
        const compactAscii = compact.replace(/\u00B2/g, '2').replace(/\u00B3/g, '3');
        const map: Record<string, string> = {
            'M2': 'm2',
            'M3': 'm3',
            'CM2': 'cm2',
            'CM3': 'cm3',
            'MM2': 'mm2',
            'MM3': 'mm3',
            'ML': 'ml',
            'M': 'm',
            'L': 'L',
            'LT': 'L',
            'LTS': 'L',
            'KG': 'kg',
            'G': 'g',
            'UND': 'und',
            'UNIDAD': 'und',
            'UNIDADES': 'und',
            '%': '%',
        };

        return map[compactAscii] || raw;
    };

    const taskBaseResultUnit = useMemo(() => {
        const explicitCandidates = [
            selectedTemplate?.unidadResultado,
            selectedTemplate?.unidadBase,
            selectedTemplate?.unidadMedida,
            selectedTemplate?.unidad,
            selectedTemplate?.unidadCalculo,
            selectedTemplate?.unidadFormulaBase,
        ];

        for (const candidate of explicitCandidates) {
            const normalized = normalizeResultUnitLabel(candidate);
            if (normalized) return normalized;
        }

        const tipo = normalizeTipoRendimientoValue(selectedTemplate?.tipoRendimiento);
        if (tipo === 'M3_UNIDAD') return 'm3';
        if (tipo === 'ML_UNIDAD') return 'ml';
        if (tipo === 'DOSIS_CEMENTO_PCT') return '%';
        if (tipo === 'MANUAL') return 'und';
        return 'm2';
    }, [selectedTemplate]);

    const evaluateFormulaUnsafe = (formula: string, scope: Record<string, number>, fallback = 0): number => {
        const expression = (formula || '').toString().trim();
        if (!expression) return fallback;

        try {
            const fn = new Function('scope', `with (scope) { return (${expression}); }`);
            const value = Number(fn(scope));
            return Number.isFinite(value) ? value : fallback;
        } catch {
            return fallback;
        }
    };

    const applyLegacyBaseAliases = (scope: Record<string, number>) => {
        const aliases: Array<[string, string]> = [
            ['esp_min', 'espesor_minimo'],
            ['espesor_minimo', 'esp_min'],
            ['esp_max', 'espesor_max'],
            ['espesor_max', 'esp_max'],
            ['espesor_min', 'esp_min'],
            ['espesor_min', 'espesor_minimo'],
        ];

        aliases.forEach(([target, source]) => {
            if (Number.isFinite(scope[target])) return;
            const sourceValue = Number(scope[source]);
            if (Number.isFinite(sourceValue)) {
                scope[target] = sourceValue;
            }
        });
    };

    const selectedSpaceData = useMemo(
        () => selectedProject?.espacios?.find((e: any) => e.id === selectedSpaceId) || null,
        [selectedProject, selectedSpaceId]
    );

    const taskScopeForAutoCalc = useMemo(() => {
        const area = Number(selectedSpaceData?.area || 0);
        const perimetro = Number(selectedSpaceData?.perimetro || 0);
        const largo = Number(selectedSpaceData?.largo || 0);
        const ancho = Number(selectedSpaceData?.ancho || 0);

        const scope: Record<string, number> = {
            Area: area,
            Perimetro: perimetro,
            Largo: largo,
            Ancho: ancho,
            Volumen: area,
            ResultadoBase: area,
        };

        let dynamicVars: Record<string, any> = {};
        try {
            dynamicVars = JSON.parse(watchTaskVariablesSignature || '{}');
        } catch {
            dynamicVars = watchTaskVariables || {};
        }
        for (const [key, value] of Object.entries(dynamicVars)) {
            const numeric = parseFormulaNumericInput(value);
            if (Number.isFinite(numeric)) {
                scope[key] = numeric;
                scope[normalizeVariableKey(key)] = numeric;
            }
        }

        applyLegacyBaseAliases(scope);

        return scope;
    }, [selectedSpaceData, watchTaskVariablesSignature]);

    const taskBaseQuantityForAutoCalc = useMemo(() => {
        const fallbackArea = Number(taskScopeForAutoCalc.Area || 0);
        const formula = (selectedTemplate?.formulaVolumenBase || '').toString();
        const fallback = formula.trim().length > 0 ? 0 : fallbackArea;
        return evaluateFormulaUnsafe(formula, taskScopeForAutoCalc, fallback);
    }, [selectedTemplate, taskScopeForAutoCalc]);

    const taskBaseFormulaPreview = useMemo(() => {
        const baseFormula = String(selectedTemplate?.formulaVolumenBase || '').trim();
        const previewScope: Record<string, number> = { ...taskScopeForAutoCalc };
        let dynamicVarsFromForm: Record<string, any> = {};
        try {
            dynamicVarsFromForm = JSON.parse(watchTaskVariablesSignature || '{}');
        } catch {
            dynamicVarsFromForm = watchTaskVariables || {};
        }

        variablesTemplate.forEach((variable: any) => {
            const resolved = resolveVariableValue(watchTaskVariables, variable);
            const resolvedNumber = parseFormulaNumericInput(resolved);
            if (!Number.isFinite(resolvedNumber)) return;

            previewScope[variable.key] = resolvedNumber;
            previewScope[variable.id] = resolvedNumber;
            previewScope[normalizeVariableKey(variable.id)] = resolvedNumber;
        });

        applyLegacyBaseAliases(previewScope);

        const tokenMatches = baseFormula.match(/[A-Za-z_][A-Za-z0-9_]*/g) || [];
        const uniqueTokens = Array.from(new Set(tokenMatches));
        const ignoredTokens = new Set([
            'Math', 'PI', 'E',
            'abs', 'sqrt', 'pow', 'round', 'floor', 'ceil', 'min', 'max',
            'sin', 'cos', 'tan', 'log', 'exp'
        ]);

        const aliasByToken: Record<string, string[]> = {
            esp_min: ['espesor_minimo', 'espesor_min'],
            espesor_minimo: ['esp_min', 'espesor_min'],
            espesor_min: ['esp_min', 'espesor_minimo'],
            esp_max: ['espesor_maximo', 'espesor_max'],
            espesor_maximo: ['esp_max', 'espesor_max'],
            espesor_max: ['esp_max', 'espesor_maximo'],
        };

        const getTokenCandidates = (token: string): string[] => {
            const normalized = normalizeVariableKey(token);
            const base = [token, normalized];
            const aliases = [...(aliasByToken[token] || []), ...(aliasByToken[normalized] || [])];
            const normalizedAliases = aliases.map((item) => normalizeVariableKey(item));

            const semanticTemplateAliases: string[] = [];
            const wantsEspesorMin = normalized === 'esp_min' || (normalized.includes('espesor') && normalized.includes('min'));
            const wantsEspesorMax = normalized === 'esp_max' || (normalized.includes('espesor') && normalized.includes('max'));

            if (wantsEspesorMin || wantsEspesorMax) {
                variablesTemplate.forEach((variable: any) => {
                    const byId = normalizeVariableKey(variable?.id);
                    const byKey = normalizeVariableKey(variable?.key);
                    const target = `${byId} ${byKey}`;

                    if (wantsEspesorMin && target.includes('espesor') && target.includes('min')) {
                        semanticTemplateAliases.push(variable?.id, variable?.key, byId, byKey);
                    }

                    if (wantsEspesorMax && target.includes('espesor') && target.includes('max')) {
                        semanticTemplateAliases.push(variable?.id, variable?.key, byId, byKey);
                    }
                });
            }

            return Array.from(new Set([
                ...base,
                ...aliases,
                ...normalizedAliases,
                ...semanticTemplateAliases,
            ].filter(Boolean)));
        };

        const resolveTokenNumericValue = (token: string): number => {
            const candidates = getTokenCandidates(token);

            for (const candidate of candidates) {
                const scoped = parseFormulaNumericInput(previewScope[candidate]);
                if (Number.isFinite(scoped)) return scoped;
            }

            for (const candidate of candidates) {
                const direct = parseFormulaNumericInput(dynamicVarsFromForm[candidate]);
                if (Number.isFinite(direct)) return direct;
            }

            for (const [entryKey, entryValue] of Object.entries(dynamicVarsFromForm)) {
                const normalizedEntry = normalizeVariableKey(entryKey);
                if (candidates.includes(normalizedEntry)) {
                    const value = parseFormulaNumericInput(entryValue);
                    if (Number.isFinite(value)) return value;
                }
            }

            return NaN;
        };

        const replaceToken = (formulaText: string, token: string, replacement: string) => {
            const escapedToken = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escapedToken}\\b`, 'g');
            return formulaText.replace(re, replacement);
        };

        const formatNumberForFormula = (value: number) => {
            const fixed = value.toFixed(4);
            return fixed.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
        };

        const substitutedFormula = uniqueTokens.reduce((acc, token) => {
            const tokenValue = resolveTokenNumericValue(token);
            if (!Number.isFinite(tokenValue)) return acc;

            previewScope[token] = tokenValue;
            previewScope[normalizeVariableKey(token)] = tokenValue;

            return replaceToken(acc, token, formatNumberForFormula(tokenValue));
        }, baseFormula || 'Area');

        const unresolvedRequiredVars = uniqueTokens
            .filter((token) => !ignoredTokens.has(token))
            .filter((token) => !Number.isFinite(resolveTokenNumericValue(token)));

        const hasUnresolved = unresolvedRequiredVars.length > 0;
        const computedResult = hasUnresolved
            ? null
            : evaluateFormulaUnsafe(baseFormula || 'Area', previewScope, 0);

        return {
            baseFormula: baseFormula || 'Area',
            substitutedFormula,
            computedResult,
            unresolvedRequiredVars,
        };
    }, [selectedTemplate, variablesTemplate, watchTaskVariablesSignature, taskScopeForAutoCalc]);

    const templateToolFormulaPreview = useMemo(() => {
        const sampleScope: Record<string, number> = {
            Area: 10,
            Perimetro: 12,
            Largo: 5,
            Ancho: 2,
            Volumen: 10,
        };

        const variables = Array.isArray(watchVariablesJSON) ? watchVariablesJSON : [];
        variables.forEach((variable: any) => {
            const rawId = String(variable?.id || '').trim();
            const normalizedKey = normalizeVariableKey(rawId);
            if (!normalizedKey) return;
            sampleScope[normalizedKey] = 1;
            sampleScope[rawId] = 1;
        });

        const baseFormula = (watchFormulaBase || 'Area').toString();
        const resultadoBase = evaluateFormulaUnsafe(baseFormula, sampleScope, 10);
        sampleScope.ResultadoBase = resultadoBase;

        const tools = Array.isArray(watchTemplateTools) ? watchTemplateTools : [];

        return tools
            .map((tool: any, index: number) => {
                const equipoId = String(tool?.equipoId || '');
                const formulaConsumo = String(tool?.formulaConsumo || '1');
                const equipo = equipment.find((eq: any) => eq.id === equipoId);
                const cantidad = Math.max(0, evaluateFormulaUnsafe(formulaConsumo, sampleScope, 0));

                return {
                    id: `${equipoId}-${index}`,
                    nombre: equipo?.nombre || 'Herramienta sin seleccionar',
                    categoria: equipo?.categoria || 'SIN_CATEGORIA',
                    formulaConsumo,
                    cantidad,
                };
            })
            .filter((row: any) => !!row.formulaConsumo);
    }, [watchTemplateTools, watchVariablesJSON, watchFormulaBase, equipment]);

    const getAutoMaterialQuantity = (
        material: any,
        scopeOverride?: Record<string, number>
    ): { quantity: number | null; note?: string } => {
        if (!material) return { quantity: null };

        const sourceScope = scopeOverride || taskScopeForAutoCalc;

        const tipoRendimiento = normalizeTipoRendimientoValue(material.tipoRendimiento);
        const rendimiento = Number(material.rendimientoTeorico || 0);
        const desperdicio = Number(material.desperdicioSugerido || 0);
        const safeDesperdicio = Number.isFinite(desperdicio) ? desperdicio : 0;

        if (!Number.isFinite(rendimiento) || rendimiento <= 0) {
            return { quantity: null, note: 'Define rendimiento teórico para cálculo automático' };
        }

        if (tipoRendimiento === 'MANUAL') {
            return { quantity: null, note: 'Este insumo es de cálculo manual' };
        }

        if (tipoRendimiento === 'DOSIS_CEMENTO_PCT') {
            const cementoKg = Number(
                sourceScope.CementoKg ??
                sourceScope.cementoKg ??
                sourceScope.cemento_kg ??
                sourceScope.cemento ??
                0
            );

            if (!Number.isFinite(cementoKg) || cementoKg <= 0) {
                return { quantity: null, note: 'Falta variable de cemento (kg) para dosificación' };
            }

            const quantity = cementoKg * (rendimiento / 100) * (1 + safeDesperdicio);
            return { quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : null };
        }

        if (tipoRendimiento === 'M3_UNIDAD') {
            const volumenM3 = Number(
                sourceScope.Volumen ??
                sourceScope.volumen ??
                sourceScope.volumen_m3 ??
                sourceScope.m3 ??
                taskBaseQuantityForAutoCalc
            );

            if (!Number.isFinite(volumenM3) || volumenM3 <= 0) {
                return { quantity: null, note: 'No hay volumen válido para calcular consumo' };
            }

            const quantity = (volumenM3 / rendimiento) * (1 + safeDesperdicio);
            return { quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : null };
        }

        const baseQuantity = Number(taskBaseQuantityForAutoCalc || 0);
        if (!Number.isFinite(baseQuantity) || baseQuantity <= 0) {
            return { quantity: null, note: 'No hay base de cálculo válida (Área/Perímetro)' };
        }

        const quantity = (baseQuantity / rendimiento) * (1 + safeDesperdicio);
        return { quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : null };
    };

    const buildSimpleFormulaSubstitution = (
        formulaText: string,
        scope: Record<string, number>
    ): {
        formulaSustituida: string;
        variables: Array<{ token: string; valor: number }>;
    } => {
        const tokenRegex = /[A-Za-z_][A-Za-z0-9_]*/g;
        const matches = (formulaText || '').match(tokenRegex) || [];
        const tokens = Array.from(new Set(matches));
        const ignoredTokens = new Set([
            'Math', 'PI', 'E',
            'abs', 'sqrt', 'pow', 'round', 'floor', 'ceil', 'min', 'max',
            'sin', 'cos', 'tan', 'log', 'exp'
        ]);

        const replaceWholeToken = (text: string, token: string, replacement: string): string => {
            const escapedToken = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escapedToken}\\b`, 'g');
            return text.replace(re, replacement);
        };

        const formatNumberForFormula = (value: number): string => {
            const fixed = value.toFixed(4);
            return fixed.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
        };

        const variables: Array<{ token: string; valor: number }> = [];
        const formulaSustituida = tokens
            .filter((token) => !ignoredTokens.has(token))
            .reduce((acc, token) => {
                const value = Number(scope[token]);
                if (!Number.isFinite(value)) return acc;

                variables.push({ token, valor: value });
                return replaceWholeToken(acc, token, formatNumberForFormula(value));
            }, formulaText || 'ResultadoBase');

        return { formulaSustituida, variables };
    };

    const getAutoMaterialTrace = (
        material: any,
        scope: Record<string, number>
    ): null | {
        cantidadTeorica: number;
        desperdicioPct: number;
        cantidadReal: number;
        cantidadCompra: number;
        unidadCompra: string;
        formulaCalculo: string;
        formulaSustituida: string;
        variables: Array<{ token: string; valor: number }>;
    } => {
        if (!material) return null;

        const tipoRendimiento = normalizeTipoRendimientoValue(material?.tipoRendimiento);
        const rendimiento = toSafeNumber(material?.rendimientoTeorico, 0);
        const desperdicioPct = Math.max(0, toSafeNumber(material?.desperdicioSugerido, 0));
        const unidadCompra = String(material?.unidadComercial || material?.unidadMedida || 'UND');

        if (tipoRendimiento === 'MANUAL') return null;
        if (!Number.isFinite(rendimiento) || rendimiento <= 0) return null;

        const cementoKg = toSafeNumber(
            scope.CementoKg ??
            scope.cementoKg ??
            scope.cemento_kg ??
            scope.cemento ??
            0,
            0
        );

        const volumenM3 = toSafeNumber(
            scope.Volumen ??
            scope.volumen ??
            scope.volumen_m3 ??
            scope.m3 ??
            scope.ResultadoBase ??
            0,
            0
        );

        const resultadoBase = toSafeNumber(scope.ResultadoBase, 0);

        let cantidadTeorica = 0;
        let formulaBase = 'ResultadoBase / RendimientoTeorico';

        if (tipoRendimiento === 'DOSIS_CEMENTO_PCT') {
            if (!Number.isFinite(cementoKg) || cementoKg <= 0) return null;
            cantidadTeorica = cementoKg * (rendimiento / 100);
            formulaBase = 'CementoKg * (RendimientoTeorico / 100)';
        } else if (tipoRendimiento === 'M3_UNIDAD') {
            if (!Number.isFinite(volumenM3) || volumenM3 <= 0) return null;
            cantidadTeorica = volumenM3 / rendimiento;
            formulaBase = 'Volumen / RendimientoTeorico';
        } else {
            if (!Number.isFinite(resultadoBase) || resultadoBase <= 0) return null;
            cantidadTeorica = resultadoBase / rendimiento;
            formulaBase = 'ResultadoBase / RendimientoTeorico';
        }

        if (!Number.isFinite(cantidadTeorica) || cantidadTeorica <= 0) return null;

        const cantidadReal = cantidadTeorica * (1 + desperdicioPct);
        const cantidadCompra = normalizePurchaseQuantity(cantidadReal, unidadCompra);
        const formulaCalculo = `${formulaBase} * (1 + DesperdicioPct)`;

        const traceScope: Record<string, number> = {
            ...scope,
            RendimientoTeorico: rendimiento,
            DesperdicioPct: desperdicioPct,
            Desperdicio: desperdicioPct,
            CementoKg: cementoKg,
            Volumen: volumenM3,
            ResultadoBase: resultadoBase,
        };

        const { formulaSustituida, variables } = buildSimpleFormulaSubstitution(formulaCalculo, traceScope);

        return {
            cantidadTeorica,
            desperdicioPct,
            cantidadReal,
            cantidadCompra,
            unidadCompra,
            formulaCalculo,
            formulaSustituida,
            variables,
        };
    };

    type TemplateInsumoPreviewRow = {
        id: string;
        nombre: string;
        unidad: string;
        isDiscreteUnit: boolean;
        cantidadTeorica: number;
        desperdicioPct: number;
        cantidadReal: number;
        precioUnitario: number;
        subtotal: number;
        rendimientoTeorico: number;
        tipoRendimiento: string;
        formulaCalculo: string;
        formulaSustituida: string;
        variablesCalculo: Array<{ token: string; valor: number; origen: string }>;
    };

    const [templateInsumoOverrides, setTemplateInsumoOverrides] = useState<
        Record<string, { cantidadReal?: string; precioUnitario?: string }>
    >({});
    const [templateInsumoExcludedIds, setTemplateInsumoExcludedIds] = useState<string[]>([]);

    const [editableSummary, setEditableSummary] = useState({
        totalProductosPlanilla: '',
        totalProductosManual: '',
        totalHerramientas: '',
        totalManoObra: '',
        totalActividad: '',
    });

    const toSafeNumber = (value: any, fallback = 0): number => {
        const numeric = Number(value);
        return Number.isFinite(numeric) ? numeric : fallback;
    };

    const roundMoney = (value: number): number => Math.round((toSafeNumber(value) + Number.EPSILON) * 100) / 100;
    const toPurchaseUnits = (value: number): number => Math.ceil(Math.max(0, toSafeNumber(value, 0)));
    const roundTo = (value: number, decimals = 3): number => {
        const factor = Math.pow(10, decimals);
        return Math.round((toSafeNumber(value, 0) + Number.EPSILON) * factor) / factor;
    };

    const isDiscreteCommercialUnit = (unit: any): boolean => {
        const normalized = String(unit || '').trim().toUpperCase();
        if (!normalized) return true;

        const discreteUnits = new Set([
            'UNIDAD', 'UND', 'PZA', 'PIEZA', 'SACO', 'BOLSA', 'ENVASE', 'KIT', 'BIDON', 'CUBETA'
        ]);

        const continuousUnits = new Set([
            'M3', 'M²', 'M2', 'ML', 'M', 'KG', 'GR', 'G', 'LT', 'L', 'LTS'
        ]);

        if (continuousUnits.has(normalized)) return false;
        if (discreteUnits.has(normalized)) return true;

        return true;
    };

    const normalizePurchaseQuantity = (value: number, unit: any): number => {
        const safeValue = Math.max(0, toSafeNumber(value, 0));
        return isDiscreteCommercialUnit(unit) ? toPurchaseUnits(safeValue) : roundTo(safeValue, 3);
    };

    const normalizeMaterialKey = (value: any): string => {
        return String(value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
    };

    const normalizeMaterialIdToken = (value: any): string => {
        return String(value || '')
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
    };

    const toPascalCase = (value: string): string => {
        if (!value) return '';
        return value
            .split('_')
            .filter(Boolean)
            .map((chunk) => chunk.charAt(0).toUpperCase() + chunk.slice(1))
            .join('');
    };

    const registerMaterialInScope = (
        scope: Record<string, number>,
        material: { id?: string; nombre?: string } | undefined,
        cantidadTeorica: number,
        cantidadReal: number
    ) => {
        const materialNameKey = normalizeMaterialKey(material?.nombre);
        const materialIdToken = normalizeMaterialIdToken(material?.id);
        const pascalName = toPascalCase(materialNameKey);

        if (materialIdToken) {
            scope[`MAT_${materialIdToken}_QTY`] = cantidadReal;
            scope[`MAT_${materialIdToken}_THEO`] = cantidadTeorica;
        }

        if (materialNameKey) {
            scope[`${materialNameKey}_qty`] = cantidadReal;
            scope[`${materialNameKey}_theo`] = cantidadTeorica;
        }

        if (pascalName) {
            scope[`${pascalName}Qty`] = cantidadReal;
            scope[`${pascalName}Theo`] = cantidadTeorica;
        }

        if (materialNameKey.includes('cemento')) {
            scope.CementoKg = cantidadReal;
            scope.cementoKg = cantidadReal;
            scope.cemento_kg = cantidadReal;
            scope.cemento = cantidadReal;
            scope.CementoKgTeorico = cantidadTeorica;
        }
    };

    const getLatestMaterialPrice = (materialId: string): number => {
        if (!materialId) return 0;

        const materialFromCatalog = materials.find((m: any) => m.id === materialId);
        const suministros = Array.isArray(materialFromCatalog?.distribuidores)
            ? materialFromCatalog.distribuidores
            : [];

        if (suministros.length > 0) {
            const sorted = [...suministros].sort((a: any, b: any) => {
                const dateA = new Date(a?.fechaUpdate || 0).getTime();
                const dateB = new Date(b?.fechaUpdate || 0).getTime();
                return dateB - dateA;
            });

            const latest = sorted[0];
            return toSafeNumber(latest?.precioUnitario ?? latest?.precioCompraUSD, 0);
        }

        return 0;
    };

    const templateInsumoCostPreview = useMemo(() => {
        if (!selectedTemplate) {
            return {
                rows: [] as TemplateInsumoPreviewRow[],
                totalProductosPlanilla: 0,
            };
        }

        let dynamicVarsFromForm: Record<string, any> = {};
        try {
            dynamicVarsFromForm = JSON.parse(watchTaskVariablesSignature || '{}');
        } catch {
            dynamicVarsFromForm = watchTaskVariables || {};
        }

        const tokenRegex = /[A-Za-z_][A-Za-z0-9_]*/g;
        const getFormulaTokens = (formulaText: string): string[] => {
            const matches = (formulaText || '').match(tokenRegex) || [];
            return Array.from(new Set(matches));
        };

        const replaceToken = (formulaText: string, token: string, replacement: string): string => {
            const escapedToken = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escapedToken}\\b`, 'g');
            return formulaText.replace(re, replacement);
        };

        const formatNumberForFormula = (value: number): string => {
            const fixed = value.toFixed(4);
            return fixed.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
        };

        const resolveTokenOrigin = (token: string): string => {
            const normalizedToken = normalizeVariableKey(token);
            const isTemplateVar = variablesTemplate.some((variable) => (
                variable.key === normalizedToken || normalizeVariableKey(variable.id) === normalizedToken
            ));

            if (['area', 'perimetro', 'largo', 'ancho'].includes(normalizedToken)) return 'Espacio';
            if (['resultadobase', 'volumen'].includes(normalizedToken)) return 'Formula base';
            if (isTemplateVar) return 'Variable requerida';

            const maybeDynamic = resolveVariableValue(dynamicVarsFromForm, {
                id: token,
                key: normalizedToken,
            });
            if (Number.isFinite(parseFormulaNumericInput(maybeDynamic))) return 'Variable requerida';

            if (
                normalizedToken.includes('cemento') ||
                normalizedToken.startsWith('mat_') ||
                normalizedToken.endsWith('_qty') ||
                normalizedToken.endsWith('_theo') ||
                normalizedToken.endsWith('qty') ||
                normalizedToken.endsWith('theo')
            ) {
                return 'Insumo previo';
            }

            return 'Scope calculado';
        };

        const buildFormulaTrace = (
            formulaText: string,
            scope: Record<string, number>
        ): {
            formulaSustituida: string;
            variablesCalculo: Array<{ token: string; valor: number; origen: string }>;
        } => {
            const tokens = getFormulaTokens(formulaText);
            const variablesCalculo: Array<{ token: string; valor: number; origen: string }> = [];
            const formulaSustituida = tokens.reduce((acc, token) => {
                const value = Number(scope[token]);
                if (!Number.isFinite(value)) return acc;

                variablesCalculo.push({
                    token,
                    valor: value,
                    origen: resolveTokenOrigin(token),
                });

                return replaceToken(acc, token, formatNumberForFormula(value));
            }, formulaText || 'ResultadoBase');

            return { formulaSustituida, variablesCalculo };
        };

        const formulaScope: Record<string, number> = {
            ...taskScopeForAutoCalc,
            ResultadoBase: toSafeNumber(taskBaseQuantityForAutoCalc, 0),
        };

        const dynamicSupplies = Array.isArray(selectedTemplate?.insumosDinamicos)
            ? [...selectedTemplate.insumosDinamicos].sort((a: any, b: any) => {
                const orderA = toSafeNumber(a?.ordenCalculo, 0);
                const orderB = toSafeNumber(b?.ordenCalculo, 0);
                if (orderA !== orderB) return orderA - orderB;
                return String(a?.materialId || '').localeCompare(String(b?.materialId || ''));
            })
            : [];

        const rows: TemplateInsumoPreviewRow[] = [];

        dynamicSupplies.forEach((insumo: any, index: number) => {
            const material = insumo?.material || materials.find((m: any) => m.id === insumo?.materialId);
            const formula = (insumo?.formulaConsumo || 'ResultadoBase').toString();
            const normalizedFormula = formula.trim().toUpperCase();
            const hasGenericFormula =
                !formula.trim() ||
                normalizedFormula === 'RESULTADOBASE' ||
                normalizedFormula === 'RESULTADO_BASE' ||
                normalizedFormula === 'AREA';

            // If template formula is generic, prefer material rendimiento logic (area/perimeter/volume based).
            const autoFromRendimiento = material ? getAutoMaterialQuantity(material, formulaScope) : { quantity: null as number | null };
            const cantidadTeorica = hasGenericFormula
                ? (() => {
                    const desperdicioPct = Math.max(0, toSafeNumber(material?.desperdicioSugerido, 0));
                    const autoReal = toSafeNumber(autoFromRendimiento.quantity, 0);
                    if (autoReal <= 0) return 0;
                    return autoReal / (1 + desperdicioPct);
                })()
                : toSafeNumber(evaluateFormulaUnsafe(formula, formulaScope), 0);
            const desperdicioPct = toSafeNumber(material?.desperdicioSugerido, 0);
            const unidadComercial = material?.unidadComercial || material?.unidadMedida || 'UND';
            const isDiscreteUnit = isDiscreteCommercialUnit(unidadComercial);
            const cantidadReal = normalizePurchaseQuantity(cantidadTeorica * (1 + desperdicioPct), unidadComercial);
            const precioUnitario = getLatestMaterialPrice(insumo?.materialId || material?.id);
            const subtotal = cantidadReal * precioUnitario;

            const genericFormulaByTipo = (() => {
                const tipo = normalizeTipoRendimientoValue(material?.tipoRendimiento);
                if (tipo === 'DOSIS_CEMENTO_PCT') return 'CementoKg * (RendimientoTeorico / 100)';
                if (tipo === 'M3_UNIDAD') return 'Volumen / RendimientoTeorico';
                if (tipo === 'MANUAL') return 'CantidadManual';
                if (tipo === 'ML_UNIDAD') return 'ResultadoBase / RendimientoTeorico';
                return 'ResultadoBase / RendimientoTeorico';
            })();

            const formulaCalculo = hasGenericFormula ? genericFormulaByTipo : formula;
            const effectiveTraceFormula = hasGenericFormula
                ? `${formulaCalculo} * (1 + DesperdicioPct)`
                : formulaCalculo;

            const traceScope: Record<string, number> = {
                ...formulaScope,
                RendimientoTeorico: toSafeNumber(material?.rendimientoTeorico, 0),
                DesperdicioPct: desperdicioPct,
                Desperdicio: desperdicioPct,
            };

            const { formulaSustituida, variablesCalculo } = buildFormulaTrace(effectiveTraceFormula, traceScope);

            registerMaterialInScope(
                formulaScope,
                {
                    id: String(insumo?.materialId || material?.id || ''),
                    nombre: String(material?.nombre || ''),
                },
                cantidadTeorica,
                cantidadReal
            );

            if (cantidadReal <= 0) return;

            rows.push({
                id: String(insumo?.id || `preview-${index}`),
                nombre: material?.nombre || 'Material',
                unidad: unidadComercial,
                isDiscreteUnit,
                cantidadTeorica,
                desperdicioPct,
                cantidadReal,
                precioUnitario,
                subtotal,
                rendimientoTeorico: toSafeNumber(material?.rendimientoTeorico, 0),
                tipoRendimiento: normalizeTipoRendimientoValue(material?.tipoRendimiento),
                formulaCalculo: effectiveTraceFormula,
                formulaSustituida,
                variablesCalculo,
            });
        });

        const totalProductosPlanilla = rows.reduce((acc: number, row: TemplateInsumoPreviewRow) => acc + toSafeNumber(row.subtotal), 0);

        return {
            rows,
            totalProductosPlanilla,
        };
    }, [selectedTemplate, taskScopeForAutoCalc, taskBaseQuantityForAutoCalc, materials, variablesTemplate, watchTaskVariablesSignature]);

    const manualCostPreview = useMemo(() => {
        const duracion = Math.max(1, toSafeNumber(watchTask('duracionDias'), 1));

        let totalProductosManual = 0;
        let totalHerramientas = 0;
        let totalManoObra = 0;

        const recursos = Array.isArray(watchTaskResources) ? watchTaskResources : [];
        const runtimeScope: Record<string, number> = {
            ...taskScopeForAutoCalc,
            ResultadoBase: toSafeNumber(taskBaseQuantityForAutoCalc, 0),
        };

        for (const resource of recursos) {
            const tipo = (resource?.tipo || 'material').toString();
            const recursoId = (resource?.recursoId || '').toString();
            const inputQuantity = toSafeNumber(resource?.cantidad, 0);

            if (!recursoId) continue;

            if (tipo === 'material') {
                const material = materials.find((m: any) => m.id === recursoId);
                if (!material) continue;

                const auto = inputQuantity <= 0
                    ? getAutoMaterialQuantity(material, runtimeScope)
                    : { quantity: inputQuantity };
                const quantity = toSafeNumber(auto.quantity, 0);
                const unitPrice = getLatestMaterialPrice(recursoId);
                totalProductosManual += quantity * unitPrice;

                registerMaterialInScope(
                    runtimeScope,
                    { id: material.id, nombre: material.nombre },
                    quantity,
                    quantity
                );
                continue;
            }

            if (tipo === 'equipo') {
                const equipmentItem = equipment.find((e: any) => e.id === recursoId);
                const quantity = Math.max(0, inputQuantity);
                const unitPrice = toSafeNumber(equipmentItem?.costoDia, 0);
                totalHerramientas += quantity * unitPrice;
            }
        }

        const personalAsignado = Array.isArray(watchTask('personalTempo'))
            ? watchTask('personalTempo')
            : [];

        for (const personRow of personalAsignado as any[]) {
            const personalId = (personRow?.personalId || '').toString();
            const cantidad = Math.max(1, Math.floor(toSafeNumber(personRow?.cantidad, 1)));
            if (!personalId) continue;

            const person = personal.find((p: any) => p.id === personalId);
            const costoDia = toSafeNumber(person?.costoDia, 0);
            totalManoObra += cantidad * costoDia * duracion;
        }

        return {
            duracion,
            totalProductosManual,
            totalHerramientas,
            totalManoObra,
        };
    }, [watchTaskResources, watchTask, materials, equipment, personal, taskScopeForAutoCalc, taskBaseQuantityForAutoCalc]);

    const templateInsumoReferentialRows = useMemo(() => {
        return templateInsumoCostPreview.rows.map((row: TemplateInsumoPreviewRow) => {
            const override = templateInsumoOverrides[row.id] || {};
            const cantidadReal =
                override.cantidadReal !== undefined && override.cantidadReal !== ''
                    ? normalizePurchaseQuantity(toSafeNumber(override.cantidadReal, row.cantidadReal), row.unidad)
                    : normalizePurchaseQuantity(row.cantidadReal, row.unidad);
            const precioUnitario =
                override.precioUnitario !== undefined && override.precioUnitario !== ''
                    ? toSafeNumber(override.precioUnitario, row.precioUnitario)
                    : row.precioUnitario;

            return {
                ...row,
                cantidadReal,
                precioUnitario,
                subtotal: cantidadReal * precioUnitario,
            };
        });
    }, [templateInsumoCostPreview.rows, templateInsumoOverrides]);

    const templateInsumoRowsVisible = useMemo(
        () => templateInsumoReferentialRows.filter((row: TemplateInsumoPreviewRow) => !templateInsumoExcludedIds.includes(row.id)),
        [templateInsumoReferentialRows, templateInsumoExcludedIds]
    );

    const templateInsumoReferentialTotal = useMemo(
        () => templateInsumoRowsVisible.reduce((acc: number, row: TemplateInsumoPreviewRow) => acc + toSafeNumber(row.subtotal), 0),
        [templateInsumoRowsVisible]
    );

    const resolveEditableValue = (rawValue: string, fallback: number): number => {
        if (rawValue === '' || rawValue === null || rawValue === undefined) return fallback;
        return toSafeNumber(rawValue, fallback);
    };

    const economicSummaryPreview = useMemo(() => {
        const totalProductosPlanilla = toSafeNumber(templateInsumoReferentialTotal, 0);
        const totalProductosManual = toSafeNumber(manualCostPreview.totalProductosManual, 0);
        const totalHerramientas = toSafeNumber(manualCostPreview.totalHerramientas, 0);
        const totalManoObra = toSafeNumber(manualCostPreview.totalManoObra, 0);

        const totalActividad = totalProductosPlanilla + totalProductosManual + totalHerramientas + totalManoObra;

        return {
            resultadoBase: toSafeNumber(taskBaseQuantityForAutoCalc, 0),
            totalProductosPlanilla,
            totalProductosManual,
            totalHerramientas,
            totalManoObra,
            totalActividad,
        };
    }, [templateInsumoReferentialTotal, manualCostPreview, taskBaseQuantityForAutoCalc]);

    const economicSummaryReferencial = useMemo(() => {
        const totalProductosPlanilla = resolveEditableValue(
            editableSummary.totalProductosPlanilla,
            economicSummaryPreview.totalProductosPlanilla
        );
        const totalProductosManual = resolveEditableValue(
            editableSummary.totalProductosManual,
            economicSummaryPreview.totalProductosManual
        );
        const totalHerramientas = resolveEditableValue(
            editableSummary.totalHerramientas,
            economicSummaryPreview.totalHerramientas
        );
        const totalManoObra = resolveEditableValue(
            editableSummary.totalManoObra,
            economicSummaryPreview.totalManoObra
        );

        const autoTotalActividad =
            totalProductosPlanilla + totalProductosManual + totalHerramientas + totalManoObra;

        const totalActividad = resolveEditableValue(editableSummary.totalActividad, autoTotalActividad);

        return {
            resultadoBase: economicSummaryPreview.resultadoBase,
            totalProductosPlanilla,
            totalProductosManual,
            totalHerramientas,
            totalManoObra,
            totalActividad,
            autoTotalActividad,
        };
    }, [editableSummary, economicSummaryPreview]);

    useEffect(() => {
        if (!showTaskModal) return;

        if (selectedTask?.id) {
            let parsedValores: Record<string, any> = {};
            try {
                parsedValores = typeof selectedTask.valoresDinamicos === 'string'
                    ? JSON.parse(selectedTask.valoresDinamicos || '{}')
                    : (selectedTask.valoresDinamicos || {});
            } catch {
                parsedValores = {};
            }

            const mappedResources = Array.isArray(selectedTask.recursos)
                ? selectedTask.recursos
                    .map((resource: any) => {
                        if (resource?.materialId) {
                            return {
                                tipo: 'material' as const,
                                recursoId: String(resource.materialId),
                                cantidad: String(resource.cantidad ?? 1)
                            };
                        }
                        if (resource?.equipoId) {
                            return {
                                tipo: 'equipo' as const,
                                recursoId: String(resource.equipoId),
                                cantidad: String(resource.cantidad ?? 1)
                            };
                        }
                        return null;
                    })
                    .filter(Boolean)
                : [];

            const mappedPersonal = Array.isArray(selectedTask.personal)
                ? selectedTask.personal.map((assignment: any) => ({
                    personalId: String(assignment.personalId || ''),
                    cantidad: '1'
                }))
                : [];

            resetTask({
                nombre: selectedTask.nombre || '',
                duracionDias: String(selectedTask.duracionDias || 1),
                templateId: selectedTask.templateId || '',
                valoresDinamicosTempo: parsedValores,
                recursosTempo: mappedResources as any,
                personalTempo: mappedPersonal as any,
            });
            setTemplateInsumoOverrides({});
            setTemplateInsumoExcludedIds([]);
            setEditableSummary({
                totalProductosPlanilla: '',
                totalProductosManual: '',
                totalHerramientas: '',
                totalManoObra: '',
                totalActividad: '',
            });
            return;
        }

        resetTask({
            nombre: '',
            duracionDias: '1',
            templateId: '',
            valoresDinamicosTempo: {},
            recursosTempo: [],
            personalTempo: [],
        });
        setTemplateInsumoOverrides({});
        setTemplateInsumoExcludedIds([]);
        setEditableSummary({
            totalProductosPlanilla: '',
            totalProductosManual: '',
            totalHerramientas: '',
            totalManoObra: '',
            totalActividad: '',
        });
    }, [showTaskModal, selectedTask, resetTask]);

    const handleAddTaskRHF = async (data: any) => {
        if (!selectedSpaceId) {
            addLog('Error: No se ha seleccionado una unidad de obra', 'error');
            return;
        }

        if (!selectedTemplate) {
            addLog('Error: Debes seleccionar una plantilla maestra', 'error');
            return;
        }

        if (selectedTemplateFormulaAnalysis.syntaxError) {
            addLog(`Error en fórmula de plantilla: ${selectedTemplateFormulaAnalysis.syntaxError}`, 'error');
            return;
        }

        if (selectedTemplateFormulaAnalysis.undefinedVariables.length > 0) {
            addLog(`Plantilla inválida: variables no declaradas (${selectedTemplateFormulaAnalysis.undefinedVariables.join(', ')})`, 'error');
            return;
        }

        const submittedVariables = (data?.valoresDinamicosTempo || {}) as Record<string, any>;
        const missingOnSubmit = variablesTemplate.filter((variable) => {
            const currentValue = resolveVariableValue(submittedVariables, variable);
            return currentValue === undefined || currentValue === null || currentValue === '';
        });

        if (missingOnSubmit.length > 0) {
            addLog(`Faltan variables requeridas: ${missingOnSubmit.map(v => v.label || v.id).join(', ')}`, 'error');
            return;
        }

        addLog(`Asignando lógica técnica con valores dinámicos...`, 'info');

        try {
            const valoresDinamicosNormalizados: Record<string, number> = {};
            variablesTemplate.forEach((variable) => {
                const rawValue = resolveVariableValue(submittedVariables, variable);
                const numericValue = Number(rawValue);
                const safeValue = Number.isFinite(numericValue) ? numericValue : 0;
                valoresDinamicosNormalizados[variable.id] = safeValue;
                valoresDinamicosNormalizados[variable.key] = safeValue;
            });

            const payload = {
                nombre: data.nombre,
                duracionDias: data.duracionDias,
                templateId: data.templateId,
                valoresDinamicos: JSON.stringify({
                    ...valoresDinamicosNormalizados,
                    _hasReferencialAjustado:
                        Object.values(templateInsumoOverrides || {}).some(
                            (item: any) =>
                                (item?.cantidadReal ?? '') !== '' ||
                                (item?.precioUnitario ?? '') !== ''
                        ) ||
                            (templateInsumoExcludedIds?.length || 0) > 0 ||
                            editableSummary.totalProductosPlanilla !== '' ||
                            editableSummary.totalProductosManual !== '' ||
                            editableSummary.totalHerramientas !== '' ||
                            editableSummary.totalManoObra !== '' ||
                            editableSummary.totalActividad !== ''
                            ? 1
                            : 0,
                }),
                parametrosOverride: {
                    ...valoresDinamicosNormalizados,
                    _resumenReferencial: {
                        ...economicSummaryReferencial,
                        totalProductosPlanilla: roundMoney(economicSummaryReferencial.totalProductosPlanilla),
                        totalProductosManual: roundMoney(economicSummaryReferencial.totalProductosManual),
                        totalHerramientas: roundMoney(economicSummaryReferencial.totalHerramientas),
                        totalManoObra: roundMoney(economicSummaryReferencial.totalManoObra),
                        totalActividad: roundMoney(economicSummaryReferencial.totalActividad),
                        insumosExcluidos: templateInsumoExcludedIds,
                    },
                },
                variableVinculada: selectedTemplate?.arquetipo || null,
                recursosAsignados: Array.isArray(data?.recursosTempo)
                    ? data.recursosTempo
                        .filter((r: any) => r?.tipo && r?.recursoId)
                        .map((r: any) => ({
                            tipo: r.tipo,
                            recursoId: r.recursoId,
                            cantidad: Number(r.cantidad || 0)
                        }))
                    : [],
                personalAsignado: Array.isArray(data?.personalTempo)
                    ? data.personalTempo
                        .filter((p: any) => p?.personalId)
                        .map((p: any) => ({
                            personalId: p.personalId,
                            cantidad: Number(p.cantidad || 0)
                        }))
                    : []
            };

            const endpointPath = `/spaces/${selectedSpaceId}/tasks`;
            const requestInit: RequestInit = {
                method: isEditingTask ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            };

            const primaryUrl = isEditingTask
                ? `${API_URL}/tasks/${selectedTask.id}`
                : `${API_URL}${endpointPath}`;
            const fallbackUrl = isEditingTask
                ? `${API_URL_FALLBACK}/tasks/${selectedTask.id}`
                : `${API_URL_FALLBACK}${endpointPath}`;

            let res: Response;
            try {
                res = await fetch(primaryUrl, requestInit);
            } catch (primaryError) {
                if (API_URL_FALLBACK !== API_URL) {
                    addLog('Conexión primaria no disponible. Reintentando por localhost...', 'info');
                    res = await fetch(fallbackUrl, requestInit);
                } else {
                    throw primaryError;
                }
            }

            if (res.ok) {
                addLog(
                    isEditingTask
                        ? 'Actividad actualizada correctamente. Recalculando insumos con Math.js...'
                        : 'Actividad cargada. Recalculando insumos con Math.js...',
                    'success'
                );
                setShowTaskModal(false);
                setSelectedTask(null);
                resetTask();
                setTemplateInsumoOverrides({});
                setTemplateInsumoExcludedIds([]);
                setEditableSummary({
                    totalProductosPlanilla: '',
                    totalProductosManual: '',
                    totalHerramientas: '',
                    totalManoObra: '',
                    totalActividad: '',
                });
                if (selectedProject) fetchProjectAnalysis(selectedProject.id);
                loadInitialData();
            } else {
                let errorMessage = '';
                try {
                    const errorJson = await res.json();
                    errorMessage = errorJson?.error || JSON.stringify(errorJson);
                } catch {
                    errorMessage = await res.text();
                }
                addLog(`Error al crear actividad: ${res.status} - ${errorMessage}`, 'error');
            }
        } catch (err) {
            addLog('Error crítico al crear actividad: no se pudo conectar con la API. Verifica backend en puerto 3002.', 'error');
            console.error('Error crítico al crear actividad', err);
        }
    };

    // Inspector Debug
    const [inspectData, setInspectData] = useState<{ title: string, path: string } | null>(null);
    const inspectTimerRef = useRef<any>(null);

    const startInspect = (title: string, path: string) => {
        inspectTimerRef.current = setTimeout(() => {
            setInspectData({ title, path });
            addLog(`DEBUG: Inspeccionando "${title}"`, 'info');
        }, 3000);
    };

    const stopInspect = () => {
        if (inspectTimerRef.current) clearTimeout(inspectTimerRef.current);
        setInspectData(null);
    };

    // Slash Command Logic
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === '/') {
                // Si no estamos en un input, o si estamos en uno pero queremos el menú
                const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName);
                if (!isInput) {
                    e.preventDefault();
                    setSlashMenu({ active: true, x: window.innerWidth / 2 - 150, y: 100 });
                }
            }
            if (e.key === 'Escape') {
                setSlashMenu({ active: false, x: 0, y: 0 });
                setContextMenu({ active: false, x: 0, y: 0, module: '' });
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // Close context menu on click outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (contextMenu.active) {
                setContextMenu({ active: false, x: 0, y: 0, module: '' });
            }
        };
        window.addEventListener('click', handleClickOutside);
        return () => window.removeEventListener('click', handleClickOutside);
    }, [contextMenu.active]);

    useEffect(() => {
        loadInitialData();
        addLog('Sistema DalcaMetrix Inicializado', 'info');
    }, []);

    // Reloj de sesión
    const [sessionTime, setSessionTime] = useState(new Date());
    useEffect(() => {
        const ticker = setInterval(() => setSessionTime(new Date()), 1000);
        return () => clearInterval(ticker);
    }, []);

    useEffect(() => {
        if (selectedProject) {
            fetchProjectAnalysis(selectedProject.id);
            addLog(`Análisis cargado para: ${selectedProject.nombre}`, 'info');
        } else {
            setProjectAnalysis(null);
        }
    }, [selectedProject]);

    useEffect(() => {
        const loadSpaceSegmentsForSelectedProject = async () => {
            if (!selectedProject?.id || !Array.isArray(selectedProject.espacios) || selectedProject.espacios.length === 0) {
                setSpaceSegments({});
                return;
            }

            const entries: Record<string, any[]> = {};

            await Promise.all(
                selectedProject.espacios.map(async (esp: any) => {
                    try {
                        const detalle = await fetch(`${API_URL}/spaces/${esp.id}`).then(r => r.json());
                        const segmentos = Array.isArray(detalle.subGeometrias) && detalle.subGeometrias.length > 0
                            ? detalle.subGeometrias
                            : (detalle.ancho || detalle.largo)
                                ? [{ nombre: '', ancho: detalle.ancho?.toString() || '', largo: detalle.largo?.toString() || '' }]
                                : [];
                        entries[esp.id] = segmentos;
                    } catch {
                        entries[esp.id] = [];
                    }
                })
            );

            setSpaceSegments(entries);
        };

        loadSpaceSegmentsForSelectedProject();
    }, [selectedProject]);

    useEffect(() => {
        logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [logs]);

    // Función para actualizar días según horarios seleccionados
    const updateDiasSegunHorarios = (horarios: any) => {
        const nuevosDias = [false, false, false, false, false, false, false]; // LUN a DOM (7 elementos)

        // Lunes a Viernes (índices 0-4) - solo días de semana
        if (horarios.horarioSemanalDiurno || horarios.horarioSemanalNocturno) {
            for (let i = 0; i <= 4; i++) { // Solo Lunes a Viernes
                nuevosDias[i] = true;
            }
        }

        // Sábado y Domingo (índices 5-6) - solo fines de semana
        if (horarios.horarioFindeDiurno || horarios.horarioFindeNocturno) {
            nuevosDias[5] = true; // Sábado
            nuevosDias[6] = true; // Domingo
        }

        // Si hay horarios semanales, también incluir el sábado
        if (horarios.horarioSemanalDiurno || horarios.horarioSemanalNocturno) {
            nuevosDias[5] = true; // Sábado también es parte de la semana laboral
        }

        // IMPORTANTE: No sobreescribir selecciones manuales existentes
        // Preservar las selecciones manuales que no entren en conflicto con los horarios
        for (let i = 0; i < 7; i++) {
            if (newProject.diasSeleccionados[i] && !nuevosDias[i]) {
                // Si el día estaba seleccionado manualmente y no lo marca ningún horario, mantenerlo
                // Esto permite combinaciones como LUN+MAR+FINDE
                nuevosDias[i] = newProject.diasSeleccionados[i];
            }
        }

        return nuevosDias;
    };

    // Función para actualizar horario y días automáticamente
    const updateHorarioConDias = (campo: string, valor: boolean) => {
        const nuevosHorarios = { ...newProject, [campo]: valor };
        const nuevosDias = updateDiasSegunHorarios(nuevosHorarios);
        setNewProject({ ...nuevosHorarios, diasSeleccionados: nuevosDias });
    };

    const resolveTaskId = (taskLike: any): string =>
        String(taskLike?.id || taskLike?.tareaId || '')
            .trim();

    const loadInitialData = async () => {
        setLoading(true);
        addLog('Iniciando carga de datos...', 'info');

        try {
            addLog('Cargando catálogos y plantillas...', 'info');

            const loaders = [
                { key: 'projects', path: '/projects' },
                { key: 'materials', path: '/materials' },
                { key: 'materialBrands', path: '/material-brands' },
                { key: 'materialCategories', path: '/material-categories' },
                { key: 'materialFamilies', path: '/material-families' },
                { key: 'materialSubfamilies', path: '/material-subfamilies' },
                { key: 'materialRoles', path: '/material-roles' },
                { key: 'materialTechCatalog', path: '/material-tech' },
                { key: 'equipment', path: '/equipment' },
                { key: 'templates', path: '/templates' },
                { key: 'personal', path: '/personal' },
                { key: 'distribuidores', path: '/distribuidores' },
                { key: 'especialidades', path: '/especialidades' },
            ] as const;

            const currentByKey: Record<string, any[]> = {
                projects,
                materials,
                materialBrands,
                materialCategories: materialCategoriesMaster,
                materialFamilies: materialFamiliesMaster,
                materialSubfamilies: materialSubfamiliesMaster,
                materialRoles: materialRolesMaster,
                materialTechCatalog,
                equipment,
                templates,
                personal,
                distribuidores,
                especialidades,
            };

            const criticalKeys = new Set(['projects', 'materials', 'templates', 'personal']);

            const fetchWithRetry = async (path: string, attempts = 3) => {
                let lastError: any = null;

                for (let tryIndex = 0; tryIndex < attempts; tryIndex += 1) {
                    try {
                        return await apiFetchJson(path);
                    } catch (error: any) {
                        lastError = error;
                        if (tryIndex < attempts - 1) {
                            await new Promise((resolve) => setTimeout(resolve, 300 * (tryIndex + 1)));
                        }
                    }
                }

                throw lastError || new Error(`No se pudo cargar ${path}`);
            };

            const settled = await Promise.allSettled(
                loaders.map((item) => fetchWithRetry(item.path))
            );

            const byKey: Record<string, any[]> = {};
            let failures = 0;

            settled.forEach((result, index) => {
                const key = loaders[index].key;
                if (result.status === 'fulfilled') {
                    byKey[key] = Array.isArray(result.value) ? result.value : [];
                } else {
                    failures += 1;
                    const preserved = Array.isArray(currentByKey[key]) ? currentByKey[key] : [];
                    if (criticalKeys.has(key) && preserved.length > 0) {
                        byKey[key] = preserved;
                        addLog(`Advertencia: no se pudo cargar ${key}; se mantienen ${preserved.length} registros en memoria`, 'info');
                    } else {
                        byKey[key] = [];
                        addLog(`Advertencia: no se pudo cargar ${key}`, 'error');
                    }
                }
            });

            const freshProjects = Array.isArray(byKey.projects) ? byKey.projects : [];
            setProjects(freshProjects);

            // Keep selected references synced with the latest server snapshot to avoid ghost tasks.
            if (selectedProject?.id) {
                const refreshedProject = freshProjects.find((project: any) => String(project?.id) === String(selectedProject.id));

                if (!refreshedProject) {
                    setSelectedProject(null);
                    setSelectedSpaceForManagement(null);
                    setSelectedSpace(null);
                    setSelectedTask(null);
                } else {
                    setSelectedProject(refreshedProject);

                    if (selectedSpaceForManagement?.id) {
                        const refreshedSpace = (refreshedProject.espacios || []).find(
                            (space: any) => String(space?.id) === String(selectedSpaceForManagement.id)
                        ) || null;
                        setSelectedSpaceForManagement(refreshedSpace);
                    }

                    if (selectedSpace?.id) {
                        const refreshedSpace = (refreshedProject.espacios || []).find(
                            (space: any) => String(space?.id) === String(selectedSpace.id)
                        ) || null;
                        setSelectedSpace(refreshedSpace);
                    }

                    const currentSelectedTaskId = resolveTaskId(selectedTask);
                    if (currentSelectedTaskId) {
                        const refreshedTask = (refreshedProject.espacios || [])
                            .flatMap((space: any) => (space?.tareas || []))
                            .find((task: any) => resolveTaskId(task) === currentSelectedTaskId) || null;
                        setSelectedTask(refreshedTask);
                    }
                }
            }

            setMaterials(byKey.materials || []);
            setMaterialBrands(
                (byKey.materialBrands || [])
                    .map((item: any) => normalizeCatalogLabel(item?.nombre))
                    .filter((value: string) => !!value)
            );
            setCategories(
                (byKey.materialCategories || [])
                    .map((item: any) => normalizeCatalogLabel(item?.nombre))
                    .filter((value: string) => !!value)
            );
            setMaterialCategoriesMaster(Array.isArray(byKey.materialCategories) ? byKey.materialCategories : []);
            setMaterialFamiliesMaster(Array.isArray(byKey.materialFamilies) ? byKey.materialFamilies : []);
            setMaterialSubfamiliesMaster(Array.isArray(byKey.materialSubfamilies) ? byKey.materialSubfamilies : []);
            setMaterialRolesMaster(Array.isArray(byKey.materialRoles) ? byKey.materialRoles : []);
            setMaterialTechCatalog(byKey.materialTechCatalog || []);
            setEquipment(byKey.equipment || []);
            setTemplates(byKey.templates || []);
            setPersonal(byKey.personal || []);
            const personalRows = Array.isArray(byKey.personal) ? byKey.personal : [];
            const equiposFromPersonal = Array.from(new Set(personalRows.map((p: any) => String(p?.equipo || '').trim().toUpperCase()).filter((v: string) => !!v)));
            const nivelesFromPersonal = Array.from(new Set(personalRows.map((p: any) => String(p?.nivel || '').trim().toUpperCase()).filter((v: string) => !!v)));
            if (equiposFromPersonal.length > 0) {
                setEquiposTrabajo((previous) => Array.from(new Set([...previous, ...equiposFromPersonal])));
            }
            if (nivelesFromPersonal.length > 0) {
                setNivelesTecnicos((previous) => Array.from(new Set([...previous, ...nivelesFromPersonal])));
            }
            setDistribuidores(byKey.distribuidores || []);
            setEspecialidades(byKey.especialidades || []);

            const successMsg = `Datos cargados: ${(byKey.projects || []).length} proyectos, ${(byKey.materials || []).length} materiales, ${(byKey.templates || []).length} plantillas`;
            addLog(successMsg, failures > 0 ? 'info' : 'success');

        } catch (e: any) {
            console.error('Error detallado:', e);

            if (e.name === 'AbortError') {
                addLog('ERROR: Timeout de conexión - Backend no responde', 'error');
            } else if (e.code === 'ECONNREFUSED' || String(e.message || '').includes('Failed to fetch')) {
                addLog('ERROR: Backend no iniciado o puerto 3002 no accesible', 'error');
                addLog('SOLUCIÓN: Inicia backend con "npm start" o "npm run server"', 'error');
            } else {
                addLog(`ERROR: ${e.message}`, 'error');
            }

            addLog('Verifica que el backend esté corriendo en http://127.0.0.1:3002', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchProjectAnalysis = async (id: string) => {
        try {
            const res = await fetch(`${API_URL}/projects/${id}/analysis`);
            const data = await res.json();
            setProjectAnalysis(data);
        } catch (e: any) {
            addLog(`Fallo en motor de cálculo: ${e.message}`, 'error');
        }
    };

    const handleCreateProject = async (e: React.FormEvent) => {
        e.preventDefault();
        addLog(`Intentando registrar obra: ${newProject.nombre}...`, 'info');
        try {
            // Convertir diasSeleccionados array a string JSON para la base de datos
            const projectData = {
                ...newProject,
                diasSeleccionados: JSON.stringify(newProject.diasSeleccionados)
            };

            const res = await fetch(`${API_URL}/projects`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(projectData)
            });
            if (res.ok) {
                addLog('Obra sincronizada en SQLite con éxito', 'success');
                setShowProjectModal(false);
                setNewProject({
                    nombre: '',
                    cliente: '',
                    ubicacion: '',
                    telefonoCliente: '',
                    cargoCliente: '',
                    encargadoDalca: '',
                    horarioSemanalDiurno: true,
                    horarioSemanalNocturno: false,
                    horarioFindeDiurno: false,
                    horarioFindeNocturno: false,
                    diasSeleccionados: [false, false, false, false, false, false, false, false]
                });
                setSimilarProjects([]);
                const p = await fetch(`${API_URL}/projects`).then(r => r.json());
                setProjects(p);
            } else {
                addLog('API rechazó la creación de obra', 'error');
            }
        } catch (err) {
            addLog('Error crítico de red/DB', 'error');
        }
    };

    const handleAddSpace = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedProject) return;

        const isEditing = selectedSpaceId !== null;
        const action = isEditing ? 'actualizando' : 'inyectando';
        addLog(`${action.charAt(0).toUpperCase() + action.slice(1)} geometría: ${newSpace.nombre}...`, 'info');

        const url = isEditing
            ? `${API_URL}/spaces/${selectedSpaceId}`
            : `${API_URL}/projects/${selectedProject.id}/spaces`;

        const method = isEditing ? 'PUT' : 'POST';

        const payload = {
            ...newSpace,
            subGeometrias: Array.isArray((newSpace as any).subGeometrias) ? (newSpace as any).subGeometrias : [],
        };

        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (res.ok) {
            addLog(`Espacio "${newSpace.nombre}" ${isEditing ? 'actualizado' : 'añadido'} correctamente`, 'success');
            setShowSpaceModal(false);
            setNewSpace({ nombre: '', area: '', perimetro: '', ancho: '', largo: '', perimetroModificado: false, subGeometrias: [{ nombre: '', ancho: '', largo: '' }] });
            setSelectedSpaceId(null); // Resetear el espacio seleccionado
            fetchProjectAnalysis(selectedProject.id);
            const p = await fetch(`${API_URL}/projects`).then(r => r.json());
            setProjects(p);
            // Actualizar el proyecto seleccionado con los datos actualizados
            const updatedProject = p.find((project: any) => project.id === selectedProject.id);
            if (updatedProject) {
                setSelectedProject(updatedProject);
                // Pre-cargar segmentos (tramos) en cache para cada UDO de este proyecto
                if (Array.isArray(updatedProject.espacios)) {
                    (async () => {
                        const entries: Record<string, any[]> = {};
                        await Promise.all(
                            updatedProject.espacios.map(async (esp: any) => {
                                try {
                                    const detalle = await fetch(`${API_URL}/spaces/${esp.id}`).then(r => r.json());
                                    const segmentos = Array.isArray(detalle.subGeometrias) && detalle.subGeometrias.length > 0
                                        ? detalle.subGeometrias
                                        : (detalle.ancho || detalle.largo)
                                            ? [{ nombre: '', ancho: detalle.ancho?.toString() || '', largo: detalle.largo?.toString() || '' }]
                                            : [];
                                    entries[esp.id] = segmentos;
                                } catch {
                                    // ignorar errores puntuales de carga de segmentos
                                }
                            })
                        );
                        setSpaceSegments(entries);
                    })();
                }
            }
        }
    };

    const handleDeleteSpace = async (spaceId: string) => {
        if (!selectedProject) return;

        addLog(`Eliminando geometría...`, 'info');

        try {
            const res = await fetch(`${API_URL}/spaces/${spaceId}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                addLog('Geometría eliminada correctamente', 'success');
                fetchProjectAnalysis(selectedProject.id);
                const p = await fetch(`${API_URL}/projects`).then(r => r.json());
                setProjects(p);
                // Actualizar el proyecto seleccionado con los datos actualizados
                const updatedProject = p.find((project: any) => project.id === selectedProject.id);
                if (updatedProject) {
                    setSelectedProject(updatedProject);
                }
            } else {
                addLog('Error al eliminar geometría', 'error');
            }
        } catch (err) {
            addLog('Error crítico al eliminar geometría', 'error');
        }
    };

    const handleDeleteProject = async (projectId: string) => {
        addLog(`Eliminando proyecto...`, 'info');

        try {
            const res = await fetch(`${API_URL}/projects/${projectId}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                addLog('Proyecto eliminado correctamente', 'success');
                // Si el proyecto eliminado estaba seleccionado, limpiar la selección
                if (selectedProject?.id === projectId) {
                    setSelectedProject(null);
                    setActiveTab('dashboard'); // Volver al dashboard
                }
                // Actualizar la lista de proyectos
                const p = await fetch(`${API_URL}/projects`).then(r => r.json());
                setProjects(p);
            } else {
                addLog('Error al eliminar proyecto', 'error');
            }
        } catch (err) {
            addLog('Error crítico al eliminar proyecto', 'error');
        }
    };

    const handleAddTask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedSpaceId) {
            addLog('Error: No se ha seleccionado una unidad de obra', 'error');
            return;
        }

        addLog(`Asignando lógica técnica a espacio...`, 'info');
        addLog(`Datos: ${JSON.stringify(newTask)}`, 'info');
        addLog(`Endpoint: ${API_URL}/spaces/${selectedSpaceId}/tasks`, 'info');

        try {
            const res = await fetch(`${API_URL}/spaces/${selectedSpaceId}/tasks`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newTask)
            });

            if (res.ok) {
                addLog(`Actividad cargada. Recalculando insumos...`, 'success');
                setShowTaskModal(false);
                setNewTask({ nombre: '', duracionDias: '1', templateId: '' });
                if (selectedProject) fetchProjectAnalysis(selectedProject.id);
            } else {
                const errorText = await res.text();
                addLog(`Error al crear actividad: ${res.status} - ${errorText}`, 'error');
            }
        } catch (err) {
            addLog(`Error crítico al crear actividad: ${err}`, 'error');
        }
    };

    const handleDeleteTask = async (taskId: string) => {
        const normalizedTaskId = String(taskId || '').trim();
        if (!normalizedTaskId) {
            addLog('No se pudo eliminar actividad: ID inválido.', 'error');
            return;
        }

        try {
            const res = await apiFetchWithFallback(`/tasks/${normalizedTaskId}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                addLog('Actividad eliminada correctamente', 'success');
                loadInitialData();
                if (selectedProject) fetchProjectAnalysis(selectedProject.id);
            } else {
                const err = await res.json().catch(() => ({}));
                addLog(err?.error || 'Error al eliminar actividad', 'error');
                if (res.status === 404) {
                    addLog('Se detectó una referencia desactualizada. Refrescando listado de actividades...', 'info');
                    loadInitialData();
                }
            }
        } catch (err: any) {
            addLog(`Error crítico al eliminar actividad: ${err?.message || err}`, 'error');
        }
    };

    const handleUpdateMaterial = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingMaterial?.id) {
            addLog('No se pudo guardar: material sin ID.', 'error');
            return;
        }

        try {
            const payload = normalizeMaterialPayload(editingMaterial);
            const res = await apiFetchWithFallback(`/materials/${editingMaterial.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                addLog(`Insumo actualizado: ${editingMaterial.nombre}`, 'success');
                setEditingMaterial(null);
                try {
                    const m = await apiFetchJson('/materials');
                    setMaterials(Array.isArray(m) ? m : []);
                } catch {
                    addLog('Insumo actualizado, pero no se pudo refrescar el catálogo inmediatamente.', 'info');
                }
                return;
            }

            const errorData = await res.json().catch(() => ({}));
            addLog(
                errorData?.error || `No se pudo actualizar el insumo (HTTP ${res.status}).`,
                'error'
            );
        } catch (err: any) {
            addLog(`Error crítico al actualizar insumo: ${err?.message || err}`, 'error');
        }
    };

    const handleDeleteMaterial = async (materialId: string, materialName: string) => {
        if (!confirm(`¿Estás seguro de eliminar el material "${materialName}"?`)) return;

        try {
            const res = await fetch(`${API_URL}/materials/${materialId}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                const payload = await res.json().catch(() => ({}));
                addLog(payload?.message || `Insumo enviado a papelera: ${materialName}`, 'success');
                const m = await fetch(`${API_URL}/materials`).then(r => r.json());
                setMaterials(m);
            } else {
                const errorData = await res.json().catch(() => ({}));
                addLog(errorData?.error || 'Error al enviar insumo a papelera', 'error');
            }
        } catch {
            addLog('Error crítico al eliminar material', 'error');
        }
    };

    const handleMoveMaterialInSubgroup = async (
        materialId: string,
        subgroupItems: any[],
        direction: 'UP' | 'DOWN'
    ) => {
        const current = Array.isArray(subgroupItems) ? subgroupItems : [];
        const currentIndex = current.findIndex((item: any) => String(item?.id) === String(materialId));
        if (currentIndex < 0) return;

        const targetIndex = direction === 'UP' ? currentIndex - 1 : currentIndex + 1;
        if (targetIndex < 0 || targetIndex >= current.length) {
            addLog(direction === 'UP' ? 'El insumo ya está en la primera posición.' : 'El insumo ya está en la última posición.', 'info');
            return;
        }

        const reordered = [...current];
        const temp = reordered[currentIndex];
        reordered[currentIndex] = reordered[targetIndex];
        reordered[targetIndex] = temp;

        const updates = reordered.map((item: any, index: number) => ({
            id: String(item?.id || ''),
            ordenCatalogo: (index + 1) * 10,
        }));

        try {
            const res = await fetch(`${API_URL}/materials/reorder`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ updates }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                addLog(errorData?.error || 'No se pudo reordenar el catálogo.', 'error');
                return;
            }

            const m = await fetch(`${API_URL}/materials`).then(r => r.json());
            setMaterials(Array.isArray(m) ? m : []);
            addLog('Orden de insumos actualizado.', 'success');
        } catch (err: any) {
            addLog(`Error al reordenar insumos: ${err?.message || err}`, 'error');
        }
    };

    const buildMaterialSubgroupKey = (family: any, subfamily: any) => {
        return `${String(family || 'OTROS')}::${String(subfamily || 'GENERAL')}`;
    };

    const persistMaterialReorder = async (orderedItems: any[]) => {
        const safeItems = Array.isArray(orderedItems) ? orderedItems : [];
        if (materialReorderInFlightRef.current) {
            materialReorderPendingRef.current = safeItems;
            return;
        }

        materialReorderInFlightRef.current = true;

        const updates = safeItems.map((item: any, index: number) => ({
            id: String(item?.id || ''),
            ordenCatalogo: (index + 1) * 10,
        }));

        try {
            const res = await fetch(`${API_URL}/materials/reorder`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ updates }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                addLog(errorData?.error || 'No se pudo reordenar el catálogo.', 'error');
                return;
            }

            const m = await fetch(`${API_URL}/materials`).then(r => r.json());
            setMaterials(Array.isArray(m) ? m : []);
            addLog('Orden de insumos actualizado.', 'success');
        } catch (err: any) {
            addLog(`Error al reordenar insumos: ${err?.message || err}`, 'error');
        } finally {
            materialReorderInFlightRef.current = false;
            const pending = materialReorderPendingRef.current;
            materialReorderPendingRef.current = null;
            if (pending && pending.length) {
                void persistMaterialReorder(pending);
            }
        }
    };

    const updatePointerOverFromPoint = (clientX: number, clientY: number) => {
        const dragging = pointerDragMaterialRef.current;
        if (!dragging) return;

        const el = document.elementFromPoint(clientX, clientY) as (HTMLElement | null);
        const card = el?.closest?.('[data-material-card="1"]') as (HTMLElement | null);
        if (!card) return;

        const overId = String(card.dataset.materialId || '');
        const overKey = String(card.dataset.subgroupKey || '');
        if (!overId || !overKey) return;
        if (overKey !== dragging.subgroupKey) return;

        pointerOverMaterialRef.current = { materialId: overId, subgroupKey: overKey };
        setPointerOverMaterialId(overId);
    };

    const endPointerMaterialDrag = async () => {
        const dragging = pointerDragMaterialRef.current;
        const over = pointerOverMaterialRef.current;

        pointerDragMaterialRef.current = null;
        pointerOverMaterialRef.current = null;
        setPointerDraggingMaterialId(null);
        setPointerOverMaterialId(null);

        try {
            document.body.style.userSelect = previousUserSelectRef.current || '';
        } catch {
            // noop
        }

        if (!dragging || !over) return;
        if (dragging.subgroupKey !== over.subgroupKey) {
            addLog('Solo se puede reordenar dentro de la misma subfamilia.', 'info');
            return;
        }
        if (String(dragging.materialId) === String(over.materialId)) return;

        const current = materialSubgroupItemsRef.current[dragging.subgroupKey] || dragging.subgroupItems || [];
        const fromIndex = current.findIndex((it: any) => String(it?.id) === String(dragging.materialId));
        const toIndexRaw = current.findIndex((it: any) => String(it?.id) === String(over.materialId));
        if (fromIndex < 0 || toIndexRaw < 0) return;
        if (fromIndex === toIndexRaw) return;

        const reordered = [...current];
        const [moved] = reordered.splice(fromIndex, 1);
        const toIndex = fromIndex < toIndexRaw ? toIndexRaw - 1 : toIndexRaw;
        reordered.splice(toIndex, 0, moved);
        await persistMaterialReorder(reordered);
    };

    const beginPointerMaterialDrag = (
        e: React.PointerEvent,
        materialId: string,
        subgroupKey: string,
        subgroupItems: any[],
    ) => {
        e.preventDefault();
        e.stopPropagation();

        pointerDragMaterialRef.current = {
            materialId: String(materialId),
            subgroupKey,
            subgroupItems: Array.isArray(subgroupItems) ? subgroupItems : [],
        };
        pointerOverMaterialRef.current = { materialId: String(materialId), subgroupKey };
        setPointerDraggingMaterialId(String(materialId));
        setPointerOverMaterialId(String(materialId));

        try {
            previousUserSelectRef.current = document.body.style.userSelect || '';
            document.body.style.userSelect = 'none';
        } catch {
            // noop
        }

        const target = e.currentTarget as HTMLElement;
        try {
            target.setPointerCapture(e.pointerId);
        } catch {
            // noop
        }
    };

    const handleCreateStaff = async (e: React.FormEvent) => {
        e.preventDefault();
        addLog(`Registrando especialista: ${newStaff.nombre}...`, 'info');
        try {
            const res = await fetch(`${API_URL}/personal`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newStaff)
            });
            if (res.ok) {
                addLog('Especialista dado de alta en el sistema', 'success');
                setShowStaffModal(false);
                setNewStaff({
                    nombre: '',
                    carnet: '',
                    equipo: 'OPERATIVO',
                    nivel: 'JOURNEYMAN',
                    especialidadId: '',
                    certificacion: '',
                    puntuacion: '5',
                    costoDia: '0'
                });
                const pers = await fetch(`${API_URL}/personal`).then(r => r.json());
                setPersonal(pers);
            } else {
                const err = await res.json().catch(() => ({}));
                addLog(err?.error || 'No se pudo registrar personal', 'error');
            }
        } catch (err: any) {
            addLog(`Error al registrar personal: ${err?.message || err}`, 'error');
        }
    };

    const handleCreateEquipment = async (e: React.FormEvent) => {
        e.preventDefault();
        addLog(`Registrando herramienta/equipo: ${newEquipment.nombre}...`, 'info');
        try {
            const res = await fetch(`${API_URL}/equipment`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newEquipment)
            });

            if (res.ok) {
                addLog('Herramienta/equipo registrado', 'success');
                setShowEquipmentModal(false);
                setNewEquipment({
                    codigo: '',
                    nombre: '',
                    categoria: '',
                    tarifaDiaria: '0',
                    tipoPertenencia: 'ALQUILADO',
                    descripcion: ''
                });
                setEditingEquipment(null);
                loadInitialData();
            } else {
                const err = await res.json().catch(() => ({}));
                addLog(err?.error || 'No se pudo registrar herramienta/equipo', 'error');
            }
        } catch (err: any) {
            addLog(`Error al registrar herramienta/equipo: ${err?.message || err}`, 'error');
        }
    };

    const handleUpdateEquipment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingEquipment?.id) return;

        addLog(`Actualizando herramienta/equipo: ${newEquipment.nombre}...`, 'info');
        try {
            const res = await fetch(`${API_URL}/equipment/${editingEquipment.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newEquipment)
            });

            if (res.ok) {
                addLog('Herramienta/equipo actualizado', 'success');
                setShowEquipmentModal(false);
                setEditingEquipment(null);
                setNewEquipment({
                    codigo: '',
                    nombre: '',
                    categoria: '',
                    tarifaDiaria: '0',
                    tipoPertenencia: 'ALQUILADO',
                    descripcion: ''
                });
                loadInitialData();
            } else {
                const err = await res.json().catch(() => ({}));
                addLog(err?.error || 'No se pudo actualizar herramienta/equipo', 'error');
            }
        } catch (err: any) {
            addLog(`Error al actualizar herramienta/equipo: ${err?.message || err}`, 'error');
        }
    };

    const handleDeleteEquipment = async (equipmentId: string, equipmentName: string) => {
        if (!confirm(`¿Estás seguro de eliminar "${equipmentName}"?`)) return;

        try {
            const res = await fetch(`${API_URL}/equipment/${equipmentId}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                addLog(`Herramienta/equipo eliminado: ${equipmentName}`, 'success');
                loadInitialData();
            } else {
                const err = await res.json().catch(() => ({}));
                addLog(err?.error || 'No se pudo eliminar herramienta/equipo', 'error');
            }
        } catch (err: any) {
            addLog(`Error al eliminar herramienta/equipo: ${err?.message || err}`, 'error');
        }
    };

    const normalizeMaterialName = (value: string) =>
        (value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

    const normalizeCatalogLabel = (value: any) =>
        String(value || '')
            .trim()
            .replace(/\s+/g, ' ')
            .toUpperCase();

    const handleCreateMaterialBrand = async () => {
        const raw = prompt('Ingrese nueva MARCA/FABR:');
        if (raw === null) return;

        const normalized = normalizeCatalogLabel(raw);
        if (!normalized) {
            addLog('La marca/fabricante no puede estar vacía.', 'error');
            return;
        }

        try {
            const res = await apiFetchWithFallback('/material-brands', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nombre: normalized }),
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                addLog(err?.error || `No se pudo crear marca/fabricante (HTTP ${res.status})`, 'error');
                return;
            }

            const brands = await apiFetchJson('/material-brands');
            setMaterialBrands(
                (Array.isArray(brands) ? brands : [])
                    .map((item: any) => normalizeCatalogLabel(item?.nombre))
                    .filter((value: string) => !!value)
            );

            setNewMaterial((prev: any) => ({ ...prev, marca: normalized }));
            setEditingMaterial((prev: any) => (prev ? { ...prev, marca: normalized } : prev));
            addLog(`Marca/Fabr registrada: ${normalized}`, 'success');
        } catch (err: any) {
            addLog(`Error al crear marca/fabricante: ${err?.message || err}`, 'error');
        }
    };

    const handleRenameMaterialBrand = async (currentValue?: any) => {
        const current = normalizeCatalogLabel(
            currentValue || editingMaterial?.marca || newMaterial?.marca || ''
        );
        if (!current) {
            addLog('Seleccione una marca/fabricante para renombrar.', 'info');
            return;
        }

        const rawNext = prompt('Nuevo nombre para MARCA/FABR:', current);
        if (rawNext === null) return;
        const next = normalizeCatalogLabel(rawNext);
        if (!next) {
            addLog('El nuevo nombre no puede estar vacío.', 'error');
            return;
        }

        const target = (materialBrandOptions || []).find((value) => value === current);
        if (!target) {
            addLog('La marca/fabricante seleccionada no existe en el catálogo persistente.', 'error');
            return;
        }

        try {
            const catalogRows = await apiFetchJson('/material-brands');
            const row = (Array.isArray(catalogRows) ? catalogRows : []).find(
                (item: any) => normalizeCatalogLabel(item?.nombre) === target
            );

            if (!row?.id) {
                addLog('No se pudo ubicar la marca/fabricante en BD para renombrar.', 'error');
                return;
            }

            const res = await apiFetchWithFallback(`/material-brands/${row.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nombre: next }),
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                addLog(err?.error || `No se pudo renombrar marca/fabricante (HTTP ${res.status})`, 'error');
                return;
            }

            const [brands, mats] = await Promise.all([
                apiFetchJson('/material-brands'),
                apiFetchJson('/materials'),
            ]);

            setMaterialBrands(
                (Array.isArray(brands) ? brands : [])
                    .map((item: any) => normalizeCatalogLabel(item?.nombre))
                    .filter((value: string) => !!value)
            );
            setMaterials(Array.isArray(mats) ? mats : []);
            setNewMaterial((prev: any) => ({
                ...prev,
                marca: normalizeCatalogLabel(prev?.marca) === current ? next : prev?.marca,
            }));
            setEditingMaterial((prev: any) =>
                prev
                    ? {
                        ...prev,
                        marca: normalizeCatalogLabel(prev?.marca) === current ? next : prev?.marca,
                    }
                    : prev
            );
            addLog(`Marca/Fabr actualizada en BD: ${current} -> ${next}`, 'success');
        } catch (err: any) {
            addLog(`Error al renombrar marca/fabricante: ${err?.message || err}`, 'error');
        }
    };

    const handleDeleteMaterialBrand = async (currentValue?: any) => {
        const current = normalizeCatalogLabel(
            currentValue || editingMaterial?.marca || newMaterial?.marca || ''
        );
        if (!current) {
            addLog('Seleccione una marca/fabricante para eliminar.', 'info');
            return;
        }

        if (!confirm(`¿Eliminar MARCA/FABR "${current}" del catálogo normalizado?`)) return;

        try {
            const catalogRows = await apiFetchJson('/material-brands');
            const row = (Array.isArray(catalogRows) ? catalogRows : []).find(
                (item: any) => normalizeCatalogLabel(item?.nombre) === current
            );

            if (!row?.id) {
                addLog('No se encontró la marca/fabricante en BD.', 'error');
                return;
            }

            const res = await apiFetchWithFallback(`/material-brands/${row.id}`, {
                method: 'DELETE',
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                addLog(err?.error || `No se pudo eliminar marca/fabricante (HTTP ${res.status})`, 'error');
                return;
            }

            const brands = await apiFetchJson('/material-brands');
            setMaterialBrands(
                (Array.isArray(brands) ? brands : [])
                    .map((item: any) => normalizeCatalogLabel(item?.nombre))
                    .filter((value: string) => !!value)
            );
            setNewMaterial((prev: any) => ({
                ...prev,
                marca: normalizeCatalogLabel(prev?.marca) === current ? '' : prev?.marca,
            }));
            setEditingMaterial((prev: any) =>
                prev
                    ? {
                        ...prev,
                        marca: normalizeCatalogLabel(prev?.marca) === current ? '' : prev?.marca,
                    }
                    : prev
            );
            addLog(`Marca/Fabr eliminada del catálogo BD: ${current}`, 'success');
        } catch (err: any) {
            addLog(`Error al eliminar marca/fabricante: ${err?.message || err}`, 'error');
        }
    };

    const refreshMaterialTaxonomyCatalogs = async () => {
        const [cats, fams, subs, roles] = await Promise.all([
            apiFetchJson('/material-categories'),
            apiFetchJson('/material-families'),
            apiFetchJson('/material-subfamilies'),
            apiFetchJson('/material-roles'),
        ]);

        setMaterialCategoriesMaster(Array.isArray(cats) ? cats : []);

        setCategories(
            (Array.isArray(cats) ? cats : [])
                .map((item: any) => normalizeCatalogLabel(item?.nombre))
                .filter((value: string) => !!value)
        );
        setMaterialFamiliesMaster(Array.isArray(fams) ? fams : []);
        setMaterialSubfamiliesMaster(Array.isArray(subs) ? subs : []);
        setMaterialRolesMaster(Array.isArray(roles) ? roles : []);
    };

    const refreshTaxonomyAndMaterials = async (reloadMaterials = false) => {
        await refreshMaterialTaxonomyCatalogs();
        if (!reloadMaterials) return;
        const mats = await apiFetchJson('/materials');
        setMaterials(Array.isArray(mats) ? mats : []);
    };

    const handleAdminCreateCategory = async () => {
        const nombre = normalizeCatalogLabel(taxonomyDraft.categoryName);
        if (!nombre) return addLog('Ingresa nombre de categoría.', 'error');
        try {
            const res = await apiFetchWithFallback('/material-categories', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
                    nombre,
                    descripcionAyuda: String(taxonomyDraft.categoryDescription || '').trim() || null,
                })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo crear categoría', 'error');
            }
            await refreshTaxonomyAndMaterials(false);
            setTaxonomyDraft((prev) => ({ ...prev, categoryName: '', categoryDescription: '' }));
            addLog(`Categoría creada: ${nombre}`, 'success');
        } catch (err: any) {
            addLog(`Error creando categoría: ${err?.message || err}`, 'error');
        }
    };

    const handleAdminRenameCategory = async (row: any) => {
        const current = normalizeCatalogLabel(row?.nombre);
        if (!current || !row?.id) return;
        const raw = prompt('Nuevo nombre para categoría:', current);
        if (raw === null) return;
        const nombre = normalizeCatalogLabel(raw);
        if (!nombre) return addLog('El nuevo nombre de categoría no puede estar vacío.', 'error');
        const rawDesc = prompt('Descripción breve de ayuda para categoría:', String(row?.descripcionAyuda || ''));
        if (rawDesc === null) return;
        try {
            const res = await apiFetchWithFallback(`/material-categories/${row.id}`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
                    nombre,
                    descripcionAyuda: String(rawDesc || '').trim() || null,
                })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo renombrar categoría', 'error');
            }
            await refreshTaxonomyAndMaterials(true);
            addLog(`Categoría actualizada: ${current} -> ${nombre}`, 'success');
        } catch (err: any) {
            addLog(`Error renombrando categoría: ${err?.message || err}`, 'error');
        }
    };

    const handleAdminDeleteCategory = async (row: any) => {
        const current = normalizeCatalogLabel(row?.nombre);
        if (!current || !row?.id) return;
        if (!confirm(`¿Eliminar categoría "${current}"?`)) return;
        try {
            const res = await apiFetchWithFallback(`/material-categories/${row.id}`, { method: 'DELETE' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo eliminar categoría', 'error');
            }
            await refreshTaxonomyAndMaterials(false);
            addLog(`Categoría eliminada: ${current}`, 'success');
        } catch (err: any) {
            addLog(`Error eliminando categoría: ${err?.message || err}`, 'error');
        }
    };

    const handleAdminCreateFamily = async () => {
        const nombre = normalizeCatalogLabel(taxonomyDraft.familyName);
        if (!nombre) return addLog('Ingresa nombre de familia.', 'error');
        try {
            const res = await apiFetchWithFallback('/material-families', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nombre,
                    categoriaId: taxonomyDraft.familyCategoryId || null,
                    descripcionAyuda: String(taxonomyDraft.familyDescription || '').trim() || null,
                })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo crear familia', 'error');
            }
            await refreshTaxonomyAndMaterials(false);
            setTaxonomyDraft((prev) => ({ ...prev, familyName: '', familyDescription: '' }));
            addLog(`Familia creada: ${nombre}`, 'success');
        } catch (err: any) {
            addLog(`Error creando familia: ${err?.message || err}`, 'error');
        }
    };

    const handleAdminRenameFamily = async (row: any) => {
        const current = normalizeCatalogLabel(row?.nombre);
        if (!current || !row?.id) return;
        const raw = prompt('Nuevo nombre para familia:', current);
        if (raw === null) return;
        const nombre = normalizeCatalogLabel(raw);
        if (!nombre) return addLog('El nuevo nombre de familia no puede estar vacío.', 'error');
        const rawDesc = prompt('Descripción breve de ayuda para familia:', String(row?.descripcionAyuda || ''));
        if (rawDesc === null) return;
        try {
            const res = await apiFetchWithFallback(`/material-families/${row.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nombre,
                    categoriaId: row?.categoriaId || null,
                    descripcionAyuda: String(rawDesc || '').trim() || null,
                })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo renombrar familia', 'error');
            }
            await refreshTaxonomyAndMaterials(true);
            addLog(`Familia actualizada: ${current} -> ${nombre}`, 'success');
        } catch (err: any) {
            addLog(`Error renombrando familia: ${err?.message || err}`, 'error');
        }
    };

    const handleAdminDeleteFamily = async (row: any) => {
        const current = normalizeCatalogLabel(row?.nombre);
        if (!current || !row?.id) return;
        if (!confirm(`¿Eliminar familia "${current}"?`)) return;
        try {
            const res = await apiFetchWithFallback(`/material-families/${row.id}`, { method: 'DELETE' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo eliminar familia', 'error');
            }
            await refreshTaxonomyAndMaterials(false);
            addLog(`Familia eliminada: ${current}`, 'success');
        } catch (err: any) {
            addLog(`Error eliminando familia: ${err?.message || err}`, 'error');
        }
    };

    const handleAdminCreateSubfamily = async () => {
        const nombre = normalizeCatalogLabel(taxonomyDraft.subfamilyName);
        if (!nombre) return addLog('Ingresa nombre de subfamilia.', 'error');
        try {
            const res = await apiFetchWithFallback('/material-subfamilies', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nombre,
                    familiaId: taxonomyDraft.subfamilyFamilyId || null,
                    descripcionAyuda: String(taxonomyDraft.subfamilyDescription || '').trim() || null,
                })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo crear subfamilia', 'error');
            }
            await refreshTaxonomyAndMaterials(false);
            setTaxonomyDraft((prev) => ({ ...prev, subfamilyName: '', subfamilyDescription: '' }));
            addLog(`Subfamilia creada: ${nombre}`, 'success');
        } catch (err: any) {
            addLog(`Error creando subfamilia: ${err?.message || err}`, 'error');
        }
    };

    const handleAdminRenameSubfamily = async (row: any) => {
        const current = normalizeCatalogLabel(row?.nombre);
        if (!current || !row?.id) return;
        const raw = prompt('Nuevo nombre para subfamilia:', current);
        if (raw === null) return;
        const nombre = normalizeCatalogLabel(raw);
        if (!nombre) return addLog('El nuevo nombre de subfamilia no puede estar vacío.', 'error');
        const rawDesc = prompt('Descripción breve de ayuda para subfamilia:', String(row?.descripcionAyuda || ''));
        if (rawDesc === null) return;
        try {
            const res = await apiFetchWithFallback(`/material-subfamilies/${row.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nombre,
                    familiaId: row?.familiaId || null,
                    descripcionAyuda: String(rawDesc || '').trim() || null,
                })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo renombrar subfamilia', 'error');
            }
            await refreshTaxonomyAndMaterials(true);
            addLog(`Subfamilia actualizada: ${current} -> ${nombre}`, 'success');
        } catch (err: any) {
            addLog(`Error renombrando subfamilia: ${err?.message || err}`, 'error');
        }
    };

    const handleAdminDeleteSubfamily = async (row: any) => {
        const current = normalizeCatalogLabel(row?.nombre);
        if (!current || !row?.id) return;
        if (!confirm(`¿Eliminar subfamilia "${current}"?`)) return;
        try {
            const res = await apiFetchWithFallback(`/material-subfamilies/${row.id}`, { method: 'DELETE' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo eliminar subfamilia', 'error');
            }
            await refreshTaxonomyAndMaterials(false);
            addLog(`Subfamilia eliminada: ${current}`, 'success');
        } catch (err: any) {
            addLog(`Error eliminando subfamilia: ${err?.message || err}`, 'error');
        }
    };

    const handleAdminCreateRole = async () => {
        const codigo = normalizeRolRecetaUi(taxonomyDraft.roleCode);
        if (!codigo) return addLog('Ingresa código de rol.', 'error');
        try {
            const res = await apiFetchWithFallback('/material-roles', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
                    codigo,
                    descripcionAyuda: String(taxonomyDraft.roleDescription || '').trim() || null,
                })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo crear rol', 'error');
            }
            await refreshTaxonomyAndMaterials(false);
            setTaxonomyDraft((prev) => ({ ...prev, roleCode: '', roleDescription: '' }));
            addLog(`Rol creado: ${codigo}`, 'success');
        } catch (err: any) {
            addLog(`Error creando rol: ${err?.message || err}`, 'error');
        }
    };

    const handleAdminRenameRole = async (row: any) => {
        const current = normalizeRolRecetaUi(row?.codigo || row?.nombre);
        if (!current || !row?.id) return;
        const raw = prompt('Nuevo código para rol:', current);
        if (raw === null) return;
        const codigo = normalizeRolRecetaUi(raw);
        if (!codigo) return addLog('El nuevo código de rol no puede estar vacío.', 'error');
        const rawDesc = prompt('Descripción breve de ayuda para rol:', String(row?.descripcionAyuda || ''));
        if (rawDesc === null) return;
        try {
            const res = await apiFetchWithFallback(`/material-roles/${row.id}`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
                    codigo,
                    descripcionAyuda: String(rawDesc || '').trim() || null,
                })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo renombrar rol', 'error');
            }
            await refreshTaxonomyAndMaterials(true);
            addLog(`Rol actualizado: ${current} -> ${codigo}`, 'success');
        } catch (err: any) {
            addLog(`Error renombrando rol: ${err?.message || err}`, 'error');
        }
    };

    const handleAdminDeleteRole = async (row: any) => {
        const current = normalizeRolRecetaUi(row?.codigo || row?.nombre);
        if (!current || !row?.id) return;
        if (!confirm(`¿Eliminar rol "${current}"?`)) return;
        try {
            const res = await apiFetchWithFallback(`/material-roles/${row.id}`, { method: 'DELETE' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo eliminar rol', 'error');
            }
            await refreshTaxonomyAndMaterials(false);
            addLog(`Rol eliminado: ${current}`, 'success');
        } catch (err: any) {
            addLog(`Error eliminando rol: ${err?.message || err}`, 'error');
        }
    };

    const buildCategoryGraphText = (categoryRow: any): string => {
        const categoryName = String(categoryRow?.nombre || 'CATEGORIA').trim() || 'CATEGORIA';
        const categoryId = String(categoryRow?.id || '').trim();
        if (!categoryId) return `${categoryName}\n└─ (sin relación estructural definida)`;

        const families = (materialFamiliesMaster || [])
            .filter((family: any) => String(family?.categoriaId || '') === categoryId)
            .sort((a: any, b: any) => String(a?.nombre || '').localeCompare(String(b?.nombre || '')));

        if (!families.length) {
            return `${categoryName}\n└─ (sin familias vinculadas)`;
        }

        const lines: string[] = [categoryName];
        families.forEach((family: any, familyIndex: number) => {
            const familyName = String(family?.nombre || 'FAMILIA').trim() || 'FAMILIA';
            const isLastFamily = familyIndex === families.length - 1;
            const familyPrefix = isLastFamily ? '└─' : '├─';

            lines.push(`${familyPrefix} ${familyName}`);

            const subfamilies = (materialSubfamiliesMaster || [])
                .filter((sub: any) => String(sub?.familiaId || '') === String(family?.id || ''))
                .sort((a: any, b: any) => String(a?.nombre || '').localeCompare(String(b?.nombre || '')));

            if (!subfamilies.length) return;

            subfamilies.forEach((sub: any, subIndex: number) => {
                const subName = String(sub?.nombre || 'SUBFAMILIA').trim() || 'SUBFAMILIA';
                const isLastSub = subIndex === subfamilies.length - 1;
                const branchIndent = isLastFamily ? '   ' : '│  ';
                const subPrefix = isLastSub ? '└─' : '├─';
                lines.push(`${branchIndent}${subPrefix} ${subName}`);
            });
        });

        return lines.join('\n');
    };

    const taxonomySelectionContext = (source: 'new' | 'edit') => {
        const isEdit = source === 'edit';
        const model = isEdit ? editingMaterial : newMaterial;
        return {
            source,
            categoria: normalizeCatalogLabel(model?.categoria),
            familia: normalizeCatalogLabel(model?.familiaTecnica),
            subfamilia: normalizeCatalogLabel(model?.subfamiliaTecnica),
            rol: normalizeRolRecetaUi(model?.rolRecetaSugerido),
        };
    };

    const updateTaxonomySelection = (source: 'new' | 'edit', patch: Record<string, any>) => {
        if (source === 'edit') {
            setEditingMaterial((prev: any) => (prev ? { ...prev, ...patch } : prev));
            return;
        }
        setNewMaterial((prev: any) => ({ ...prev, ...patch }));
    };

    const handleCreateMaterialCategory = async (source: 'new' | 'edit') => {
        const raw = prompt('Nueva CATEGORÍA técnica:');
        if (raw === null) return;
        const nombre = normalizeCatalogLabel(raw);
        if (!nombre) return addLog('La categoría no puede estar vacía.', 'error');

        try {
            const res = await apiFetchWithFallback('/material-categories', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo crear categoría técnica', 'error');
            }
            await refreshMaterialTaxonomyCatalogs();
            updateTaxonomySelection(source, { categoria: nombre });
            addLog(`Categoría técnica registrada: ${nombre}`, 'success');
        } catch (err: any) {
            addLog(`Error al crear categoría técnica: ${err?.message || err}`, 'error');
        }
    };

    const handleRenameMaterialCategory = async (source: 'new' | 'edit') => {
        const current = taxonomySelectionContext(source).categoria;
        if (!current) return addLog('Selecciona una categoría para renombrar.', 'info');
        const raw = prompt('Nuevo nombre para CATEGORÍA técnica:', current);
        if (raw === null) return;
        const nombre = normalizeCatalogLabel(raw);
        if (!nombre) return addLog('El nuevo nombre de categoría no puede estar vacío.', 'error');

        try {
            const rows = await apiFetchJson('/material-categories');
            const row = (Array.isArray(rows) ? rows : []).find((item: any) => normalizeCatalogLabel(item?.nombre) === current);
            if (!row?.id) return addLog('No se encontró la categoría en catálogo maestro.', 'error');

            const res = await apiFetchWithFallback(`/material-categories/${row.id}`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo renombrar categoría técnica', 'error');
            }

            const mats = await apiFetchJson('/materials');
            setMaterials(Array.isArray(mats) ? mats : []);
            await refreshMaterialTaxonomyCatalogs();
            updateTaxonomySelection(source, { categoria: nombre });
            addLog(`Categoría técnica actualizada: ${current} -> ${nombre}`, 'success');
        } catch (err: any) {
            addLog(`Error al renombrar categoría técnica: ${err?.message || err}`, 'error');
        }
    };

    const handleDeleteMaterialCategory = async (source: 'new' | 'edit') => {
        const current = taxonomySelectionContext(source).categoria;
        if (!current) return addLog('Selecciona una categoría para eliminar.', 'info');
        if (!confirm(`¿Eliminar CATEGORÍA técnica "${current}"?`)) return;

        try {
            const rows = await apiFetchJson('/material-categories');
            const row = (Array.isArray(rows) ? rows : []).find((item: any) => normalizeCatalogLabel(item?.nombre) === current);
            if (!row?.id) return addLog('No se encontró la categoría en catálogo maestro.', 'error');

            const res = await apiFetchWithFallback(`/material-categories/${row.id}`, { method: 'DELETE' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo eliminar categoría técnica', 'error');
            }

            await refreshMaterialTaxonomyCatalogs();
            updateTaxonomySelection(source, { categoria: '' });
            addLog(`Categoría técnica eliminada: ${current}`, 'success');
        } catch (err: any) {
            addLog(`Error al eliminar categoría técnica: ${err?.message || err}`, 'error');
        }
    };

    const handleCreateMaterialFamily = async (source: 'new' | 'edit') => {
        const ctx = taxonomySelectionContext(source);
        const raw = prompt('Nueva FAMILIA técnica:');
        if (raw === null) return;
        const nombre = normalizeCatalogLabel(raw);
        if (!nombre) return addLog('La familia técnica no puede estar vacía.', 'error');

        try {
            const res = await apiFetchWithFallback('/material-families', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nombre, categoriaNombre: ctx.categoria || null })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo crear familia técnica', 'error');
            }

            await refreshMaterialTaxonomyCatalogs();
            updateTaxonomySelection(source, { familiaTecnica: nombre });
            addLog(`Familia técnica registrada: ${nombre}`, 'success');
        } catch (err: any) {
            addLog(`Error al crear familia técnica: ${err?.message || err}`, 'error');
        }
    };

    const handleRenameMaterialFamily = async (source: 'new' | 'edit') => {
        const ctx = taxonomySelectionContext(source);
        const current = ctx.familia;
        if (!current) return addLog('Selecciona una familia para renombrar.', 'info');
        const raw = prompt('Nuevo nombre para FAMILIA técnica:', current);
        if (raw === null) return;
        const nombre = normalizeCatalogLabel(raw);
        if (!nombre) return addLog('El nuevo nombre de familia no puede estar vacío.', 'error');

        try {
            const rows = await apiFetchJson('/material-families');
            const row = (Array.isArray(rows) ? rows : []).find((item: any) => normalizeCatalogLabel(item?.nombre) === current);
            if (!row?.id) return addLog('No se encontró la familia en catálogo maestro.', 'error');

            const res = await apiFetchWithFallback(`/material-families/${row.id}`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nombre, categoriaNombre: ctx.categoria || null })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo renombrar familia técnica', 'error');
            }

            const mats = await apiFetchJson('/materials');
            setMaterials(Array.isArray(mats) ? mats : []);
            await refreshMaterialTaxonomyCatalogs();
            updateTaxonomySelection(source, { familiaTecnica: nombre });
            addLog(`Familia técnica actualizada: ${current} -> ${nombre}`, 'success');
        } catch (err: any) {
            addLog(`Error al renombrar familia técnica: ${err?.message || err}`, 'error');
        }
    };

    const handleDeleteMaterialFamily = async (source: 'new' | 'edit') => {
        const current = taxonomySelectionContext(source).familia;
        if (!current) return addLog('Selecciona una familia para eliminar.', 'info');
        if (!confirm(`¿Eliminar FAMILIA técnica "${current}"?`)) return;

        try {
            const rows = await apiFetchJson('/material-families');
            const row = (Array.isArray(rows) ? rows : []).find((item: any) => normalizeCatalogLabel(item?.nombre) === current);
            if (!row?.id) return addLog('No se encontró la familia en catálogo maestro.', 'error');

            const res = await apiFetchWithFallback(`/material-families/${row.id}`, { method: 'DELETE' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo eliminar familia técnica', 'error');
            }

            await refreshMaterialTaxonomyCatalogs();
            updateTaxonomySelection(source, { familiaTecnica: '' });
            addLog(`Familia técnica eliminada: ${current}`, 'success');
        } catch (err: any) {
            addLog(`Error al eliminar familia técnica: ${err?.message || err}`, 'error');
        }
    };

    const handleCreateMaterialSubfamily = async (source: 'new' | 'edit') => {
        const ctx = taxonomySelectionContext(source);
        const raw = prompt('Nueva SUBFAMILIA técnica:');
        if (raw === null) return;
        const nombre = normalizeCatalogLabel(raw);
        if (!nombre) return addLog('La subfamilia técnica no puede estar vacía.', 'error');

        try {
            const res = await apiFetchWithFallback('/material-subfamilies', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nombre, familiaNombre: ctx.familia || null })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo crear subfamilia técnica', 'error');
            }

            await refreshMaterialTaxonomyCatalogs();
            updateTaxonomySelection(source, { subfamiliaTecnica: nombre });
            addLog(`Subfamilia técnica registrada: ${nombre}`, 'success');
        } catch (err: any) {
            addLog(`Error al crear subfamilia técnica: ${err?.message || err}`, 'error');
        }
    };

    const handleRenameMaterialSubfamily = async (source: 'new' | 'edit') => {
        const ctx = taxonomySelectionContext(source);
        const current = ctx.subfamilia;
        if (!current) return addLog('Selecciona una subfamilia para renombrar.', 'info');
        const raw = prompt('Nuevo nombre para SUBFAMILIA técnica:', current);
        if (raw === null) return;
        const nombre = normalizeCatalogLabel(raw);
        if (!nombre) return addLog('El nuevo nombre de subfamilia no puede estar vacío.', 'error');

        try {
            const rows = await apiFetchJson('/material-subfamilies');
            const row = (Array.isArray(rows) ? rows : []).find((item: any) => normalizeCatalogLabel(item?.nombre) === current);
            if (!row?.id) return addLog('No se encontró la subfamilia en catálogo maestro.', 'error');

            const res = await apiFetchWithFallback(`/material-subfamilies/${row.id}`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nombre, familiaNombre: ctx.familia || null })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo renombrar subfamilia técnica', 'error');
            }

            const mats = await apiFetchJson('/materials');
            setMaterials(Array.isArray(mats) ? mats : []);
            await refreshMaterialTaxonomyCatalogs();
            updateTaxonomySelection(source, { subfamiliaTecnica: nombre });
            addLog(`Subfamilia técnica actualizada: ${current} -> ${nombre}`, 'success');
        } catch (err: any) {
            addLog(`Error al renombrar subfamilia técnica: ${err?.message || err}`, 'error');
        }
    };

    const handleDeleteMaterialSubfamily = async (source: 'new' | 'edit') => {
        const current = taxonomySelectionContext(source).subfamilia;
        if (!current) return addLog('Selecciona una subfamilia para eliminar.', 'info');
        if (!confirm(`¿Eliminar SUBFAMILIA técnica "${current}"?`)) return;

        try {
            const rows = await apiFetchJson('/material-subfamilies');
            const row = (Array.isArray(rows) ? rows : []).find((item: any) => normalizeCatalogLabel(item?.nombre) === current);
            if (!row?.id) return addLog('No se encontró la subfamilia en catálogo maestro.', 'error');

            const res = await apiFetchWithFallback(`/material-subfamilies/${row.id}`, { method: 'DELETE' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo eliminar subfamilia técnica', 'error');
            }

            await refreshMaterialTaxonomyCatalogs();
            updateTaxonomySelection(source, { subfamiliaTecnica: '' });
            addLog(`Subfamilia técnica eliminada: ${current}`, 'success');
        } catch (err: any) {
            addLog(`Error al eliminar subfamilia técnica: ${err?.message || err}`, 'error');
        }
    };

    const handleCreateMaterialRole = async (source: 'new' | 'edit') => {
        const raw = prompt('Nuevo ROL EN SISTEMA:');
        if (raw === null) return;
        const codigo = normalizeRolRecetaUi(raw);
        if (!codigo) return addLog('El rol no puede estar vacío.', 'error');

        try {
            const res = await apiFetchWithFallback('/material-roles', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codigo })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo crear rol receta', 'error');
            }

            await refreshMaterialTaxonomyCatalogs();
            updateTaxonomySelection(source, { rolRecetaSugerido: codigo });
            addLog(`Rol receta registrado: ${codigo}`, 'success');
        } catch (err: any) {
            addLog(`Error al crear rol receta: ${err?.message || err}`, 'error');
        }
    };

    const handleRenameMaterialRole = async (source: 'new' | 'edit') => {
        const current = taxonomySelectionContext(source).rol;
        if (!current) return addLog('Selecciona un rol para renombrar.', 'info');
        const raw = prompt('Nuevo nombre para ROL EN SISTEMA:', current);
        if (raw === null) return;
        const codigo = normalizeRolRecetaUi(raw);
        if (!codigo) return addLog('El nuevo rol no puede estar vacío.', 'error');

        try {
            const rows = await apiFetchJson('/material-roles');
            const row = (Array.isArray(rows) ? rows : []).find((item: any) => normalizeRolRecetaUi(item?.codigo || item?.nombre) === current);
            if (!row?.id) return addLog('No se encontró el rol en catálogo maestro.', 'error');

            const res = await apiFetchWithFallback(`/material-roles/${row.id}`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codigo })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo renombrar rol receta', 'error');
            }

            const mats = await apiFetchJson('/materials');
            setMaterials(Array.isArray(mats) ? mats : []);
            await refreshMaterialTaxonomyCatalogs();
            updateTaxonomySelection(source, { rolRecetaSugerido: codigo });
            addLog(`Rol receta actualizado: ${current} -> ${codigo}`, 'success');
        } catch (err: any) {
            addLog(`Error al renombrar rol receta: ${err?.message || err}`, 'error');
        }
    };

    const handleDeleteMaterialRole = async (source: 'new' | 'edit') => {
        const current = taxonomySelectionContext(source).rol;
        if (!current) return addLog('Selecciona un rol para eliminar.', 'info');
        if (!confirm(`¿Eliminar ROL EN SISTEMA "${current}"?`)) return;

        try {
            const rows = await apiFetchJson('/material-roles');
            const row = (Array.isArray(rows) ? rows : []).find((item: any) => normalizeRolRecetaUi(item?.codigo || item?.nombre) === current);
            if (!row?.id) return addLog('No se encontró el rol en catálogo maestro.', 'error');

            const res = await apiFetchWithFallback(`/material-roles/${row.id}`, { method: 'DELETE' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return addLog(err?.error || 'No se pudo eliminar rol receta', 'error');
            }

            await refreshMaterialTaxonomyCatalogs();
            updateTaxonomySelection(source, { rolRecetaSugerido: '' });
            addLog(`Rol receta eliminado: ${current}`, 'success');
        } catch (err: any) {
            addLog(`Error al eliminar rol receta: ${err?.message || err}`, 'error');
        }
    };

    const normalizeUnidadMedidaUi = (value: any) => {
        const raw = String(value || '').trim().toUpperCase();
        const map: Record<string, string> = {
            KG: 'KG', KILO: 'KG', KILOGRAMO: 'KG', KILOGRAMA: 'KG',
            LT: 'LT', L: 'LT', LITRO: 'LT', LITROS: 'LT',
            UND: 'UND', UNIDAD: 'UND', UNIDADES: 'UND',
        };
        return map[raw] || 'KG';
    };

    const normalizeRolRecetaUi = (value: any) => {
        const raw = String(value || '').trim().toUpperCase();
        const map: Record<string, string> = {
            BASE: 'BASE',
            PRIMER: 'IMPRIMANTE',
            IMPRIMANTE: 'IMPRIMANTE',
            JOINT_SEAL: 'SELLADOR_JUNTAS',
            JOINTSEAL: 'SELLADOR_JUNTAS',
            SELLADOR_JUNTAS: 'SELLADOR_JUNTAS',
            BASE_COAT: 'CAPA_BASE',
            BASECOAT: 'CAPA_BASE',
            CAPA_BASE: 'CAPA_BASE',
            WEAR_COAT: 'CAPA_MEDIA',
            WEARCOAT: 'CAPA_MEDIA',
            CAPA_DESGASTE: 'CAPA_MEDIA',
            CAPA_MEDIA: 'CAPA_MEDIA',
            TOP_COAT: 'CAPA_FINAL',
            TOPCOAT: 'CAPA_FINAL',
            CAPA_FINAL: 'CAPA_FINAL',
            BROADCAST: 'ESPOLVOREO',
            ESPOLVOREO: 'ESPOLVOREO',
            DEP: 'DEPENDIENTE',
            DEPENDIENTE: 'DEPENDIENTE',
            MOD: 'MODIFICADOR',
            MODIFICADOR: 'MODIFICADOR',
            ACTIVADOR: 'ACTIVADOR',
            CONSUMIBLE: 'CONSUMIBLE',
            HERRAMIENTA: 'HERRAMIENTA',
        };
        return map[raw] || raw;
    };

    const normalizePrioridadProveedorUi = (value: any) => {
        if (value === '' || value === null || value === undefined) return '';
        const num = Math.floor(Number(value));
        if (!Number.isFinite(num)) return '';
        return String(Math.max(1, Math.min(999, num)));
    };

    const normalizeMaterialPayload = (payload: any) => ({
        ...payload,
        marca: normalizeCatalogLabel(payload?.marca),
        unidadComercial: normalizeCatalogLabel(payload?.unidadComercial),
        rolRecetaSugerido: normalizeRolRecetaUi(payload?.rolRecetaSugerido),
        unidadMedida: normalizeUnidadMedidaUi(payload?.unidadMedida),
        prioridadProveedor: normalizePrioridadProveedorUi(payload?.prioridadProveedor),
        tiposDependenciaPermitidos: serializeAllowedDependencyTypes(payload?.tiposDependenciaPermitidos),
    });

    const openMaterialDetail = (material: any) => {
        setEditingMaterial(material);
    };

    const normalizedNewMaterialName = useMemo(
        () => normalizeMaterialName(newMaterial.nombre),
        [newMaterial.nombre]
    );

    const duplicatedMaterialByName = useMemo(
        () => materials.find((material: any) =>
            normalizeMaterialName(material?.nombre || '') === normalizedNewMaterialName
        ),
        [materials, normalizedNewMaterialName]
    );

    const similarMaterialsByName = useMemo(() => {
        if (!normalizedNewMaterialName) return [] as any[];

        return materials.filter((material: any) => {
            const normalizedExisting = normalizeMaterialName(material?.nombre || '');
            if (!normalizedExisting) return false;
            if (normalizedExisting === normalizedNewMaterialName) return false;

            return (
                normalizedExisting.includes(normalizedNewMaterialName) ||
                normalizedNewMaterialName.includes(normalizedExisting)
            );
        });
    }, [materials, normalizedNewMaterialName]);

    const handleCreateMaterial = async (e: React.FormEvent) => {
        e.preventDefault();
        addLog(`Registrando material técnico: ${newMaterial.nombre}...`, 'info');

        if (!normalizedNewMaterialName) {
            addLog('Error: El nombre del producto es obligatorio', 'error');
            return;
        }

        if (duplicatedMaterialByName) {
            addLog(`Ya existe un producto con ese nombre: ${duplicatedMaterialByName.nombre}`, 'error');
            return;
        }

        try {
            const payload = normalizeMaterialPayload(newMaterial);
            const res = await apiFetchWithFallback('/materials', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                addLog('Producto dado de alta en catálogo', 'success');
                setShowMaterialModal(false);
                setNewMaterial({
                    nombre: '', marca: '', categoria: '', unidadComercial: '',
                    familiaTecnica: '', subfamiliaTecnica: '', rolRecetaSugerido: '', tiposDependenciaPermitidos: '', dependeDeMaterialBaseId: '',
                    materialTecnicoId: '', prioridadProveedor: '99', precioReferencial: '0',
                    contenidoNeto: '0', unidadMedida: 'KG', pesoBruto: '0',
                    tipoRendimiento: 'M2_UNIDAD',
                    rendimientoTeorico: '0', desperdicioSugerido: '0.05'
                });
                loadInitialData();
                return;
            }

            const err = await res.json().catch(() => ({}));
            addLog(err?.error || 'No se pudo crear el producto', 'error');
        } catch (error: any) {
            addLog(`Error crítico al crear producto: ${error?.message || error}`, 'error');
        }
    };

    const handleCreateDistributor = async (e: React.FormEvent) => {
        e.preventDefault();
        console.log('🔥 Botón de guardar distribuidor presionado');
        addLog(`Registrando distribuidor: ${newDistributor.nombre}...`, 'info');

        // Validación básica
        if (!newDistributor.nombre.trim()) {
            console.error('❌ Error: Nombre del distribuidor está vacío');
            addLog('Error: El nombre del distribuidor es requerido', 'error');
            return;
        }

        try {
            console.log('Enviando datos:', newDistributor);

            const res = await fetch(`${API_URL}/distribuidores`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newDistributor)
            });

            console.log('Respuesta status:', res.status);

            if (res.ok) {
                const data = await res.json();
                console.log('Distribuidor creado:', data);
                addLog('Distribuidor sincronizado', 'success');
                setShowDistributorModal(false);
                setNewDistributor({
                    nombre: '', origen: 'NACIONAL', contactoNombre: '',
                    telefono: '', email: '', ubicacionBase: ''
                });
                loadInitialData();
            } else {
                const errorData = await res.json();
                console.error('Error del servidor:', errorData);
                addLog(`Error al guardar distribuidor: ${errorData.error || 'Error desconocido'}`, 'error');
            }
        } catch (err: any) {
            console.error('Error de red:', err);
            addLog(`Error crítico de red: ${err.message}`, 'error');
        }
    };

    const handleEditDistributor = (distributor: any) => {
        setEditingDistributor(distributor);
        setNewDistributor({
            nombre: distributor.nombre,
            origen: distributor.origen,
            contactoNombre: distributor.contactoNombre || '',
            telefono: distributor.telefono || '',
            email: distributor.email || '',
            ubicacionBase: distributor.ubicacionBase || ''
        });
        setShowDistributorModal(true);
    };

    const handleUpdateDistributor = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingDistributor) return;

        addLog(`Actualizando distribuidor: ${newDistributor.nombre}...`, 'info');
        try {
            const res = await fetch(`${API_URL}/distribuidores/${editingDistributor.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newDistributor)
            });

            if (res.ok) {
                addLog('Distribuidor actualizado', 'success');
                setShowDistributorModal(false);
                setEditingDistributor(null);
                setNewDistributor({
                    nombre: '', origen: 'NACIONAL', contactoNombre: '',
                    telefono: '', email: '', ubicacionBase: ''
                });
                loadInitialData();
            } else {
                addLog('Error al actualizar distribuidor', 'error');
            }
        } catch (err: any) {
            addLog(`Error crítico: ${err.message}`, 'error');
        }
    };

    const handleDeleteDistributor = async (id: string, nombre: string) => {
        if (!confirm(`¿Estás seguro de eliminar el distribuidor "${nombre}"?`)) return;

        addLog(`Eliminando distribuidor: ${nombre}...`, 'info');
        try {
            const res = await fetch(`${API_URL}/distribuidores/${id}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                addLog('Distribuidor eliminado', 'success');
                loadInitialData();
            } else {
                addLog('Error al eliminar distribuidor', 'error');
            }
        } catch (err: any) {
            addLog(`Error crítico: ${err.message}`, 'error');
        }
    };

    const toggleMaterialFamily = (family: string) => {
        setExpandedMaterialFamilies(prev => {
            const newSet = new Set(prev);
            if (newSet.has(family)) {
                newSet.delete(family);
            } else {
                newSet.add(family);
            }
            return newSet;
        });
    };

    const toggleEquipmentCategory = (categoria: string) => {
        setExpandedEquipmentCategories(prev => {
            const newSet = new Set(prev);
            if (newSet.has(categoria)) {
                newSet.delete(categoria);
            } else {
                newSet.add(categoria);
            }
            return newSet;
        });
    };

    useEffect(() => {
        if (!equipment.length) return;
        setExpandedEquipmentCategories(new Set(equipment.map((item: any) => String(item?.categoria || 'SIN_CATEGORIA').toUpperCase())));
    }, [equipment]);

    useEffect(() => {
        setExpandedMaterialFamilies((prev) => {
            if (!materialStructureGroupsSafe.length) return new Set();
            const valid = new Set(
                Array.from(prev).filter((family) =>
                    materialStructureGroupsSafe.some((group: any) => String(group.family) === String(family))
                )
            );
            return valid;
        });
    }, [materialStructureGroupsSafe]);

    const handleCreateActivity = async (e: React.FormEvent) => {
        e.preventDefault();
        addLog(`Creando actividad: ${newActivity.nombre}...`, 'info');
        try {
            const res = await fetch(`${API_URL}/templates`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newActivity)
            });
            if (res.ok) {
                addLog('Actividad creada correctamente', 'success');
                setShowActivityModal(false);
                setNewActivity({ nombre: '', descripcion: '', categoria: '' });
                loadInitialData(); // Recargar templates
            } else {
                const data = await res.json();
                addLog(`Error al crear actividad: ${data.error || 'Respuesta inválida'}`, 'error');
            }
        } catch (err: any) {
            addLog(`Error crítico al crear actividad: ${err.message}`, 'error');
        }
    };

    const handleAddSuministro = async (e: React.FormEvent) => {
        e.preventDefault();
        addLog(`Vinculando precio de compra...`, 'info');
        const res = await fetch(`${API_URL}/suministros`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...newSuministro,
                materialId: showSuministroModal
            })
        });
        if (res.ok) {
            addLog('Oferta de distribuidor actualizada', 'success');
            setShowSuministroModal(null);
            setNewSuministro({ distribuidorId: '', precioUnitario: '0' });
            loadInitialData();
        }
    };

    const runExpertRecommendation = async () => {
        addLog('Ejecutando recomendacion experta...', 'info');
        const res = await expertFetch('/expert/recommendation', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...expertRecommendationInput,
                proyectoId: expertProjectId || null,
            }),
        });
        const data = await res.json();
        if (!res.ok) {
            addLog(`Recomendacion experta fallo: ${data?.error || 'Error desconocido'}`, 'error');
            return;
        }
        setExpertRecommendationResult(data);
        if (expertProjectId) {
            await loadExpertProjectDiagnostics(expertProjectId);
        }
        addLog(`Recomendacion OK: diagnostico ${data?.diagnosticoId || 'n/a'}`, 'success');
    };

    const runExpertVariables = async () => {
        addLog('Calculando variables expertas...', 'info');
        const res = await expertFetch('/expert/variables/compute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(expertVariablesInput),
        });
        const data = await res.json();
        if (!res.ok) {
            addLog(`Variables expertas fallo: ${data?.error || 'Error desconocido'}`, 'error');
            return;
        }
        setExpertVariablesResult(data);
        addLog('Variables expertas OK', 'success');
    };

    const runExpertValidation = async () => {
        addLog('Ejecutando validacion tecnica...', 'info');
        let validationMaterialTecnicoIds: string[] = [];
        try {
            const parsed = JSON.parse(expertCommercialInput);
            if (Array.isArray(parsed)) {
                validationMaterialTecnicoIds = parsed
                    .map((item: any) => String(item?.materialTecnicoId || '').trim())
                    .filter((id: string) => !!id);
            }
        } catch {
            // Si el JSON comercial no es valido, igual se ejecuta validacion base.
        }

        const res = await expertFetch('/expert/technical-validation', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...expertValidationInput,
                materialTecnicoIds: validationMaterialTecnicoIds,
            }),
        });
        const data = await res.json();
        if (!res.ok) {
            addLog(`Validacion tecnica fallo: ${data?.error || 'Error desconocido'}`, 'error');
            return;
        }
        setExpertValidationResult(data);
        addLog(`Validacion tecnica OK: allowApu=${data?.allowApu}`, 'success');
    };

    const runExpertCommercial = async () => {
        addLog('Evaluando escenarios comerciales...', 'info');
        let requirements: any[] = [];
        try {
            const parsed = JSON.parse(expertCommercialInput);
            requirements = Array.isArray(parsed) ? parsed : [];
        } catch {
            addLog('JSON de requerimientos comerciales invalido', 'error');
            return;
        }

        const res = await expertFetch('/expert/commercial-options', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requirements }),
        });
        const data = await res.json();
        if (!res.ok) {
            addLog(`Comercial experto fallo: ${data?.error || 'Error desconocido'}`, 'error');
            return;
        }
        setExpertCommercialResult(data);
        addLog('Escenarios comerciales OK', 'success');
    };

    const runExpertApplyToTask = async () => {
        const selectedTaskId = expertApplyTaskId || findAnyTaskId(expertProjectId || undefined);
        if (!selectedTaskId) {
            addLog('No hay tareas disponibles para aplicar experto.', 'error');
            return;
        }

        const balanceado = expertCommercialResult?.scenarios?.find((s: any) => s?.scenario === 'BALANCEADO');
        if (!balanceado) {
            addLog('Primero ejecuta escenarios comerciales para obtener BALANCEADO.', 'error');
            return;
        }

        addLog(`Aplicando paquete experto a tarea ${selectedTaskId}...`, 'info');
        const applyRes = await expertFetch(`/tasks/${selectedTaskId}/apply-expert`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                scenario: balanceado.scenario,
                total: balanceado.total,
                unresolved: balanceado.unresolved,
                lines: balanceado.lines,
            }),
        });
        const applyData = await applyRes.json();
        if (!applyRes.ok) {
            addLog(`Apply-expert fallo: ${applyData?.error || 'Error desconocido'}`, 'error');
            return;
        }

        const resourcesRes = await expertFetch(`/tasks/${selectedTaskId}/resources`, { method: 'GET' });
        const tracesRes = await expertFetch(`/tasks/${selectedTaskId}/expert-traces`, { method: 'GET' });
        const resources = await resourcesRes.json();
        const traces = await tracesRes.json();

        setExpertApplyTaskId(selectedTaskId);
        setExpertApplyResult(applyData);
        setExpertTaskResources(Array.isArray(resources) ? resources : []);
        setExpertTaskTraces(Array.isArray(traces) ? traces : []);

        addLog(`Apply-expert OK: trace=${applyData?.traceId || 'n/a'}`, 'success');
    };

    const runExpertMigrationAudit = async () => {
        addLog('Auditando migración (DB + backend)...', 'info');
        const res = await expertFetch('/expert/migration-status', { method: 'GET' });
        const data = await res.json();
        if (!res.ok) {
            addLog(`Auditoría falló: ${data?.error || 'Error desconocido'}`, 'error');
            return;
        }
        setExpertMigrationStatus(data);
        addLog('Auditoría de migración OK', 'success');
    };

    const checkDbHealth = async () => {
        try {
            const res = await apiFetchWithFallback('/health/db', { method: 'GET' });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok || payload?.ok !== true) {
                setDbHealth({
                    state: 'offline',
                    latencyMs: Number.isFinite(Number(payload?.latencyMs)) ? Number(payload.latencyMs) : null,
                    checkedAt: String(payload?.checkedAt || new Date().toISOString()),
                    detail: String(payload?.error || `HTTP ${res.status}`),
                });
                return;
            }

            setDbHealth({
                state: 'online',
                latencyMs: Number.isFinite(Number(payload?.latencyMs)) ? Number(payload.latencyMs) : null,
                checkedAt: String(payload?.checkedAt || new Date().toISOString()),
                detail: null,
            });
        } catch (err: any) {
            setDbHealth({
                state: 'offline',
                latencyMs: null,
                checkedAt: new Date().toISOString(),
                detail: String(err?.message || err || 'NETWORK_ERROR'),
            });
        }
    };

    const runDbHealthCheck = async (options?: { silent?: boolean }) => {
        setDbHealth((prev) => ({
            ...prev,
            state: options?.silent ? prev.state : 'checking',
            detail: null,
            checkedAt: new Date().toISOString(),
        }));
        await checkDbHealth();
    };

    useEffect(() => {
        if (activeTab === 'expert' && !expertMigrationStatus) {
            runExpertMigrationAudit();
        }
    }, [activeTab]);

    useEffect(() => {
        let mounted = true;

        const runCheck = async () => {
            if (!mounted) return;
            await runDbHealthCheck({ silent: true });
        };

        runDbHealthCheck();
        const interval = window.setInterval(runCheck, 60000);

        const onVisible = () => {
            if (document.visibilityState === 'visible') {
                runCheck();
            }
        };

        document.addEventListener('visibilitychange', onVisible);

        return () => {
            mounted = false;
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, []);

    useEffect(() => {
        const prev = dbHealthPrevStateRef.current;
        const current = dbHealth.state;

        if (prev !== null && prev !== current) {
            if (current === 'online') {
                addLog(`Sensor DB: conexion restablecida (${dbHealth.latencyMs != null ? `${dbHealth.latencyMs}ms` : 'latencia n/d'})`, 'success');
            } else if (current === 'offline') {
                addLog(`Sensor DB: sin conexion (${dbHealth.detail || 'sin detalle'})`, 'error');
            }
        }

        dbHealthPrevStateRef.current = current;
    }, [dbHealth.state, dbHealth.latencyMs, dbHealth.detail]);

    useEffect(() => {
        if (selectedProject?.id) {
            setExpertProjectId(String(selectedProject.id));
            return;
        }
        if (!expertProjectId && Array.isArray(projects) && projects.length > 0) {
            setExpertProjectId(String(projects[0]?.id || ''));
        }
    }, [selectedProject, projects]);

    useEffect(() => {
        if (activeTab === 'expert' && expertProjectId) {
            loadExpertProjectDiagnostics(expertProjectId);
        }
    }, [activeTab, expertProjectId]);

    const closeTransientUi = () => {
        setShowProjectModal(false);
        setShowSpaceModal(false);
        setShowTaskModal(false);
        setShowActivityModal(false);
        setShowStaffModal(false);
        setShowEquipmentModal(false);
        setShowMaterialModal(false);
        setShowDistributorModal(false);
        setShowSuministroModal(null);
        setSlashMenu(prev => ({ ...prev, active: false }));
        setContextMenu(prev => ({ ...prev, active: false }));
        setSelectedTask(null);
    };

    const navigateToTab = (tab: string) => {
        closeTransientUi();
        setActiveTab(tab);
        addLog(`Navegando a módulo: ${tabLabels[tab] || tab}`, 'info');
    };

    if (loading) return (
        <div className="h-screen bg-dalca-black flex items-center justify-center">
            <div className="flex flex-col items-center animate-pulse">
                <div className="w-12 h-12 border-4 border-dalca-red border-t-transparent animate-spin mb-4"></div>
                <p className="text-white font-black uppercase tracking-[0.2em] text-[10px]">DALCAMETRIX ENGINE ON</p>
            </div>
        </div>
    );

    return (
        <div className="flex h-screen bg-dalca-black text-white font-inter selection:bg-dalca-red overflow-hidden">

            {/* Sidebar - Fijo siempre visible */}
            <aside className={`${showSidebar ? 'w-72' : 'w-0'} border-r border-white/5 bg-dalca-gray-dark flex flex-col relative z-20 shrink-0 transition-all duration-300 overflow-hidden`}>
                {showSidebar && (
                    <div className="px-4 py-8 flex flex-col h-full">
                        <div className="flex flex-col items-center gap-3 mb-10">
                            <div className="w-28 h-28 shrink-0 overflow-hidden bg-white/0">
                                <img
                                    src="/logo.png"
                                    alt="DALCAMetrix Logo"
                                    className="w-full h-full object-contain"
                                />
                            </div>
                            <span className="text-xl font-black font-heading tracking-tight italic">DALCA<span className="text-dalca-red">Metrix</span></span>
                        </div>
                        <nav className="space-y-1 pl-1">
                            <NavItem icon={<Construction size={18} />} label="Diagnóstico Experto" active={activeTab === 'expert'} onClick={() => navigateToTab('expert')} />
                            <NavItem icon={<Building2 size={18} />} label="Proyectos" active={activeTab === 'projects'} onClick={() => navigateToTab('projects')} />
                            <NavItem icon={<Target size={18} />} label="Constructor de Sistemas" active={activeTab === 'activities'} onClick={() => navigateToTab('activities')} />
                            <NavItem icon={<Package size={18} />} label="Insumos" active={activeTab === 'materials'} onClick={() => navigateToTab('materials')} />
                            <NavItem icon={<Filter size={18} />} label="Categorización" active={activeTab === 'categorization'} onClick={() => navigateToTab('categorization')} />
                            <NavItem icon={<FileText size={18} />} label="Presupuesto" active={activeTab === 'presupuesto'} onClick={() => navigateToTab('presupuesto')} />
                            <NavItem icon={<Hammer size={18} />} label="Herramientas/Equipos" active={activeTab === 'equipment'} onClick={() => navigateToTab('equipment')} />
                            <NavItem icon={<CheckCircle2 size={18} />} label="Talento Humano" active={activeTab === 'personal'} onClick={() => navigateToTab('personal')} />
                            <NavItem icon={<Truck size={18} />} label="Distribuidores" active={activeTab === 'distributors'} onClick={() => navigateToTab('distributors')} />
                            <NavItem icon={<LayoutDashboard size={18} />} label="Tablero Ejecutivo" active={activeTab === 'dashboard'} onClick={() => navigateToTab('dashboard')} />
                        </nav>

                        {/* Reloj de sesión */}
                        <div className="mt-auto pt-6 border-t border-white/5 mt-8">
                            <div className="bg-black/40 border border-white/5 p-3 rounded-sm">
                                <div className="flex items-center gap-2 mb-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
                                    <span className="text-[8px] font-black uppercase tracking-widest text-emerald-400">Sesión Activa</span>
                                </div>
                                <p className="text-white font-black text-lg font-mono leading-none tabular-nums">
                                    {sessionTime.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
                                </p>
                                <p className="text-zinc-500 text-[9px] font-bold uppercase mt-1">
                                    {sessionTime.toLocaleDateString('es-VE', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                                </p>
                            </div>
                        </div>
                    </div>
                )}
            </aside>

            {/* Main Content Area - Contenido central con scroll */}
            <div className="flex-1 flex flex-col min-w-0 relative">
                <header className="h-20 border-b border-white/5 flex items-center justify-between px-10 bg-dalca-black/60 backdrop-blur-md shrink-0 z-20">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setShowSidebar(!showSidebar)}
                            className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                            title={showSidebar ? "Ocultar navegación" : "Mostrar navegación"}
                        >
                            <span className="text-[18px] leading-none font-black font-mono tracking-tight">
                                {showSidebar ? '<_' : '_>'}
                            </span>
                        </button>
                        <div
                            className="flex items-center gap-4 text-[10px] font-black uppercase text-zinc-500 italic"
                        >
                            <Activity size={14} className="text-dalca-red" />
                            <div
                                className={`flex items-center gap-2 rounded border px-2 py-1 not-italic ${
                                    dbHealth.state === 'online'
                                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                        : dbHealth.state === 'checking'
                                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                                            : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                                }`}
                                title={`DB ${dbHealth.state.toUpperCase()} | ${dbHealth.latencyMs != null ? `${dbHealth.latencyMs}ms` : 'latencia n/d'}${dbHealth.detail ? ` | ${dbHealth.detail}` : ''}`}
                            >
                                <span className={`h-1.5 w-1.5 rounded-full ${
                                    dbHealth.state === 'online'
                                        ? 'bg-emerald-300'
                                        : dbHealth.state === 'checking'
                                            ? 'bg-amber-300 animate-pulse'
                                            : 'bg-rose-300'
                                }`}></span>
                                <span>DB {dbHealth.state === 'online' ? 'ON' : dbHealth.state === 'checking' ? 'CHECK' : 'OFF'}</span>
                                <span className="text-[9px] opacity-80">{dbHealth.latencyMs != null ? `${dbHealth.latencyMs}ms` : '--'}</span>
                                <button
                                    onClick={async (e) => {
                                        e.stopPropagation();
                                        await runDbHealthCheck();
                                    }}
                                    className="ml-1 rounded border border-current/30 px-1.5 py-0.5 text-[8px] uppercase tracking-wider hover:bg-white/10"
                                    title="Reintentar verificacion de conexion DB"
                                >
                                    Retry
                                </button>
                            </div>
                        </div>
                    </div>
                    <div className="flex-1 px-6 min-w-0 flex justify-center">
                        <div className="text-center truncate max-w-full w-full">
                            {/* Title with last word in red */}
                            <TitleLastRed text={screenPathTitle} className="text-[11px] font-black uppercase tracking-wide text-zinc-300 mx-auto" />
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="text-[9px] font-black uppercase tracking-widest px-2 py-1 border border-dalca-red/40 text-dalca-red bg-dalca-red/10">
                            Build D7 2026-03-05
                        </span>
                        <button onClick={() => setShowProjectModal(true)} className="btn-dalca text-[10px] flex items-center gap-2 border-dalca-red hover:bg-dalca-red text-white py-3">
                            <Plus size={14} /> Nuevo Proyecto
                        </button>
                        {!showEventLog && (
                            <button
                                onClick={() => setShowEventLog(true)}
                                className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                title="Mostrar bitácora"
                            >
                                <Terminal size={18} />
                            </button>
                        )}
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-10">

                    {activeTab === 'dashboard' && (
                        <div className="animate-in fade-in duration-700">
                            <div className="flex justify-between items-start mb-4">
                                <h1
                                    onMouseEnter={() => startInspect("H1: Consola Central", "Typography > Hero-Title (3xl)")}
                                    onMouseLeave={stopInspect}
                                    className="text-3xl font-black font-heading italic leading-none uppercase cursor-help truncate hover:text-dalca-red transition-colors"
                                >
                                    TABLERO <span className="text-dalca-red">EJECUTIVO</span>
                                </h1>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setContextMenu({ active: true, x: e.clientX, y: e.clientY, module: 'dashboard' });
                                    }}
                                    className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                    title="Menú de opciones"
                                >
                                    <MoreVertical size={16} />
                                </button>
                            </div>
                            <div className="dalca-accent-line w-32 h-2 mb-12"></div>

                            <div className="grid grid-cols-4 gap-4 mb-12">
                                <StatCard icon={<Building2 />} label="Obras" value={projects.length.toString()} delta="SQLITE" />
                                <StatCard icon={<Maximize2 />} label="Áreas" value={projects.reduce((acc: number, p: any) => acc + (p.espacios?.length || 0), 0).toString()} delta="GA" />
                                <StatCard icon={<TrendingUp />} label="Actividades" value={projects.reduce((acc: number, p: any) => acc + (p.espacios?.reduce((acc2: number, e: any) => acc2 + (e.tareas?.length || 0), 0), 0), 0).toString()} delta="TAREAS" />
                                <StatCard icon={<DollarSign />} label="Cant. Personal" value={personal.length.toString()} delta="RECURSOS" />
                            </div>

                            <div className="grid grid-cols-12 gap-8">
                                <div className="col-span-12">
                                    <div
                                        onMouseEnter={() => startInspect("Consola de Obras Activas", "Dashboard > Project List")}
                                        onMouseLeave={stopInspect}
                                        className="bg-zinc-900/20 p-8 border border-white/5 rounded-sm"
                                    >
                                        <div className="flex justify-between items-center mb-8">
                                            <div>
                                                <h3 className="text-xl font-black font-heading italic uppercase italic">Obras en Curso</h3>
                                                <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest mt-1">Monitoreo de proyecto y presupuestos</p>
                                            </div>
                                            <span className="text-[10px] font-black bg-dalca-red/10 text-dalca-red px-3 py-1 uppercase">{projects.length} Registros</span>
                                        </div>

                                        <div className="grid grid-cols-1 gap-4">
                                            {projects.map((p: any) => (
                                                <div
                                                    key={p.id}
                                                    onClick={() => { setSelectedProject(p); setActiveTab('projects'); addLog(`Navegando a Proyecto: ${p.nombre}`); }}
                                                    className="group flex items-center justify-between p-6 bg-dalca-gray-dark/40 border-l-2 border-white/5 hover:border-dalca-red hover:bg-dalca-red/5 transition-all cursor-pointer"
                                                >
                                                    <div className="flex items-center gap-6">
                                                        <div className="w-12 h-12 bg-black flex items-center justify-center font-black text-zinc-700 italic border border-white/5 group-hover:border-dalca-red/30 transition-all">
                                                            {p.nombre.charAt(0)}
                                                        </div>
                                                        <div>
                                                            <h4 className="text-xl font-black font-heading italic uppercase leading-none group-hover:text-dalca-red transition-colors">{p.nombre}</h4>
                                                            <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-2 italic">{p.cliente}</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-12 text-right">
                                                        <div className="hidden md:block">
                                                            <p className="text-[8px] font-black text-zinc-500 uppercase mb-1">Unidades</p>
                                                            <p className="text-sm font-bold uppercase">{p.espacios?.length || 0} Espacios</p>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setNewProject({
                                                                        nombre: p.nombre,
                                                                        cliente: p.cliente,
                                                                        ubicacion: p.ubicacion || '',
                                                                        telefonoCliente: p.telefonoCliente || '',
                                                                        cargoCliente: p.cargoCliente || '',
                                                                        encargadoDalca: p.encargadoDalca || '',
                                                                        horarioSemanalDiurno: p.horarioSemanalDiurno || false,
                                                                        horarioSemanalNocturno: p.horarioSemanalNocturno || false,
                                                                        horarioFindeDiurno: p.horarioFindeDiurno || false,
                                                                        horarioFindeNocturno: p.horarioFindeNocturno || false,
                                                                        diasSeleccionados: p.diasSeleccionados || [false, false, false, false, false, false, false]
                                                                    });
                                                                    setShowProjectModal(true);
                                                                    addLog(`Editando proyecto: ${p.nombre}`, 'info');
                                                                }}
                                                                className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                                                title="Editar proyecto"
                                                            >
                                                                <Edit3 size={14} />
                                                            </button>
                                                            <ArrowRight className="text-zinc-800 group-hover:text-dalca-red group-hover:translate-x-2 transition-all" />
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                            {projects.length === 0 && (
                                                <div className="py-24 flex flex-col items-center justify-center border border-dashed border-white/10 bg-white/5 group hover:bg-dalca-red/5 transition-all">
                                                    <div className="w-16 h-16 bg-zinc-900 flex items-center justify-center mb-6 border border-white/5">
                                                        <Building2 size={32} className="text-zinc-700" />
                                                    </div>
                                                    <h4 className="text-[10px] font-black uppercase text-zinc-500 mb-2 tracking-widest">Aún no hay obras registradas</h4>
                                                    <p className="text-[9px] text-zinc-600 font-bold uppercase italic mb-8">Comienza creando tu primer proyecto técnico</p>
                                                    <button
                                                        onClick={() => setShowProjectModal(true)}
                                                        className="btn-dalca border-dalca-red text-[10px] py-4 px-8 hover:bg-dalca-red text-white transition-all flex items-center gap-3"
                                                    >
                                                        <Plus size={16} /> Registrar Nuevo Proyecto
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="col-span-12 space-y-8">
                                    <div className="dalca-card p-10 bg-dalca-red/5 border-dalca-red/20 flex items-center justify-between">
                                        <div>
                                            <h4 className="text-[10px] font-black text-dalca-red uppercase mb-4 tracking-[0.2em]">Enfoque de Negocio</h4>
                                            <p className="text-sm text-zinc-400 leading-relaxed font-bold">
                                                Actualmente el sistema está monitoreando <span className="text-white">{projects.length} proyectos</span> activos.
                                                La precisión del margen de utilidad depende de la bitácora de costos actualizada hoy.
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] font-black text-zinc-500 uppercase mb-1">Zona Horaria</p>
                                            <p className="text-lg font-black text-white italic uppercase leading-none">VET (Caracas)</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'expert' && (
                        <div className="animate-in slide-in-from-bottom-4 duration-500 space-y-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h1 className="text-3xl font-black font-heading italic uppercase">Módulo <span className="text-dalca-red">Diagnóstico Experto</span></h1>
                                    <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-2">D2-D6 por proyecto: recomendación, variables, validación, comercial y apply-expert</p>
                                </div>
                                <button onClick={runExpertMigrationAudit} className="btn-dalca border-dalca-red text-[10px]">Refrescar Auditoría</button>
                            </div>

                            <div className="dalca-card p-6 space-y-4">
                                <h3 className="text-sm font-black uppercase text-dalca-red">Contexto de Diagnóstico por Proyecto</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                                    <div>
                                        <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest block mb-2">Proyecto objetivo</label>
                                        <select
                                            value={expertProjectId}
                                            onChange={(e) => setExpertProjectId(e.target.value)}
                                            className="w-full bg-dalca-gray-dark border border-white/10 p-3 text-sm font-bold focus:border-dalca-red outline-none"
                                        >
                                            <option value="">Seleccionar proyecto...</option>
                                            {(projects || []).map((p: any) => (
                                                <option key={p.id} value={p.id}>{p.nombre}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest">
                                        Proyecto seleccionado: <span className="text-white">{(projects || []).find((p: any) => String(p.id) === String(expertProjectId))?.nombre || 'Ninguno'}</span>
                                    </div>
                                </div>

                                <div>
                                    <p className="text-[10px] font-black uppercase text-zinc-500 tracking-widest mb-2">Historial reciente de diagnósticos del proyecto</p>
                                    {expertProjectDiagnostics.length === 0 ? (
                                        <p className="text-[10px] text-zinc-500 uppercase font-bold">Sin diagnósticos para este proyecto.</p>
                                    ) : (
                                        <div className="overflow-auto max-h-48 border border-white/10 bg-black/30">
                                            <table className="w-full text-[10px]">
                                                <thead className="bg-white/5 sticky top-0">
                                                    <tr>
                                                        <th className="text-left p-2 font-black uppercase">ID</th>
                                                        <th className="text-left p-2 font-black uppercase">Tráfico</th>
                                                        <th className="text-left p-2 font-black uppercase">UV/Agua/Química</th>
                                                        <th className="text-left p-2 font-black uppercase">Traces</th>
                                                        <th className="text-left p-2 font-black uppercase">Creado</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {expertProjectDiagnostics.map((d: any) => (
                                                        <tr key={d.id} className="border-t border-white/5">
                                                            <td className="p-2 text-zinc-300">{String(d.id).slice(0, 8)}...</td>
                                                            <td className="p-2">{d.trafico || 'N/A'}</td>
                                                            <td className="p-2">{d.exposicionUV || 'N/A'} / {d.exposicionAgua || 'N/A'} / {d.exposicionQuimica || 'N/A'}</td>
                                                            <td className="p-2">{d.tracesCount || 0}</td>
                                                            <td className="p-2">{d.creadoEn ? new Date(d.creadoEn).toLocaleString('es-VE') : 'N/A'}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="dalca-card p-6 space-y-4">
                                <h3 className="text-sm font-black uppercase text-dalca-red">Estado de Migración (DB + Código)</h3>
                                {!expertMigrationStatus && (
                                    <p className="text-[10px] text-zinc-500 uppercase font-bold">Cargando auditoría...</p>
                                )}
                                {expertMigrationStatus && (
                                    <>
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                            <div className={`p-3 border ${expertMigrationStatus?.dbStatus?.sourceColumn ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-red-500/40 bg-red-500/10'}`}>
                                                <p className="text-[9px] font-black uppercase">Asignación.source</p>
                                                <p className="text-[10px] font-bold mt-1">{expertMigrationStatus?.dbStatus?.sourceColumn ? 'OK' : 'FALTA'}</p>
                                            </div>
                                            <div className={`p-3 border ${expertMigrationStatus?.dbStatus?.traceIdColumn ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-red-500/40 bg-red-500/10'}`}>
                                                <p className="text-[9px] font-black uppercase">Asignación.traceId</p>
                                                <p className="text-[10px] font-bold mt-1">{expertMigrationStatus?.dbStatus?.traceIdColumn ? 'OK' : 'FALTA'}</p>
                                            </div>
                                            <div className={`p-3 border ${expertMigrationStatus?.dbStatus?.expertDecisionTraceTable ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-red-500/40 bg-red-500/10'}`}>
                                                <p className="text-[9px] font-black uppercase">Tabla ExpertDecisionTrace</p>
                                                <p className="text-[10px] font-bold mt-1">{expertMigrationStatus?.dbStatus?.expertDecisionTraceTable ? 'OK' : 'FALTA'}</p>
                                            </div>
                                            <div className={`p-3 border ${expertMigrationStatus?.dbStatus?.diagnosticoTable ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-amber-500/40 bg-amber-500/10'}`}>
                                                <p className="text-[9px] font-black uppercase">Tabla Diagnostico</p>
                                                <p className="text-[10px] font-bold mt-1">{expertMigrationStatus?.dbStatus?.diagnosticoTable ? 'OK' : 'NO DETECTADA'}</p>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                            <div className="p-3 border border-white/10 bg-black/30">
                                                <p className="text-[9px] font-black uppercase text-zinc-500">Asignaciones Total</p>
                                                <p className="text-sm font-black mt-1">{expertMigrationStatus?.counters?.asignaciones?.total ?? 0}</p>
                                            </div>
                                            <div className="p-3 border border-white/10 bg-black/30">
                                                <p className="text-[9px] font-black uppercase text-zinc-500">Asignaciones EXPERTO</p>
                                                <p className="text-sm font-black mt-1">{expertMigrationStatus?.counters?.asignaciones?.experto ?? 0}</p>
                                            </div>
                                            <div className="p-3 border border-white/10 bg-black/30">
                                                <p className="text-[9px] font-black uppercase text-zinc-500">Traces Expertas</p>
                                                <p className="text-sm font-black mt-1">{expertMigrationStatus?.counters?.traces ?? 0}</p>
                                            </div>
                                            <div className="p-3 border border-white/10 bg-black/30">
                                                <p className="text-[9px] font-black uppercase text-zinc-500">Diagnósticos</p>
                                                <p className="text-sm font-black mt-1">{expertMigrationStatus?.counters?.diagnosticos ?? 0}</p>
                                            </div>
                                        </div>

                                        <pre className="text-[10px] bg-black/40 border border-white/10 p-3 overflow-auto max-h-40">{JSON.stringify(expertMigrationStatus, null, 2)}</pre>
                                    </>
                                )}
                            </div>

                            <div className="dalca-card p-6 space-y-4 border border-dalca-red/30 bg-dalca-red/5">
                                <h3 className="text-sm font-black uppercase text-dalca-red">Integraciones Estructurales y Lógicas V3</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                                    <div className="p-3 border border-white/10 bg-black/30">
                                        <p className="text-[9px] font-black uppercase text-zinc-500">Capa Datos</p>
                                        <p className="text-[10px] mt-1">`AsignacionRecurso.source` + `traceId` + `ExpertDecisionTrace`.</p>
                                        <p className="text-[10px] mt-2 text-zinc-300">Estado: {expertMigrationStatus?.dbStatus?.sourceColumn && expertMigrationStatus?.dbStatus?.traceIdColumn && expertMigrationStatus?.dbStatus?.expertDecisionTraceTable ? 'INTEGRADO' : 'INCOMPLETO'}</p>
                                    </div>
                                    <div className="p-3 border border-white/10 bg-black/30">
                                        <p className="text-[9px] font-black uppercase text-zinc-500">Capa Lógica</p>
                                        <p className="text-[10px] mt-1">Overlay experto + anti-duplicidad + trazabilidad por `traceId`.</p>
                                        <p className="text-[10px] mt-2 text-zinc-300">Duplicados: {expertMigrationStatus?.logicalStatus?.duplicateResourceKeys ?? 0}</p>
                                    </div>
                                    <div className="p-3 border border-white/10 bg-black/30">
                                        <p className="text-[9px] font-black uppercase text-zinc-500">Capa API</p>
                                        <p className="text-[10px] mt-1">Recomendación, Variables, Validación, Comercial, Apply y Auditoría.</p>
                                        <p className="text-[10px] mt-2 text-zinc-300">Endpoints activos: {expertMigrationStatus?.backendStatus ? 'SI' : 'NO'}</p>
                                    </div>
                                    <div className="p-3 border border-white/10 bg-black/30">
                                        <p className="text-[9px] font-black uppercase text-zinc-500">Capa UI</p>
                                        <p className="text-[10px] mt-1">Módulo unificado para ejecutar y auditar todo el flujo experto.</p>
                                        <p className="text-[10px] mt-2 text-zinc-300">Trazas: {expertMigrationStatus?.counters?.traces ?? 0}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    <div className="p-3 border border-white/10 bg-black/30">
                                        <p className="text-[9px] font-black uppercase text-zinc-500">Asignaciones EXPERTO</p>
                                        <p className="text-sm font-black mt-1">{expertMigrationStatus?.counters?.asignaciones?.experto ?? 0}</p>
                                    </div>
                                    <div className="p-3 border border-white/10 bg-black/30">
                                        <p className="text-[9px] font-black uppercase text-zinc-500">EXPERTO con Trace</p>
                                        <p className="text-sm font-black mt-1">{expertMigrationStatus?.logicalStatus?.expertAssignmentsWithTrace ?? 0}</p>
                                    </div>
                                    <div className="p-3 border border-white/10 bg-black/30">
                                        <p className="text-[9px] font-black uppercase text-zinc-500">EXPERTO sin Trace</p>
                                        <p className="text-sm font-black mt-1">{expertMigrationStatus?.logicalStatus?.expertAssignmentsWithoutTrace ?? 0}</p>
                                    </div>
                                    <div className="p-3 border border-white/10 bg-black/30">
                                        <p className="text-[9px] font-black uppercase text-zinc-500">Anti-duplicidad</p>
                                        <p className="text-sm font-black mt-1">{expertMigrationStatus?.logicalStatus?.antiDuplicateKeys ? 'OK' : 'REVISAR'}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                                <div className="dalca-card p-6 space-y-4">
                                    <h3 className="text-sm font-black uppercase text-dalca-red">Recomendación Experta</h3>
                                    <div className="grid grid-cols-2 gap-3">
                                        <Input label="Tráfico" value={expertRecommendationInput.trafico} onChange={(v) => setExpertRecommendationInput({ ...expertRecommendationInput, trafico: v.toUpperCase() })} />
                                        <Input label="Exposición UV" value={expertRecommendationInput.exposicionUV} onChange={(v) => setExpertRecommendationInput({ ...expertRecommendationInput, exposicionUV: v.toUpperCase() })} />
                                        <Input label="Exposición Agua" value={expertRecommendationInput.exposicionAgua} onChange={(v) => setExpertRecommendationInput({ ...expertRecommendationInput, exposicionAgua: v.toUpperCase() })} />
                                        <Input label="Exposición Química" value={expertRecommendationInput.exposicionQuimica} onChange={(v) => setExpertRecommendationInput({ ...expertRecommendationInput, exposicionQuimica: v.toUpperCase() })} />
                                    </div>
                                    <button onClick={runExpertRecommendation} className="btn-dalca bg-dalca-red text-[10px]">Ejecutar Recomendación</button>
                                    {expertRecommendationResult && (
                                        <pre className="text-[10px] bg-black/40 border border-white/10 p-3 overflow-auto max-h-48">{JSON.stringify(expertRecommendationResult, null, 2)}</pre>
                                    )}
                                </div>

                                <div className="dalca-card p-6 space-y-4">
                                    <h3 className="text-sm font-black uppercase text-dalca-red">Variables (DAG)</h3>
                                    <div className="grid grid-cols-2 gap-3">
                                        <Input label="Área" type="number" value={String(expertVariablesInput.area)} onChange={(v) => setExpertVariablesInput({ ...expertVariablesInput, area: Number(v || 0) })} />
                                        <Input label="Espesor" type="number" value={String(expertVariablesInput.espesor)} onChange={(v) => setExpertVariablesInput({ ...expertVariablesInput, espesor: Number(v || 0) })} />
                                        <Input label="Dosificación" value={expertVariablesInput.dosificacion} onChange={(v) => setExpertVariablesInput({ ...expertVariablesInput, dosificacion: v })} />
                                        <Input label="Aditivo %" type="number" value={String(expertVariablesInput.aditivoPct)} onChange={(v) => setExpertVariablesInput({ ...expertVariablesInput, aditivoPct: Number(v || 0) })} />
                                    </div>
                                    <button onClick={runExpertVariables} className="btn-dalca bg-dalca-red text-[10px]">Calcular Variables</button>
                                    {expertVariablesResult && (
                                        <pre className="text-[10px] bg-black/40 border border-white/10 p-3 overflow-auto max-h-48">{JSON.stringify(expertVariablesResult, null, 2)}</pre>
                                    )}
                                </div>

                                <div className="dalca-card p-6 space-y-4">
                                    <h3 className="text-sm font-black uppercase text-dalca-red">Validación Técnica</h3>
                                    <div className="grid grid-cols-2 gap-3">
                                        <Input label="Humedad %" type="number" value={String(expertValidationInput.humedadPct)} onChange={(v) => setExpertValidationInput({ ...expertValidationInput, humedadPct: Number(v || 0) })} />
                                        <Input label="Pendiente %" type="number" value={String(expertValidationInput.pendientePct)} onChange={(v) => setExpertValidationInput({ ...expertValidationInput, pendientePct: Number(v || 0) })} />
                                        <Input label="Temperatura C" type="number" value={String(expertValidationInput.temperaturaC)} onChange={(v) => setExpertValidationInput({ ...expertValidationInput, temperaturaC: Number(v || 0) })} />
                                        <Input label="Espesor mm" type="number" value={String(expertValidationInput.espesorMm)} onChange={(v) => setExpertValidationInput({ ...expertValidationInput, espesorMm: Number(v || 0) })} />
                                    </div>
                                    <button onClick={runExpertValidation} className="btn-dalca bg-dalca-red text-[10px]">Validar Condición</button>
                                    {expertValidationResult && (
                                        <div className="space-y-3">
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[10px]">
                                                <div className="bg-black/40 border border-white/10 p-2">
                                                    <p className="text-zinc-500 uppercase font-black text-[9px]">Allow APU</p>
                                                    <p className="font-black">{expertValidationResult?.allowApu ? 'SI' : 'NO'}</p>
                                                </div>
                                                <div className="bg-black/40 border border-white/10 p-2">
                                                    <p className="text-zinc-500 uppercase font-black text-[9px]">Errores</p>
                                                    <p className="font-black text-red-400">{expertValidationResult?.summary?.errors ?? 0}</p>
                                                </div>
                                                <div className="bg-black/40 border border-white/10 p-2">
                                                    <p className="text-zinc-500 uppercase font-black text-[9px]">Warnings</p>
                                                    <p className="font-black text-amber-300">{expertValidationResult?.summary?.warnings ?? 0}</p>
                                                </div>
                                                <div className="bg-black/40 border border-white/10 p-2">
                                                    <p className="text-zinc-500 uppercase font-black text-[9px]">Nodos Grafo</p>
                                                    <p className="font-black">{expertValidationResult?.dependencyGraph?.nodes?.length ?? 0}</p>
                                                </div>
                                            </div>

                                            <div className="bg-black/30 border border-white/10 p-3 text-[10px] space-y-2">
                                                <p className="font-black uppercase text-zinc-300">Preview Grafo de Dependencias</p>
                                                <p className="text-zinc-400">
                                                    Ciclo detectado: {expertValidationResult?.dependencyGraph?.hasCycle ? 'SI' : 'NO'}
                                                </p>
                                                <div className="max-h-24 overflow-auto space-y-1">
                                                    {(expertValidationResult?.dependencyGraph?.edges || []).slice(0, 8).map((edge: any, idx: number) => (
                                                        <p key={`${edge?.from}-${edge?.to}-${idx}`} className="font-mono text-[10px] text-zinc-300">
                                                            {edge?.from} {'->'} {edge?.to} [{edge?.fuenteCalculo || 'N/A'}]
                                                        </p>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="bg-black/30 border border-white/10 p-3 text-[10px] space-y-2">
                                                <p className="font-black uppercase text-zinc-300">Compatibilidad Detectada</p>
                                                <p className="text-red-400">Errores: {expertValidationResult?.compatibilityErrors?.length ?? 0}</p>
                                                <p className="text-amber-300">Warnings: {expertValidationResult?.compatibilityWarnings?.length ?? 0}</p>
                                                <div className="max-h-24 overflow-auto space-y-1">
                                                    {(expertValidationResult?.compatibilityErrors || []).slice(0, 6).map((item: any, idx: number) => (
                                                        <p key={`ce-${idx}`} className="text-red-300">
                                                            {item?.materialTecnicoAId} x {item?.materialTecnicoBId}: {item?.mensaje || item?.tipo}
                                                        </p>
                                                    ))}
                                                    {(expertValidationResult?.compatibilityWarnings || []).slice(0, 6).map((item: any, idx: number) => (
                                                        <p key={`cw-${idx}`} className="text-amber-200">
                                                            {item?.materialTecnicoAId} x {item?.materialTecnicoBId}: {item?.mensaje || item?.tipo}
                                                        </p>
                                                    ))}
                                                </div>
                                            </div>

                                            <pre className="text-[10px] bg-black/40 border border-white/10 p-3 overflow-auto max-h-40">{JSON.stringify(expertValidationResult, null, 2)}</pre>
                                        </div>
                                    )}
                                </div>

                                <div className="dalca-card p-6 space-y-4">
                                    <h3 className="text-sm font-black uppercase text-dalca-red">Escenarios Comerciales + Apply</h3>
                                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest block">Requerimientos (JSON)</label>
                                    <textarea
                                        value={expertCommercialInput}
                                        onChange={(e) => setExpertCommercialInput(e.target.value)}
                                        className="w-full min-h-32 bg-dalca-gray-dark border border-white/10 p-3 text-xs font-mono focus:border-dalca-red outline-none"
                                    />
                                    <div className="flex gap-3 flex-wrap">
                                        <button onClick={runExpertCommercial} className="btn-dalca bg-dalca-red text-[10px]">Evaluar Escenarios</button>
                                        <Input label="Task ID destino (opcional)" value={expertApplyTaskId} onChange={(v) => setExpertApplyTaskId(v)} required={false} />
                                        <button onClick={runExpertApplyToTask} className="btn-dalca border-dalca-red text-[10px]">Aplicar Balanceado a Tarea</button>
                                    </div>
                                    {expertCommercialResult && (
                                        <pre className="text-[10px] bg-black/40 border border-white/10 p-3 overflow-auto max-h-40">{JSON.stringify(expertCommercialResult, null, 2)}</pre>
                                    )}
                                    {expertApplyResult && (
                                        <div className="grid grid-cols-2 gap-3">
                                            <pre className="text-[10px] bg-black/40 border border-white/10 p-3 overflow-auto max-h-40">{JSON.stringify(expertApplyResult, null, 2)}</pre>
                                            <pre className="text-[10px] bg-black/40 border border-white/10 p-3 overflow-auto max-h-40">{JSON.stringify({ resources: expertTaskResources, traces: expertTaskTraces }, null, 2)}</pre>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'materials' && (
                        <div className="animate-in slide-in-from-bottom-4 duration-500">
                            <div className="flex justify-between items-end mb-12">
                                <div className="flex items-start gap-4">
                                    <div>
                                        <h1 className="text-3xl font-black font-heading italic uppercase">Catálogo de <span className="text-dalca-red">Insumos</span></h1>
                                        <div className="flex gap-4 mt-4">
                                            <div className="flex items-center gap-2 text-[9px] font-black uppercase text-zinc-500">
                                                <div className="w-2 h-2 bg-emerald-500"></div> NACIONAL
                                            </div>
                                            <div className="flex items-center gap-2 text-[9px] font-black uppercase text-zinc-500">
                                                <div className="w-2 h-2 bg-dalca-red"></div> IMPORTADO
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex gap-4">
                                    <button onClick={loadInitialData} className="btn-dalca border-white/20 text-[10px] bg-zinc-900">Recargar catálogo</button>
                                    <button onClick={() => setShowDistributorModal(true)} className="btn-dalca border-zinc-700 text-[10px] bg-zinc-900">Gestionar Distribuidores</button>
                                    <button onClick={() => setShowMaterialModal(true)} className="btn-dalca bg-dalca-red text-[10px]">Nuevo Producto Técnico</button>
                                </div>
                            </div>

                            {/* Agrupar materiales por nueva estructura: familia -> subfamilia */}
                            <div className="space-y-6">
                                {materialStructureGroupsSafe
                                    .map((group: any) => {
                                        const isExpanded = expandedMaterialFamilies.has(group.family);

                                        return (
                                            <div key={group.family} className="bg-dalca-gray-dark/30 border border-white/5 rounded-sm">
                                                {/* Header de familia */}
                                                <button
                                                    onClick={() => toggleMaterialFamily(group.family)}
                                                    className="w-full p-6 flex items-center justify-between hover:bg-dalca-gray-dark/50 transition-all group"
                                                >
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-12 h-12 bg-dalca-red/20 rounded-full flex items-center justify-center">
                                                            <Package size={18} className="text-dalca-red" />
                                                        </div>
                                                        <div className="text-left">
                                                            <h3 className="text-xl font-black uppercase italic">{String(group.family || 'OTROS').replace(/_/g, ' ')}</h3>
                                                            <p className="text-sm text-zinc-500 font-bold">
                                                                {group.total} producto{group.total !== 1 ? 's' : ''} • {group.subfamilies.length} subfamilia{group.subfamilies.length !== 1 ? 's' : ''}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <ChevronDown
                                                            size={20}
                                                            className={`text-dalca-red transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''
                                                                }`}
                                                        />
                                                    </div>
                                                </button>

                                                {/* Contenido de la familia (expandible) */}
                                                {isExpanded && (
                                                    <div className="border-t border-white/10">
                                                        <div className="grid grid-cols-1 gap-4 p-6">
                                                            {group.subfamilies.map((subgroup: any) => (
                                                                <div key={`${group.family}-${subgroup.subfamily}`} className="border border-white/10 bg-black/20">
                                                                    <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                                                                        <p className="text-[11px] font-black uppercase tracking-widest text-emerald-300">
                                                                            {String(subgroup.subfamily || 'GENERAL').replace(/_/g, ' ')}
                                                                        </p>
                                                                        <span className="text-[10px] font-black uppercase text-zinc-400">{subgroup.total} insumo{subgroup.total !== 1 ? 's' : ''}</span>
                                                                    </div>
                                                                    <div className="grid grid-cols-1 gap-2 p-4">
                                                                        {subgroup.items.map((m: any) => {
                                                                            const tipo = (m.tipoRendimiento || 'M2_UNIDAD').toString().toUpperCase();
                                                                            const subgroupKey = buildMaterialSubgroupKey(group.family, subgroup.subfamily);
                                                                            materialSubgroupItemsRef.current[subgroupKey] = subgroup.items;
                                                                            const tipoLabel =
                                                                                tipo === 'ML_UNIDAD' ? 'ML por unidad' :
                                                                                    tipo === 'M3_UNIDAD' ? 'M³ por unidad' :
                                                                                        tipo === 'DOSIS_CEMENTO_PCT' ? '% cemento' :
                                                                                            tipo === 'MANUAL' ? 'Manual' :
                                                                                                'M² por unidad';

                                                                            const tipoClass =
                                                                                tipo === 'DOSIS_CEMENTO_PCT' ? 'bg-amber-500/10 text-amber-300 border-amber-500/30' :
                                                                                    tipo === 'MANUAL' ? 'bg-zinc-500/10 text-zinc-300 border-zinc-500/30' :
                                                                                        'bg-dalca-red/10 text-dalca-red border-dalca-red/30';

                                                                            return (
                                                                <div
                                                                    key={m.id}
                                                                    className={`dalca-card p-3 bg-dalca-gray-dark/50 border border-white/5 hover:border-dalca-red/30 transition-all group min-w-0 overflow-hidden ${pointerDraggingMaterialId && pointerOverMaterialId === String(m.id) ? 'border-dalca-red/60' : ''}`}
                                                                    data-material-card="1"
                                                                    data-material-id={String(m.id)}
                                                                    data-subgroup-key={subgroupKey}
                                                                >
                                                                    {/* Layout horizontal completo con altura mínima */}
                                                                    <div className="flex flex-col gap-3 xl:flex-row xl:items-center min-w-0">
                                                                        {/* Izquierda: Info principal compacta */}
                                                                        <div className="flex items-start gap-3 flex-1 min-w-0">
                                                                            <div
                                                                                role="button"
                                                                                tabIndex={0}
                                                                                onPointerDown={(e) => beginPointerMaterialDrag(e, m.id, subgroupKey, subgroup.items)}
                                                                                onPointerMove={(e) => {
                                                                                    if (pointerDraggingMaterialId) {
                                                                                        updatePointerOverFromPoint(e.clientX, e.clientY);
                                                                                    }
                                                                                }}
                                                                                onPointerUp={() => {
                                                                                    if (pointerDraggingMaterialId) {
                                                                                        void endPointerMaterialDrag();
                                                                                    }
                                                                                }}
                                                                                onPointerCancel={() => {
                                                                                    if (pointerDraggingMaterialId) {
                                                                                        void endPointerMaterialDrag();
                                                                                    }
                                                                                }}
                                                                                className={`w-8 h-8 bg-black/40 border border-white/10 flex items-center justify-center shrink-0 ${pointerDraggingMaterialId === String(m.id) ? 'cursor-grabbing' : 'cursor-grab'}`}
                                                                                title="Arrastrar para reordenar"
                                                                            >
                                                                                <GripHorizontal size={14} className="text-zinc-500" />
                                                                            </div>
                                                                            <div className="w-8 h-8 bg-black border border-white/10 flex items-center justify-center shrink-0">
                                                                                <Box size={14} className="text-zinc-700" />
                                                                            </div>
                                                                            <div className="flex-1 min-w-0">
                                                                                <div className="flex flex-wrap items-center gap-2 mb-1 min-w-0">
                                                                                    <span className="text-[10px] font-black text-dalca-red bg-dalca-red/10 px-1 py-0.5 uppercase tracking-widest max-w-full break-words">{m.categoria}</span>
                                                                                    <h4 className="text-sm font-black font-heading uppercase leading-none italic break-words min-w-0">{m.nombre}</h4>
                                                                                    <p className="text-[11px] text-zinc-400 font-bold uppercase tracking-widest break-words">{m.marca}</p>
                                                                                </div>
                                                                                {/* Datos técnicos en línea horizontal */}
                                                                                <div className="flex flex-wrap gap-2 min-w-0">
                                                                                    <div className="bg-black/30 px-2 py-0.5 border border-white/5">
                                                                                        <p className="text-[10px] font-black text-zinc-500 uppercase">{m.unidadComercial || 'S/PRES'}</p>
                                                                                    </div>
                                                                                    <div className="bg-black/30 px-2 py-0.5 border border-white/5">
                                                                                        <p className="text-[10px] font-black text-zinc-500 uppercase">{m.contenidoNeto} {m.unidadMedida}</p>
                                                                                    </div>
                                                                                    <div className="bg-black/30 px-2 py-0.5 border border-white/5">
                                                                                        <p className="text-[10px] font-black text-zinc-500 uppercase">{m.pesoBruto}KG</p>
                                                                                    </div>
                                                                                    <div className="bg-dalca-red/5 px-2 py-0.5 border border-dalca-red/20">
                                                                                        <p className="text-[10px] font-black text-dalca-red uppercase">
                                                                                            {m.rendimientoTeorico || '---'} {m.tipoRendimiento === 'ML_UNIDAD' ? 'ML' : m.tipoRendimiento === 'M3_UNIDAD' ? 'M3' : m.tipoRendimiento === 'DOSIS_CEMENTO_PCT' ? '%' : 'M2'}
                                                                                        </p>
                                                                                    </div>
                                                                                    <div className={`px-2 py-0.5 border ${tipoClass}`}>
                                                                                        <p className="text-[10px] font-black uppercase">{tipoLabel}</p>
                                                                                    </div>
                                                                                    {(m.__structure?.family || m.familiaTecnica) && (
                                                                                        <div className="bg-emerald-500/10 px-2 py-0.5 border border-emerald-500/25">
                                                                                            <p className="text-[10px] font-black text-emerald-300 uppercase break-words">Fam: {m.__structure?.family || m.familiaTecnica}</p>
                                                                                        </div>
                                                                                    )}
                                                                                    {(m.__structure?.subfamily || m.subfamiliaTecnica) && (
                                                                                        <div className="bg-teal-500/10 px-2 py-0.5 border border-teal-500/25">
                                                                                            <p className="text-[10px] font-black text-teal-300 uppercase break-words">Sub: {m.__structure?.subfamily || m.subfamiliaTecnica}</p>
                                                                                        </div>
                                                                                    )}
                                                                                    {(m.__structure?.role || m.rolRecetaSugerido) && (
                                                                                        <div className="bg-sky-500/10 px-2 py-0.5 border border-sky-500/25">
                                                                                            <p className="text-[10px] font-black text-sky-300 uppercase break-words">Rol: {m.__structure?.role || m.rolRecetaSugerido}</p>
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                                <p className="text-[11px] text-zinc-400 mt-2 leading-snug break-words">
                                                                                    {m.descripcion || 'Sin descripción técnica.'}
                                                                                </p>
                                                                            </div>
                                                                        </div>

                                                                        {/* Centro: Opciones de suministro compactas */}
                                                                        <div className="flex items-center gap-2 w-full xl:w-auto min-w-0">
                                                                            {m.distribuidores && m.distribuidores.length > 0 ? (
                                                                                <div className="flex flex-wrap items-center gap-1 min-w-0">
                                                                                    {m.distribuidores.slice(0, 3).map((d: any) => (
                                                                                        <div key={d.id} className="bg-black/40 px-2 py-1 border border-white/5">
                                                                                            <p className="text-[10px] font-bold uppercase text-zinc-300">{d.distribuidor.nombre.substring(0, 8)}...</p>
                                                                                            <p className="text-[9px] text-zinc-500">
                                                                                                {d.distribuidor.origen === 'NACIONAL' ? '🇻🇪' : '🇺🇸'}${toSafeNumber(d.precioUnitario ?? d.precioCompraUSD, 0).toFixed(2)}
                                                                                            </p>
                                                                                        </div>
                                                                                    ))}
                                                                                    {m.distribuidores.length > 3 && (
                                                                                        <span className="text-[9px] text-zinc-500">+{m.distribuidores.length - 3}</span>
                                                                                    )}
                                                                                </div>
                                                                            ) : (
                                                                                <span className="text-[10px] text-zinc-500 italic">Sin ofertas</span>
                                                                            )}
                                                                        </div>

                                                                        {/* Derecha: Acciones */}
                                                                        <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
                                                                            <button
                                                                                onClick={() => setShowSuministroModal(m.id)}
                                                                                className="text-[10px] font-black uppercase text-dalca-red hover:underline"
                                                                            >
                                                                                + Proveedor
                                                                            </button>
                                                                            <button
                                                                                onClick={() => openMaterialDetail(m)}
                                                                                className="p-1 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                                                                title="Editar material"
                                                                            >
                                                                                <Edit3 size={8} />
                                                                            </button>
                                                                            <button
                                                                                onClick={() => handleDeleteMaterial(m.id, m.nombre)}
                                                                                className="p-1 text-zinc-500 hover:text-red-500 hover:bg-red-500/10 rounded transition-all"
                                                                                title="Eliminar material"
                                                                            >
                                                                                <Trash2 size={8} />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                            </div>

                            {materials.length === 0 && (
                                <div className="text-center p-20 border border-dashed border-white/5 opacity-50">
                                    <p className="text-zinc-600 font-black uppercase italic">No hay insumos registrados en el sistema.</p>
                                    <button
                                        onClick={() => setShowMaterialModal(true)}
                                        className="mt-4 btn-dalca bg-dalca-red text-sm"
                                    >
                                        + Primer Producto Técnico
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'categorization' && (
                        <div
                            className="animate-in slide-in-from-bottom-4 duration-500 space-y-8"
                            onContextMenu={(e) => {
                                e.preventDefault();
                                setContextMenu({ active: true, x: e.clientX, y: e.clientY, module: 'categorization' });
                            }}
                        >
                            <div className="flex justify-between items-end">
                                <div>
                                    <h1 className="text-3xl font-black font-heading italic uppercase">Módulo de <span className="text-dalca-red">Categorización</span></h1>
                                    <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-2">CRUD de categorías, familias, subfamilias y roles de receta</p>
                                </div>
                                <button onClick={() => void refreshMaterialTaxonomyCatalogs()} className="btn-dalca border-white/20 text-[10px] bg-zinc-900">Recargar catálogos</button>
                            </div>

                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                                <div className="dalca-card p-6 space-y-4">
                                    <h3 className="text-sm font-black uppercase text-dalca-red">Categorías</h3>
                                    <div className="flex gap-2">
                                        <input
                                            value={taxonomyDraft.categoryName}
                                            onChange={(e) => setTaxonomyDraft((prev) => ({ ...prev, categoryName: e.target.value }))}
                                            className="flex-1 bg-dalca-gray-dark border border-white/10 p-3 text-sm font-bold focus:border-dalca-red outline-none"
                                            placeholder="Nueva categoría"
                                        />
                                        <button onClick={() => void handleAdminCreateCategory()} className="btn-dalca bg-dalca-red text-[10px]">Crear</button>
                                    </div>
                                    <input
                                        value={taxonomyDraft.categoryDescription}
                                        onChange={(e) => setTaxonomyDraft((prev) => ({ ...prev, categoryDescription: e.target.value }))}
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-3 text-xs font-bold focus:border-dalca-red outline-none"
                                        placeholder="Descripción breve de ayuda"
                                    />
                                    <div className="max-h-72 overflow-auto border border-white/10 relative">
                                        <table className="w-full text-[11px]">
                                            <thead className="bg-zinc-900 sticky top-0 z-10">
                                                <tr>
                                                    <th className="text-left p-2 font-black uppercase">Nombre</th>
                                                    <th className="text-right p-2 font-black uppercase">Uso</th>
                                                    <th className="text-right p-2 font-black uppercase">Acciones</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(materialCategoriesMaster || []).map((row: any) => (
                                                    <tr key={row.id} className="border-t border-white/5">
                                                        <td className="p-2 font-bold">
                                                            <div className="flex items-center gap-2">
                                                                <span>{row.nombre}</span>
                                                                <div className="relative group">
                                                                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-zinc-500 text-zinc-300 text-[10px] font-black cursor-help">?</span>
                                                                    <div className="absolute left-6 top-0 hidden group-hover:block z-30 w-80 p-3 bg-zinc-900 border border-white/15 text-[10px] text-zinc-200 shadow-2xl">
                                                                        <p className="font-black uppercase text-dalca-red mb-1">Ayuda</p>
                                                                        <p className="leading-snug">{row?.descripcionAyuda || 'Sin descripción breve.'}</p>
                                                                        <p className="font-black uppercase text-emerald-300 mt-2 mb-1">Grafo</p>
                                                                        <pre className="max-h-28 overflow-auto text-[10px] bg-black/40 p-2 border border-white/10">{buildCategoryGraphText(row)}</pre>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="p-2 text-right text-zinc-400">{Number(row.usageCount || 0)}</td>
                                                        <td className="p-2">
                                                            <div className="flex justify-end gap-2">
                                                                <button onClick={() => void handleAdminRenameCategory(row)} title="Editar" aria-label="Editar" className="p-1 text-zinc-400 hover:text-white hover:bg-white/5 rounded transition-all"><Edit3 size={12} /></button>
                                                                <button onClick={() => void handleAdminDeleteCategory(row)} title="Eliminar" aria-label="Eliminar" className="p-1 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded transition-all"><Trash2 size={12} /></button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                <div className="dalca-card p-6 space-y-4">
                                    <h3 className="text-sm font-black uppercase text-dalca-red">Familias Técnicas</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                        <input
                                            value={taxonomyDraft.familyName}
                                            onChange={(e) => setTaxonomyDraft((prev) => ({ ...prev, familyName: e.target.value }))}
                                            className="bg-dalca-gray-dark border border-white/10 p-3 text-sm font-bold focus:border-dalca-red outline-none"
                                            placeholder="Nueva familia"
                                        />
                                        <select
                                            value={taxonomyDraft.familyCategoryId}
                                            onChange={(e) => setTaxonomyDraft((prev) => ({ ...prev, familyCategoryId: e.target.value }))}
                                            className="bg-dalca-gray-dark border border-white/10 p-3 text-sm font-bold focus:border-dalca-red outline-none"
                                        >
                                            <option value="">Sin categoría padre</option>
                                            {(materialCategoriesMaster || []).map((row: any) => (
                                                <option key={row.id} value={row.id}>{row.nombre}</option>
                                            ))}
                                        </select>
                                        <button onClick={() => void handleAdminCreateFamily()} className="btn-dalca bg-dalca-red text-[10px]">Crear</button>
                                    </div>
                                    <input
                                        value={taxonomyDraft.familyDescription}
                                        onChange={(e) => setTaxonomyDraft((prev) => ({ ...prev, familyDescription: e.target.value }))}
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-3 text-xs font-bold focus:border-dalca-red outline-none"
                                        placeholder="Descripción breve de ayuda"
                                    />
                                    <div className="max-h-72 overflow-auto border border-white/10 relative">
                                        <table className="w-full text-[11px]">
                                            <thead className="bg-zinc-900 sticky top-0 z-10">
                                                <tr>
                                                    <th className="text-left p-2 font-black uppercase">Nombre</th>
                                                    <th className="text-left p-2 font-black uppercase">Categoría</th>
                                                    <th className="text-right p-2 font-black uppercase">Uso</th>
                                                    <th className="text-right p-2 font-black uppercase">Acciones</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(materialFamiliesMaster || []).map((row: any) => (
                                                    <tr key={row.id} className="border-t border-white/5">
                                                        <td className="p-2 font-bold">
                                                            <div className="flex items-center gap-2">
                                                                <span>{row.nombre}</span>
                                                                <div className="relative group">
                                                                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-zinc-500 text-zinc-300 text-[10px] font-black cursor-help">?</span>
                                                                    <div className="absolute left-6 top-0 hidden group-hover:block z-30 w-80 p-3 bg-zinc-900 border border-white/15 text-[10px] text-zinc-200 shadow-2xl">
                                                                        <p className="font-black uppercase text-dalca-red mb-1">Ayuda</p>
                                                                        <p className="leading-snug">{row?.descripcionAyuda || 'Sin descripción breve.'}</p>
                                                                        {row?.grafoAyuda && (
                                                                            <>
                                                                                <p className="font-black uppercase text-emerald-300 mt-2 mb-1">Grafo</p>
                                                                                <pre className="max-h-28 overflow-auto text-[10px] bg-black/40 p-2 border border-white/10">{String(row.grafoAyuda)}</pre>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="p-2 text-zinc-400">{row.categoriaNombre || 'N/A'}</td>
                                                        <td className="p-2 text-right text-zinc-400">{Number(row.usageCount || 0)}</td>
                                                        <td className="p-2">
                                                            <div className="flex justify-end gap-2">
                                                                <button onClick={() => void handleAdminRenameFamily(row)} title="Editar" aria-label="Editar" className="p-1 text-zinc-400 hover:text-white hover:bg-white/5 rounded transition-all"><Edit3 size={12} /></button>
                                                                <button onClick={() => void handleAdminDeleteFamily(row)} title="Eliminar" aria-label="Eliminar" className="p-1 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded transition-all"><Trash2 size={12} /></button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                <div className="dalca-card p-6 space-y-4">
                                    <h3 className="text-sm font-black uppercase text-dalca-red">Subfamilias Técnicas</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                        <input
                                            value={taxonomyDraft.subfamilyName}
                                            onChange={(e) => setTaxonomyDraft((prev) => ({ ...prev, subfamilyName: e.target.value }))}
                                            className="bg-dalca-gray-dark border border-white/10 p-3 text-sm font-bold focus:border-dalca-red outline-none"
                                            placeholder="Nueva subfamilia"
                                        />
                                        <select
                                            value={taxonomyDraft.subfamilyFamilyId}
                                            onChange={(e) => setTaxonomyDraft((prev) => ({ ...prev, subfamilyFamilyId: e.target.value }))}
                                            className="bg-dalca-gray-dark border border-white/10 p-3 text-sm font-bold focus:border-dalca-red outline-none"
                                        >
                                            <option value="">Sin familia padre</option>
                                            {(materialFamiliesMaster || []).map((row: any) => (
                                                <option key={row.id} value={row.id}>{row.nombre}</option>
                                            ))}
                                        </select>
                                        <button onClick={() => void handleAdminCreateSubfamily()} className="btn-dalca bg-dalca-red text-[10px]">Crear</button>
                                    </div>
                                    <input
                                        value={taxonomyDraft.subfamilyDescription}
                                        onChange={(e) => setTaxonomyDraft((prev) => ({ ...prev, subfamilyDescription: e.target.value }))}
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-3 text-xs font-bold focus:border-dalca-red outline-none"
                                        placeholder="Descripción breve de ayuda"
                                    />
                                    <div className="max-h-72 overflow-auto border border-white/10 relative">
                                        <table className="w-full text-[11px]">
                                            <thead className="bg-zinc-900 sticky top-0 z-10">
                                                <tr>
                                                    <th className="text-left p-2 font-black uppercase">Nombre</th>
                                                    <th className="text-left p-2 font-black uppercase">Familia</th>
                                                    <th className="text-right p-2 font-black uppercase">Uso</th>
                                                    <th className="text-right p-2 font-black uppercase">Acciones</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(materialSubfamiliesMaster || []).map((row: any) => (
                                                    <tr key={row.id} className="border-t border-white/5">
                                                        <td className="p-2 font-bold">
                                                            <div className="flex items-center gap-2">
                                                                <span>{row.nombre}</span>
                                                                <div className="relative group">
                                                                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-zinc-500 text-zinc-300 text-[10px] font-black cursor-help">?</span>
                                                                    <div className="absolute left-6 top-0 hidden group-hover:block z-30 w-80 p-3 bg-zinc-900 border border-white/15 text-[10px] text-zinc-200 shadow-2xl">
                                                                        <p className="font-black uppercase text-dalca-red mb-1">Ayuda</p>
                                                                        <p className="leading-snug">{row?.descripcionAyuda || 'Sin descripción breve.'}</p>
                                                                        {row?.grafoAyuda && (
                                                                            <>
                                                                                <p className="font-black uppercase text-emerald-300 mt-2 mb-1">Grafo</p>
                                                                                <pre className="max-h-28 overflow-auto text-[10px] bg-black/40 p-2 border border-white/10">{String(row.grafoAyuda)}</pre>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="p-2 text-zinc-400">{row.familiaNombre || 'N/A'}</td>
                                                        <td className="p-2 text-right text-zinc-400">{Number(row.usageCount || 0)}</td>
                                                        <td className="p-2">
                                                            <div className="flex justify-end gap-2">
                                                                <button onClick={() => void handleAdminRenameSubfamily(row)} title="Editar" aria-label="Editar" className="p-1 text-zinc-400 hover:text-white hover:bg-white/5 rounded transition-all"><Edit3 size={12} /></button>
                                                                <button onClick={() => void handleAdminDeleteSubfamily(row)} title="Eliminar" aria-label="Eliminar" className="p-1 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded transition-all"><Trash2 size={12} /></button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                <div className="dalca-card p-6 space-y-4">
                                    <h3 className="text-sm font-black uppercase text-dalca-red">Roles de Receta</h3>
                                    <div className="flex gap-2">
                                        <input
                                            value={taxonomyDraft.roleCode}
                                            onChange={(e) => setTaxonomyDraft((prev) => ({ ...prev, roleCode: e.target.value }))}
                                            className="flex-1 bg-dalca-gray-dark border border-white/10 p-3 text-sm font-bold focus:border-dalca-red outline-none"
                                            placeholder="Nuevo rol (ej: BASE)"
                                        />
                                        <button onClick={() => void handleAdminCreateRole()} className="btn-dalca bg-dalca-red text-[10px]">Crear</button>
                                    </div>
                                    <input
                                        value={taxonomyDraft.roleDescription}
                                        onChange={(e) => setTaxonomyDraft((prev) => ({ ...prev, roleDescription: e.target.value }))}
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-3 text-xs font-bold focus:border-dalca-red outline-none"
                                        placeholder="Descripción breve de ayuda"
                                    />
                                    <div className="max-h-72 overflow-auto border border-white/10 relative">
                                        <table className="w-full text-[11px]">
                                            <thead className="bg-zinc-900 sticky top-0 z-10">
                                                <tr>
                                                    <th className="text-left p-2 font-black uppercase">Código</th>
                                                    <th className="text-right p-2 font-black uppercase">Uso</th>
                                                    <th className="text-right p-2 font-black uppercase">Acciones</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(materialRolesMaster || []).map((row: any) => (
                                                    <tr key={row.id} className="border-t border-white/5">
                                                        <td className="p-2 font-bold">
                                                            <div className="flex items-center gap-2">
                                                                <span>{row.codigo || row.nombre}</span>
                                                                <div className="relative group">
                                                                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-zinc-500 text-zinc-300 text-[10px] font-black cursor-help">?</span>
                                                                    <div className="absolute left-6 top-0 hidden group-hover:block z-30 w-80 p-3 bg-zinc-900 border border-white/15 text-[10px] text-zinc-200 shadow-2xl">
                                                                        <p className="font-black uppercase text-dalca-red mb-1">Ayuda</p>
                                                                        <p className="leading-snug">{row?.descripcionAyuda || 'Sin descripción breve.'}</p>
                                                                        {row?.grafoAyuda && (
                                                                            <>
                                                                                <p className="font-black uppercase text-emerald-300 mt-2 mb-1">Grafo</p>
                                                                                <pre className="max-h-28 overflow-auto text-[10px] bg-black/40 p-2 border border-white/10">{String(row.grafoAyuda)}</pre>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="p-2 text-right text-zinc-400">{Number(row.usageCount || 0)}</td>
                                                        <td className="p-2">
                                                            <div className="flex justify-end gap-2">
                                                                <button onClick={() => void handleAdminRenameRole(row)} title="Editar" aria-label="Editar" className="p-1 text-zinc-400 hover:text-white hover:bg-white/5 rounded transition-all"><Edit3 size={12} /></button>
                                                                <button onClick={() => void handleAdminDeleteRole(row)} title="Eliminar" aria-label="Eliminar" className="p-1 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded transition-all"><Trash2 size={12} /></button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'equipment' && (
                        <div className="animate-in slide-in-from-bottom-4 duration-500">
                            <div className="flex justify-between items-center mb-12">
                                <div className="flex items-start gap-4">
                                    <h1 className="text-3xl font-black font-heading italic uppercase">Catálogo de <span className="text-dalca-red">Herramientas/Equipos</span></h1>
                                </div>
                                <div className="flex items-center gap-3">
                                    <input
                                        type="text"
                                        value={equipmentSearch}
                                        onChange={(e) => setEquipmentSearch(e.target.value)}
                                        placeholder="Buscar herramienta..."
                                        className="w-64 bg-dalca-gray-dark border border-white/10 p-3 text-sm font-bold focus:border-dalca-red outline-none"
                                    />
                                    <button
                                        onClick={() => {
                                            setEditingEquipment(null);
                                            setNewEquipment({
                                                codigo: '',
                                                nombre: '',
                                                categoria: '',
                                                tarifaDiaria: '0',
                                                tipoPertenencia: 'ALQUILADO',
                                                descripcion: ''
                                            });
                                            setShowEquipmentModal(true);
                                        }}
                                        className="btn-dalca bg-dalca-red text-[10px]"
                                    >
                                        Nueva Herramienta/Equipo
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-6">
                                {groupedEquipment.map(([category, items]) => {
                                    const isExpanded = expandedEquipmentCategories.has(category);

                                    return (
                                        <div key={category} className="bg-dalca-gray-dark/30 border border-white/5 rounded-sm">
                                            <button
                                                onClick={() => toggleEquipmentCategory(category)}
                                                className="w-full p-6 flex items-center justify-between hover:bg-dalca-gray-dark/50 transition-all group"
                                            >
                                                <div className="flex items-center gap-4">
                                                    <div className="w-12 h-12 bg-dalca-red/20 rounded-full flex items-center justify-center">
                                                        <Hammer size={18} className="text-dalca-red" />
                                                    </div>
                                                    <div className="text-left">
                                                        <h3 className="text-xl font-black uppercase italic">{formatEquipmentCategoryLabel(category)}</h3>
                                                        <p className="text-sm text-zinc-500 font-bold">
                                                            {items.length} herramienta{items.length !== 1 ? 's' : ''}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <ChevronDown
                                                        size={20}
                                                        className={`text-dalca-red transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                                                    />
                                                </div>
                                            </button>

                                            {isExpanded && (
                                                <div className="border-t border-white/10">
                                                    <div className="grid grid-cols-1 gap-2 p-6">
                                                        {items.map((item: any) => (
                                                            <div key={item.id} className="dalca-card p-3 bg-dalca-gray-dark/50 border border-white/5 hover:border-dalca-red/30 transition-all group">
                                                                <div className="flex items-center gap-4">
                                                                    <div className="flex items-center gap-3 flex-1">
                                                                        <div className="w-8 h-8 bg-black border border-white/10 flex items-center justify-center shrink-0">
                                                                            <Hammer size={14} className="text-zinc-700" />
                                                                        </div>
                                                                        <div className="flex-1">
                                                                            <div className="flex items-center gap-2 mb-1">
                                                                                <span className="text-[10px] font-black text-dalca-red bg-dalca-red/10 px-1 py-0.5 uppercase tracking-widest">{formatEquipmentCategoryLabel(item.categoria)}</span>
                                                                                <h4 className="text-sm font-black font-heading uppercase leading-none italic">{item.nombre || 'Sin nombre'}</h4>
                                                                                <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest">{item.codigo || 'N/A'}</p>
                                                                            </div>
                                                                            <div className="flex gap-2">
                                                                                <div className="bg-black/30 px-2 py-0.5 border border-white/5">
                                                                                    <p className="text-[10px] font-black text-zinc-500 uppercase">{item.tipoPertenencia || 'N/A'}</p>
                                                                                </div>
                                                                                <div className="bg-dalca-red/5 px-2 py-0.5 border border-dalca-red/20">
                                                                                    <p className="text-[10px] font-black text-dalca-red uppercase">${Number(item?.tarifaDiaria ?? item?.costoDia ?? 0).toFixed(2)} / día</p>
                                                                                </div>
                                                                            </div>
                                                                            {item.descripcion && (
                                                                                <p className="text-[11px] text-zinc-400 mt-2 leading-snug">{item.descripcion}</p>
                                                                            )}
                                                                        </div>
                                                                    </div>

                                                                    <div className="flex items-center gap-2">
                                                                        <button
                                                                            onClick={() => {
                                                                                setEditingEquipment(item);
                                                                                setNewEquipment({
                                                                                    codigo: item?.codigo || '',
                                                                                    nombre: item?.nombre || '',
                                                                                    categoria: item?.categoria || '',
                                                                                    tarifaDiaria: String(item?.tarifaDiaria ?? item?.costoDia ?? 0),
                                                                                    tipoPertenencia: item?.tipoPertenencia || 'ALQUILADO',
                                                                                    descripcion: item?.descripcion || ''
                                                                                });
                                                                                setShowEquipmentModal(true);
                                                                            }}
                                                                            className="p-1 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                                                            title="Editar herramienta/equipo"
                                                                        >
                                                                            <Edit3 size={8} />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handleDeleteEquipment(item.id, item.nombre)}
                                                                            className="p-1 text-zinc-500 hover:text-red-500 hover:bg-red-500/10 rounded transition-all"
                                                                            title="Eliminar herramienta/equipo"
                                                                        >
                                                                            <Trash2 size={8} />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            {equipment.length === 0 && (
                                <div className="text-center p-20 border border-dashed border-white/5 opacity-50 mt-6">
                                    <p className="text-zinc-600 font-black uppercase italic">No hay herramientas/equipos registrados en el sistema.</p>
                                </div>
                            )}

                            {equipment.length > 0 && filteredEquipment.length === 0 && (
                                <div className="text-center p-20 border border-dashed border-white/5 opacity-50 mt-6">
                                    <p className="text-zinc-600 font-black uppercase italic">No hay resultados para "{equipmentSearch}".</p>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'templates' && (
                        <div className="animate-in slide-in-from-bottom-4 duration-500">
                            <div className="flex justify-between items-center mb-12">
                                <div className="flex items-start gap-4">
                                    <h1 className="text-3xl font-black font-heading italic uppercase">Catálogo de <span className="text-dalca-red">Servicios</span></h1>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setContextMenu({ active: true, x: e.clientX, y: e.clientY, module: 'templates' });
                                        }}
                                        className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all mt-2"
                                        title="Menú de opciones"
                                    >
                                        <MoreVertical size={16} />
                                    </button>
                                </div>
                                <button className="btn-dalca border-zinc-700 text-[10px]">Nueva Solución Técnico</button>
                            </div>
                            <div className="grid grid-cols-1 gap-6">
                                {templates.map((t: any) => (
                                    <div key={t.id} className="dalca-card p-8 bg-dalca-gray-dark border-white/5 group hover:border-dalca-red transition-all">
                                        <div className="flex justify-between items-start mb-6">
                                            <div className="flex items-center gap-4">
                                                <span className="text-[10px] font-black bg-dalca-red px-2 py-1 inline-block italic uppercase shrink-0">{t.codigo}</span>
                                                <h3 className="text-2xl font-black font-heading italic uppercase leading-none">{t.nombre}</h3>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Rendimiento Base</p>
                                                <p className="text-2xl font-black text-white">{t.rendimientoM2Dia} <span className="text-xs">m2/día</span></p>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-3 gap-6">
                                            <div className="p-4 bg-black/40 border border-white/5">
                                                <h4 className="text-[9px] font-black text-zinc-500 uppercase mb-3">Productos Asociados</h4>
                                                <div className="space-y-1">
                                                    {(t.materiales || []).map((m: any) => (
                                                        <p key={m.id} className="text-[10px] font-bold uppercase text-zinc-300 flex items-center gap-2">
                                                            <div className="w-1 h-1 bg-dalca-red rounded-full"></div> {m.nombre}
                                                        </p>
                                                    ))}
                                                    {(!t.materiales || t.materiales.length === 0) && <p className="text-[9px] italic text-zinc-600 uppercase">Sin productos asignados</p>}
                                                </div>
                                            </div>
                                            <div className="p-4 bg-black/40 border border-white/5">
                                                <h4 className="text-[9px] font-black text-zinc-500 uppercase mb-3">Consumibles</h4>
                                                <div className="space-y-1">
                                                    {(t.consumibles || []).map((c: any) => (
                                                        <p key={c.id} className="text-[10px] font-bold uppercase text-zinc-400">{c.nombre}</p>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="p-4 bg-black/40 border border-white/5">
                                                <h4 className="text-[9px] font-black text-zinc-500 uppercase mb-3">Herramientas Sugeridas</h4>
                                                <div className="space-y-1">
                                                    {(t.equipos || []).map((e: any) => (
                                                        <p key={e.id} className="text-[10px] font-bold uppercase text-zinc-400">{e.nombre}</p>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {activeTab === 'presupuesto' && (
                        <div className="animate-in slide-in-from-bottom-4 duration-500">
                            <div className="flex justify-between items-center mb-12">
                                <div className="flex items-start gap-4">
                                    <h1 className="text-3xl font-black font-heading italic uppercase">Generar <span className="text-dalca-red">Presupuesto</span></h1>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 gap-6">
                                <div className="dalca-card p-6 bg-dalca-gray-dark border-white/5">
                                    <QuoteModule />
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'personal' && (
                        <div className="animate-in slide-in-from-bottom-4 duration-500">
                            <div className="flex justify-between items-center mb-12">
                                <div className="flex items-start gap-4">
                                    <h1 className="text-3xl font-black font-heading italic uppercase">Directorio de <span className="text-dalca-red">Personal Técnico</span></h1>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setContextMenu({ active: true, x: e.clientX, y: e.clientY, module: 'personal' });
                                        }}
                                        className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all mt-2"
                                        title="Menú de opciones"
                                    >
                                        <MoreVertical size={16} />
                                    </button>
                                </div>
                                <button onClick={() => setShowStaffModal(true)} className="btn-dalca bg-dalca-red text-[10px]">Registrar Especialista</button>
                            </div>
                            <div className="grid grid-cols-1 gap-2">
                                {personal.map((p: any) => (
                                    <div key={p.id} className="dalca-card p-3 bg-dalca-gray-dark/50 border border-white/5 hover:border-dalca-red/30 transition-all group overflow-hidden">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 bg-zinc-900 rounded-full flex items-center justify-center font-black text-sm italic border border-white/10 group-hover:border-dalca-red/40 transition-all shrink-0">
                                                {p.nombre.charAt(0)}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex flex-wrap items-center gap-2 min-w-0 leading-none">
                                                    <h4 className="text-sm font-black font-heading uppercase italic truncate">{p.nombre}</h4>
                                                    <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 ${p.disponible ? 'bg-emerald-500 text-black' : 'bg-red-500 text-white'}`}>
                                                        {p.disponible ? 'Disponible' : 'Ocupado'}
                                                    </span>
                                                    <span className="text-[9px] font-black uppercase text-dalca-red bg-dalca-red/10 px-1.5 py-0.5 border border-dalca-red/20">
                                                        {p.carnet || 'DCS-SIN-ID'}
                                                    </span>
                                                    <span className="text-[9px] font-bold uppercase text-zinc-400">{p.equipo} / {p.nivel}</span>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2 mt-1 text-[9px] text-zinc-400 leading-none">
                                                    <span className="uppercase font-bold text-dalca-red">{p.especialidad?.nombre || 'Generalista'}</span>
                                                    <span className="text-zinc-600">•</span>
                                                    <span className="uppercase">{p.certificacion || 'Sin certificación'}</span>
                                                    <span className="text-zinc-600">•</span>
                                                    <span className="font-black text-white">${Number(p.costoDia || 0).toFixed(2)} /SEM</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    onClick={() => {
                                                        setNewStaff({
                                                            nombre: p.nombre,
                                                            carnet: p.carnet || '',
                                                            equipo: p.equipo,
                                                            nivel: p.nivel,
                                                            especialidadId: p.especialidadId || '',
                                                            certificacion: p.certificacion || '',
                                                            puntuacion: p.puntuacion.toString(),
                                                            costoDia: p.costoDia.toString()
                                                        });
                                                        setShowStaffModal(true);
                                                        addLog(`Editando especialista: ${p.nombre}`, 'info');
                                                    }}
                                                    className="p-1 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                                    title="Editar especialista"
                                                >
                                                    <Edit3 size={10} />
                                                </button>
                                                <button className="p-1 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all" title="Historial de especialista"><History size={10} /></button>
                                                <div className="flex gap-0.5 ml-1" title={`Evaluación: ${Math.floor(Number(p.puntuacion || 0))}/5`}>
                                                    {[...Array(5)].map((_, i) => (
                                                        <div key={i} className={`w-1.5 h-1.5 rounded-full ${i < Math.floor(Number(p.puntuacion || 0)) ? 'bg-dalca-red' : 'bg-zinc-700'}`}></div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {personal.length === 0 && <p className="col-span-full text-center text-zinc-600 font-black uppercase italic p-20 border border-dashed border-white/5 opacity-50">No hay personal registrado en el sistema.</p>}
                            </div>
                        </div>
                    )}

                    {activeTab === 'distributors' && (
                        <div className="animate-in slide-in-from-bottom-4 duration-500">
                            <div className="flex justify-between items-center mb-12">
                                <div className="flex items-start gap-4">
                                    <div className="w-12 h-12 bg-dalca-red rounded-full flex items-center justify-center">
                                        <Truck size={20} className="text-white" />
                                    </div>
                                    <div>
                                        <h2 className="text-3xl font-black font-heading italic uppercase cursor-help">
                                            SECCIÓN DE <span className="text-dalca-red">DISTRIBUIDORES</span>
                                        </h2>
                                        <p className="text-sm text-zinc-600 font-bold uppercase tracking-wider mt-1">Gestión de Proveedores y Catálogo Comercial</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => {
                                        setEditingDistributor(null);
                                        setNewDistributor({
                                            nombre: '', origen: 'NACIONAL', contactoNombre: '',
                                            telefono: '', email: '', ubicacionBase: ''
                                        });
                                        setShowDistributorModal(true);
                                        addLog('Abriendo formulario de distribuidor...', 'info');
                                    }}
                                    className="btn-dalca bg-dalca-red px-8 py-3 text-sm font-black hover:scale-105 transition-all"
                                >
                                    + Nuevo Distribuidor
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {distribuidores.map(d => (
                                    <div key={d.id} className="bg-dalca-gray-dark/40 border border-white/10 p-6 hover:border-dalca-red/30 transition-all group">
                                        <div className="flex justify-between items-start mb-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-dalca-red/20 rounded-full flex items-center justify-center">
                                                    <Truck size={16} className="text-dalca-red" />
                                                </div>
                                                <div>
                                                    <h3 className="text-lg font-black uppercase italic">{d.nombre}</h3>
                                                    <p className="text-xs text-zinc-500 font-bold">
                                                        {d.contactoNombre ? `Contacto: ${d.contactoNombre}` : 'Sin contacto asignado'}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className={`px-2 py-1 text-[8px] font-black rounded ${d.origen === 'NACIONAL' ? 'bg-emerald-500' : 'bg-orange-500'}`}>
                                                {d.origen}
                                            </div>
                                        </div>

                                        <div className="space-y-2 text-[10px]">
                                            {d.telefono && (
                                                <p className="text-zinc-400">
                                                    <span className="font-bold text-zinc-300">Teléfono:</span> {d.telefono}
                                                </p>
                                            )}
                                            {d.email && (
                                                <p className="text-zinc-400">
                                                    <span className="font-bold text-zinc-300">Email:</span> {d.email}
                                                </p>
                                            )}
                                            {d.ubicacionBase && (
                                                <p className="text-zinc-400">
                                                    <span className="font-bold text-zinc-300">Ubicación:</span> {d.ubicacionBase}
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex gap-2 mt-4 pt-4 border-t border-white/5">
                                            <button
                                                onClick={() => handleEditDistributor(d)}
                                                className="flex-1 btn-dalca border-zinc-700 text-[9px] hover:bg-dalca-red hover:border-dalca-red"
                                            >
                                                Editar
                                            </button>
                                            <button
                                                onClick={() => handleDeleteDistributor(d.id, d.nombre)}
                                                className="flex-1 btn-dalca border-red-900/50 text-red-400 text-[9px] hover:bg-red-600 hover:text-white"
                                            >
                                                Eliminar
                                            </button>
                                        </div>
                                    </div>
                                ))}
                                {distribuidores.length === 0 && (
                                    <p className="col-span-full text-center text-zinc-600 font-black uppercase italic p-20 border border-dashed border-white/5 opacity-50">
                                        No hay distribuidores registrados en el sistema.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Modulo Constructor de Sistemas */}
                    {activeTab === 'activities' && (
                        <div className="animate-in slide-in-from-right-4 duration-500">
                            <div className="flex justify-between items-start mb-12">
                                <div className="flex items-start gap-4">
                                    <div className="w-12 h-12 bg-dalca-red rounded-full flex items-center justify-center">
                                        <Target size={20} className="text-white" />
                                    </div>
                                    <div>
                                        <h2 className="text-4xl md:text-5xl font-black font-heading italic uppercase tracking-wide cursor-help">
                                            CONSTRUCTOR DE <span className="text-dalca-red">SISTEMAS</span>
                                        </h2>
                                        <p className="text-base text-zinc-300 font-semibold tracking-wide mt-2">Gestion centralizada del catalogo tecnico para construir sistemas.</p>
                                    </div>
                                </div>
                                <div className="flex gap-3">
                                    <button
                                        onClick={openCreateTemplateModal}
                                        className="btn-dalca bg-dalca-red px-6 py-3 text-sm font-black hover:scale-105 transition-all"
                                    >
                                        + Nuevo Sistema
                                    </button>
                                </div>
                            </div>

                            {/* Vista principal del Constructor de Sistemas */}
                            <div className="grid grid-cols-12 gap-8">
                                <div className="col-span-12">
                                    <div className="bg-zinc-900/20 p-8 border border-white/5 rounded-sm">
                                        <div className="flex justify-between items-center mb-5">
                                            <h3 className="text-2xl font-black font-heading uppercase tracking-wide text-zinc-100">
                                                Constructor de Sistemas
                                            </h3>
                                        </div>

                                        {/* Lista de sistemas */}
                                        <div className="space-y-3">
                                            {templates.map((template: any) => (
                                                <div key={template.id} className="dalca-card p-3 bg-dalca-gray-dark/40 border border-white/5 hover:border-dalca-red transition-all group">
                                                    <div className="flex justify-between items-start gap-3">
                                                        <div className="flex-1">
                                                            <div className="mb-2">
                                                                <h4 className="text-base md:text-lg font-black font-heading uppercase leading-tight text-zinc-100">{template.nombre || 'Sin nombre'}</h4>
                                                            </div>
                                                            <p className="text-[13px] md:text-sm leading-relaxed break-words">
                                                                <span className="text-zinc-300">{template.descripcion || 'Sin descripción técnica registrada'}</span>
                                                                <span className="text-zinc-500 px-2">|</span>
                                                                <span className="text-dalca-red font-mono font-semibold">Fórmula base: {template.formulaVolumenBase || 'No definida'}</span>
                                                            </p>
                                                        </div>
                                                        <div className="flex gap-2">
                                                            <button
                                                                onClick={() => openTemplateModal(template, 'view')}
                                                                className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                                                title="Abrir plantilla"
                                                            >
                                                                <FileText size={14} />
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    openTemplateModal(template, 'edit');
                                                                    addLog(`Editando plantilla de cálculo: ${template.nombre}`);
                                                                }}
                                                                className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                                                title="Editar plantilla"
                                                            >
                                                                <Edit3 size={14} />
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeleteTemplate(template)}
                                                                className="p-2 text-zinc-500 hover:text-red-400 hover:bg-white/5 rounded transition-all"
                                                                title="Eliminar plantilla"
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </div>

                                                </div>
                                            ))}
                                            {templates.length === 0 && (
                                                <div className="text-center text-zinc-500 font-black uppercase italic p-20 border border-dashed border-white/5 opacity-70">
                                                    <Target className="w-12 h-12 mx-auto mb-4 text-zinc-700" />
                                                    <p className="mb-4 text-sm">No hay sistemas registrados</p>
                                                    <button
                                                        onClick={openCreateTemplateModal}
                                                        className="btn-dalca bg-dalca-red px-6 py-2 text-sm"
                                                    >
                                                        Crear Primer Sistema
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Vista de Gestión de Unidad de Obra Específica - VERSIÓN COMPLETA */}
                    {activeTab === 'projects' && selectedProject && selectedSpaceForManagement && (
                        <div className="animate-in slide-in-from-right-4 duration-500">
                            {/* Header con navegación */}
                            <div className="flex justify-between items-start mb-12">
                                <div className="flex items-start gap-4">
                                    <button
                                        onClick={() => setSelectedSpaceForManagement(null)}
                                        className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                        title="Volver al proyecto"
                                    >
                                        <ArrowLeft size={20} />
                                    </button>
                                    <div>
                                        <div className="flex items-center gap-3 mb-2">
                                            <h2 className="text-3xl font-black font-heading italic uppercase">
                                                {selectedProject.nombre}
                                            </h2>
                                            <span className="text-dalca-red">/</span>
                                            <h3 className="text-2xl font-black font-heading italic text-dalca-red uppercase">
                                                {selectedSpaceForManagement.nombre}
                                            </h3>
                                        </div>
                                        <p className="text-sm text-zinc-600 font-bold uppercase tracking-wider">
                                            Gestión de Actividades de Unidad de Obra
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => {
                                        setSelectedSpaceId(selectedSpaceForManagement.id);
                                        setSelectedTask(null);
                                        setShowTaskModal(true);
                                        addLog(`Creando nueva actividad para ${selectedSpaceForManagement.nombre}`);
                                    }}
                                    className="btn-dalca bg-dalca-red px-6 py-3 text-sm font-black hover:scale-105 transition-all"
                                >
                                    + Nueva Actividad
                                </button>
                            </div>

                            {/* Dashboard de la Unidad de Obra */}
                            <div className="grid grid-cols-4 gap-4 mb-12">
                                <div className="bg-zinc-900/20 p-6 border border-white/5 rounded-sm hover:border-dalca-red/50 transition-all">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Maximize2 size={16} className="text-dalca-red" />
                                        <p className="text-xs text-zinc-500">Área Total</p>
                                    </div>
                                    <p className="text-xl font-black">{selectedSpaceForManagement.area || 0} m²</p>
                                    <p className="text-xs text-dalca-red font-black uppercase">Superficie</p>
                                </div>
                                <div className="bg-zinc-900/20 p-6 border border-white/5 rounded-sm hover:border-dalca-red/50 transition-all">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Activity size={16} className="text-dalca-red" />
                                        <p className="text-xs text-zinc-500">Actividades</p>
                                    </div>
                                    <p className="text-xl font-black">{selectedSpaceForManagement.tareas?.length || 0}</p>
                                    <p className="text-xs text-dalca-red font-black uppercase">Asignadas</p>
                                </div>
                                <div className="bg-zinc-900/20 p-6 border border-white/5 rounded-sm hover:border-dalca-red/50 transition-all">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Package size={16} className="text-dalca-red" />
                                        <p className="text-xs text-zinc-500">Productos</p>
                                    </div>
                                    <p className="text-xl font-black">{selectedSpaceForManagement.tareas?.reduce((acc: number, t: any) => acc + (t.template?.materiales?.length || 0), 0) || 0}</p>
                                    <p className="text-xs text-dalca-red font-black uppercase">Insumos</p>
                                </div>
                                <div className="bg-zinc-900/20 p-6 border border-white/5 rounded-sm hover:border-dalca-red/50 transition-all">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Calculator size={16} className="text-dalca-red" />
                                        <p className="text-xs text-zinc-500">Duración</p>
                                    </div>
                                    <p className="text-xl font-black">{selectedSpaceForManagement.tareas?.reduce((acc: number, t: any) => acc + (t.duracionDias || 0), 0) || 0} días</p>
                                    <p className="text-xs text-dalca-red font-black uppercase">Proyecto</p>
                                </div>
                            </div>

                            {/* Lista de Actividades con CRUD */}
                            <div className="bg-zinc-900/20 p-8 border border-white/5 rounded-sm">
                                <div className="flex justify-between items-center mb-6">
                                    <h3 className="text-xl font-black font-heading italic uppercase">
                                        Actividades de la Unidad de Obra
                                    </h3>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            placeholder="Buscar actividad..."
                                            className="px-4 py-2 bg-dalca-gray-dark border border-white/10 text-sm font-black focus:border-dalca-red outline-none"
                                        />
                                        <select className="px-4 py-2 bg-dalca-gray-dark border border-white/10 text-sm font-black focus:border-dalca-red outline-none">
                                            <option>Todas las actividades</option>
                                            <option>En progreso</option>
                                            <option>Completadas</option>
                                            <option>Pendientes</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    {selectedSpaceForManagement.tareas?.length > 0 ? (
                                        selectedSpaceForManagement.tareas.map((tarea: any) => (
                                            <div
                                                key={tarea.id}
                                                className="dalca-card p-6 bg-dalca-gray-dark/40 border border-white/5 hover:border-dalca-red transition-all group"
                                            >
                                                <div className="flex justify-between items-start mb-4">
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-3 mb-2">
                                                            <span className="text-[10px] font-black bg-dalca-red px-2 py-1 inline-block italic uppercase">
                                                                {tarea.template?.codigo || 'ACT-' + tarea.id.slice(0, 6)}
                                                            </span>
                                                            <h4 className="text-lg font-black font-heading uppercase italic">{tarea.nombre}</h4>
                                                            {hasReferentialAdjustmentInTask(tarea) && (
                                                                <span className="text-[8px] bg-amber-500/20 text-amber-300 px-2 py-1 rounded uppercase font-black tracking-wider">
                                                                    Costo referencial ajustado
                                                                </span>
                                                            )}
                                                            {tarea.template?.categoria && (
                                                                <span className="text-[8px] bg-zinc-800 px-2 py-1 rounded text-zinc-400 uppercase">
                                                                    {tarea.template.categoria}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-6 text-sm mb-3">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-zinc-500">Duración:</span>
                                                                <span className="font-black text-dalca-red">{tarea.duracionDias || 'N/A'} días</span>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-zinc-500">Rendimiento:</span>
                                                                <span className="font-black">{tarea.template?.rendimientoM2Dia || 'N/A'} m²/día</span>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-zinc-500">Estado:</span>
                                                                <span className="font-black text-green-400">Activa</span>
                                                            </div>
                                                        </div>
                                                        {tarea.template?.descripcion && (
                                                            <p className="text-xs text-zinc-400 italic mb-3">{tarea.template.descripcion}</p>
                                                        )}
                                                    </div>
                                                    <div className="flex gap-2">
                                                        <button
                                                            onClick={() => {
                                                                setSelectedTask(tarea);
                                                                setShowTaskModal(true);
                                                                addLog(`Editando actividad: ${tarea.nombre}`);
                                                            }}
                                                            className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                                            title="Editar actividad"
                                                        >
                                                            <Edit3 size={14} />
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                setSelectedTask(null);
                                                                resetTask({
                                                                    nombre: `${tarea.nombre} (Copia)`,
                                                                    duracionDias: tarea.duracionDias?.toString() || '1',
                                                                    templateId: tarea.templateId,
                                                                    valoresDinamicosTempo: (() => {
                                                                        try {
                                                                            return typeof tarea.valoresDinamicos === 'string'
                                                                                ? JSON.parse(tarea.valoresDinamicos || '{}')
                                                                                : (tarea.valoresDinamicos || {});
                                                                        } catch {
                                                                            return {};
                                                                        }
                                                                    })(),
                                                                    recursosTempo: [],
                                                                    personalTempo: [],
                                                                });
                                                                setShowTaskModal(true);
                                                                addLog(`Duplicando actividad: ${tarea.nombre}`);
                                                            }}
                                                            className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                                            title="Duplicar actividad"
                                                        >
                                                            <Copy size={14} />
                                                        </button>
                                                        <button
                                                            onClick={async () => {
                                                                const taskId = resolveTaskId(tarea);
                                                                if (!taskId) {
                                                                    addLog(`No se pudo identificar la actividad para eliminar: ${tarea.nombre}`, 'error');
                                                                    return;
                                                                }

                                                                if (confirm(`¿Estás seguro de que deseas eliminar la actividad "${tarea.nombre}"?`)) {
                                                                    addLog(`Eliminando actividad: ${tarea.nombre}`, 'error');
                                                                    await handleDeleteTask(taskId);
                                                                }
                                                            }}
                                                            className="p-2 text-zinc-500 hover:text-red-500 hover:bg-red-500/10 rounded transition-all"
                                                            title="Eliminar actividad"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Componentes de la actividad */}
                                                <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-white/5">
                                                    <div className="p-3 bg-black/40 border border-white/5">
                                                        <h5 className="text-[8px] font-black text-zinc-500 uppercase mb-2">Productos</h5>
                                                        <div className="space-y-1 max-h-20 overflow-y-auto">
                                                            {(tarea.template?.materiales || []).map((m: any) => (
                                                                <div key={m.id} className="flex items-center justify-between">
                                                                    <p className="text-[9px] font-bold uppercase text-zinc-300 truncate flex-1">{m.nombre}</p>
                                                                    <span className="text-[8px] text-dalca-red ml-2">{m.cantidad || '1'}</span>
                                                                </div>
                                                            ))}
                                                            {(!tarea.template?.materiales || tarea.template.materiales.length === 0) &&
                                                                <p className="text-[8px] italic text-zinc-600">Sin productos</p>
                                                            }
                                                        </div>
                                                    </div>
                                                    <div className="p-3 bg-black/40 border border-white/5">
                                                        <h5 className="text-[8px] font-black text-zinc-500 uppercase mb-2">Consumibles</h5>
                                                        <div className="space-y-1 max-h-20 overflow-y-auto">
                                                            {(tarea.template?.consumibles || []).map((c: any) => (
                                                                <div key={c.id} className="flex items-center justify-between">
                                                                    <p className="text-[9px] font-bold uppercase text-zinc-400 truncate flex-1">{c.nombre}</p>
                                                                    <span className="text-[8px] text-dalca-red ml-2">{c.cantidad || '1'}</span>
                                                                </div>
                                                            ))}
                                                            {(!tarea.template?.consumibles || tarea.template.consumibles.length === 0) &&
                                                                <p className="text-[8px] italic text-zinc-600">Sin consumibles</p>
                                                            }
                                                        </div>
                                                    </div>
                                                    <div className="p-3 bg-black/40 border border-white/5">
                                                        <h5 className="text-[8px] font-black text-zinc-500 uppercase mb-2">Herramientas/Equipos</h5>
                                                        <div className="space-y-1 max-h-20 overflow-y-auto">
                                                            {(tarea.template?.equipos || []).map((e: any) => (
                                                                <div key={e.id} className="flex items-center justify-between">
                                                                    <p className="text-[9px] font-bold uppercase text-zinc-400 truncate flex-1">{e.nombre}</p>
                                                                    <span className="text-[8px] text-dalca-red ml-2">{e.cantidad || '1'}</span>
                                                                </div>
                                                            ))}
                                                            {(!tarea.template?.equipos || tarea.template.equipos.length === 0) &&
                                                                <p className="text-[8px] italic text-zinc-600">Sin herramientas/equipos</p>
                                                            }
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="text-center text-zinc-600 font-black uppercase italic p-20 border border-dashed border-white/5 opacity-50">
                                            <Activity className="w-12 h-12 mx-auto mb-4 text-zinc-700" />
                                            <p className="mb-4">No hay actividades asignadas a esta unidad de obra</p>
                                            <button
                                                onClick={() => {
                                                    setSelectedSpaceId(selectedSpaceForManagement.id);
                                                    setSelectedTask(null);
                                                    setShowTaskModal(true);
                                                    addLog(`Creando primera actividad para ${selectedSpaceForManagement.nombre}`);
                                                }}
                                                className="btn-dalca bg-dalca-red px-6 py-2 text-sm"
                                            >
                                                Crear Primera Actividad
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'projects' && !selectedProject && (
                        <div className="animate-in slide-in-from-left-4 duration-500">
                            <div className="flex justify-between items-start mb-12">
                                <h2
                                    onMouseEnter={() => startInspect("TÍTULO SECCIÓN: Proyectos", "Typography > section-title (3xl)")}
                                    onMouseLeave={stopInspect}
                                    className="text-3xl font-black font-heading italic uppercase cursor-help"
                                >
                                    SECCIÓN DE <span className="text-dalca-red">PROYECTOS</span>
                                </h2>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setContextMenu({ active: true, x: e.clientX, y: e.clientY, module: 'projects' });
                                    }}
                                    className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                    title="Menú de opciones"
                                >
                                    <MoreVertical size={16} />
                                </button>
                            </div>
                            <div className="grid grid-cols-12 gap-8">
                                <div className="col-span-12">
                                    <h3 className="text-[10px] font-black uppercase text-zinc-500 tracking-widest mb-6">Todos los Proyectos</h3>
                                    <div className="space-y-4">
                                        {projects.map((p: any) => (
                                            <div
                                                key={p.id}
                                                className={`relative group dalca-card border transition-all cursor-pointer ${selectedProject?.id === p.id
                                                    ? 'bg-dalca-red border-dalca-red shadow-lg'
                                                    : 'border-white/5 hover:border-zinc-700 hover:shadow-lg'
                                                    }`}
                                                onClick={() => setSelectedProject(p)}
                                            >
                                                {/* Botones de acción */}
                                                <div className="absolute top-3 right-3 flex gap-2 transition-all duration-200 z-10">
                                                    {/* Botón de edición */}
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setNewProject({
                                                                nombre: p.nombre,
                                                                cliente: p.cliente,
                                                                ubicacion: p.ubicacion || '',
                                                                telefonoCliente: p.telefonoCliente || '',
                                                                cargoCliente: p.cargoCliente || '',
                                                                encargadoDalca: p.encargadoDalca || '',
                                                                horarioSemanalDiurno: p.horarioSemanalDiurno || false,
                                                                horarioSemanalNocturno: p.horarioSemanalNocturno || false,
                                                                horarioFindeDiurno: p.horarioFindeDiurno || false,
                                                                horarioFindeNocturno: p.horarioFindeNocturno || false,
                                                                diasSeleccionados: p.diasSeleccionados ?
                                                                    (() => {
                                                                        try {
                                                                            return JSON.parse(p.diasSeleccionados);
                                                                        } catch {
                                                                            return [false, false, false, false, false, false];
                                                                        }
                                                                    })() :
                                                                    [false, false, false, false, false, false]
                                                            });
                                                            setShowProjectModal(true);
                                                            addLog(`Editando proyecto: ${p.nombre}`, 'info');
                                                        }}
                                                        className="p-2 bg-dalca-red/80 text-white rounded hover:bg-dalca-red transition-all"
                                                        title="Editar proyecto"
                                                    >
                                                        <Edit3 size={14} />
                                                    </button>

                                                    {/* Botón de eliminar */}
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            if (window.confirm(`¿Estás seguro de eliminar el proyecto "${p.nombre}" y todas sus geometrías? Esta acción no se puede deshacer.`)) {
                                                                handleDeleteProject(p.id);
                                                            }
                                                        }}
                                                        className="p-2 bg-red-600/80 text-white rounded hover:bg-red-600 transition-all"
                                                        title="Eliminar proyecto"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>

                                                {/* Contenido del proyecto en 3 secciones */}
                                                <div className="p-6">
                                                    <div className="grid grid-cols-3 gap-6">
                                                        {/* Sección 1: Datos del Proyecto */}
                                                        <div className="space-y-2">
                                                            <h4 className="text-lg font-black uppercase italic mb-3">{p.nombre}</h4>
                                                            <div>
                                                                <p className="text-[8px] text-zinc-600 uppercase">Cliente</p>
                                                                <p className="text-sm font-black">{p.cliente}</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-[8px] text-zinc-600 uppercase">Teléfono Cliente</p>
                                                                <p className="text-sm font-black">{p.telefonoCliente || 'No especificado'}</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-[8px] text-zinc-600 uppercase">Cantidad de Áreas</p>
                                                                <p className="text-sm font-black">{p.espacios?.length || 0} UDO</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-[8px] text-zinc-600 uppercase">Metraje Total</p>
                                                                <p className="text-sm font-black">
                                                                    {p.espacios?.reduce((total: number, espacio: any) => total + (parseFloat(espacio.area) || 0), 0).toFixed(2)} m²
                                                                </p>
                                                            </div>
                                                        </div>

                                                        {/* Sección 2: Responsable DALCA */}
                                                        <div className="space-y-2">
                                                            <h5 className="text-[10px] font-black uppercase text-zinc-500 mb-3">Responsable DALCA</h5>
                                                            <div>
                                                                <p className="text-[8px] text-zinc-600 uppercase">Nombre</p>
                                                                <p className="text-sm font-black">{p.encargadoDalca || 'No asignado'}</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-[8px] text-zinc-600 uppercase">Teléfono</p>
                                                                <p className="text-sm font-black">{p.telefonoResponsable || 'No especificado'}</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-[8px] text-zinc-600 uppercase">Horario</p>
                                                                <div className="flex gap-1 mt-1">
                                                                    {p.horarioSemanalDiurno && <span className="text-[8px] bg-yellow-500/20 text-yellow-400 px-1 rounded">SD</span>}
                                                                    {p.horarioSemanalNocturno && <span className="text-[8px] bg-blue-500/20 text-blue-400 px-1 rounded">SN</span>}
                                                                    {p.horarioFindeDiurno && <span className="text-[8px] bg-green-500/20 text-green-400 px-1 rounded">FD</span>}
                                                                    {p.horarioFindeNocturno && <span className="text-[8px] bg-purple-500/20 text-purple-400 px-1 rounded">FN</span>}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Sección 3: Costo Total */}
                                                        <div className="space-y-2">
                                                            <h5 className="text-[10px] font-black uppercase text-zinc-500 mb-3">Costo del Proyecto</h5>
                                                            <div>
                                                                <p className="text-[8px] text-zinc-600 uppercase">Valor Total</p>
                                                                <p className="text-xl font-black text-dalca-red">
                                                                    {projectAnalysis?.budget?.costoTotal
                                                                        ? `$${projectAnalysis.budget.costoTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                                                                        : 'Por calcular'
                                                                    }
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Botón de acción */}
                                                    <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-2 gap-3">
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedProject(p);
                                                                addLog(`Proyecto seleccionado: ${p.nombre}`, 'info');
                                                            }}
                                                            className={`py-3 text-sm font-black uppercase transition-all ${selectedProject?.id === p.id
                                                                ? 'bg-white text-black'
                                                                : 'bg-dalca-red text-white hover:bg-red-600'
                                                                }`}
                                                        >
                                                            {selectedProject?.id === p.id ? 'Seleccionado' : 'Seleccionar'}
                                                        </button>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                if (window.confirm(`¿Estás seguro de eliminar el proyecto "${p.nombre}" y todas sus geometrías? Esta acción no se puede deshacer.`)) {
                                                                    handleDeleteProject(p.id);
                                                                }
                                                            }}
                                                            className="py-3 text-sm font-black uppercase transition-all bg-red-700 text-white hover:bg-red-600"
                                                        >
                                                            Eliminar
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Pantalla completa de gestión de áreas */}
                    {activeTab === 'projects' && selectedProject && !selectedSpaceForManagement && (
                        <div className="animate-in slide-in-from-right-4 duration-500">
                            <div className="flex justify-between items-start mb-12">
                                <div>
                                    <h2 className="text-3xl font-black font-heading italic uppercase">
                                        Gestión de <span className="text-dalca-red">Proyecto</span>
                                    </h2>
                                    <p className="text-[10px] text-zinc-500 mt-1">UDO registradas: {selectedProject.espacios?.length || 0}</p>
                                </div>
                                <div className="flex gap-3">
                                    <button
                                        onClick={() => setShowSpaceModal(true)}
                                        className="btn-dalca bg-white text-black border-none flex items-center gap-2 text-[10px]"
                                    >
                                        <Maximize2 size={14} /> {(selectedProject.espacios?.length || 0) === 0 ? 'AÑADIR PRIMERA UDO (Unidad de Obra)' : 'AÑADIR UDO (Unidad de Obra)'}
                                    </button>
                                    <button
                                        onClick={() => setSelectedProject(null)}
                                        className="btn-dalca border-zinc-700 text-[10px]"
                                    >
                                        Volver a Lista
                                    </button>
                                </div>
                            </div>

                            {/* Información del proyecto */}
                            <div className="dalca-card p-8 bg-dalca-gray-dark border-white/10 mb-8">
                                <h3 className="text-xl font-black uppercase text-dalca-red mb-6">Información del Proyecto</h3>
                                <div className="grid grid-cols-3 gap-6">
                                    <div>
                                        <h4 className="text-[9px] font-black uppercase text-zinc-500 mb-2">Datos Generales</h4>
                                        <div className="space-y-2">
                                            <div>
                                                <p className="text-[8px] text-zinc-600 uppercase">Nombre</p>
                                                <p className="text-sm font-black">{selectedProject.nombre}</p>
                                            </div>
                                            <div>
                                                <p className="text-[8px] text-zinc-600 uppercase">Cliente</p>
                                                <p className="text-sm font-black">{selectedProject.cliente}</p>
                                            </div>
                                            <div>
                                                <p className="text-[8px] text-zinc-600 uppercase">Ubicación</p>
                                                <p className="text-sm font-black">{selectedProject.ubicacion || 'No especificada'}</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="text-[9px] font-black uppercase text-zinc-500 mb-2">Contacto del Cliente</h4>
                                        <div className="space-y-2">
                                            <div>
                                                <p className="text-[8px] text-zinc-600 uppercase">Cargo</p>
                                                <p className="text-sm font-black">{selectedProject.cargoCliente || 'No especificado'}</p>
                                            </div>
                                            <div>
                                                <p className="text-[8px] text-zinc-600 uppercase">Teléfono</p>
                                                <p className="text-sm font-black">{selectedProject.telefonoCliente || 'No especificado'}</p>
                                            </div>
                                            <div>
                                                <p className="text-[8px] text-zinc-600 uppercase">Responsable DALCA</p>
                                                <p className="text-sm font-black">{selectedProject.encargadoDalca || 'No asignado'}</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="text-[9px] font-black uppercase text-zinc-500 mb-2">Operatividad</h4>
                                        <div className="space-y-2">
                                            <div className="grid grid-cols-2 gap-2 text-[8px]">
                                                <div className={`p-2 rounded text-center font-black ${selectedProject.horarioSemanalDiurno ? 'bg-yellow-500/20 text-yellow-400' : 'bg-zinc-800 text-zinc-600'
                                                    }`}>
                                                    SEM DIURNO
                                                </div>
                                                <div className={`p-2 rounded text-center font-black ${selectedProject.horarioSemanalNocturno ? 'bg-blue-500/20 text-blue-400' : 'bg-zinc-800 text-zinc-600'
                                                    }`}>
                                                    SEM NOCTURNO
                                                </div>
                                                <div className={`p-2 rounded text-center font-black ${selectedProject.horarioFindeDiurno ? 'bg-green-500/20 text-green-400' : 'bg-zinc-800 text-zinc-600'
                                                    }`}>
                                                    FINDE DIURNO
                                                </div>
                                                <div className={`p-2 rounded text-center font-black ${selectedProject.horarioFindeNocturno ? 'bg-purple-500/20 text-purple-400' : 'bg-zinc-800 text-zinc-600'
                                                    }`}>
                                                    FINDE NOCTURNO
                                                </div>
                                            </div>
                                            <div>
                                                <p className="text-[8px] text-zinc-600 uppercase mb-1">Días Activos</p>
                                                <div className="flex gap-1">
                                                    {['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'].map((dia, index) => {
                                                        const diasSeleccionados = selectedProject.diasSeleccionados ?
                                                            (() => {
                                                                try {
                                                                    return JSON.parse(selectedProject.diasSeleccionados);
                                                                } catch {
                                                                    return [false, false, false, false, false, false];
                                                                }
                                                            })() :
                                                            [false, false, false, false, false, false];

                                                        return (
                                                            <div
                                                                key={dia}
                                                                className={`w-6 h-6 rounded text-[8px] font-black flex items-center justify-center ${diasSeleccionados[index] ? 'bg-dalca-red text-white' : 'bg-zinc-800 text-zinc-600'
                                                                    }`}
                                                            >
                                                                {dia.charAt(0)}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-6 pt-6 border-t border-white/10">
                                    <div className="flex justify-between items-center">
                                        <div>
                                            <p className="text-[8px] text-zinc-600 uppercase">Unidades de Obra</p>
                                            <p className="text-2xl font-black">{selectedProject.espacios?.length || 0} UDO</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[8px] text-zinc-600 uppercase">Fecha de Creación</p>
                                            <p className="text-sm font-black">
                                                {new Date(selectedProject.fechaCreacion).toLocaleDateString('es-VE', {
                                                    day: '2-digit',
                                                    month: 'short',
                                                    year: 'numeric'
                                                })}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Lista de áreas del proyecto */}
                            <div className="space-y-4">
                                <h3 className="text-[20px] font-black uppercase text-zinc-500 tracking-widest border-b border-white/5 pb-2">Unidades de Obra</h3>
                                {selectedProject.espacios?.length > 0 ? (
                                    selectedProject.espacios.map((s: any) => {
                                        const segmentos = Array.isArray(spaceSegments[s.id]) ? spaceSegments[s.id] : [];
                                        const totalTramos = segmentos.length;

                                        return (
                                        <div key={s.id} className="dalca-card p-6 bg-dalca-gray-dark border-white/5 hover:border-dalca-red transition-all group cursor-pointer"
                                            onClick={() => {
                                                console.log('Click en unidad de obra:', s);
                                                console.log('Proyecto actual:', selectedProject);
                                                setSelectedSpaceForManagement(s);
                                                addLog(`Gestionando unidad de obra: ${s.nombre} del proyecto: ${selectedProject.nombre}`);
                                            }}>
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-6">
                                                    <div className="w-10 h-10 bg-zinc-900 border border-dalca-red/30 flex items-center justify-center font-black group-hover:bg-dalca-red transition-all text-[10px]">GA</div>
                                                    <div>
                                                        <p className="font-black uppercase text-sm italic leading-none">{s.nombre} - {parseFloat(s.area || '0').toFixed(2)} M2</p>
                                                        <div className="flex gap-4 mt-1">
                                                            <p className="text-[10.8px] text-zinc-500 font-bold uppercase">Tramos: {totalTramos || 0}</p>
                                                            <p className="text-[10.8px] text-zinc-500 font-bold uppercase">ML: {parseFloat(s.perimetro || '0').toFixed(2)}</p>
                                                            <p className="text-[10.8px] text-dalca-red font-bold uppercase">Actividades: {s.tareas?.length || 0}</p>
                                                        </div>
                                                        {totalTramos > 0 && (
                                                            <div className="mt-1 text-[9px] text-zinc-500 space-y-0.5">
                                                                {segmentos.slice(0, 3).map((seg: any, idx: number) => {
                                                                    const a = parseFloat(String(seg?.ancho ?? '0')) || 0;
                                                                    const l = parseFloat(String(seg?.largo ?? '0')) || 0;
                                                                    const areaSeg = a * l;
                                                                    return (
                                                                        <p key={idx} className="uppercase">
                                                                            Tramo {idx + 1}: {a.toFixed(2)} x {l.toFixed(2)} m → {areaSeg.toFixed(2)} m²
                                                                        </p>
                                                                    );
                                                                })}
                                                                {totalTramos > 3 && (
                                                                    <p className="uppercase">+ {totalTramos - 3} tramo(s) adicionales…</p>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex gap-3">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSelectedSpaceId(s.id);
                                                            setSelectedTask(null);
                                                            setShowTaskModal(true);
                                                        }}
                                                        className="btn-dalca border-zinc-700 text-[9px] hover:bg-dalca-red hover:border-dalca-red px-6"
                                                    >
                                                        Asignar Actividad
                                                    </button>
                                                    <button
                                                        onClick={async (e) => {
                                                            e.stopPropagation();
                                                            try {
                                                                const espacio = await fetch(`${API_URL}/spaces/${s.id}`).then(r => r.json());
                                                                const segmentos = Array.isArray(espacio.subGeometrias) && espacio.subGeometrias.length > 0
                                                                    ? espacio.subGeometrias
                                                                    : [{ nombre: '', ancho: espacio.ancho?.toString() || '', largo: espacio.largo?.toString() || '' }];

                                                                const areaDesdeSegmentos = segmentos.reduce((acc: number, seg: any) => {
                                                                    const largoSeg = parseFloat(String(seg?.largo ?? '0')) || 0;
                                                                    const anchoSeg = parseFloat(String(seg?.ancho ?? '0')) || 0;
                                                                    return acc + largoSeg * anchoSeg;
                                                                }, 0);

                                                                setNewSpace({
                                                                    nombre: espacio.nombre,
                                                                    area: (areaDesdeSegmentos > 0 ? areaDesdeSegmentos : Number(espacio.area || 0)).toString(),
                                                                    perimetro: espacio.perimetro?.toString() || '',
                                                                    ancho: '',
                                                                    largo: '',
                                                                    perimetroModificado: false,
                                                                    subGeometrias: segmentos,
                                                                });
                                                                setSelectedSpaceId(s.id);
                                                                setShowSpaceModal(true);
                                                                addLog(`Editando geometría: ${espacio.nombre}`, 'info');
                                                            } catch {
                                                                addLog('No se pudo cargar la UDO para edición', 'error');
                                                            }
                                                        }}
                                                        className="p-2 bg-zinc-900 group-hover:bg-dalca-red group-hover:text-black transition-all"
                                                        title="Editar geometría"
                                                    >
                                                        <Edit3 size={14} />
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            // Confirmar eliminación
                                                            if (window.confirm(`¿Estás seguro de eliminar la geometría "${s.nombre}"? Esta acción no se puede deshacer.`)) {
                                                                handleDeleteSpace(s.id);
                                                            }
                                                        }}
                                                        className="p-2 bg-zinc-900 group-hover:bg-red-600 group-hover:text-white transition-all"
                                                        title="Eliminar geometría"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                        );
                                    })
                                ) : (
                                    <div className="h-[400px] flex items-center justify-center border border-dashed border-white/10 opacity-30 dalca-card">
                                        <div className="text-center">
                                            <Maximize2 size={48} className="mx-auto mb-4 opacity-50" />
                                            <p className="font-black italic uppercase text-lg tracking-tighter mb-4">No hay áreas definidas</p>
                                            <button
                                                onClick={() => setShowSpaceModal(true)}
                                                className="btn-dalca bg-dalca-red text-white"
                                            >
                                                <Maximize2 size={14} /> AÑADIR PRIMERA UDO (Unidad de Obra)
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </main>
                {slashMenu.active && (
                    <div
                        className="fixed bg-dalca-black border-2 border-dalca-red shadow-[0_0_50px_rgba(255,24,24,0.3)] w-[350px] z-[500] animate-in zoom-in-95 duration-200"
                        style={{ left: slashMenu.x, top: slashMenu.y }}
                    >
                        <div className="p-6 bg-dalca-red">
                            <h3 className="text-[12px] font-black uppercase text-white tracking-[0.2em] italic">Comando de Acceso Rápido</h3>
                        </div>
                        <div className="p-2 space-y-1">
                            <SlashOption label="Nueva Obra / Proyecto" shortcut="P" icon={<Building2 size={16} />} onClick={() => { setShowProjectModal(true); setSlashMenu({ ...slashMenu, active: false }); }} />
                            <SlashOption label="Añadir Geometría / Unidad" shortcut="G" icon={<Maximize2 size={16} />} onClick={() => { setShowSpaceModal(true); setSlashMenu({ ...slashMenu, active: false }); }} />
                            <SlashOption label="Registrar Especialista" shortcut="S" icon={<CheckCircle2 size={16} />} onClick={() => { setShowStaffModal(true); setSlashMenu({ ...slashMenu, active: false }); }} />
                            <SlashOption label="Cargar Lista de Materiales" shortcut="M" icon={<Package size={16} />} onClick={() => { setActiveTab('materials'); setSlashMenu({ ...slashMenu, active: false }); }} />
                            <SlashOption label="Sincronizar Datos" shortcut="R" icon={<History size={16} />} onClick={() => { loadInitialData(); setSlashMenu({ ...slashMenu, active: false }); }} />
                        </div>
                        <div className="p-4 bg-zinc-900/50 text-center border-t border-white/5">
                            <p className="text-[8px] font-bold text-zinc-600 uppercase">Presione ESC para cerrar el centro de mando</p>
                        </div>
                    </div>
                )}
            </div>{/* FIN slash menu */}

            {/* Context Menu - Menú de actualización y cambios */}
            {contextMenu.active && (
                <div
                    className="fixed bg-dalca-black border-2 border-dalca-red shadow-[0_0_50px_rgba(255,24,24,0.3)] w-[280px] z-[600] animate-in zoom-in-95 duration-200"
                    style={{ left: contextMenu.x, top: contextMenu.y }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="p-4 bg-dalca-red">
                        <h3 className="text-[11px] font-black uppercase text-white tracking-[0.2em] italic">Menú de Actualización</h3>
                        <p className="text-[8px] text-white/70 mt-1">Módulo: {contextMenu.module}</p>
                    </div>
                    <div className="p-2 space-y-1">
                        <button
                            onClick={() => {
                                loadInitialData();
                                setContextMenu({ active: false, x: 0, y: 0, module: '' });
                                addLog(`Datos del módulo ${contextMenu.module} actualizados`, 'success');
                            }}
                            className="w-full flex items-center gap-3 p-3 text-left hover:bg-dalca-red/10 transition-all group"
                        >
                            <History size={14} className="text-zinc-500 group-hover:text-dalca-red" />
                            <div>
                                <p className="text-[10px] font-black uppercase text-zinc-300">Actualizar Datos</p>
                                <p className="text-[8px] text-zinc-600">Sincronizar con servidor</p>
                            </div>
                        </button>
                        <button
                            onClick={() => {
                                setContextMenu({ active: false, x: 0, y: 0, module: '' });
                                addLog(`Abriendo editor del módulo ${contextMenu.module}`, 'info');
                                // Lógica de edición según el módulo
                                switch (contextMenu.module) {
                                    case 'materials':
                                        // Abrir modal de edición de materiales
                                        break;
                                    case 'projects':
                                        // Abrir modal de edición de proyectos
                                        break;
                                    case 'personal':
                                        setShowStaffModal(true);
                                        break;
                                    case 'templates':
                                        // Abrir modal de edición de templates
                                        break;
                                    default:
                                        addLog('Editor no disponible para este módulo', 'error');
                                }
                            }}
                            className="w-full flex items-center gap-3 p-3 text-left hover:bg-dalca-red/10 transition-all group"
                        >
                            <Edit3 size={14} className="text-zinc-500 group-hover:text-dalca-red" />
                            <div>
                                <p className="text-[10px] font-black uppercase text-zinc-300">Editar</p>
                                <p className="text-[8px] text-zinc-600">Modificar elementos</p>
                            </div>
                        </button>
                        <button
                            onClick={() => {
                                setContextMenu({ active: false, x: 0, y: 0, module: '' });
                                addLog(`Exportando datos del módulo ${contextMenu.module}`, 'info');
                            }}
                            className="w-full flex items-center gap-3 p-3 text-left hover:bg-dalca-red/10 transition-all group"
                        >
                            <FileText size={14} className="text-zinc-500 group-hover:text-dalca-red" />
                            <div>
                                <p className="text-[10px] font-black uppercase text-zinc-300">Exportar</p>
                                <p className="text-[8px] text-zinc-600">Generar informe PDF</p>
                            </div>
                        </button>
                        <button
                            onClick={() => {
                                setContextMenu({ active: false, x: 0, y: 0, module: '' });
                                addLog(`Abriendo configuración del módulo ${contextMenu.module}`, 'info');
                            }}
                            className="w-full flex items-center gap-3 p-3 text-left hover:bg-dalca-red/10 transition-all group"
                        >
                            <Edit3 size={14} className="text-zinc-500 group-hover:text-dalca-red" />
                            <div>
                                <p className="text-[10px] font-black uppercase text-zinc-300">Configurar</p>
                                <p className="text-[8px] text-zinc-600">Ajustes y preferencias</p>
                            </div>
                        </button>
                        <div className="border-t border-white/5 my-1"></div>
                        <button
                            onClick={() => {
                                setContextMenu({ active: false, x: 0, y: 0, module: '' });
                                addLog(`Limpiando caché del módulo ${contextMenu.module}`, 'info');
                            }}
                            className="w-full flex items-center gap-3 p-3 text-left hover:bg-red-500/10 transition-all group"
                        >
                            <Trash2 size={14} className="text-zinc-500 group-hover:text-red-500" />
                            <div>
                                <p className="text-[10px] font-black uppercase text-zinc-300">Limpiar Caché</p>
                                <p className="text-[8px] text-zinc-600">Eliminar datos temporales</p>
                            </div>
                        </button>
                    </div>
                    <div className="p-3 bg-zinc-900/50 text-center border-t border-white/5">
                        <p className="text-[7px] font-bold text-zinc-600 uppercase">ESC para cerrar</p>
                    </div>
                </div>
            )}

            {/* Modales - DENTRO del div central para que el absolute funcione solo ahi */}
            {
                showProjectModal && (
                    <Modal title="2.1 Identificación de Proyecto" onClose={() => setShowProjectModal(false)}>
                        <form onSubmit={handleCreateProject} className="space-y-6">
                            <div className="relative">
                                <Input
                                    label="Nombre de la Obra"
                                    value={newProject.nombre}
                                    onChange={v => {
                                        setNewProject({ ...newProject, nombre: v });
                                        if (v.length > 2) {
                                            const matches = projects.filter(p => p.nombre.toLowerCase().includes(v.toLowerCase()));
                                            setSimilarProjects(matches);
                                        } else {
                                            setSimilarProjects([]);
                                        }
                                    }}
                                    placeholder="Ej. RESIDENCIAS BUCAREY"
                                />
                                {similarProjects.length > 0 && (
                                    <div className="absolute top-full left-0 w-full bg-dalca-red/10 border border-dalca-red/30 p-4 z-10 mt-2 backdrop-blur-sm">
                                        <p className="text-[10px] font-black uppercase text-dalca-red mb-2 italic">⚠️ Coincidencias Detectadas:</p>
                                        <div className="space-y-1">
                                            {similarProjects.map(p => (
                                                <div key={p.id} className="flex items-center justify-between text-[9px] font-bold text-white uppercase italic">
                                                    <span>• {p.nombre} ({p.cliente})</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setNewProject({
                                                                nombre: p.nombre,
                                                                cliente: p.cliente,
                                                                ubicacion: p.ubicacion || '',
                                                                telefonoCliente: p.telefonoCliente || '',
                                                                cargoCliente: p.cargoCliente || '',
                                                                encargadoDalca: p.encargadoDalca || '',
                                                                horarioSemanalDiurno: p.horarioSemanalDiurno || false,
                                                                horarioSemanalNocturno: p.horarioSemanalNocturno || false,
                                                                horarioFindeDiurno: p.horarioFindeDiurno || false,
                                                                horarioFindeNocturno: p.horarioFindeNocturno || false,
                                                                diasSeleccionados: p.diasSeleccionados ?
                                                                    (() => {
                                                                        try {
                                                                            return JSON.parse(p.diasSeleccionados);
                                                                        } catch {
                                                                            return [false, false, false, false, false, false, false];
                                                                        }
                                                                    })() :
                                                                    [false, false, false, false, false, false, false]
                                                            });
                                                            setShowProjectModal(true);
                                                            setSimilarProjects([]);
                                                            addLog(`Editando proyecto: ${p.nombre}`, 'info');
                                                        }}
                                                        className="p-1 text-zinc-400 hover:text-white hover:bg-white/5 rounded transition-all"
                                                        title="Editar proyecto"
                                                    >
                                                        <Edit3 size={12} />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <Input label="Ubicación" value={newProject.ubicacion} onChange={v => setNewProject({ ...newProject, ubicacion: v })} placeholder="Ej. Urbanización Las Chimeneas" />
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Resp. Dalca</label>
                                        <button
                                            type="button"
                                            onClick={() => setShowStaffModal(true)}
                                            className="text-dalca-red text-[9px] font-black uppercase hover:underline"
                                        >
                                            + Crear Nuevo
                                        </button>
                                    </div>
                                    <select
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none cursor-pointer"
                                        value={newProject.encargadoDalca}
                                        onChange={e => setNewProject({ ...newProject, encargadoDalca: e.target.value })}
                                        required
                                    >
                                        <option value="">Seleccionar personal...</option>
                                        {personal.map(p => (
                                            <option key={p.id} value={p.nombre}>{p.nombre} - {p.especialidad?.nombre || 'Generalista'}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div className="bg-white/5 p-6 space-y-4 rounded-sm border border-white/5">
                                <h4 className="text-[9px] font-black text-zinc-500 uppercase tracking-widest border-b border-white/10 pb-2 italic">Regulatorio y Operatividad</h4>

                                {/* Selector de Horarios */}
                                <div className="grid grid-cols-2 gap-x-8 gap-y-4">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-zinc-300 uppercase">Semanal Diurno</span>
                                        <input type="checkbox" checked={newProject.horarioSemanalDiurno} onChange={e => updateHorarioConDias('horarioSemanalDiurno', e.target.checked)} className="accent-dalca-red" />
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-zinc-300 uppercase">Semanal Nocturno</span>
                                        <input type="checkbox" checked={newProject.horarioSemanalNocturno} onChange={e => updateHorarioConDias('horarioSemanalNocturno', e.target.checked)} className="accent-dalca-red" />
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-zinc-300 uppercase">Finde Diurno</span>
                                        <input type="checkbox" checked={newProject.horarioFindeDiurno} onChange={e => updateHorarioConDias('horarioFindeDiurno', e.target.checked)} className="accent-dalca-red" />
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-zinc-300 uppercase">Finde Nocturno</span>
                                        <input type="checkbox" checked={newProject.horarioFindeNocturno} onChange={e => updateHorarioConDias('horarioFindeNocturno', e.target.checked)} className="accent-dalca-red" />
                                    </div>
                                </div>

                                {/* Visualización de Días de la Semana */}
                                <div className="mt-6">
                                    <h5 className="text-[8px] font-black text-zinc-600 uppercase tracking-widest mb-3">Días de Actividad Programada</h5>
                                    <div className="grid grid-cols-7 gap-2">
                                        {['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'].map((dia, index) => {
                                            const dayIndex = index;
                                            const isSelected = newProject.diasSeleccionados[dayIndex];
                                            let bgColor = 'bg-zinc-800';
                                            let textColor = 'text-zinc-600';

                                            // Determinar color según horarios seleccionados y día específico
                                            if (isSelected) {
                                                if (dayIndex <= 4) { // Lunes a Viernes (índices 0-4)
                                                    if (newProject.horarioSemanalDiurno && newProject.horarioSemanalNocturno) {
                                                        bgColor = 'bg-gradient-to-r from-yellow-500/20 to-blue-500/20 border-yellow-500/50';
                                                        textColor = 'text-yellow-400';
                                                    } else if (newProject.horarioSemanalDiurno) {
                                                        bgColor = 'bg-yellow-500/20 border-yellow-500/50';
                                                        textColor = 'text-yellow-400';
                                                    } else if (newProject.horarioSemanalNocturno) {
                                                        bgColor = 'bg-blue-500/20 border-blue-500/50';
                                                        textColor = 'text-blue-400';
                                                    }
                                                } else { // Sábado y Domingo (índices 5-6)
                                                    if (newProject.horarioFindeDiurno && newProject.horarioFindeNocturno) {
                                                        bgColor = 'bg-gradient-to-r from-green-500/20 to-purple-500/20 border-green-500/50';
                                                        textColor = 'text-green-400';
                                                    } else if (newProject.horarioFindeDiurno) {
                                                        bgColor = 'bg-green-500/20 border-green-500/50';
                                                        textColor = 'text-green-400';
                                                    } else if (newProject.horarioFindeNocturno) {
                                                        bgColor = 'bg-purple-500/20 border-purple-500/50';
                                                        textColor = 'text-purple-400';
                                                    }
                                                }
                                            }

                                            return (
                                                <div
                                                    key={dia}
                                                    onClick={() => {
                                                        const nuevosDias = [...newProject.diasSeleccionados];
                                                        nuevosDias[dayIndex] = !nuevosDias[dayIndex];
                                                        setNewProject({ ...newProject, diasSeleccionados: nuevosDias });
                                                    }}
                                                    className={`text-center py-3 px-2 rounded border text-[9px] font-black uppercase transition-all cursor-pointer hover:scale-105 ${isSelected ? `${bgColor} ${textColor} border-opacity-50 shadow-lg` : 'bg-zinc-800 text-zinc-600 border-zinc-700 hover:bg-zinc-700'
                                                        }`}
                                                >
                                                    {dia}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Leyenda de Colores */}
                                    <div className="mt-4 flex flex-wrap gap-3 text-[8px]">
                                        <div className="flex items-center gap-1">
                                            <div className="w-3 h-3 bg-yellow-500/20 border border-yellow-500/50 rounded"></div>
                                            <span className="text-zinc-500">Diurno Semana</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <div className="w-3 h-3 bg-blue-500/20 border border-blue-500/50 rounded"></div>
                                            <span className="text-zinc-500">Nocturno Semana</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <div className="w-3 h-3 bg-green-500/20 border border-green-500/50 rounded"></div>
                                            <span className="text-zinc-500">Diurno Finde</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <div className="w-3 h-3 bg-purple-500/20 border border-purple-500/50 rounded"></div>
                                            <span className="text-zinc-500">Nocturno Finde</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="bg-white/5 p-6 space-y-4">
                                <h4 className="text-[9px] font-black text-zinc-500 uppercase tracking-widest border-b border-white/10 pb-2">Datos del Cliente</h4>
                                <Input label="Cliente / Propietario" value={newProject.cliente} onChange={v => setNewProject({ ...newProject, cliente: v })} placeholder="Ej. Adriana Rodríguez" />
                                <div className="grid grid-cols-2 gap-4">
                                    <Input label="Cargo/Puesto" value={newProject.cargoCliente} onChange={v => setNewProject({ ...newProject, cargoCliente: v })} placeholder="Ej. Administradora" />
                                    <Input label="Teléfono" value={newProject.telefonoCliente} onChange={v => setNewProject({ ...newProject, telefonoCliente: v })} placeholder="Ej. +58 412..." />
                                </div>
                            </div>
                            <button type="submit" className="btn-dalca w-full bg-dalca-red py-4 font-black uppercase tracking-widest">Guardar Proyecto</button>
                        </form>
                    </Modal>
                )
            }

            {
                showSpaceModal && (
						<Modal title={selectedSpaceId ? "Editar Medidas de la UDO (Unidad de Obra)" : "Medidas de la UDO (Unidad de Obra)"} onClose={() => {
                        setShowSpaceModal(false);
                        setSelectedSpaceId(null); // Resetear al cerrar
                    }}>
                        <form onSubmit={handleAddSpace} className="space-y-6">
                            <Input label="Nombre del Espacio" value={newSpace.nombre} onChange={v => setNewSpace({ ...newSpace, nombre: v })} placeholder="Ej. Terraza Principal" />
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Tramos / Sub-espacios de la UDO</h4>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const actuales = Array.isArray((newSpace as any).subGeometrias) ? (newSpace as any).subGeometrias : [];
                                            const nuevos = [...actuales, { nombre: '', ancho: '', largo: '' }];
                                            const areaTotal = nuevos.reduce((acc: number, seg: any) => {
                                                const largoSeg = parseFloat(String(seg?.largo ?? '0')) || 0;
                                                const anchoSeg = parseFloat(String(seg?.ancho ?? '0')) || 0;
                                                return acc + largoSeg * anchoSeg;
                                            }, 0);
                                            setNewSpace({
                                                ...newSpace,
                                                subGeometrias: nuevos,
                                                area: areaTotal > 0 ? areaTotal.toString() : '',
                                            } as any);
                                        }}
                                        className="text-[9px] font-black uppercase tracking-widest text-dalca-red hover:underline"
                                    >
                                        + Añadir tramo
                                    </button>
                                </div>
                                <div className="space-y-2">
                                    {(Array.isArray((newSpace as any).subGeometrias) ? (newSpace as any).subGeometrias : []).map((seg: any, idx: number) => {
                                        const anchoSeg = parseFloat(String(seg?.ancho ?? '0')) || 0;
                                        const largoSeg = parseFloat(String(seg?.largo ?? '0')) || 0;
                                        const areaSeg = anchoSeg * largoSeg;
                                        return (
                                            <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                                                <div className="col-span-4">
                                                    <Input
                                                        label={`Tramo ${idx + 1}`}
                                                        value={seg.nombre || ''}
                                                        onChange={v => {
                                                            const actuales = Array.isArray((newSpace as any).subGeometrias) ? (newSpace as any).subGeometrias : [];
                                                            const copia = [...actuales];
                                                            copia[idx] = { ...copia[idx], nombre: v };
                                                            setNewSpace({ ...newSpace, subGeometrias: copia } as any);
                                                        }}
                                                        placeholder="Ej. Saliente norte"
                                                    />
                                                </div>
                                                <div className="col-span-3">
                                                    <Input
                                                        label="Ancho (m)"
                                                        type="number"
                                                        value={seg.ancho || ''}
                                                        onChange={v => {
                                                            const actuales = Array.isArray((newSpace as any).subGeometrias) ? (newSpace as any).subGeometrias : [];
                                                            const copia = [...actuales];
                                                            copia[idx] = { ...copia[idx], ancho: v };
                                                            const areaTotal = copia.reduce((acc: number, s: any) => {
                                                                const l = parseFloat(String(s?.largo ?? '0')) || 0;
                                                                const a = parseFloat(String(s?.ancho ?? '0')) || 0;
                                                                return acc + l * a;
                                                            }, 0);
                                                            setNewSpace({ ...newSpace, subGeometrias: copia, area: areaTotal > 0 ? areaTotal.toString() : '' } as any);
                                                        }}
                                                        placeholder="Ej. 5.5"
                                                    />
                                                </div>
                                                <div className="col-span-3">
                                                    <Input
                                                        label="Largo (m)"
                                                        type="number"
                                                        value={seg.largo || ''}
                                                        onChange={v => {
                                                            const actuales = Array.isArray((newSpace as any).subGeometrias) ? (newSpace as any).subGeometrias : [];
                                                            const copia = [...actuales];
                                                            copia[idx] = { ...copia[idx], largo: v };
                                                            const areaTotal = copia.reduce((acc: number, s: any) => {
                                                                const l = parseFloat(String(s?.largo ?? '0')) || 0;
                                                                const a = parseFloat(String(s?.ancho ?? '0')) || 0;
                                                                return acc + l * a;
                                                            }, 0);
                                                            setNewSpace({ ...newSpace, subGeometrias: copia, area: areaTotal > 0 ? areaTotal.toString() : '' } as any);
                                                        }}
                                                        placeholder="Ej. 8.2"
                                                    />
                                                </div>
                                                <div className="col-span-2 flex flex-col items-end gap-1 text-[10px] text-zinc-400">
                                                    <span>Área: {areaSeg.toFixed(2)} m²</span>
                                                    <button
                                                        type="button"
                                                        className="text-[9px] text-red-400 hover:underline"
                                                        onClick={() => {
                                                            const actuales = Array.isArray((newSpace as any).subGeometrias) ? (newSpace as any).subGeometrias : [];
                                                            const copia = actuales.filter((_: any, i: number) => i !== idx);
                                                            const areaTotal = copia.reduce((acc: number, s: any) => {
                                                                const l = parseFloat(String(s?.largo ?? '0')) || 0;
                                                                const a = parseFloat(String(s?.ancho ?? '0')) || 0;
                                                                return acc + l * a;
                                                            }, 0);
                                                            setNewSpace({
                                                                ...newSpace,
                                                                subGeometrias: copia.length > 0 ? copia : [{ nombre: '', ancho: '', largo: '' }],
                                                                area: areaTotal > 0 ? areaTotal.toString() : '',
                                                            } as any);
                                                        }}
                                                    >
                                                        Quitar
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                                <p className="text-[10px] text-zinc-500 mt-1">
                                    Área total calculada de la UDO: <span className="font-mono text-dalca-red">{newSpace.area || '0'}</span> m²
                                </p>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <Input
                                    label="Superficie Calculada (m²)"
                                    type="number"
                                    value={newSpace.area || ''}
                                    onChange={() => { }} // No permitir cambios
                                    placeholder="Calculado automáticamente"
                                />
                                <Input
                                    label="Línea Perimetral (ml)"
                                    type="number"
                                    value={newSpace.perimetro || ''}
                                    onChange={v => {
                                        setNewSpace({
                                            ...newSpace,
                                            perimetro: v,
                                            perimetroModificado: true // Marcar que fue modificado manualmente
                                        });
                                    }}
                                    placeholder={newSpace.perimetro || "Calculado automáticamente"}
                                />
                            </div>
                            <button type="submit" className="btn-dalca w-full bg-dalca-red py-4 font-black uppercase tracking-widest">
                                {selectedSpaceId ? 'Actualizar Medidas' : 'Guardar Medidas'}
                            </button>
                        </form>
                    </Modal>
                )
            }

            {
                showTaskModal && (
                    <Modal
                        title={isEditingTask ? 'Editar Actividad Asignada' : 'Asignación de Actividades'}
                        onClose={() => {
                            setShowTaskModal(false);
                            setSelectedTask(null);
                        }}
                        size="xl"
                        contentClassName="p-8 lg:p-10"
                    >
                        <form onSubmit={handleSubmitTask(handleAddTaskRHF)} className="space-y-6 min-w-0 overflow-x-hidden">
                            {/* Contexto de Proyecto y Espacio */}
                            <div className="bg-dalca-gray-dark/50 p-4 rounded-sm border border-white/10">
                                <h4 className="text-[11.5px] font-black text-dalca-red uppercase tracking-widest mb-3">Datos de la Unidad de Obra</h4>
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2">
                                        <Building2 size={14} className="text-zinc-500" />
                                        <span className="text-[11.5px] font-bold text-white">Proyecto:</span>
                                        <span className="text-[11.5px] text-white">{selectedProject?.nombre || 'N/A'}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Maximize2 size={14} className="text-zinc-500" />
                                        <span className="text-[11.5px] font-bold text-white">Espacio:</span>
                                        <span className="text-[11.5px] text-white">
                                            {selectedProject?.espacios?.find((e: any) => e.id === selectedSpaceId)?.nombre || 'N/A'}
                                        </span>
                                    </div>
                                    {(() => {
                                        const selectedSpaceData = selectedProject?.espacios?.find((e: any) => e.id === selectedSpaceId);
                                        const area = Number(selectedSpaceData?.area || 0);
                                        const perimetro = Number(selectedSpaceData?.perimetro || 0);
                                        return (
                                            <div className="ml-6 text-[11.5px] text-white flex flex-wrap gap-x-3 gap-y-1">
                                                <span><span className="text-white">Área total:</span> {area || 0} m²</span>
                                                <span><span className="text-white">Perímetro (ml):</span> {perimetro || 0} ml</span>
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>

                            {/* Selector de Actividades */}
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Actividad Paramétrica <HelpTooltip text="Selecciona la plantilla técnica que define cómo se construirá y medirá esta actividad" /></label>
                                    <button
                                        type="button"
                                        onClick={openCreateTemplateModal}
                                        className="text-dalca-red text-[9px] font-black uppercase hover:underline"
                                    >
                                        + Crear Nueva
                                    </button>
                                </div>
                                <select
                                    className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none cursor-pointer"
                                    {...registerTask('templateId')}
                                    required
                                >
                                    <option value="">Seleccionar actividad...</option>
                                    {templates.map(t => (
                                        <option key={t.id} value={t.id}>[{t.codigo}] {t.nombre}</option>
                                    ))}
                                </select>
                                <p className="text-[8px] text-zinc-500 mt-1 italic">
                                    La actividad es la unidad operativa crítica donde se relacionan personal, herramientas e insumos
                                </p>
                                <p className="text-[8px] text-zinc-500 mt-1 italic">
                                    Solo se precargan herramientas/personal si la plantilla los tiene configurados; si no, se carga desde cero.
                                </p>

                                {selectedTemplate && (
                                    <div className="mt-3 p-4 bg-zinc-900/60 border border-white/10 rounded-sm space-y-2">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-dalca-red">Resumen Técnico de Plantilla</p>
                                        <p className="text-xs text-zinc-200"><span className="text-zinc-500">Plantilla:</span> {selectedTemplate.nombre}</p>
                                        <p className="text-xs text-zinc-200"><span className="text-zinc-500">Arquetipo:</span> {selectedTemplate.arquetipo || 'N/A'}</p>
                                        <p className="text-xs text-zinc-200"><span className="text-zinc-500">Fórmula base:</span> <span className="font-mono text-dalca-red">{selectedTemplate.formulaVolumenBase || 'No definida'}</span></p>
                                        <p className="text-xs text-zinc-200"><span className="text-zinc-500">Variables requeridas:</span> {variablesTemplate.length}</p>

                                        {variablesTemplate.length > 0 && (
                                            <ul className="grid grid-cols-1 md:grid-cols-2 gap-1 mt-1">
                                                {variablesTemplate.map((variable) => (
                                                    <li key={variable.id} className="text-[10px] text-zinc-300">
                                                        • <span className="text-dalca-red font-mono">{variable.id}</span> — {variable.label}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}

                                        {!selectedTemplateFormulaAnalysis.syntaxError && selectedTemplateFormulaAnalysis.operationSteps.length > 0 && (
                                            <div className="pt-2 border-t border-white/10">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">Orden de operaciones</p>
                                                <ol className="list-decimal ml-4 space-y-1">
                                                    {selectedTemplateFormulaAnalysis.operationSteps.map((step, index) => (
                                                        <li key={`${step}-${index}`} className="text-[10px] text-zinc-300">{step}</li>
                                                    ))}
                                                </ol>
                                            </div>
                                        )}

                                        {selectedTemplateFormulaAnalysis.syntaxError && (
                                            <p className="text-[10px] text-red-400 font-bold">Error de fórmula en plantilla: {selectedTemplateFormulaAnalysis.syntaxError}</p>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Plazo Estimado (Días)</label>
                                    <input type="number" required min={1} {...registerTask('duracionDias')} className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none" />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Nombre de Tarea (Opcional)</label>
                                    <input type="text" {...registerTask('nombre')} placeholder="Ej. Fase 1" className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none" />
                                    <p className="text-[8px] text-zinc-500 mt-1 italic">Si lo dejas vacío, se usa: nombre de plantilla + unidad de obra.</p>
                                </div>
                            </div>

                            {/* Inyección Dinámica de Variables */}
                            {variablesTemplate.length > 0 && (
                                <div className="bg-dalca-red/5 border border-dalca-red/10 p-4 rounded-sm">
                                    <h4 className="text-[10px] font-black text-dalca-red uppercase tracking-widest mb-4 flex items-center gap-2">
                                        <Calculator size={14} /> Valores Variables Requeridos ({variablesTemplate.length})
                                    </h4>
                                    <div className="grid grid-cols-2 gap-4">
                                        {variablesTemplate.map((variable: any) => (
                                            <div key={variable.id}>
                                                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 block mb-2">
                                                    {variable.label}
                                                </label>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    required
                                                    {...registerTask(`valoresDinamicosTempo.${variable.key}` as const)}
                                                    className="w-full bg-dalca-black border border-white/20 p-3 text-sm font-bold focus:border-dalca-red outline-none text-dalca-red"
                                                    placeholder="0.00"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {selectedTemplate && (
                                <div className="bg-cyan-500/5 border border-cyan-500/20 p-4 rounded-sm space-y-3">
                                    <h4 className="text-[14px] font-black text-cyan-300 uppercase tracking-widest flex items-center gap-2">
                                        <Calculator size={14} /> Cálculo de Área con Fórmula Base
                                    </h4>

                                    <p className="text-[13px] text-zinc-200">
                                        Fórmula original: <span className="font-mono text-cyan-200">{taskBaseFormulaPreview.baseFormula}</span>
                                    </p>

                                    <p className="text-[13px] text-zinc-200">
                                        Fórmula sustituida: <span className="font-mono text-emerald-300">{taskBaseFormulaPreview.substitutedFormula}</span>
                                    </p>

                                    <p className="text-[12px] text-zinc-300">
                                        Unidad del resultado base: <span className="font-mono text-cyan-200">{taskBaseResultUnit}</span>
                                    </p>

                                    <p className="text-[14px] text-zinc-100 font-bold">
                                        Resultado base (área/volumen calculado): <span className="font-mono text-cyan-300">{taskBaseFormulaPreview.computedResult === null ? 'Pendiente completar variables' : `${Number(taskBaseFormulaPreview.computedResult || 0).toFixed(4)} ${taskBaseResultUnit}`}</span>
                                    </p>

                                    {taskBaseFormulaPreview.unresolvedRequiredVars.length > 0 && (
                                        <p className="text-[11px] text-amber-300">
                                            Variables faltantes para resolver fórmula: {taskBaseFormulaPreview.unresolvedRequiredVars.join(', ')}
                                        </p>
                                    )}
                                </div>
                            )}

                            {selectedTemplate && (
                                <div className="bg-emerald-500/5 border border-emerald-500/20 p-4 rounded-sm space-y-3">
                                    <h4 className="text-[12px] font-black text-emerald-300 uppercase tracking-widest flex items-center gap-2">
                                        <Calculator size={14} /> Cálculo Automático de Insumos de la Planilla
                                    </h4>

                                    <p className="text-[11px] text-zinc-300">
                                        Total por producto = Cantidad resultante × Costo unitario del producto ($)
                                    </p>

                                    <p className="text-[12px] text-zinc-200">
                                        Resultado base actual: <span className="font-mono text-emerald-300">{economicSummaryReferencial.resultadoBase.toFixed(2)} {taskBaseResultUnit}</span>
                                    </p>

                                    {templateInsumoCostPreview.rows.length === 0 ? (
                                        <p className="text-[10px] text-zinc-500 italic">No hay insumos dinámicos calculables para esta planilla con los valores actuales.</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {templateInsumoExcludedIds.length > 0 && (
                                                <div className="flex items-center justify-between text-[10px] bg-amber-500/10 border border-amber-500/30 px-2 py-1 rounded-sm">
                                                    <span className="text-amber-300 font-bold">
                                                        {templateInsumoExcludedIds.length} insumo(s) precargado(s) excluido(s)
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setTemplateInsumoExcludedIds([])}
                                                        className="text-amber-300 uppercase font-black hover:underline"
                                                    >
                                                        Restaurar todos
                                                    </button>
                                                </div>
                                            )}

                                            {templateInsumoReferentialRows.length === 0 ? (
                                                <p className="text-[10px] text-zinc-500 italic">Todos los insumos precargados fueron excluidos para esta actividad.</p>
                                            ) : templateInsumoReferentialRows.map((row: TemplateInsumoPreviewRow) => {
                                                const isExcluded = templateInsumoExcludedIds.includes(row.id);

                                                return (
                                                <div key={row.id} className={`bg-black/30 border p-3 space-y-2 transition-all min-w-0 ${isExcluded ? 'border-amber-500/30 opacity-50' : 'border-white/10'}`}>
                                                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-[11px] min-w-0">
                                                        <p className="font-bold text-white uppercase min-w-0 break-words">
                                                            {row.nombre}
                                                            <span className="text-zinc-300 font-normal ml-0 sm:ml-2 block sm:inline">
                                                                Rend: <span className="text-emerald-300 font-bold">{row.rendimientoTeorico > 0 ? row.rendimientoTeorico.toFixed(2) : 'N/A'}</span>
                                                                <span className="text-zinc-500">({row.tipoRendimiento})</span>
                                                            </span>
                                                        </p>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setTemplateInsumoExcludedIds((prev) => (
                                                                    prev.includes(row.id)
                                                                        ? prev.filter((id) => id !== row.id)
                                                                        : [...prev, row.id]
                                                                ));
                                                            }}
                                                            className={`text-[10px] font-black uppercase hover:underline whitespace-nowrap ${isExcluded ? 'text-amber-300' : 'text-red-400'}`}
                                                        >
                                                            {isExcluded ? 'Restaurar' : 'Eliminar'}
                                                        </button>
                                                    </div>

                                                    <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-2 text-[11px]">
                                                        <div className="md:col-span-5 flex items-center gap-1 min-w-0">
                                                            <span className="text-zinc-400">Cant:</span>
                                                            <input
                                                                type="number"
                                                                step={row.isDiscreteUnit ? '1' : '0.001'}
                                                                min={0}
                                                                value={
                                                                    templateInsumoOverrides[row.id]?.cantidadReal !== undefined && templateInsumoOverrides[row.id]?.cantidadReal !== ''
                                                                        ? templateInsumoOverrides[row.id]?.cantidadReal
                                                                        : String(normalizePurchaseQuantity(row.cantidadReal, row.unidad))
                                                                }
                                                                onChange={(e) => {
                                                                    const value = e.target.value;
                                                                    setTemplateInsumoOverrides((prev) => ({
                                                                        ...prev,
                                                                        [row.id]: {
                                                                            ...prev[row.id],
                                                                            cantidadReal: value,
                                                                        },
                                                                    }));
                                                                }}
                                                                onBlur={(e) => {
                                                                    const raw = e.target.value;
                                                                    if (raw === '') return;
                                                                    const normalized = String(normalizePurchaseQuantity(toSafeNumber(raw, row.cantidadReal), row.unidad));
                                                                    setTemplateInsumoOverrides((prev) => ({
                                                                        ...prev,
                                                                        [row.id]: {
                                                                            ...prev[row.id],
                                                                            cantidadReal: normalized,
                                                                        },
                                                                    }));
                                                                }}
                                                                disabled={isExcluded}
                                                                className="w-full min-w-0 bg-dalca-black border border-white/20 p-1 font-bold outline-none text-emerald-300"
                                                            />
                                                            <span className="text-zinc-400 shrink-0 whitespace-nowrap">{row.unidad}</span>
                                                        </div>

                                                        <div className="md:col-span-4 flex items-center gap-1 min-w-0">
                                                            <span className="text-zinc-400 whitespace-nowrap">Costo unitario $:</span>
                                                            <input
                                                                type="number"
                                                                step="0.01"
                                                                min={0}
                                                                value={
                                                                    templateInsumoOverrides[row.id]?.precioUnitario !== undefined && templateInsumoOverrides[row.id]?.precioUnitario !== ''
                                                                        ? templateInsumoOverrides[row.id]?.precioUnitario
                                                                        : row.precioUnitario.toFixed(2)
                                                                }
                                                                onChange={(e) => {
                                                                    const value = e.target.value;
                                                                    setTemplateInsumoOverrides((prev) => ({
                                                                        ...prev,
                                                                        [row.id]: {
                                                                            ...prev[row.id],
                                                                            precioUnitario: value,
                                                                        },
                                                                    }));
                                                                }}
                                                                disabled={isExcluded}
                                                                className="w-full min-w-0 bg-dalca-black border border-white/20 p-1 font-bold outline-none text-emerald-300"
                                                            />
                                                        </div>

                                                        <div className="md:col-span-3 text-left md:text-right text-emerald-300 font-bold whitespace-nowrap">
                                                            Total: ${row.subtotal.toFixed(2)}
                                                        </div>
                                                    </div>

                                                    <div className="text-[10px] bg-zinc-900/60 border border-white/10 rounded-sm p-2 space-y-1">
                                                        <p className="text-zinc-300">
                                                            Cálculo cantidad: <span className="font-mono text-cyan-300">{row.formulaSustituida}</span>
                                                        </p>
                                                        <p className="text-zinc-400">
                                                            Cantidad teórica: <span className="font-mono text-emerald-300">{toSafeNumber(row.cantidadTeorica, 0).toFixed(4)}</span> | Desperdicio: <span className="font-mono text-amber-300">{(toSafeNumber(row.desperdicioPct, 0) * 100).toFixed(2)}%</span>
                                                        </p>
                                                        {row.variablesCalculo.length > 0 ? (
                                                            <div className="flex flex-wrap gap-1">
                                                                {row.variablesCalculo.map((variable) => (
                                                                    <span key={`${row.id}-${variable.token}`} className="px-2 py-0.5 rounded bg-black/40 border border-white/10 text-[10px] text-zinc-300">
                                                                        <span className="text-cyan-300 font-mono">{variable.token}</span>=<span className="text-emerald-300 font-mono">{toSafeNumber(variable.valor, 0).toFixed(4)}</span> <span className="text-zinc-500">[{variable.origen}]</span>
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <p className="text-zinc-500 italic">Sin variables trazables para esta fórmula.</p>
                                                        )}
                                                    </div>
                                                </div>
                                            )})}
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="bg-zinc-900/50 border border-white/10 p-4 rounded-sm space-y-4 min-w-0">
                                <div className="flex flex-wrap justify-between items-center gap-2 min-w-0">
                                    <h4 className="text-[10px] font-black text-dalca-red uppercase tracking-widest">Insumos asignados a la actividad</h4>
                                    <button
                                        type="button"
                                        onClick={() => appendTaskResource({ tipo: 'material', recursoId: '', cantidad: '0' })}
                                        className="text-[9px] font-black text-dalca-red uppercase hover:underline flex items-center gap-1"
                                    >
                                        <Plus size={10} /> Añadir insumo
                                    </button>
                                </div>
                                <p className="text-[9px] text-zinc-500 italic">Material: deja cantidad en 0 para cálculo automático por rendimiento (m²/unidad).</p>

                                {taskResourceFields.filter((_, index) => (watchTaskResources?.[index]?.tipo || 'material') === 'material').length === 0 && (
                                    <p className="text-[9px] text-zinc-500 italic">No hay insumos asignados aún.</p>
                                )}

                                <div className="space-y-2 min-w-0">
                                    {taskResourceFields.map((field, index) => {
                                        const currentType = watchTaskResources?.[index]?.tipo || 'material';
                                        if (currentType !== 'material') return null;

                                        const selectedMaterial = materials.find((material: any) => material.id === watchTaskResources?.[index]?.recursoId);
                                        const inputQuantity = Number(watchTaskResources?.[index]?.cantidad || 0);
                                        const autoQuantityResult = selectedMaterial && inputQuantity <= 0
                                            ? getAutoMaterialQuantity(selectedMaterial)
                                            : { quantity: null as number | null, note: undefined as string | undefined };
                                        const autoTrace = selectedMaterial && inputQuantity <= 0
                                            ? getAutoMaterialTrace(selectedMaterial, {
                                                ...taskScopeForAutoCalc,
                                                ResultadoBase: toSafeNumber(taskBaseQuantityForAutoCalc, 0),
                                            })
                                            : null;
                                        const materialDisplayUnit = selectedMaterial
                                            ? `${selectedMaterial.unidadComercial || 'unidad'}${selectedMaterial.contenidoNeto ? ` (${selectedMaterial.contenidoNeto} ${selectedMaterial.unidadMedida || ''})` : ''}`
                                            : 'unidad';
                                        const selectedTipo = (selectedMaterial?.tipoRendimiento || 'M2_UNIDAD').toString().toUpperCase();
                                        const selectedTipoLabel =
                                            selectedTipo === 'ML_UNIDAD' ? 'ML por unidad' :
                                                selectedTipo === 'M3_UNIDAD' ? 'M³ por unidad' :
                                                    selectedTipo === 'DOSIS_CEMENTO_PCT' ? '% cemento' :
                                                        selectedTipo === 'MANUAL' ? 'Manual' :
                                                            'M² por unidad';
                                        const selectedTipoClass =
                                            selectedTipo === 'DOSIS_CEMENTO_PCT' ? 'bg-amber-500/10 text-amber-300 border-amber-500/30' :
                                                selectedTipo === 'MANUAL' ? 'bg-zinc-500/10 text-zinc-300 border-zinc-500/30' :
                                                    'bg-dalca-red/10 text-dalca-red border-dalca-red/30';

                                        return (
                                            <div key={field.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-black/30 border border-white/10 p-3 min-w-0">
                                                <input type="hidden" {...registerTask(`recursosTempo.${index}.tipo` as const)} value="material" />

                                                <select
                                                    {...registerTask(`recursosTempo.${index}.recursoId` as const)}
                                                    className="md:col-span-9 w-full min-w-0 bg-dalca-black border border-white/20 p-2 text-xs font-bold outline-none"
                                                    required
                                                >
                                                    <option value="">Seleccionar insumo...</option>
                                                    {materials.map((item: any) => (
                                                        <option key={item.id} value={item.id}>{item.nombre}</option>
                                                    ))}
                                                </select>

                                                <input
                                                    type="number"
                                                    min={0}
                                                    step="0.01"
                                                    {...registerTask(`recursosTempo.${index}.cantidad` as const)}
                                                    className="md:col-span-2 w-full min-w-0 bg-dalca-black border border-white/20 p-2 text-xs font-bold outline-none"
                                                    placeholder="0=Auto"
                                                />

                                                <button
                                                    type="button"
                                                    onClick={() => removeTaskResource(index)}
                                                    className="md:col-span-1 text-zinc-500 hover:text-dalca-red justify-self-start md:justify-self-center"
                                                >
                                                    <Trash2 size={12} />
                                                </button>

                                                {selectedMaterial && (
                                                    <span className={`md:col-span-12 inline-flex w-fit max-w-full items-center px-2 py-1 border text-[9px] font-black uppercase break-words ${selectedTipoClass}`}>
                                                        {selectedTipoLabel}
                                                    </span>
                                                )}

                                                {selectedMaterial && (
                                                    <div className="md:col-span-12 text-[9px] text-zinc-500 break-words">
                                                        Tipo cálculo: {selectedMaterial.tipoRendimiento === 'DOSIS_CEMENTO_PCT' ? '% del peso del cemento' : selectedMaterial.tipoRendimiento === 'ML_UNIDAD' ? 'metros lineales por unidad' : selectedMaterial.tipoRendimiento === 'M3_UNIDAD' ? 'm³ por unidad' : selectedMaterial.tipoRendimiento === 'MANUAL' ? 'manual' : 'm² por unidad'}.
                                                    </div>
                                                )}

                                                {selectedMaterial && inputQuantity <= 0 && autoQuantityResult.quantity !== null && (
                                                    <div className="md:col-span-12 text-[10px] text-emerald-300 font-semibold break-words">
                                                        Cantidad automática estimada: {autoQuantityResult.quantity.toFixed(2)} {materialDisplayUnit}
                                                    </div>
                                                )}

                                                {selectedMaterial && inputQuantity <= 0 && autoTrace && (
                                                    <div className="md:col-span-12 text-[10px] bg-zinc-900/60 border border-white/10 rounded-sm p-2 space-y-1">
                                                        <p className="text-zinc-300">
                                                            Cálculo cantidad: <span className="font-mono text-cyan-300">{autoTrace.formulaSustituida}</span>
                                                        </p>
                                                        <p className="text-zinc-400">
                                                            Teórica: <span className="font-mono text-emerald-300">{toSafeNumber(autoTrace.cantidadTeorica, 0).toFixed(4)}</span>
                                                            {' | '}Desperdicio: <span className="font-mono text-amber-300">{(toSafeNumber(autoTrace.desperdicioPct, 0) * 100).toFixed(2)}%</span>
                                                            {' | '}Real: <span className="font-mono text-emerald-300">{toSafeNumber(autoTrace.cantidadReal, 0).toFixed(4)}</span>
                                                            {' | '}Compra: <span className="font-mono text-emerald-300">{toSafeNumber(autoTrace.cantidadCompra, 0).toFixed(isDiscreteCommercialUnit(autoTrace.unidadCompra) ? 0 : 3)}</span> {autoTrace.unidadCompra}
                                                        </p>

                                                        {autoTrace.variables.length > 0 ? (
                                                            <div className="flex flex-wrap gap-1">
                                                                {autoTrace.variables.map((variable) => (
                                                                    <span key={`${field.id}-${variable.token}`} className="px-2 py-0.5 rounded bg-black/40 border border-white/10 text-[10px] text-zinc-300">
                                                                        <span className="text-cyan-300 font-mono">{variable.token}</span>=<span className="text-emerald-300 font-mono">{toSafeNumber(variable.valor, 0).toFixed(4)}</span>
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <p className="text-zinc-500 italic">Sin variables trazables para este cálculo.</p>
                                                        )}
                                                    </div>
                                                )}

                                                {selectedMaterial && inputQuantity <= 0 && autoQuantityResult.quantity === null && autoQuantityResult.note && (
                                                    <div className="md:col-span-12 text-[9px] text-amber-300 break-words">
                                                        Auto-cálculo pendiente: {autoQuantityResult.note}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="bg-zinc-900/50 border border-white/10 p-4 rounded-sm space-y-4 min-w-0">
                                <div className="flex flex-wrap justify-between items-center gap-2 min-w-0">
                                    <h4 className="text-[10px] font-black text-dalca-red uppercase tracking-widest">Herramientas / Equipos asignados</h4>
                                    <button
                                        type="button"
                                        onClick={() => appendTaskResource({ tipo: 'equipo', recursoId: '', cantidad: '1' })}
                                        className="text-[9px] font-black text-dalca-red uppercase hover:underline flex items-center gap-1"
                                    >
                                        <Plus size={10} /> Añadir herramienta
                                    </button>
                                </div>

                                {taskResourceFields.filter((_, index) => (watchTaskResources?.[index]?.tipo || 'material') === 'equipo').length === 0 && (
                                    <p className="text-[9px] text-zinc-500 italic">No hay herramientas/equipos asignados aún.</p>
                                )}

                                <div className="space-y-2 min-w-0">
                                    {taskResourceFields.map((field, index) => {
                                        const currentType = watchTaskResources?.[index]?.tipo || 'material';
                                        if (currentType !== 'equipo') return null;

                                        return (
                                            <div key={field.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-black/30 border border-white/10 p-3 min-w-0">
                                                <input type="hidden" {...registerTask(`recursosTempo.${index}.tipo` as const)} value="equipo" />

                                                <select
                                                    {...registerTask(`recursosTempo.${index}.recursoId` as const)}
                                                    className="md:col-span-9 w-full min-w-0 bg-dalca-black border border-white/20 p-2 text-xs font-bold outline-none"
                                                    required
                                                >
                                                    <option value="">Seleccionar herramienta/equipo...</option>
                                                    {equipment.map((item: any) => (
                                                        <option key={item.id} value={item.id}>{item.nombre}</option>
                                                    ))}
                                                </select>

                                                <input
                                                    type="number"
                                                    min={0.01}
                                                    step="0.01"
                                                    {...registerTask(`recursosTempo.${index}.cantidad` as const)}
                                                    className="md:col-span-2 w-full min-w-0 bg-dalca-black border border-white/20 p-2 text-xs font-bold outline-none"
                                                    placeholder="Cant."
                                                    required
                                                />

                                                <button
                                                    type="button"
                                                    onClick={() => removeTaskResource(index)}
                                                    className="md:col-span-1 text-zinc-500 hover:text-dalca-red justify-self-start md:justify-self-center"
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="bg-zinc-900/50 border border-white/10 p-4 rounded-sm space-y-4 min-w-0">
                                <div className="flex flex-wrap justify-between items-center gap-2 min-w-0">
                                    <h4 className="text-[10px] font-black text-dalca-red uppercase tracking-widest">Personal asignado</h4>
                                    <button
                                        type="button"
                                        onClick={() => appendTaskPersonal({ personalId: '', cantidad: '1' })}
                                        className="text-[9px] font-black text-dalca-red uppercase hover:underline flex items-center gap-1"
                                    >
                                        <Plus size={10} /> Añadir personal
                                    </button>
                                </div>

                                {taskPersonalFields.length === 0 && (
                                    <p className="text-[9px] text-zinc-500 italic">No hay personal asignado aún.</p>
                                )}

                                <div className="space-y-2 min-w-0">
                                    {taskPersonalFields.map((field, index) => (
                                        <div key={field.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-black/30 border border-white/10 p-3 min-w-0">
                                            <select
                                                {...registerTask(`personalTempo.${index}.personalId` as const)}
                                                className="md:col-span-8 w-full min-w-0 bg-dalca-black border border-white/20 p-2 text-xs font-bold outline-none"
                                                required
                                            >
                                                <option value="">Seleccionar persona...</option>
                                                {personal.map((person: any) => (
                                                    <option key={person.id} value={person.id}>{person.nombre} ({person.equipo} / {person.nivel})</option>
                                                ))}
                                            </select>

                                            <input
                                                type="number"
                                                min={1}
                                                step="1"
                                                {...registerTask(`personalTempo.${index}.cantidad` as const)}
                                                className="md:col-span-3 w-full min-w-0 bg-dalca-black border border-white/20 p-2 text-xs font-bold outline-none"
                                                placeholder="Cant."
                                                required
                                            />

                                            <button
                                                type="button"
                                                onClick={() => removeTaskPersonal(index)}
                                                className="md:col-span-1 text-zinc-500 hover:text-dalca-red justify-self-start md:justify-self-center"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="bg-dalca-red/5 border border-dalca-red/20 p-4 rounded-sm space-y-2">
                                <h4 className="text-[12px] font-black text-dalca-red uppercase tracking-widest">Resumen Económico Estimado de la Actividad</h4>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-[12px]">
                                    <div className="bg-black/30 border border-white/10 p-2">
                                        <p className="text-zinc-300 uppercase font-bold">Productos (Planilla)</p>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min={0}
                                            value={editableSummary.totalProductosPlanilla}
                                            onChange={(e) => setEditableSummary((prev) => ({ ...prev, totalProductosPlanilla: e.target.value }))}
                                            placeholder={roundMoney(economicSummaryPreview.totalProductosPlanilla).toFixed(2)}
                                            className="w-full mt-1 bg-dalca-black border border-white/20 p-2 text-emerald-200 font-black outline-none"
                                        />
                                    </div>
                                    <div className="bg-black/30 border border-white/10 p-2">
                                        <p className="text-zinc-300 uppercase font-bold">Productos (Manual)</p>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min={0}
                                            value={editableSummary.totalProductosManual}
                                            onChange={(e) => setEditableSummary((prev) => ({ ...prev, totalProductosManual: e.target.value }))}
                                            placeholder={roundMoney(economicSummaryPreview.totalProductosManual).toFixed(2)}
                                            className="w-full mt-1 bg-dalca-black border border-white/20 p-2 text-white font-black outline-none"
                                        />
                                    </div>
                                    <div className="bg-black/70 border border-white/10 p-2">
                                        <p className="text-zinc-100 uppercase font-bold">Herramientas</p>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min={0}
                                            value={editableSummary.totalHerramientas}
                                            onChange={(e) => setEditableSummary((prev) => ({ ...prev, totalHerramientas: e.target.value }))}
                                            placeholder={roundMoney(economicSummaryPreview.totalHerramientas).toFixed(2)}
                                            className="w-full mt-1 bg-dalca-black border border-white/20 p-2 text-white font-black outline-none"
                                        />
                                    </div>
                                    <div className="bg-black/70 border border-white/10 p-2">
                                        <p className="text-zinc-100 uppercase font-bold">Mano de Obra</p>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min={0}
                                            value={editableSummary.totalManoObra}
                                            onChange={(e) => setEditableSummary((prev) => ({ ...prev, totalManoObra: e.target.value }))}
                                            placeholder={roundMoney(economicSummaryPreview.totalManoObra).toFixed(2)}
                                            className="w-full mt-1 bg-dalca-black border border-white/20 p-2 text-white font-black outline-none"
                                        />
                                    </div>
                                    <div className="bg-black/80 border border-dalca-red/60 p-2 col-span-2 md:col-span-1">
                                        <p className="text-zinc-50 uppercase font-bold">Total actividad</p>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min={0}
                                            value={editableSummary.totalActividad}
                                            onChange={(e) => setEditableSummary((prev) => ({ ...prev, totalActividad: e.target.value }))}
                                            placeholder={roundMoney(economicSummaryReferencial.autoTotalActividad).toFixed(2)}
                                            className="w-full mt-1 bg-dalca-black border border-dalca-red/60 p-2 text-dalca-red font-black outline-none"
                                        />
                                    </div>
                                </div>
                                <p className="text-[11px] text-zinc-300 italic">Este total es una estimación operativa para estructurar costos de obra antes del cierre de revisión.</p>
                            </div>

                            <button type="submit" className="btn-dalca w-full bg-dalca-red py-4 font-black uppercase tracking-widest">{isEditingTask ? 'Guardar Cambios de Actividad' : 'Asignar Actividad Paramétrica'}</button>
                        </form>
                    </Modal>
                )
            }

            {
                editingMaterial && (
                    <div
                        className="fixed z-40"
                        style={{
                            left: showSidebar ? 288 : 0,
                            right: showEventLog ? 320 : 0,
                            top: 80,
                            bottom: 0,
                        }}
                    >
                        <div className="h-full w-full flex justify-end pointer-events-none">
                            <div className="dalca-card h-full w-full max-w-3xl p-4 sm:p-6 lg:p-8 border-l border-dalca-red relative animate-in slide-in-from-right-8 duration-200 bg-dalca-black overflow-x-hidden overflow-y-auto pointer-events-auto">
                                <button
                                    onClick={() => setEditingMaterial(null)}
                                    className="absolute top-3 right-3 sm:top-5 sm:right-5 text-zinc-500 hover:text-white"
                                >
                                    <X size={24} className="sm:hidden" />
                                    <X size={32} className="hidden sm:block" />
                                </button>
                                <h2 className="text-lg sm:text-xl lg:text-2xl font-black font-heading italic mb-6 sm:mb-8 lg:mb-10 leading-none pr-10">
                                    Actualizar Insumos
                                </h2>
                                <div className="space-y-4">
                        <form onSubmit={handleUpdateMaterial} className="space-y-4">
                            <details open className="border border-white/10 bg-black/20">
                                <summary className="px-4 py-3 cursor-pointer text-[11px] font-black uppercase tracking-widest text-dalca-red">Identidad del Insumo</summary>
                                <div className="p-4 border-t border-white/10 space-y-4">
                                    <Input label="Producto" value={editingMaterial.nombre} onChange={v => setEditingMaterial({ ...editingMaterial, nombre: v })} />
                                    <Input label="Descripción" value={editingMaterial.descripcion || ''} onChange={v => setEditingMaterial({ ...editingMaterial, descripcion: v })} required={false} />
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <div className="flex justify-between items-center mb-2">
                                                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Marca / Fabr.</label>
                                                <div className="flex items-center gap-3">
                                                    <button type="button" onClick={handleCreateMaterialBrand} title="Nueva marca/fabricante" aria-label="Nueva marca/fabricante" className="text-dalca-red hover:text-red-300">
                                                        <Plus size={14} />
                                                    </button>
                                                    <button type="button" onClick={() => handleRenameMaterialBrand(editingMaterial?.marca)} title="Renombrar marca/fabricante" aria-label="Renombrar marca/fabricante" className="text-zinc-300 hover:text-white">
                                                        <Edit3 size={12} />
                                                    </button>
                                                    <button type="button" onClick={() => handleDeleteMaterialBrand(editingMaterial?.marca)} title="Eliminar marca/fabricante" aria-label="Eliminar marca/fabricante" className="text-red-400 hover:text-red-300">
                                                        <Trash2 size={13} />
                                                    </button>
                                                </div>
                                            </div>
                                            <select className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none" value={editingMaterial.marca || ''} onChange={e => setEditingMaterial({ ...editingMaterial, marca: normalizeCatalogLabel(e.target.value) })}>
                                                <option value="">Seleccionar...</option>
                                                {materialBrandOptions.map((brand) => (<option key={brand} value={brand}>{brand}</option>))}
                                                {editingMaterial.marca && !materialBrandOptions.includes(normalizeCatalogLabel(editingMaterial.marca)) && (<option value={normalizeCatalogLabel(editingMaterial.marca)}>{normalizeCatalogLabel(editingMaterial.marca)}</option>)}
                                            </select>
                                        </div>
                                        <Input label="Presentación" value={editingMaterial.unidadComercial || ''} onChange={v => setEditingMaterial({ ...editingMaterial, unidadComercial: normalizeCatalogLabel(v) })} />
                                    </div>
                                </div>
                            </details>

                            <details className="border border-dalca-red/40 bg-dalca-red/5" open>
                                <summary className="px-4 py-3 cursor-pointer text-[11px] font-black uppercase tracking-widest text-dalca-red">Clasificación Técnica</summary>
                                <div className="p-4 border-t border-dalca-red/30 space-y-4">
                                    <p className="text-[10px] text-zinc-400">Edición rápida de categoría, familia y subfamilia para mantener consistencia del catálogo.</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <div className="flex justify-between items-center mb-2">
                                                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Categoría</label>
                                                <div className="flex items-center gap-3">
                                                    <button type="button" onClick={() => handleCreateMaterialCategory('edit')} title="Nueva categoría" aria-label="Nueva categoría" className="text-dalca-red hover:text-red-300"><Plus size={14} /></button>
                                                    <button type="button" onClick={() => handleRenameMaterialCategory('edit')} title="Renombrar categoría" aria-label="Renombrar categoría" className="text-zinc-300 hover:text-white"><Edit3 size={12} /></button>
                                                    <button type="button" onClick={() => handleDeleteMaterialCategory('edit')} title="Eliminar categoría" aria-label="Eliminar categoría" className="text-red-400 hover:text-red-300"><Trash2 size={13} /></button>
                                                </div>
                                            </div>
                                            <select className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none" value={editingMaterial.categoria || ''} onChange={e => setEditingMaterial({ ...editingMaterial, categoria: e.target.value })}>
                                                <option value="">Seleccionar...</option>
                                                {materialCategoryOptions.map((cat) => (<option key={cat} value={cat}>{cat}</option>))}
                                                {editingMaterial.categoria && !materialCategoryOptions.includes(String(editingMaterial.categoria).toUpperCase()) && (<option value={editingMaterial.categoria}>{String(editingMaterial.categoria).toUpperCase()}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <div className="flex justify-between items-center mb-2">
                                                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Familia técnica</label>
                                                <div className="flex items-center gap-3">
                                                    <button type="button" onClick={() => handleCreateMaterialFamily('edit')} title="Nueva familia" aria-label="Nueva familia" className="text-dalca-red hover:text-red-300"><Plus size={14} /></button>
                                                    <button type="button" onClick={() => handleRenameMaterialFamily('edit')} title="Renombrar familia" aria-label="Renombrar familia" className="text-zinc-300 hover:text-white"><Edit3 size={12} /></button>
                                                    <button type="button" onClick={() => handleDeleteMaterialFamily('edit')} title="Eliminar familia" aria-label="Eliminar familia" className="text-red-400 hover:text-red-300"><Trash2 size={13} /></button>
                                                </div>
                                            </div>
                                            <select className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none" value={editingMaterial.familiaTecnica || ''} onChange={e => setEditingMaterial({ ...editingMaterial, familiaTecnica: e.target.value })}>
                                                <option value="">Seleccionar...</option>
                                                {materialFamilyOptions.map((family) => (<option key={family} value={family}>{family}</option>))}
                                            </select>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <div className="flex justify-between items-center mb-2">
                                                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Subfamilia técnica</label>
                                                <div className="flex items-center gap-3">
                                                    <button type="button" onClick={() => handleCreateMaterialSubfamily('edit')} title="Nueva subfamilia" aria-label="Nueva subfamilia" className="text-dalca-red hover:text-red-300"><Plus size={14} /></button>
                                                    <button type="button" onClick={() => handleRenameMaterialSubfamily('edit')} title="Renombrar subfamilia" aria-label="Renombrar subfamilia" className="text-zinc-300 hover:text-white"><Edit3 size={12} /></button>
                                                    <button type="button" onClick={() => handleDeleteMaterialSubfamily('edit')} title="Eliminar subfamilia" aria-label="Eliminar subfamilia" className="text-red-400 hover:text-red-300"><Trash2 size={13} /></button>
                                                </div>
                                            </div>
                                            <select className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none" value={editingMaterial.subfamiliaTecnica || ''} onChange={e => setEditingMaterial({ ...editingMaterial, subfamiliaTecnica: e.target.value })}>
                                                <option value="">Seleccionar...</option>
                                                {materialSubfamilyOptions.map((subfamily) => (<option key={subfamily} value={subfamily}>{subfamily}</option>))}
                                            </select>
                                        </div>
                                        <div>
                                            <div className="flex justify-between items-center mb-2">
                                                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Rol en sistema</label>
                                                <div className="flex items-center gap-3">
                                                    <button type="button" onClick={() => handleCreateMaterialRole('edit')} title="Nuevo rol" aria-label="Nuevo rol" className="text-dalca-red hover:text-red-300"><Plus size={14} /></button>
                                                    <button type="button" onClick={() => handleRenameMaterialRole('edit')} title="Renombrar rol" aria-label="Renombrar rol" className="text-zinc-300 hover:text-white"><Edit3 size={12} /></button>
                                                    <button type="button" onClick={() => handleDeleteMaterialRole('edit')} title="Eliminar rol" aria-label="Eliminar rol" className="text-red-400 hover:text-red-300"><Trash2 size={13} /></button>
                                                </div>
                                            </div>
                                            <select className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none" value={editingMaterial.rolRecetaSugerido || ''} onChange={(e) => {
                                                const nextRole = normalizeRolRecetaUi(e.target.value);
                                                const normalized = nextRole.toUpperCase();
                                                setEditingMaterial((prev: any) => ({ ...prev, rolRecetaSugerido: nextRole, dependeDeMaterialBaseId: normalized === 'BASE' ? '' : (prev?.dependeDeMaterialBaseId || '') }));
                                            }}>
                                                <option value="">Seleccionar...</option>
                                                {roleOptions.map((role) => (<option key={role} value={role}>{role}</option>))}
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </details>

                            <details className="border border-white/10 bg-black/20">
                                <summary className="px-4 py-3 cursor-pointer text-[11px] font-black uppercase tracking-widest text-dalca-red">Comportamiento en Receta</summary>
                                <div className="p-4 border-t border-white/10 space-y-4">
                                    <div>
                                        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Tipo de cálculo de rendimiento</label>
                                        <select className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none" value={editingMaterial.tipoRendimiento || 'M2_UNIDAD'} onChange={e => setEditingMaterial({ ...editingMaterial, tipoRendimiento: e.target.value })}>
                                            <option value="M2_UNIDAD">m² por unidad</option>
                                            <option value="ML_UNIDAD">metros lineales por unidad</option>
                                            <option value="M3_UNIDAD">m³ por unidad</option>
                                            <option value="DOSIS_CEMENTO_PCT">% del peso del cemento</option>
                                            <option value="MANUAL">manual</option>
                                        </select>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <Input label="Valor de rendimiento" type="number" value={editingMaterial.rendimientoTeorico || 0} onChange={v => setEditingMaterial({ ...editingMaterial, rendimientoTeorico: Number(v) })} />
                                        <Input label="% Desperdicio" type="number" value={editingMaterial.desperdicioSugerido || 0} onChange={v => setEditingMaterial({ ...editingMaterial, desperdicioSugerido: Number(v) })} />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Tipos dependencia permitidos</label>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 bg-black/20 border border-white/10 p-3">
                                            {dependenciaCalculoOptions.map((option) => {
                                                const checked = parseAllowedDependencyTypes(editingMaterial?.tiposDependenciaPermitidos).includes(option.value);
                                                return (
                                                    <label key={option.value} className="flex items-center gap-2 text-xs text-zinc-200">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => setEditingMaterial({
                                                                ...editingMaterial,
                                                                tiposDependenciaPermitidos: toggleAllowedDependencyType(editingMaterial?.tiposDependenciaPermitidos, option.value)
                                                            })}
                                                            className="accent-dalca-red"
                                                        />
                                                        <span>{option.label}</span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    {String(editingMaterial.rolRecetaSugerido || '').trim().toUpperCase() !== 'BASE' && String(editingMaterial.rolRecetaSugerido || '').trim().length > 0 && (
                                        <div>
                                            <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Depende de (insumo base u otro)</label>
                                            <select className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none" value={String((editingMaterial as any).dependeDeMaterialBaseId || '')} onChange={(e) => setEditingMaterial({ ...editingMaterial, dependeDeMaterialBaseId: e.target.value })}>
                                                <option value="">Sin dependencia</option>
                                                {materials.filter((m: any) => String(m.id) !== String(editingMaterial.id)).filter((m: any) => normalizeUpperLabel(m.rolRecetaSugerido || '') === 'BASE').sort((a: any, b: any) => String(a?.nombre || '').localeCompare(String(b?.nombre || ''))).map((m: any) => (<option key={m.id} value={m.id}>{`${m.rolRecetaSugerido ? `[${String(m.rolRecetaSugerido).toUpperCase()}] ` : ''}${m.familiaTecnica ? `[${String(m.familiaTecnica).toUpperCase()}] ` : ''}${m.nombre || 'Sin nombre'}`}</option>))}
                                            </select>
                                            <p className="text-[9px] text-zinc-500 mt-2">Define de que insumo base toma referencia operativa para calculo y receta.</p>
                                        </div>
                                    )}
                                </div>
                            </details>

                            <details className="border border-white/10 bg-black/20">
                                <summary className="px-4 py-3 cursor-pointer text-[11px] font-black uppercase tracking-widest text-dalca-red">Parámetros Físicos</summary>
                                <div className="p-4 border-t border-white/10 space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <Input label="Volumen/Cont. Neto" type="number" value={editingMaterial.contenidoNeto || 0} onChange={v => setEditingMaterial({ ...editingMaterial, contenidoNeto: Number(v) })} />
                                        <Input label="Peso Bruto (KG)" type="number" value={editingMaterial.pesoBruto || 0} onChange={v => setEditingMaterial({ ...editingMaterial, pesoBruto: Number(v) })} />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Unidad Medida</label>
                                        <select className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none" value={normalizeUnidadMedidaUi(editingMaterial.unidadMedida)} onChange={e => setEditingMaterial({ ...editingMaterial, unidadMedida: normalizeUnidadMedidaUi(e.target.value) })}>
                                            <option value="KG">KG</option>
                                            <option value="LT">LT</option>
                                            <option value="UND">UND</option>
                                        </select>
                                    </div>
                                </div>
                            </details>

                            <details className="border border-white/10 bg-black/20">
                                <summary className="px-4 py-3 cursor-pointer text-[11px] font-black uppercase tracking-widest text-dalca-red">Comercial y Selección</summary>
                                <div className="p-4 border-t border-white/10 space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <Input label="Prioridad prov." type="number" value={String(editingMaterial.prioridadProveedor ?? '')} onChange={v => setEditingMaterial({ ...editingMaterial, prioridadProveedor: normalizePrioridadProveedorUi(v) })} required={false} />
                                        <Input label="Precio referencial (USD)" type="number" value={String(editingMaterial.precioReferencial ?? '')} onChange={v => setEditingMaterial({ ...editingMaterial, precioReferencial: v === '' ? null : Number(v) })} required={false} />
                                    </div>
                                </div>
                            </details>

                            <details className="border border-white/10 bg-black/20">
                                <summary className="px-4 py-3 cursor-pointer text-[11px] font-black uppercase tracking-widest text-dalca-red">Referencia Maestra (Opcional)</summary>
                                <div className="p-4 border-t border-white/10">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Ficha técnica maestra (opcional)</label>
                                    <select className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none" value={String(editingMaterial.materialTecnicoId || '')} onChange={e => setEditingMaterial({ ...editingMaterial, materialTecnicoId: e.target.value })}>
                                        <option value="">Sin referencia maestra</option>
                                        {materialTechCatalog.map((mt: any) => (<option key={mt.id} value={mt.id}>{mt.nombre}</option>))}
                                    </select>
                                    <p className="text-[9px] text-zinc-500 mt-2">Usar solo si este insumo debe vincularse a un estandar corporativo; no define la dependencia operativa de receta.</p>
                                </div>
                            </details>

                            <div className="bg-black/30 border border-white/10 p-3 text-[10px] space-y-1">
                                <p className="font-black uppercase text-dalca-red">Resumen de impacto</p>
                                <p className="text-zinc-300">Afecta cálculo técnico: {String(editingMaterial.tipoRendimiento || '').trim() ? 'SI' : 'NO'}</p>
                                <p className="text-zinc-300">Afecta selección comercial: {(editingMaterial.prioridadProveedor || editingMaterial.precioReferencial) ? 'SI' : 'NO'}</p>
                                <p className="text-zinc-300">Afecta dependencias: {String(editingMaterial.dependeDeMaterialBaseId || '').trim() ? 'SI' : 'NO'}</p>
                            </div>

                            <button type="submit" className="btn-dalca w-full bg-emerald-600 border-none">Guardar cambios</button>
                        </form>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }

            {
                showEquipmentModal && (
                    <Modal title={editingEquipment ? 'Editar Herramienta/Equipo' : 'Registrar Herramienta/Equipo'} onClose={() => {
                        setShowEquipmentModal(false);
                        setEditingEquipment(null);
                        setNewEquipment({
                            codigo: '',
                            nombre: '',
                            categoria: '',
                            tarifaDiaria: '0',
                            tipoPertenencia: 'ALQUILADO',
                            descripcion: ''
                        });
                    }}>
                        <form onSubmit={editingEquipment ? handleUpdateEquipment : handleCreateEquipment} className="space-y-6">
                            <Input
                                label="Código"
                                value={newEquipment.codigo}
                                onChange={v => setNewEquipment({ ...newEquipment, codigo: v })}
                                placeholder="Ej. EQ-MEZ-01"
                                required={false}
                            />
                            <Input
                                label="Nombre"
                                value={newEquipment.nombre}
                                onChange={v => setNewEquipment({ ...newEquipment, nombre: v })}
                                placeholder="Ej. Soplete de gas"
                            />
                            <Input
                                label="Categoría"
                                value={newEquipment.categoria}
                                onChange={v => setNewEquipment({ ...newEquipment, categoria: v })}
                                placeholder="Ej. EQUIPO LIGERO"
                                required={false}
                            />
                            <Input
                                label="Tarifa Diaria (USD)"
                                type="number"
                                value={newEquipment.tarifaDiaria}
                                onChange={v => setNewEquipment({ ...newEquipment, tarifaDiaria: v })}
                            />
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Tipo de Pertenencia</label>
                                <select
                                    className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none"
                                    value={newEquipment.tipoPertenencia}
                                    onChange={e => setNewEquipment({ ...newEquipment, tipoPertenencia: e.target.value })}
                                >
                                    <option value="ALQUILADO">ALQUILADO</option>
                                    <option value="PROPIO">PROPIO</option>
                                </select>
                            </div>
                            <Input
                                label="Descripción"
                                value={newEquipment.descripcion}
                                onChange={v => setNewEquipment({ ...newEquipment, descripcion: v })}
                                placeholder="Ej. Uso para aplicación de manto asfáltico"
                                required={false}
                            />
                            <button type="submit" className="btn-dalca w-full bg-dalca-red py-4">
                                {editingEquipment ? 'Actualizar' : 'Guardar'}
                            </button>
                        </form>
                    </Modal>
                )
            }

            {
                showStaffModal && (
                    <Modal title="Ingreso de Especialista (6D/SEM)" onClose={() => setShowStaffModal(false)}>
                        <form onSubmit={handleCreateStaff} className="space-y-6">
                            <Input label="Nombre Completo" value={newStaff.nombre} onChange={v => setNewStaff({ ...newStaff, nombre: v })} placeholder="Ej. Juan Pérez" />
                            <Input label="ID/Carnet" required={false} value={newStaff.carnet} onChange={v => setNewStaff({ ...newStaff, carnet: v.toUpperCase() })} placeholder="DCS-0001 (vacío = automático)" />
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Equipo de Trabajo</label>
                                        <button
                                            type="button"
                                            style={{ fontSize: 18, color: '#e11d48', fontWeight: 'bold', lineHeight: 1 }}
                                            onClick={() => {
                                                const val = prompt('Nuevo equipo de trabajo:');
                                                if (val && !equiposTrabajo.includes(val.toUpperCase())) setEquiposTrabajo(prev => [...prev, val.toUpperCase()]);
                                            }}
                                            className="ml-2 px-2 py-1 rounded-full border-2 border-dalca-red bg-white text-dalca-red hover:bg-dalca-red hover:text-white transition-all"
                                        >
                                            +
                                        </button>
                                    </div>
                                    <select
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none cursor-pointer"
                                        value={newStaff.equipo}
                                        onChange={e => setNewStaff({ ...newStaff, equipo: e.target.value })}
                                    >
                                        {equiposTrabajo.map(eq => (
                                            <option key={eq} value={eq}>{eq}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Nivel Técnico</label>
                                        <button
                                            type="button"
                                            style={{ fontSize: 18, color: '#e11d48', fontWeight: 'bold', lineHeight: 1 }}
                                            onClick={() => {
                                                const val = prompt('Nuevo nivel técnico:');
                                                if (val && !nivelesTecnicos.includes(val.toUpperCase())) setNivelesTecnicos(prev => [...prev, val.toUpperCase()]);
                                            }}
                                            className="ml-2 px-2 py-1 rounded-full border-2 border-dalca-red bg-white text-dalca-red hover:bg-dalca-red hover:text-white transition-all"
                                        >
                                            +
                                        </button>
                                    </div>
                                    <select
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none cursor-pointer"
                                        value={newStaff.nivel}
                                        onChange={e => setNewStaff({ ...newStaff, nivel: e.target.value })}
                                    >
                                        {nivelesTecnicos.map(nv => (
                                            <option key={nv} value={nv}>{nv}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Especialidad Principal</label>
                                        <button
                                            type="button"
                                            style={{ fontSize: 18, color: '#e11d48', fontWeight: 'bold', lineHeight: 1 }}
                                            onClick={async () => {
                                                const name = prompt("Nueva Especialidad:");
                                                if (name) {
                                                    let error = false;
                                                    try {
                                                        const res = await fetch(`${API_URL}/especialidades`, {
                                                            method: 'POST',
                                                            headers: { 'Content-Type': 'application/json' },
                                                            body: JSON.stringify({ nombre: name.toUpperCase(), sector: 'GENERAL' })
                                                        });
                                                        if (!res.ok) {
                                                            const data = await res.json().catch(() => ({}));
                                                            if (data.error && data.error.includes('Unique constraint')) {
                                                                addLog('La especialidad ya existe, selecciona de la lista.', 'info');
                                                            } else {
                                                                addLog('Error al registrar especialidad', 'error');
                                                            }
                                                            error = true;
                                                        }
                                                    } catch (e) {
                                                        addLog('Error de red al registrar especialidad', 'error');
                                                        error = true;
                                                    }
                                                    // Siempre refresca la lista
                                                    const esp = await fetch(`${API_URL}/especialidades`).then(r => r.json());
                                                    setEspecialidades(esp);
                                                }
                                            }}
                                            className="ml-2 px-2 py-1 rounded-full border-2 border-dalca-red bg-white text-dalca-red hover:bg-dalca-red hover:text-white transition-all"
                                        >
                                            +
                                        </button>
                                    </div>
                                    <select
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none cursor-pointer"
                                        value={newStaff.especialidadId}
                                        onChange={e => setNewStaff({ ...newStaff, especialidadId: e.target.value })}
                                        required
                                    >
                                        <option value="">SELECCIONAR...</option>
                                        {especialidades.map(e => (
                                            <option key={e.id} value={e.id}>{e.nombre}</option>
                                        ))}
                                    </select>
                                </div>
                                <Input label="Certificación" required={false} value={newStaff.certificacion} onChange={v => setNewStaff({ ...newStaff, certificacion: v })} placeholder="Ej. Cert. Toxement A1" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <Input label="Costo Semanal (6D) USD" type="number" value={newStaff.costoDia} onChange={v => setNewStaff({ ...newStaff, costoDia: v })} />
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Evaluación Inicial</label>
                                    <select
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none cursor-pointer"
                                        value={newStaff.puntuacion}
                                        onChange={e => setNewStaff({ ...newStaff, puntuacion: e.target.value })}
                                    >
                                        <option value="1">1 ESTRELLA</option>
                                        <option value="2">2 ESTRELLAS</option>
                                        <option value="3">3 ESTRELLAS</option>
                                        <option value="4">4 ESTRELLAS</option>
                                        <option value="5">5 ESTRELLAS</option>
                                    </select>
                                </div>
                            </div>
                            <button type="submit" className="btn-dalca w-full bg-dalca-red py-4 font-black uppercase tracking-widest">GUARDAR</button>
                        </form>
                    </Modal>
                )
            }

            {
                showMaterialModal && (
                    <Modal title="Registro de insumo" onClose={() => setShowMaterialModal(false)}>
                        <form onSubmit={handleCreateMaterial} className="space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <Input label="Nombre del Producto" value={newMaterial.nombre} onChange={v => setNewMaterial({ ...newMaterial, nombre: v })} placeholder="Ej. Toxement 1A" />
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Marca / Fabr.</label>
                                        <div className="flex items-center gap-3">
                                            <button type="button" onClick={handleCreateMaterialBrand} title="Nueva marca/fabricante" aria-label="Nueva marca/fabricante" className="text-dalca-red hover:text-red-300">
                                                <Plus size={14} />
                                            </button>
                                            <button type="button" onClick={() => handleRenameMaterialBrand(newMaterial.marca)} title="Renombrar marca/fabricante" aria-label="Renombrar marca/fabricante" className="text-zinc-300 hover:text-white">
                                                <Edit3 size={12} />
                                            </button>
                                            <button type="button" onClick={() => handleDeleteMaterialBrand(newMaterial.marca)} title="Eliminar marca/fabricante" aria-label="Eliminar marca/fabricante" className="text-red-400 hover:text-red-300">
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                    </div>
                                    <select
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none"
                                        value={newMaterial.marca}
                                        onChange={e => setNewMaterial({ ...newMaterial, marca: normalizeCatalogLabel(e.target.value) })}
                                    >
                                        <option value="">Seleccionar...</option>
                                        {materialBrandOptions.map((brand) => (
                                            <option key={brand} value={brand}>{brand}</option>
                                        ))}
                                        {newMaterial.marca && !materialBrandOptions.includes(normalizeCatalogLabel(newMaterial.marca)) && (
                                            <option value={normalizeCatalogLabel(newMaterial.marca)}>{normalizeCatalogLabel(newMaterial.marca)}</option>
                                        )}
                                    </select>
                                </div>
                            </div>
                            {normalizedNewMaterialName && duplicatedMaterialByName && (
                                <div className="border border-red-500/40 bg-red-500/10 px-4 py-3">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-red-400">Nombre duplicado detectado</p>
                                    <p className="text-[11px] text-red-300 mt-1">Ya existe: {duplicatedMaterialByName.nombre}. Usa otro nombre para evitar duplicados.</p>
                                </div>
                            )}
                            {normalizedNewMaterialName && !duplicatedMaterialByName && similarMaterialsByName.length > 0 && (
                                <div className="border border-yellow-500/40 bg-yellow-500/10 px-4 py-3">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-yellow-300">Nombre similar detectado</p>
                                    <p className="text-[11px] text-yellow-200 mt-1">
                                        Ya existe un insumo con nombre parecido: {similarMaterialsByName[0].nombre}
                                        {similarMaterialsByName.length > 1 ? ` (+${similarMaterialsByName.length - 1})` : ''}.
                                    </p>
                                </div>
                            )}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Categoría Técnica</label>
                                        <div className="flex items-center gap-3">
                                            <button type="button" onClick={() => handleCreateMaterialCategory('new')} title="Nueva categoría" aria-label="Nueva categoría" className="text-dalca-red hover:text-red-300"><Plus size={14} /></button>
                                            <button type="button" onClick={() => handleRenameMaterialCategory('new')} title="Renombrar categoría" aria-label="Renombrar categoría" className="text-zinc-300 hover:text-white"><Edit3 size={12} /></button>
                                            <button type="button" onClick={() => handleDeleteMaterialCategory('new')} title="Eliminar categoría" aria-label="Eliminar categoría" className="text-red-400 hover:text-red-300"><Trash2 size={13} /></button>
                                        </div>
                                    </div>
                                    <select
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none"
                                        value={newMaterial.categoria}
                                        onChange={e => setNewMaterial({ ...newMaterial, categoria: e.target.value })}
                                        required
                                    >
                                        <option value="">Seleccionar...</option>
                                        {categories.map(cat => (
                                            <option key={cat} value={cat}>{cat}</option>
                                        ))}
                                    </select>
                                </div>
                                <Input label="Presentación (Ej. CUÑETE)" value={newMaterial.unidadComercial} onChange={v => setNewMaterial({ ...newMaterial, unidadComercial: normalizeCatalogLabel(v) })} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Familia técnica</label>
                                        <div className="flex items-center gap-3">
                                            <button type="button" onClick={() => handleCreateMaterialFamily('new')} title="Nueva familia" aria-label="Nueva familia" className="text-dalca-red hover:text-red-300"><Plus size={14} /></button>
                                            <button type="button" onClick={() => handleRenameMaterialFamily('new')} title="Renombrar familia" aria-label="Renombrar familia" className="text-zinc-300 hover:text-white"><Edit3 size={12} /></button>
                                            <button type="button" onClick={() => handleDeleteMaterialFamily('new')} title="Eliminar familia" aria-label="Eliminar familia" className="text-red-400 hover:text-red-300"><Trash2 size={13} /></button>
                                        </div>
                                    </div>
                                    <select className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none" value={newMaterial.familiaTecnica} onChange={e => setNewMaterial({ ...newMaterial, familiaTecnica: e.target.value })}>
                                        <option value="">Seleccionar...</option>
                                        {materialFamilyOptions.map((family) => (<option key={family} value={family}>{family}</option>))}
                                    </select>
                                </div>
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Subfamilia técnica</label>
                                        <div className="flex items-center gap-3">
                                            <button type="button" onClick={() => handleCreateMaterialSubfamily('new')} title="Nueva subfamilia" aria-label="Nueva subfamilia" className="text-dalca-red hover:text-red-300"><Plus size={14} /></button>
                                            <button type="button" onClick={() => handleRenameMaterialSubfamily('new')} title="Renombrar subfamilia" aria-label="Renombrar subfamilia" className="text-zinc-300 hover:text-white"><Edit3 size={12} /></button>
                                            <button type="button" onClick={() => handleDeleteMaterialSubfamily('new')} title="Eliminar subfamilia" aria-label="Eliminar subfamilia" className="text-red-400 hover:text-red-300"><Trash2 size={13} /></button>
                                        </div>
                                    </div>
                                    <select className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none" value={newMaterial.subfamiliaTecnica} onChange={e => setNewMaterial({ ...newMaterial, subfamiliaTecnica: e.target.value })}>
                                        <option value="">Seleccionar...</option>
                                        {materialSubfamilyOptions.map((subfamily) => (<option key={subfamily} value={subfamily}>{subfamily}</option>))}
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-4">
                                <div className="col-span-3 md:col-span-2">
                                    <Input label="Prioridad prov." type="number" value={newMaterial.prioridadProveedor} onChange={v => setNewMaterial({ ...newMaterial, prioridadProveedor: normalizePrioridadProveedorUi(v) })} required={false} />
                                </div>
                                <Input
                                    label="Precio referencial (USD)"
                                    type="number"
                                    value={newMaterial.precioReferencial}
                                    onChange={v => setNewMaterial({ ...newMaterial, precioReferencial: v })}
                                    required={false}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Rol en sistema</label>
                                        <div className="flex items-center gap-3">
                                            <button type="button" onClick={() => handleCreateMaterialRole('new')} title="Nuevo rol" aria-label="Nuevo rol" className="text-dalca-red hover:text-red-300"><Plus size={14} /></button>
                                            <button type="button" onClick={() => handleRenameMaterialRole('new')} title="Renombrar rol" aria-label="Renombrar rol" className="text-zinc-300 hover:text-white"><Edit3 size={12} /></button>
                                            <button type="button" onClick={() => handleDeleteMaterialRole('new')} title="Eliminar rol" aria-label="Eliminar rol" className="text-red-400 hover:text-red-300"><Trash2 size={13} /></button>
                                        </div>
                                    </div>
                                    <select className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none" value={newMaterial.rolRecetaSugerido} onChange={(e) => {
                                        const nextRole = normalizeRolRecetaUi(e.target.value);
                                        const normalized = nextRole.toUpperCase();
                                        setNewMaterial((prev: any) => ({
                                            ...prev,
                                            rolRecetaSugerido: nextRole,
                                            dependeDeMaterialBaseId: normalized === 'BASE' ? '' : (prev?.dependeDeMaterialBaseId || ''),
                                        }));
                                    }}>
                                        <option value="">Seleccionar...</option>
                                        {roleOptions.map((role) => (<option key={role} value={role}>{role}</option>))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Tipos dependencia permitidos</label>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 bg-black/20 border border-white/10 p-3">
                                        {dependenciaCalculoOptions.map((option) => {
                                            const checked = parseAllowedDependencyTypes(newMaterial.tiposDependenciaPermitidos).includes(option.value);
                                            return (
                                                <label key={option.value} className="flex items-center gap-2 text-xs text-zinc-200">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => setNewMaterial({
                                                            ...newMaterial,
                                                            tiposDependenciaPermitidos: toggleAllowedDependencyType(newMaterial.tiposDependenciaPermitidos, option.value)
                                                        })}
                                                        className="accent-dalca-red"
                                                    />
                                                    <span>{option.label}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            {String(newMaterial.rolRecetaSugerido || '').trim().toUpperCase() !== 'BASE' && String(newMaterial.rolRecetaSugerido || '').trim().length > 0 && (
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Depende de (insumo base u otro)</label>
                                    <select
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none"
                                        value={String((newMaterial as any).dependeDeMaterialBaseId || '')}
                                        onChange={(e) => setNewMaterial({ ...newMaterial, dependeDeMaterialBaseId: e.target.value })}
                                    >
                                        <option value="">Sin dependencia</option>
                                        {materials
                                            .filter((m: any) => normalizeUpperLabel(m?.rolRecetaSugerido || '') === 'BASE')
                                            .slice()
                                            .sort((a: any, b: any) => String(a?.nombre || '').localeCompare(String(b?.nombre || '')))
                                            .map((m: any) => (
                                                <option key={m.id} value={m.id}>
                                                    {`${m.familiaTecnica ? `[${String(m.familiaTecnica).toUpperCase()}] ` : ''}${m.nombre || 'Sin nombre'}`}
                                                </option>
                                            ))}
                                    </select>
                                    <p className="text-[9px] text-zinc-500 mt-2">Relacion operativa: define de que insumo base depende en receta. Si el rol es BASE, se limpia automaticamente.</p>
                                </div>
                            )}

                            <details className="border border-white/10 bg-black/20">
                                <summary className="px-4 py-3 cursor-pointer text-[11px] font-black uppercase tracking-widest text-dalca-red">Referencia Maestra (Opcional)</summary>
                                <div className="p-4 border-t border-white/10">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Ficha técnica maestra (opcional)</label>
                                    <select
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none"
                                        value={newMaterial.materialTecnicoId}
                                        onChange={e => setNewMaterial({ ...newMaterial, materialTecnicoId: e.target.value })}
                                    >
                                        <option value="">Sin referencia maestra</option>
                                        {materialTechCatalog.map((mt: any) => (
                                            <option key={mt.id} value={mt.id}>{mt.nombre}</option>
                                        ))}
                                    </select>
                                    <p className="text-[9px] text-zinc-500 mt-2">Usar solo para vincular este insumo a una ficha estandar corporativa; no reemplaza categoria/familia/subfamilia.</p>
                                </div>
                            </details>

                            <div className="border-t border-white/5 pt-6">
                                <div className="flex justify-between items-center mb-4">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Distribuidor (Opcional)</label>
                                    <button
                                        type="button"
                                        onClick={() => setShowDistributorModal(true)}
                                        className="text-dalca-red text-[9px] font-black uppercase hover:underline"
                                    >
                                        + Registrar Nuevo
                                    </button>
                                </div>
                                <select
                                    className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none"
                                    onChange={e => {
                                        // Guardar temporalmente si se quiere crear suministro después
                                    }}
                                >
                                    <option value="">Seleccionar distribuidor si ya existe...</option>
                                    {distribuidores.map(d => (
                                        <option key={d.id} value={d.id}>{d.nombre}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-3 gap-4">
                                <Input label="Cont. Neto" type="number" value={newMaterial.contenidoNeto} onChange={v => setNewMaterial({ ...newMaterial, contenidoNeto: v })} />
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">UM</label>
                                    <select
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none"
                                        value={normalizeUnidadMedidaUi(newMaterial.unidadMedida)}
                                        onChange={e => setNewMaterial({ ...newMaterial, unidadMedida: normalizeUnidadMedidaUi(e.target.value) })}
                                    >
                                        <option value="KG">KG</option>
                                        <option value="LT">LT</option>
                                        <option value="UND">UND</option>
                                    </select>
                                </div>
                                <Input label="Peso Bruto (KG)" type="number" value={newMaterial.pesoBruto} onChange={v => setNewMaterial({ ...newMaterial, pesoBruto: v })} />
                            </div>
                            <div className="grid grid-cols-2 gap-4 bg-dalca-red/5 p-4">
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Tipo de cálculo de rendimiento</label>
                                    <select
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none"
                                        value={newMaterial.tipoRendimiento}
                                        onChange={e => setNewMaterial({ ...newMaterial, tipoRendimiento: e.target.value })}
                                    >
                                        <option value="M2_UNIDAD">m² por unidad</option>
                                        <option value="ML_UNIDAD">metros lineales por unidad</option>
                                        <option value="M3_UNIDAD">m³ por unidad</option>
                                        <option value="DOSIS_CEMENTO_PCT">% del peso del cemento</option>
                                        <option value="MANUAL">manual</option>
                                    </select>
                                </div>
                                <Input label="Valor de rendimiento" type="number" value={newMaterial.rendimientoTeorico} onChange={v => setNewMaterial({ ...newMaterial, rendimientoTeorico: v })} />
                            </div>
                            <div className="grid grid-cols-1 gap-4 bg-dalca-red/5 p-4">
                                <Input label="% Desperdicio (0.05)" type="number" value={newMaterial.desperdicioSugerido} onChange={v => setNewMaterial({ ...newMaterial, desperdicioSugerido: v })} />
                            </div>
                            <button
                                type="submit"
                                disabled={!!(normalizedNewMaterialName && duplicatedMaterialByName)}
                                className="btn-dalca w-full bg-dalca-red py-4 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Guardar en catálogo
                            </button>
                        </form>
                    </Modal>
                )
            }

            {
                showDistributorModal && (
                    <Modal title={editingDistributor ? "Editar Distribuidor" : "Gestión de Distribuidores"} onClose={() => {
                        setShowDistributorModal(false);
                        setEditingDistributor(null);
                    }}>
                        <form onSubmit={editingDistributor ? handleUpdateDistributor : handleCreateDistributor} className="space-y-6">
                            <Input label="Nombre de la Empresa" value={newDistributor.nombre} onChange={v => setNewDistributor({ ...newDistributor, nombre: v })} required={true} />
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">Origen Comercial</label>
                                    <select
                                        className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none"
                                        value={newDistributor.origen}
                                        onChange={e => setNewDistributor({ ...newDistributor, origen: e.target.value })}
                                    >
                                        <option value="NACIONAL">NACIONAL 🇻🇪</option>
                                        <option value="IMPORTADO">IMPORTADO 🇺🇸</option>
                                    </select>
                                </div>
                                <Input label="Ubicación Base" value={newDistributor.ubicacionBase} onChange={v => setNewDistributor({ ...newDistributor, ubicacionBase: v })} placeholder="Ej. Valencia, Carabobo" />
                            </div>
                            <div className="grid grid-cols-2 gap-4 border-t border-white/5 pt-6">
                                <Input label="Ejecutivo de Ventas" value={newDistributor.contactoNombre} onChange={v => setNewDistributor({ ...newDistributor, contactoNombre: v })} />
                                <Input label="Teléfono" value={newDistributor.telefono} onChange={v => setNewDistributor({ ...newDistributor, telefono: v })} />
                            </div>
                            <button type="submit" className="btn-dalca w-full bg-white text-black py-4">
                                {editingDistributor ? 'Actualizar Distribuidor' : 'Guardar Distribuidor'}
                            </button>

                            {/* Botón de prueba para debugging */}
                            <button
                                type="button"
                                onClick={() => {
                                    console.log('🔥 Botón de prueba presionado');
                                    console.log('Estado actual:', newDistributor);
                                    alert('Botón de prueba funciona. Estado: ' + JSON.stringify(newDistributor));
                                }}
                                className="btn-dalca w-full bg-yellow-600 text-black py-4 mt-4"
                            >
                                🧪 Botón de Prueba
                            </button>

                            {/* Botón que llama directamente a la función */}
                            <button
                                type="button"
                                onClick={(e) => {
                                    console.log('🔥 Llamando directamente a handleCreateDistributor');
                                    if (editingDistributor) {
                                        handleUpdateDistributor(e as any);
                                    } else {
                                        handleCreateDistributor(e as any);
                                    }
                                }}
                                className="btn-dalca w-full bg-green-600 text-white py-4 mt-4"
                            >
                                ⚡ Llamar Función Directamente
                            </button>

                            <div className="mt-10 border-t border-white/5 pt-6">
                                <h4 className="text-[10px] font-black uppercase text-zinc-500 mb-4">Distribuidores Activos</h4>
                                <div className="space-y-2">
                                    {distribuidores.map(d => (
                                        <div key={d.id} className="p-4 bg-zinc-900 flex justify-between items-center">
                                            <span className="text-xs font-bold uppercase italic">{d.nombre}</span>
                                            <span className={`text-[8px] font-black px-2 py-1 ${d.origen === 'NACIONAL' ? 'bg-emerald-500' : 'bg-dalca-red'}`}>{d.origen}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </form>
                    </Modal>
                )
            }

            {
                showActivityModal && (
                    <Modal
                        title={templateModalMode === 'view' ? 'Abrir Sistema' : templateModalMode === 'edit' ? 'Modificar Sistema' : 'Crear Nuevo Sistema'}
                        onClose={closeTemplateModal}
                        size="2xl"
                        contentClassName="p-8 lg:p-10"
                    >
                        <form onSubmit={handleSubmitActivity(handleCreateActivityRHF)} className="space-y-8">
                            <fieldset disabled={templateModalMode === 'view'} className="space-y-8">
                            <div className="bg-dalca-red/10 p-5 rounded-sm border border-dalca-red/20 mb-6">
                                <h4 className="text-xs font-black text-dalca-red uppercase tracking-widest mb-2 flex items-center gap-2">
                                    <Calculator size={14} /> Constructor Paramétrico BIM
                                </h4>
                                <p className="text-sm text-zinc-200 leading-relaxed">
                                    Define la receta de tu "Actividad". Usa variables para crear modelos que se adapten automáticamente a la geometría real de los proyectos.
                                </p>
                            </div>

                            {/* Bloque 1: Datos Generales */}
                            <div className="space-y-5 pb-5 border-b border-white/10">
                                <h4 className="text-[16px] font-black text-white uppercase tracking-widest flex items-center gap-2"><Target size={14} /> 1. Datos Generales</h4>
                                <div className="grid grid-cols-1 gap-5">
                                    <div>
                                        <label className="text-xs font-black uppercase tracking-widest text-zinc-300 block mb-2">Nombre Comercial <HelpTooltip text="El nombre que identificará la actividad en los presupuestos y la programación." /></label>
                                        <input required {...registerActivity('nombre')} className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none" placeholder="Ej. Losa de Fundación e=20cm" />
                                    </div>
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-xs font-black uppercase tracking-widest text-zinc-300 block mb-2">Categoría Técnica <HelpTooltip text="Familia técnica a la que pertenece la partida." /></label>
                                            <select required {...registerActivity('categoria')} className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none cursor-pointer">
                                                <option value="">Seleccionar...</option>
                                                <option value="PREPARACION">PREPARACIÓN DEL SITIO</option>
                                                <option value="ESTRUCTURA">ESTRUCTURA</option>
                                                <option value="ACABADOS">ACABADOS</option>
                                                <option value="INSTALACIONES">INSTALACIONES MEPS</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-xs font-black uppercase tracking-widest text-zinc-300 block mb-2">Descripción del Sistema (Editable)</label>
                                            <textarea
                                                {...registerActivity('descripcion')}
                                                rows={3}
                                                placeholder="Describe qué resuelve este sistema, alcance técnico y criterio de uso."
                                                className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none resize-y min-h-[92px]"
                                            />
                                            <p className="text-[11px] text-zinc-400 mt-1 italic">Esta descripción ayuda a identificar el sistema en creación y actualización.</p>
                                        </div>
                                    </div>
                                </div>
                                {/* Agrupador visual de fórmula y variables */}
                                <div className="mt-4 p-5 rounded bg-zinc-900 border border-dalca-red/30">
                                    <div className="mb-2 flex flex-col gap-1">
                                        <span className="text-[10px] font-black text-dalca-red uppercase">Actividad actual:</span>
                                        <span className="text-[13px] font-bold text-white">{watchActivity('nombre') || <span className='italic text-zinc-500'>Sin nombre</span>}</span>
                                    </div>
                                    <div className="mb-2 flex flex-col gap-1">
                                        <span className="text-[10px] font-black text-dalca-red uppercase">Descripción del sistema:</span>
                                        <span className="text-[12px] text-zinc-200">
                                            {watchActivity('descripcion') || <span className='italic text-zinc-500'>Sin descripción</span>}
                                        </span>
                                    </div>
                                    <div className="mb-2">
                                        <span className="text-[10px] font-black text-dalca-red uppercase">Fórmula base:</span>
                                        <span className="text-[13px] font-mono text-white ml-2">{watchActivity('formulaVolumenBase') || <span className='italic text-zinc-500'>Sin fórmula</span>}</span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-black text-dalca-red uppercase">Variables asociadas:</span>
                                        <ul className="ml-4 mt-1">
                                            <li className="text-xs">
                                                <span className="text-emerald-400 font-mono">Area</span>: <span className="text-zinc-300">(constante de la UDO (Unidad de Obra): {selectedSpace?.area ?? 'N/A'})</span>
                                            </li>
                                            {(!watchVariablesJSON || watchVariablesJSON.length === 0) && <li className="text-zinc-500 text-xs italic">No hay variables extra</li>}
                                            {watchVariablesJSON?.map((v: any, i: number) => (
                                                <li key={i} className="text-xs"><span className="text-dalca-red font-mono">{v.id || '...'}</span>: <span className="text-white">{v.label || '...'}</span></li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            </div>

                            {/* Bloque 2: Motor Dinámico y Arquetipo */}
                            <div className="space-y-5 pb-5 border-b border-white/10">
                                <h4 className="text-[16px] font-black text-white uppercase tracking-widest flex items-center gap-2"><Maximize2 size={14} /> 2. Motor Funcional Geométrico</h4>

                                <div className="bg-zinc-900 border border-white/5 p-5 space-y-5">
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                        <div>
                                            <label className="text-[10px] font-black uppercase text-dalca-red tracking-widest block mb-2">Comportamiento Físico <HelpTooltip text="Arquetipo que define cómo interactúa la plantilla con la Geometría (M2, M3, ML, o Fijo)" /></label>
                                            <select {...registerActivity('arquetipo')} className="w-full bg-dalca-black border border-dalca-red/30 p-3 text-sm font-bold focus:border-dalca-red outline-none appearance-none text-dalca-red">
                                                <option value="AREA">ÁREA (Superficial)</option>
                                                <option value="VOLUMEN">VOLUMEN (Cúbico)</option>
                                                <option value="LINEAL">LINEAL (Perímetros)</option>
                                                <option value="UNIDAD">UNIDAD (Puntos singulares)</option>
                                                <option value="GLOBAL">GLOBAL (Monto Fijo)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black uppercase text-dalca-red tracking-widest block mb-2">Fórmula Base del Resultado <HelpTooltip text="Escribe la fórmula que se resolverá para obtener cantidad base. Puedes usar variables propias o 'Area' y 'Perimetro'" /></label>
                                            <input required {...registerActivity('formulaVolumenBase')} className="w-full bg-dalca-black border border-dalca-red/30 p-3 text-sm font-bold font-mono focus:border-dalca-red outline-none text-white" />
                                            <p className="text-[9px] text-zinc-500 mt-2 font-black italic">
                                                {arquetipoWatch === 'AREA' && "💡 Hint: Usa 'Area'. Ej: Area * 1.05"}
                                                {arquetipoWatch === 'VOLUMEN' && "💡 Hint: Mult. Area por tu variable. Ej: Area * (espesor / 100)"}
                                                {arquetipoWatch === 'LINEAL' && "💡 Hint: Usa 'Perimetro'. Ej: Perimetro * 1.1"}
                                                {arquetipoWatch === 'UNIDAD' && "💡 Hint: Ej: 1"}
                                                {arquetipoWatch === 'GLOBAL' && "💡 Hint: Escribe matemática simple o 1"}
                                            </p>

                                            <div className="mt-3 flex flex-wrap items-center gap-3">
                                                <button
                                                    type="button"
                                                    onClick={autogenerateVariablesFromFormula}
                                                    className="text-[10px] font-black uppercase px-3 py-2 border border-dalca-red/40 text-dalca-red hover:bg-dalca-red/10 transition-all"
                                                >
                                                    Detectar y crear variables desde fórmula
                                                </button>
                                                {formulaAnalysis.undefinedVariables.length > 0 && (
                                                    <p className="text-[10px] text-yellow-400 font-bold">
                                                        Faltan por crear: {formulaAnalysis.undefinedVariables.join(', ')}
                                                    </p>
                                                )}
                                            </div>

                                        </div>
                                    </div>

                                    <div className="mt-3 p-4 border border-white/10 bg-black/30 rounded-sm w-full">
                                        <div className="flex items-center justify-between mb-2">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Validador de Fórmula</p>
                                            <span className={`text-[10px] font-black uppercase ${formulaAnalysis.valid ? 'text-emerald-400' : 'text-red-400'}`}>
                                                {formulaAnalysis.valid ? 'Sintaxis válida' : 'Revisar fórmula'}
                                            </span>
                                        </div>

                                        {formulaAnalysis.syntaxError && (
                                            <p className="text-[10px] text-red-400 font-bold mb-2">{formulaAnalysis.syntaxError}</p>
                                        )}

                                        {!formulaAnalysis.syntaxError && (
                                            <>
                                                <p className="text-[10px] text-zinc-300 mb-1">
                                                    Variables detectadas: {formulaAnalysis.variablesDetected.length > 0 ? formulaAnalysis.variablesDetected.join(', ') : 'Ninguna'}
                                                </p>
                                                <p className="text-[10px] text-zinc-400 mb-1">
                                                    Revisión activa: sintaxis, variables no declaradas, resolución numérica de prueba y orden de operaciones.
                                                </p>
                                                {formulaAnalysis.undefinedVariables.length > 0 && (
                                                    <p className="text-[10px] text-yellow-400 mb-1">
                                                        Variables no declaradas: {formulaAnalysis.undefinedVariables.join(', ')}
                                                    </p>
                                                )}
                                                {formulaAnalysis.operationSteps.length > 0 && (
                                                    <div>
                                                        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">Prioridad de operaciones</p>
                                                        <ol className="list-decimal ml-4 space-y-1">
                                                            {formulaAnalysis.operationSteps.map((step, index) => (
                                                                <li key={`${step}-${index}`} className="text-[10px] text-zinc-300">{step}</li>
                                                            ))}
                                                        </ol>
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>

                                </div>
                            </div>

                            {/* Bloque 3: Variables Requeridas */}
                            <div className="space-y-5">
                                <div className="flex justify-between items-center">
                                        <h4 className="text-[16px] font-black text-white uppercase tracking-widest flex items-center gap-2"><Package size={14} /> 3. Variables Requeridas para la UDO (Unidad de Obra)</h4>
                                    <button type="button" onClick={() => appendConfig({ id: '', label: '' })} className="text-[9px] font-black text-dalca-red uppercase hover:underline flex items-center gap-1"><Plus size={10} /> Añadir Variable</button>
                                </div>

                                <div className="space-y-2">
                                    {configFields.map((field, index) => (
                                        <div key={field.id} className="flex gap-2 items-center bg-zinc-900 border border-white/5 p-3">
                                            <div className="w-1/3">
                                                <input required {...registerActivity(`variablesJSON.${index}.id` as const)} placeholder="ID (ej: muros_pintar)" className="w-full bg-transparent border-b border-white/20 p-2 text-xs font-mono outline-none focus:border-dalca-red text-dalca-red" />
                                            </div>
                                            <div className="w-full">
                                                <input required {...registerActivity(`variablesJSON.${index}.label` as const)} placeholder="Nombre visible (ej: Cantidad de muros a pintar)" className="w-full bg-transparent border-b border-white/20 p-2 text-xs outline-none focus:border-dalca-red text-white" />
                                            </div>
                                            <button type="button" onClick={() => removeConfig(index)} className="text-zinc-500 p-2 hover:text-dalca-red transition-colors"><Trash2 size={14} /></button>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-5 pb-2 border-t border-white/10 pt-5">
                                <div className="flex justify-between items-center">
                                    <h4 className="text-[16px] font-black text-white uppercase tracking-widest flex items-center gap-2"><Package size={14} /> 4. Insumos mínimos por plantilla</h4>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setTemplateSupplyAddTarget('BASE');
                                            setShowTemplateSupplySelector(true);
                                        }}
                                        className="text-[9px] font-black text-dalca-red uppercase hover:underline flex items-center gap-1"
                                    >
                                        <Plus size={10} /> Añadir Insumo
                                    </button>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    <span className="text-[9px] font-black uppercase px-2 py-1 border border-white/10 bg-zinc-900 text-zinc-300">
                                        Catálogo insumos cargado: {materials.length}
                                    </span>
                                    <span className="text-[9px] font-black uppercase px-2 py-1 border border-white/10 bg-zinc-900 text-zinc-300">
                                        Insumos en receta: {templateSuppliesAddedPreview.length}
                                    </span>
                                </div>

                                <div className="border border-white/10 bg-zinc-900/50 p-3 rounded-sm space-y-1">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Grafo visual de dependencias</p>
                                    {templateSuppliesDependencyGraph.length === 0 ? (
                                        <p className="text-[10px] text-zinc-500">No hay insumos en la receta. Agrega al menos uno para visualizar dependencias.</p>
                                    ) : (
                                        templateSuppliesDependencyGraph.map((edge: any) => (
                                            <p key={edge.materialId} className={`text-[10px] font-mono ${edge.isBroken ? 'text-amber-300' : 'text-zinc-300'}`}>
                                                {edge.ordenCalculo}. {edge.dependsOn ? `${edge.dependsOn} -> ${edge.node}` : edge.node}
                                                {edge.isBroken ? ' (dependencia no encontrada)' : ''}
                                            </p>
                                        ))
                                    )}
                                </div>

                                {templateSuppliesAddedPreview.length > 0 && (
                                    <div className="border border-emerald-500/20 bg-black/30 p-3 rounded-sm space-y-2">
                                        <p className="text-[12px] font-black uppercase tracking-widest text-emerald-300">Insumos agregados a la plantilla ({templateSuppliesAddedPreview.length})</p>
                                        {templateSuppliesCategorySummary.length > 0 && (
                                            <div className="flex flex-wrap gap-2">
                                                {templateSuppliesCategorySummary.map((item) => (
                                                    <span
                                                        key={item.categoria}
                                                        className="text-[9px] font-black uppercase tracking-wider px-2 py-1 border border-dalca-red/30 bg-dalca-red/10 text-dalca-red"
                                                    >
                                                        {String(item.categoria).replace(/_/g, ' ')}: {item.total}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                            <span className="text-[9px] font-black uppercase px-2 py-1 border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
                                                Sugeridos: {templateSupplySuggestedCount}
                                            </span>
                                            <span className="text-[9px] font-black uppercase px-2 py-1 border border-amber-500/30 bg-amber-500/10 text-amber-300">
                                                Manuales: {templateSupplyManualCount}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setTemplateSupplyReviewFilter('ALL')}
                                                className={`text-[9px] font-black uppercase px-2 py-1 border ${templateSupplyReviewFilter === 'ALL' ? 'border-dalca-red/60 text-dalca-red bg-dalca-red/10' : 'border-white/20 text-zinc-300'}`}
                                            >
                                                Todos
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setTemplateSupplyReviewFilter('MANUAL')}
                                                className={`text-[9px] font-black uppercase px-2 py-1 border ${templateSupplyReviewFilter === 'MANUAL' ? 'border-amber-500/60 text-amber-300 bg-amber-500/10' : 'border-white/20 text-zinc-300'}`}
                                            >
                                                Solo modificados
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setTemplateSupplyReviewFilter('SUGERIDO')}
                                                className={`text-[9px] font-black uppercase px-2 py-1 border ${templateSupplyReviewFilter === 'SUGERIDO' ? 'border-emerald-500/60 text-emerald-300 bg-emerald-500/10' : 'border-white/20 text-zinc-300'}`}
                                            >
                                                Solo sugeridos
                                            </button>
                                        </div>
                                        <div className="space-y-3">
                                            <div className="border border-emerald-500/30 bg-emerald-950/20 p-3 rounded-sm">
                                                <div className="flex items-center justify-between mb-2">
                                                    <p className="text-[11px] font-black uppercase tracking-wider text-emerald-300">Ventana 1: Insumos Base</p>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setTemplateSupplyAddTarget('BASE');
                                                            setShowTemplateSupplySelector(true);
                                                        }}
                                                        className="text-[9px] font-black text-emerald-300 uppercase hover:underline flex items-center gap-1"
                                                    >
                                                        <Plus size={10} /> Añadir base
                                                    </button>
                                                </div>
                                                {templateSupplyBaseRowsVisible.length === 0 ? (
                                                    <p className="text-[10px] text-zinc-500">No hay insumos base definidos.</p>
                                                ) : (
                                                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                                                        {templateSupplyBaseRowsVisible.map((row: any) => (
                                                            <div key={`base-${row.materialId}-${row.index}`} className="flex items-center justify-between gap-3 border border-white/10 bg-zinc-900 px-3 py-2">
                                                                <div className="min-w-0 flex-1">
                                                                    <p className="text-[13px] font-semibold text-zinc-100 truncate leading-6 flex items-center gap-2">
                                                                        <span>{row.nombre}</span>
                                                                        <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 border ${isTemplateSupplyManual(row) ? 'border-amber-500/40 text-amber-300 bg-amber-500/10' : 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10'}`}>
                                                                            {isTemplateSupplyManual(row) ? 'Manual' : 'Sugerido'}
                                                                        </span>
                                                                    </p>
                                                                    <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                                                                        <span className="text-[10px] font-black uppercase px-2 py-1 bg-zinc-800 text-zinc-300 border border-white/10">{String(row.categoria || 'SIN_CATEGORIA').replace(/_/g, ' ')}</span>
                                                                        <input
                                                                            type="number"
                                                                            min={1}
                                                                            value={Number.isFinite(Number(row.ordenCalculo)) ? Number(row.ordenCalculo) : row.index + 1}
                                                                            onChange={(event) => {
                                                                                const parsed = Number(event.target.value);
                                                                                const safeOrder = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : row.index + 1;
                                                                                const currentRows = Array.isArray(watchTemplateSupplies) ? watchTemplateSupplies : [];
                                                                                const current = currentRows[row.index] || {};
                                                                                markTemplateSupplyManual(row);
                                                                                updateTemplateSupply(row.index, {
                                                                                    ...current,
                                                                                    materialId: String(current?.materialId || row.materialId || ''),
                                                                                    formulaConsumo: String(current?.formulaConsumo || row.formulaConsumo || 'ResultadoBase'),
                                                                                    tipoDependenciaCalculo: normalizeTipoDependenciaCalculo(current?.tipoDependenciaCalculo || row.tipoDependenciaCalculo),
                                                                                    dependeDeMaterialId: String(current?.dependeDeMaterialId || ''),
                                                                                    ordenCalculo: safeOrder,
                                                                                });
                                                                            }}
                                                                            className="w-16 text-[10px] font-black uppercase px-2 py-1 bg-black border border-white/20 text-zinc-200 outline-none"
                                                                            title="Orden de cálculo"
                                                                        />
                                                                        <span className="text-[10px] font-mono text-zinc-400 truncate flex-1 min-w-[180px]" title={row.formulaConsumo}>{row.formulaConsumo}</span>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-2 shrink-0">
                                                                    {isTemplateSupplyManual(row) && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                const currentRows = Array.isArray(watchTemplateSupplies) ? watchTemplateSupplies : [];
                                                                                const current = currentRows[row.index] || {};
                                                                                const suggested = getTemplateSupplySuggestion(row);
                                                                                updateTemplateSupply(row.index, {
                                                                                    ...current,
                                                                                    materialId: String(current?.materialId || row.materialId || ''),
                                                                                    formulaConsumo: suggested.formulaConsumo,
                                                                                    tipoDependenciaCalculo: normalizeTipoDependenciaCalculo(suggested.tipoDependenciaCalculo),
                                                                                    dependeDeMaterialId: String(suggested.dependeDeMaterialId || ''),
                                                                                    ordenCalculo: Number.isFinite(Number(current?.ordenCalculo))
                                                                                        ? Math.max(1, Math.floor(Number(current.ordenCalculo)))
                                                                                        : (Number.isFinite(Number(row.ordenCalculo)) ? Number(row.ordenCalculo) : row.index + 1),
                                                                                });
                                                                                unmarkTemplateSupplyManual(row);
                                                                            }}
                                                                            className="text-[9px] font-black uppercase text-emerald-300 hover:underline"
                                                                            title="Restaurar sugerencia"
                                                                        >
                                                                            Restaurar sugerencia
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleRemoveTemplateSupplyRow(row)}
                                                                        className="text-zinc-400 hover:text-dalca-red"
                                                                        title="Eliminar de plantilla"
                                                                    >
                                                                        <X size={14} />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="border border-amber-500/30 bg-amber-950/20 p-3 rounded-sm">
                                                <div className="flex items-center justify-between mb-2">
                                                    <p className="text-[11px] font-black uppercase tracking-wider text-amber-300">Ventana 2: Dependencia de Insumos (cálculos)</p>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setTemplateSupplyAddTarget('DEPENDIENTE');
                                                            setShowTemplateSupplySelector(true);
                                                        }}
                                                        className="text-[9px] font-black text-amber-300 uppercase hover:underline flex items-center gap-1"
                                                    >
                                                        <Plus size={10} /> Añadir dependiente
                                                    </button>
                                                </div>
                                                {templateSupplyDependentRowsVisible.length === 0 ? (
                                                    <p className="text-[10px] text-zinc-500">No hay insumos dependientes definidos.</p>
                                                ) : (
                                                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                                                        {templateSupplyDependentRowsVisible.map((row: any) => (
                                                            <div key={`dep-${row.materialId}-${row.index}`} className="flex items-center justify-between gap-3 border border-white/10 bg-zinc-900 px-3 py-2">
                                                                <div className="min-w-0 flex-1">
                                                                    <p className="text-[13px] font-semibold text-zinc-100 truncate leading-6 flex items-center gap-2">
                                                                        <span>{row.nombre}</span>
                                                                        <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 border ${isTemplateSupplyManual(row) ? 'border-amber-500/40 text-amber-300 bg-amber-500/10' : 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10'}`}>
                                                                            {isTemplateSupplyManual(row) ? 'Manual' : 'Sugerido'}
                                                                        </span>
                                                                    </p>
                                                                    <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                                                                        <span className="text-[10px] font-black uppercase px-2 py-1 bg-zinc-800 text-zinc-300 border border-white/10">{String(row.categoria || 'SIN_CATEGORIA').replace(/_/g, ' ')}</span>
                                                                        <input
                                                                            type="number"
                                                                            min={1}
                                                                            value={Number.isFinite(Number(row.ordenCalculo)) ? Number(row.ordenCalculo) : row.index + 1}
                                                                            onChange={(event) => {
                                                                                const parsed = Number(event.target.value);
                                                                                const safeOrder = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : row.index + 1;
                                                                                const currentRows = Array.isArray(watchTemplateSupplies) ? watchTemplateSupplies : [];
                                                                                const current = currentRows[row.index] || {};
                                                                                markTemplateSupplyManual(row);
                                                                                updateTemplateSupply(row.index, {
                                                                                    ...current,
                                                                                    materialId: String(current?.materialId || row.materialId || ''),
                                                                                    formulaConsumo: String(current?.formulaConsumo || row.formulaConsumo || 'ResultadoBase'),
                                                                                    tipoDependenciaCalculo: normalizeTipoDependenciaCalculo(current?.tipoDependenciaCalculo || row.tipoDependenciaCalculo),
                                                                                    dependeDeMaterialId: String(current?.dependeDeMaterialId || row.dependeDeMaterialId || ''),
                                                                                    ordenCalculo: safeOrder,
                                                                                });
                                                                            }}
                                                                            className="w-16 text-[10px] font-black uppercase px-2 py-1 bg-black border border-white/20 text-zinc-200 outline-none"
                                                                            title="Orden de cálculo"
                                                                        />
                                                                        <select
                                                                            value={row.tipoDependenciaCalculo}
                                                                            onChange={(event) => {
                                                                                const currentRows = Array.isArray(watchTemplateSupplies) ? watchTemplateSupplies : [];
                                                                                const current = currentRows[row.index] || {};
                                                                                markTemplateSupplyManual(row);
                                                                                updateTemplateSupply(row.index, {
                                                                                    ...current,
                                                                                    materialId: String(current?.materialId || row.materialId || ''),
                                                                                    formulaConsumo: String(current?.formulaConsumo || row.formulaConsumo || 'ResultadoBase'),
                                                                                    tipoDependenciaCalculo: normalizeTipoDependenciaCalculo(event.target.value),
                                                                                    dependeDeMaterialId: String(current?.dependeDeMaterialId || row.dependeDeMaterialId || ''),
                                                                                    ordenCalculo: Number.isFinite(Number(current?.ordenCalculo))
                                                                                        ? Math.max(1, Math.floor(Number(current.ordenCalculo)))
                                                                                        : (Number.isFinite(Number(row.ordenCalculo)) ? Number(row.ordenCalculo) : row.index + 1),
                                                                                });
                                                                            }}
                                                                            className="text-[10px] font-black uppercase px-2 py-1 bg-black border border-dalca-red/30 text-dalca-red outline-none max-w-[240px]"
                                                                            title="Tipo de dependencia de cálculo"
                                                                        >
                                                                            {dependenciaCalculoOptions.map((option) => (
                                                                                <option key={option.value} value={option.value}>{option.label}</option>
                                                                            ))}
                                                                        </select>
                                                                        <select
                                                                            value={row.dependeDeMaterialId || ''}
                                                                            onChange={(event) => {
                                                                                const currentRows = Array.isArray(watchTemplateSupplies) ? watchTemplateSupplies : [];
                                                                                const current = currentRows[row.index] || {};
                                                                                markTemplateSupplyManual(row);
                                                                                updateTemplateSupply(row.index, {
                                                                                    ...current,
                                                                                    materialId: String(current?.materialId || row.materialId || ''),
                                                                                    formulaConsumo: String(current?.formulaConsumo || row.formulaConsumo || 'ResultadoBase'),
                                                                                    tipoDependenciaCalculo: normalizeTipoDependenciaCalculo(current?.tipoDependenciaCalculo || row.tipoDependenciaCalculo),
                                                                                    dependeDeMaterialId: String(event.target.value || ''),
                                                                                    ordenCalculo: Number.isFinite(Number(current?.ordenCalculo))
                                                                                        ? Math.max(1, Math.floor(Number(current.ordenCalculo)))
                                                                                        : (Number.isFinite(Number(row.ordenCalculo)) ? Number(row.ordenCalculo) : row.index + 1),
                                                                                });
                                                                            }}
                                                                            className="text-[10px] font-black uppercase px-2 py-1 bg-black border border-white/20 text-zinc-200 outline-none max-w-[220px]"
                                                                            title="Depende de"
                                                                        >
                                                                            <option value="">Sin dependencia</option>
                                                                            {templateSupplyBaseRows.map((candidate: any) => (
                                                                                <option key={`${row.index}-${candidate.materialId}`} value={candidate.materialId}>{candidate.nombre}</option>
                                                                            ))}
                                                                        </select>
                                                                        <span className="text-[10px] font-mono text-zinc-400 truncate flex-1 min-w-[180px]" title={row.formulaConsumo}>{row.formulaConsumo}</span>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-2 shrink-0">
                                                                    {isTemplateSupplyManual(row) && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                const currentRows = Array.isArray(watchTemplateSupplies) ? watchTemplateSupplies : [];
                                                                                const current = currentRows[row.index] || {};
                                                                                const suggested = getTemplateSupplySuggestion(row);
                                                                                updateTemplateSupply(row.index, {
                                                                                    ...current,
                                                                                    materialId: String(current?.materialId || row.materialId || ''),
                                                                                    formulaConsumo: suggested.formulaConsumo,
                                                                                    tipoDependenciaCalculo: normalizeTipoDependenciaCalculo(suggested.tipoDependenciaCalculo),
                                                                                    dependeDeMaterialId: String(suggested.dependeDeMaterialId || ''),
                                                                                    ordenCalculo: Number.isFinite(Number(current?.ordenCalculo))
                                                                                        ? Math.max(1, Math.floor(Number(current.ordenCalculo)))
                                                                                        : (Number.isFinite(Number(row.ordenCalculo)) ? Number(row.ordenCalculo) : row.index + 1),
                                                                                });
                                                                                unmarkTemplateSupplyManual(row);
                                                                            }}
                                                                            className="text-[9px] font-black uppercase text-emerald-300 hover:underline"
                                                                            title="Restaurar sugerencia"
                                                                        >
                                                                            Restaurar sugerencia
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleRemoveTemplateSupplyRow(row)}
                                                                        className="text-zinc-400 hover:text-dalca-red"
                                                                        title="Eliminar de plantilla"
                                                                    >
                                                                        <X size={14} />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {showTemplateSupplySelector && (
                                    <div className="mt-2 flex flex-col gap-2 border border-white/10 bg-zinc-900 p-3 rounded-sm">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                                            Selector para ventana: {templateSupplyAddTarget === 'BASE' ? 'Insumos Base' : 'Dependencia de Insumos'}
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <select
                                                value={templateSupplyCategoryFilter}
                                                onChange={(e) => setTemplateSupplyCategoryFilter(e.target.value)}
                                                className="w-40 bg-zinc-950 border border-white/20 p-2 text-[10px] outline-none focus:border-dalca-red text-zinc-100"
                                            >
                                                <option value="ALL">Todas las categorías</option>
                                                {Array.from(
                                                    new Set(
                                                        (materials || [])
                                                            .map((m: any) => String(m.categoria || '').trim())
                                                            .filter((c) => c && c !== 'null' && c !== 'undefined')
                                                    )
                                                )
                                                    .sort((a, b) => a.localeCompare(b))
                                                    .map((cat) => (
                                                        <option key={cat} value={cat}>
                                                            {String(cat).replace(/_/g, ' ')}
                                                        </option>
                                                    ))}
                                            </select>
                                            <select
                                                value={templateSupplyDraftId}
                                                onChange={(e) => setTemplateSupplyDraftId(e.target.value)}
                                                className="flex-1 bg-zinc-950 border border-white/20 p-2 text-xs outline-none focus:border-dalca-red text-zinc-100"
                                            >
                                                <option value="">Seleccionar insumo...</option>
                                                {materials
                                                    .filter((m: any) => {
                                                        const inCategory = templateSupplyCategoryFilter === 'ALL'
                                                            ? true
                                                            : String(m.categoria || '').trim() === templateSupplyCategoryFilter;
                                                        if (!inCategory) return false;

                                                        const matchesTarget = materialMatchesTemplateSupplyTarget(m, templateSupplyAddTarget);
                                                        if (!matchesTarget) return false;

                                                        if (templateSupplyAddTarget !== 'DEPENDIENTE') return true;

                                                        const materialFamily = normalizeUpperLabel(m?.familiaTecnica || '');
                                                        if (!templateSupplyDefaultParentFamily) return true;

                                                        return !materialFamily || materialFamily === templateSupplyDefaultParentFamily;
                                                    })
                                                    .map((m: any) => (
                                                        <option key={m.id} value={m.id}>
                                                            {`${m.categoria ? `[${String(m.categoria).replace(/_/g, ' ')}] ` : ''}${m.familiaTecnica ? `[${m.familiaTecnica}] ` : ''}${m.codigo ? `${m.codigo} · ` : ''}${m.nombre || 'Sin nombre'}`}
                                                        </option>
                                                    ))}
                                            </select>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const materialId = String(templateSupplyDraftId || '').trim();
                                                    if (!materialId) {
                                                        addLog('Selecciona un insumo para agregar a la plantilla.', 'error');
                                                        return;
                                                    }

                                                    if (templateSupplyAddTarget === 'DEPENDIENTE' && templateSupplyBaseRows.length === 0) {
                                                        addLog('Primero agrega al menos un insumo base antes de crear dependientes.', 'error');
                                                        return;
                                                    }

                                                    const currentRows = Array.isArray(watchTemplateSupplies) ? watchTemplateSupplies : [];
                                                    const alreadyExists = currentRows.some((row: any) => String(row?.materialId || '') === materialId);
                                                    if (alreadyExists) {
                                                        addLog('El insumo ya está agregado a la plantilla.', 'info');
                                                        setShowTemplateSupplySelector(false);
                                                        setTemplateSupplyDraftId('');
                                                        return;
                                                    }

                                                    appendTemplateSupply({
                                                        materialId,
                                                        formulaConsumo: 'ResultadoBase',
                                                        tipoDependenciaCalculo: templateSupplyAddTarget === 'DEPENDIENTE'
                                                            ? 'RELACION_INSUMO'
                                                            : 'POR_RESULTADO_BASE',
                                                        dependeDeMaterialId: templateSupplyAddTarget === 'DEPENDIENTE'
                                                            ? String(templateSupplyBaseRows[0]?.materialId || '')
                                                            : '',
                                                        ordenCalculo: currentRows.length + 1,
                                                    });
                                                    addLog('Insumo agregado a la plantilla.', 'success');
                                                    setShowTemplateSupplySelector(false);
                                                    setTemplateSupplyDraftId('');
                                                }}
                                                className="px-3 py-2 text-[9px] font-black uppercase bg-emerald-600 text-white hover:bg-emerald-500"
                                            >
                                                Confirmar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowTemplateSupplySelector(false);
                                                    setTemplateSupplyDraftId('');
                                                }}
                                                className="px-3 py-2 text-[9px] font-black uppercase bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                        <p className="text-[9px] text-zinc-500">Por ahora todas las fórmulas de insumo usan <span className="font-mono text-dalca-red">ResultadoBase</span> como referencia.</p>
                                        {templateSupplyAddTarget === 'DEPENDIENTE' && (
                                            <p className="text-[9px] text-emerald-300">
                                                Filtro dependiente activo: {templateSupplyDefaultParentFamily ? `familia ${templateSupplyDefaultParentFamily}` : 'sin familia base definida'} y rol/tipo permitido para relacion insumo.
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-5 pb-2 border-t border-white/10 pt-5">
                                <div className="flex justify-between items-center">
                                    <h4 className="text-[16px] font-black text-white uppercase tracking-widest flex items-center gap-2"><Hammer size={14} /> 5. Herramientas mínimas por plantilla</h4>
                                </div>

                                {templateToolsAddedPreview.length > 0 && (
                                    <div className="border border-emerald-500/20 bg-black/30 p-3 rounded-sm space-y-2">
                                        <p className="text-[12px] font-black uppercase tracking-widest text-emerald-300">Herramientas agregadas a la plantilla ({templateToolsAddedPreview.length})</p>
                                        <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                                            {templateToolsAddedPreview.map((row: any) => (
                                                <div key={`${row.equipoId}-${row.index}`} className="flex items-center justify-between gap-3 border border-white/10 bg-zinc-900 px-3 py-2">
                                                    <div className="min-w-0">
                                                        <p className="text-[12px] text-zinc-100 truncate leading-5">{row.nombre}</p>
                                                    </div>
                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEquipmentEditorFromTemplate(row.equipoId)}
                                                            className="text-sky-300 hover:text-sky-200"
                                                            title="Editar herramienta/equipo"
                                                        >
                                                            <Edit3 size={14} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => removeTemplateTool(row.index)}
                                                            className="text-zinc-400 hover:text-dalca-red"
                                                            title="Eliminar de plantilla"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="flex items-center justify-start pt-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowTemplateToolSelector(true);
                                        }}
                                        className="text-[9px] font-black text-dalca-red uppercase hover:underline flex items-center gap-1"
                                    >
                                        <Plus size={10} /> Añadir herramienta
                                    </button>
                                </div>

                                {showTemplateToolSelector && (
                                    <div className="mt-2 flex flex-col gap-2 border border-white/10 bg-zinc-900 p-3 rounded-sm">
                                        <div className="flex items-center gap-2">
                                            <select
                                                value={templateToolCategoryFilter}
                                                onChange={(e) => setTemplateToolCategoryFilter(e.target.value)}
                                                className="w-40 bg-zinc-950 border border-white/20 p-2 text-[10px] outline-none focus:border-dalca-red text-zinc-100"
                                            >
                                                <option value="ALL">Todas las categorías</option>
                                                {Array.from(
                                                    new Set(
                                                        (equipment || [])
                                                            .map((eq: any) => String(eq.categoria || '').trim())
                                                            .filter((c) => c && c !== 'null' && c !== 'undefined')
                                                    )
                                                )
                                                    .sort((a, b) => a.localeCompare(b))
                                                    .map((cat) => (
                                                        <option key={cat} value={cat}>
                                                            {String(cat).replace(/_/g, ' ')}
                                                        </option>
                                                    ))}
                                            </select>
                                            <select
                                                value={templateToolDraftId}
                                                onChange={(e) => setTemplateToolDraftId(e.target.value)}
                                                className="flex-1 bg-zinc-950 border border-white/20 p-2 text-xs outline-none focus:border-dalca-red text-zinc-100"
                                            >
                                                <option value="">Seleccionar herramienta/equipo...</option>
                                                {equipment
                                                    .filter((eq: any) =>
                                                        templateToolCategoryFilter === 'ALL'
                                                            ? true
                                                            : String(eq.categoria || '').trim() === templateToolCategoryFilter
                                                    )
                                                    .map((eq: any) => (
                                                        <option key={eq.id} value={eq.id}>
                                                            {(eq.categoria ? `[${String(eq.categoria).replace(/_/g, ' ')}] ` : '') + (eq.codigo ? `${eq.codigo} · ` : '') + (eq.nombre || 'Sin nombre')}
                                                        </option>
                                                    ))}
                                            </select>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const equipoId = String(templateToolDraftId || '').trim();
                                                    if (!equipoId) {
                                                        addLog('Selecciona una herramienta/equipo para agregar a la plantilla.', 'error');
                                                        return;
                                                    }

                                                    const currentRows = Array.isArray(watchTemplateTools) ? watchTemplateTools : [];
                                                    const alreadyExists = currentRows.some((row: any) => String(row?.equipoId || '') === equipoId);
                                                    if (alreadyExists) {
                                                        addLog('La herramienta ya está agregada a la plantilla.', 'info');
                                                        setShowTemplateToolSelector(false);
                                                        setTemplateToolDraftId('');
                                                        return;
                                                    }

                                                    appendTemplateTool({ equipoId, formulaConsumo: 'ResultadoBase' });
                                                    addLog('Herramienta agregada a la plantilla.', 'success');
                                                    setShowTemplateToolSelector(false);
                                                    setTemplateToolDraftId('');
                                                }}
                                                className="px-3 py-2 text-[9px] font-black uppercase bg-emerald-600 text-white hover:bg-emerald-500"
                                            >
                                                Confirmar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowTemplateToolSelector(false);
                                                    setTemplateToolDraftId('');
                                                }}
                                                className="px-3 py-2 text-[9px] font-black uppercase bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                        <p className="text-[9px] text-zinc-500">Por ahora todas las fórmulas de herramienta usan <span className="font-mono text-dalca-red">ResultadoBase</span> como referencia.</p>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-5 pb-2 border-t border-white/10 pt-5">
                                <div className="flex justify-between items-center">
                                    <h4 className="text-[16px] font-black text-white uppercase tracking-widest flex items-center gap-2"><Users size={14} /> 6. Personal requerido por plantilla</h4>
                                    <button
                                        type="button"
                                        onClick={() => setShowTemplatePersonalSelector(true)}
                                        className="text-[9px] font-black text-dalca-red uppercase hover:underline flex items-center gap-1"
                                    >
                                        <Plus size={10} /> Añadir requerimiento
                                    </button>
                                </div>

                                {templatePersonalFields.length === 0 && (
                                    <p className="text-[10px] text-zinc-500">No hay personal requerido configurado.</p>
                                )}

                                {templatePersonalFields.length > 0 && (
                                    <div className="border border-emerald-500/20 bg-black/30 p-3 rounded-sm space-y-2">
                                        <p className="text-[12px] font-black uppercase tracking-widest text-emerald-300">Personal requerido en la plantilla ({templatePersonalFields.length})</p>
                                        <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                                            {templatePersonalFields.map((row: any, index: number) => {
                                                const selectedEquipo = String(watchTemplatePersonal?.[index]?.equipo || row?.equipo || 'OPERATIVO').toUpperCase();
                                                const selectedNivel = String(watchTemplatePersonal?.[index]?.nivel || row?.nivel || 'JOURNEYMAN').toUpperCase();

                                                return (
                                                    <div key={row.id} className="flex items-center justify-between gap-3 border border-white/10 bg-zinc-900 px-3 py-2">
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-[12px] text-zinc-100 truncate leading-5">
                                                                Requerido: {selectedEquipo} / {selectedNivel}
                                                            </p>
                                                            <div className="mt-1 flex items-center gap-2">
                                                                <select
                                                                    {...registerActivity(`personalRequerido.${index}.equipo` as const)}
                                                                    className="flex-1 bg-zinc-950 border border-white/20 p-2 text-xs outline-none focus:border-dalca-red text-zinc-100"
                                                                    required
                                                                >
                                                                    {equiposTrabajo.map((equipoValue) => (
                                                                        <option key={equipoValue} value={equipoValue}>{equipoValue}</option>
                                                                    ))}
                                                                </select>
                                                                <select
                                                                    {...registerActivity(`personalRequerido.${index}.nivel` as const)}
                                                                    className="flex-1 bg-zinc-950 border border-white/20 p-2 text-xs outline-none focus:border-dalca-red text-zinc-100"
                                                                    required
                                                                >
                                                                    {nivelesTecnicos.map((nivelValue) => (
                                                                        <option key={nivelValue} value={nivelValue}>{nivelValue}</option>
                                                                    ))}
                                                                </select>
                                                                <input
                                                                    type="number"
                                                                    min={1}
                                                                    step="1"
                                                                    {...registerActivity(`personalRequerido.${index}.cantidad` as const)}
                                                                    className="w-20 bg-zinc-950 border border-white/20 p-2 text-xs outline-none focus:border-dalca-red text-zinc-100"
                                                                    placeholder="Cant."
                                                                    required
                                                                />
                                                            </div>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => removeTemplatePersonal(index)}
                                                            className="text-zinc-400 hover:text-dalca-red"
                                                            title="Eliminar de plantilla"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {showTemplatePersonalSelector && (
                                    <div className="mt-2 flex flex-col gap-2 border border-white/10 bg-zinc-900 p-3 rounded-sm">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <div className="flex items-center gap-2">
                                                <label className="text-[10px] text-zinc-400 uppercase font-black">Equipo</label>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const raw = prompt('Nuevo equipo de trabajo:');
                                                        const value = String(raw || '').trim().toUpperCase();
                                                        if (!value) return;
                                                        if (equiposTrabajo.includes(value)) return;
                                                        setEquiposTrabajo((prev) => [...prev, value]);
                                                    }}
                                                    className="text-dalca-red hover:text-red-300"
                                                    title="Crear equipo"
                                                >
                                                    <Plus size={12} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const current = String((watchTemplatePersonal?.[0]?.equipo || equiposTrabajo[0] || '')).toUpperCase();
                                                        if (!current) return;
                                                        const raw = prompt('Renombrar equipo:', current);
                                                        const next = String(raw || '').trim().toUpperCase();
                                                        if (!next || next === current) return;
                                                        setEquiposTrabajo((prev) => prev.map((item) => (item === current ? next : item)));
                                                        const rows = Array.isArray(watchTemplatePersonal) ? watchTemplatePersonal : [];
                                                        setActivityValue('personalRequerido', rows.map((row: any) => ({
                                                            ...row,
                                                            equipo: String(row?.equipo || '').toUpperCase() === current ? next : row.equipo,
                                                        })) as any);
                                                    }}
                                                    className="text-zinc-300 hover:text-white"
                                                    title="Renombrar equipo"
                                                >
                                                    <Edit3 size={11} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const current = String((watchTemplatePersonal?.[0]?.equipo || equiposTrabajo[0] || '')).toUpperCase();
                                                        if (!current) return;
                                                        if (!confirm(`¿Eliminar equipo \"${current}\"?`)) return;
                                                        setEquiposTrabajo((prev) => prev.filter((item) => item !== current));
                                                        const rows = Array.isArray(watchTemplatePersonal) ? watchTemplatePersonal : [];
                                                        setActivityValue('personalRequerido', rows.filter((row: any) => String(row?.equipo || '').toUpperCase() !== current) as any);
                                                    }}
                                                    className="text-red-400 hover:text-red-300"
                                                    title="Eliminar equipo"
                                                >
                                                    <Trash2 size={11} />
                                                </button>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <label className="text-[10px] text-zinc-400 uppercase font-black">Nivel</label>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const raw = prompt('Nuevo nivel técnico:');
                                                        const value = String(raw || '').trim().toUpperCase();
                                                        if (!value) return;
                                                        if (nivelesTecnicos.includes(value)) return;
                                                        setNivelesTecnicos((prev) => [...prev, value]);
                                                    }}
                                                    className="text-dalca-red hover:text-red-300"
                                                    title="Crear nivel"
                                                >
                                                    <Plus size={12} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const current = String((watchTemplatePersonal?.[0]?.nivel || nivelesTecnicos[0] || '')).toUpperCase();
                                                        if (!current) return;
                                                        const raw = prompt('Renombrar nivel técnico:', current);
                                                        const next = String(raw || '').trim().toUpperCase();
                                                        if (!next || next === current) return;
                                                        setNivelesTecnicos((prev) => prev.map((item) => (item === current ? next : item)));
                                                        const rows = Array.isArray(watchTemplatePersonal) ? watchTemplatePersonal : [];
                                                        setActivityValue('personalRequerido', rows.map((row: any) => ({
                                                            ...row,
                                                            nivel: String(row?.nivel || '').toUpperCase() === current ? next : row.nivel,
                                                        })) as any);
                                                    }}
                                                    className="text-zinc-300 hover:text-white"
                                                    title="Renombrar nivel"
                                                >
                                                    <Edit3 size={11} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const current = String((watchTemplatePersonal?.[0]?.nivel || nivelesTecnicos[0] || '')).toUpperCase();
                                                        if (!current) return;
                                                        if (!confirm(`¿Eliminar nivel técnico \"${current}\"?`)) return;
                                                        setNivelesTecnicos((prev) => prev.filter((item) => item !== current));
                                                        const rows = Array.isArray(watchTemplatePersonal) ? watchTemplatePersonal : [];
                                                        setActivityValue('personalRequerido', rows.filter((row: any) => String(row?.nivel || '').toUpperCase() !== current) as any);
                                                    }}
                                                    className="text-red-400 hover:text-red-300"
                                                    title="Eliminar nivel"
                                                >
                                                    <Trash2 size={11} />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <select
                                                value={templatePersonalDraftId}
                                                onChange={(e) => setTemplatePersonalDraftId(e.target.value)}
                                                className="flex-1 bg-zinc-950 border border-white/20 p-2 text-xs outline-none focus:border-dalca-red text-zinc-100"
                                            >
                                                <option value="">Seleccionar equipo / nivel...</option>
                                                {equiposTrabajo.flatMap((eq) =>
                                                    nivelesTecnicos.map((nv) => ({
                                                        key: `${eq}||${nv}`,
                                                        value: `${eq}||${nv}`,
                                                        label: `${eq} / ${nv}`,
                                                    }))
                                                ).map((entry) => (
                                                    <option key={entry.key} value={entry.value}>{entry.label}</option>
                                                ))}
                                            </select>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const raw = String(templatePersonalDraftId || '').trim();
                                                    if (!raw || !raw.includes('||')) {
                                                        addLog('Selecciona equipo y nivel para agregar requerimiento.', 'error');
                                                        return;
                                                    }

                                                    const [equipo, nivel] = raw.split('||').map((value) => String(value || '').trim().toUpperCase());
                                                    if (!equipo || !nivel) {
                                                        addLog('Equipo o nivel inválido.', 'error');
                                                        return;
                                                    }

                                                    const currentRows = Array.isArray(watchTemplatePersonal) ? watchTemplatePersonal : [];
                                                    const alreadyExists = currentRows.some((item: any) =>
                                                        String(item?.equipo || '').toUpperCase() === equipo &&
                                                        String(item?.nivel || '').toUpperCase() === nivel
                                                    );
                                                    if (alreadyExists) {
                                                        addLog('Ese equipo/nivel ya está agregado a la plantilla.', 'info');
                                                        setShowTemplatePersonalSelector(false);
                                                        setTemplatePersonalDraftId('');
                                                        return;
                                                    }

                                                    appendTemplatePersonal({ equipo, nivel, cantidad: '1' });
                                                    addLog('Requerimiento de personal agregado a la plantilla.', 'success');
                                                    setShowTemplatePersonalSelector(false);
                                                    setTemplatePersonalDraftId('');
                                                }}
                                                className="px-3 py-2 text-[9px] font-black uppercase bg-emerald-600 text-white hover:bg-emerald-500"
                                            >
                                                Confirmar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowTemplatePersonalSelector(false);
                                                    setTemplatePersonalDraftId('');
                                                }}
                                                className="px-3 py-2 text-[9px] font-black uppercase bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            </fieldset>

                            {templateModalMode !== 'view' && (
                                <button type="submit" className="btn-dalca w-full bg-dalca-red py-5 mt-8 font-black uppercase tracking-widest text-sm">
                                    {templateModalMode === 'edit' ? 'Validar y Actualizar Sistema' : 'Validar y Guardar Sistema'}
                                </button>
                            )}
                        </form>
                    </Modal>
                )
            }

            {
                showSuministroModal && (
                    <Modal title="Vincular Oferta Comercial" onClose={() => setShowSuministroModal(null)}>
                        <form onSubmit={handleAddSuministro} className="space-y-6">
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block">Seleccionar Distribuidor</label>
                                    <button
                                        type="button"
                                        onClick={() => setShowDistributorModal(true)}
                                        className="text-dalca-red text-[9px] font-black uppercase hover:underline"
                                    >
                                        + Crear Distribuidor
                                    </button>
                                </div>
                                <select
                                    className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none appearance-none"
                                    value={newSuministro.distribuidorId}
                                    onChange={e => setNewSuministro({ ...newSuministro, distribuidorId: e.target.value })}
                                    required
                                >
                                    <option value="">Seleccionar de lista...</option>
                                    {distribuidores.map(d => (
                                        <option key={d.id} value={d.id}>{d.nombre} ({d.origen})</option>
                                    ))}
                                </select>
                            </div>
                            <Input label="Precio Unitario (USD)" type="number" value={newSuministro.precioUnitario} onChange={v => setNewSuministro({ ...newSuministro, precioUnitario: v })} />
                            <button type="submit" className="btn-dalca w-full bg-dalca-red py-4">Sincronizar Precio</button>
                        </form>
                    </Modal>
                )
            }

            {/* Bitácora de Actividad - Siempre visible y fija en el extremo derecho */}
            <aside className={`${showEventLog ? 'w-80' : 'w-0'} border-l border-white/5 bg-black flex flex-col shrink-0 overflow-hidden transition-all duration-300`}>
                {showEventLog && (
                    <>
                        <div className="p-6 border-b border-white/5 flex items-center justify-between bg-dalca-gray-dark/50">
                            <div className="flex items-center gap-2">
                                <Terminal size={14} className="text-dalca-red" />
                                <h3 className="text-[10px] font-black uppercase tracking-[0.2em] font-heading">Bitácora de Actividad</h3>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setShowEventLog(false)}
                                    className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded transition-all"
                                    title="Ocultar bitácora"
                                >
                                    <Terminal size={18} />
                                </button>
                                <History size={14} className="text-zinc-600" />
                            </div>
                        </div>
                        <div className="flex-1 overflow-y-auto p-6 font-mono text-[10px] space-y-4">
                            {logs.map(log => (
                                <div key={log.id} className="animate-in slide-in-from-right-2 duration-300">
                                    <div className="flex items-start gap-3">
                                        <span className="text-zinc-600 font-bold shrink-0">[{log.time}]</span>
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2 leading-tight">
                                                {log.type === 'success' && <CheckCircle2 size={10} className="text-emerald-500 shrink-0" />}
                                                {log.type === 'error' && <AlertCircle size={10} className="text-dalca-red shrink-0" />}
                                                {log.type === 'warning' && <AlertCircle size={10} className="text-amber-400 shrink-0" />}
                                                <p className={`${log.type === 'success' ? 'text-emerald-400 font-bold' :
                                                    log.type === 'error' ? 'text-dalca-red font-bold' :
                                                        log.type === 'warning' ? 'text-amber-300 font-bold' :
                                                        'text-zinc-300'
                                                    }`}>
                                                    {log.msg}
                                                </p>
                                            </div>
                                            <div className="mt-1 h-[1px] w-full bg-white/5"></div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                            <div ref={logEndRef} />
                        </div>
                        <div className="p-6 bg-dalca-red/5 border-t border-dalca-red/10">
                            <p className="text-[8px] font-black uppercase text-dalca-red tracking-widest text-center animate-pulse">Nodo VEN-01 • Activo</p>
                        </div>
                    </>
                )}
            </aside>

        </div>
    );

}

// UI Elements
function Modal({
    title,
    children,
    onClose,
    size = 'md',
    contentClassName = '',
    layout = 'center',
    showBackdrop = true,
}: {
    title: string,
    children: any,
    onClose: () => void,
    size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl',
    contentClassName?: string,
    layout?: 'center' | 'right-panel',
    showBackdrop?: boolean,
}) {
    const sizeClassMap: Record<'sm' | 'md' | 'lg' | 'xl' | '2xl', string> = {
        sm: 'max-w-md',
        md: 'max-w-lg',
        lg: 'max-w-2xl',
        xl: 'max-w-4xl',
        '2xl': 'max-w-6xl'
    };

    const centerBoundsClass = 'fixed top-20 bottom-0 left-0 right-0 lg:left-72 lg:right-80 z-50';

    const wrapperClass = layout === 'right-panel'
        ? `${centerBoundsClass} flex items-stretch justify-end p-0 ${showBackdrop ? 'bg-black/70 backdrop-blur-[1px]' : 'bg-transparent pointer-events-none'}`
        : `${centerBoundsClass} flex items-start justify-center p-2 sm:p-4 lg:p-6 overflow-y-auto ${showBackdrop ? 'bg-black/95 backdrop-blur-sm' : 'bg-transparent pointer-events-none'}`;

    const bodyClass = layout === 'right-panel'
        ? `dalca-card h-full w-full max-w-3xl p-4 sm:p-6 lg:p-8 border-l border-dalca-red relative animate-in slide-in-from-right-8 duration-200 bg-dalca-black overflow-x-hidden overflow-y-auto pointer-events-auto ${contentClassName}`
        : `dalca-card w-full ${sizeClassMap[size]} p-4 sm:p-6 lg:p-12 border-dalca-red relative animate-in zoom-in-95 duration-200 bg-dalca-black my-auto overflow-x-hidden pointer-events-auto ${contentClassName}`;

    return (
        <div className={wrapperClass}>
            <div className={bodyClass}>
                <button onClick={onClose} className="absolute top-3 right-3 sm:top-5 sm:right-5 lg:top-8 lg:right-8 text-zinc-500 hover:text-white"><X size={24} className="sm:hidden" /><X size={32} className="hidden sm:block" /></button>
                <h2 className="text-lg sm:text-xl lg:text-2xl font-black font-heading italic mb-6 sm:mb-8 lg:mb-10 leading-none pr-10">{title}</h2>
                {children}
            </div>
        </div>
    );
}

function Input({ label, value, onChange, placeholder = '', type = 'text', required = true }: { label: string, value: any, onChange: (v: string) => void, placeholder?: string, type?: string, required?: boolean }) {
    return (
        <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 block mb-2">
                {label} {!required && <span className="text-zinc-600 font-bold normal-case tracking-normal">(opcional)</span>}
            </label>
            <input
                type={type}
                required={required}
                className="w-full bg-dalca-gray-dark border border-white/10 p-4 text-sm font-bold focus:border-dalca-red outline-none transition-all placeholder:text-zinc-800"
                value={value}
                onChange={e => onChange(e.target.value)}
                placeholder={placeholder}
            />
        </div>
    );
}

function CollapsibleBlock({
    title,
    isOpen,
    onToggle,
    children,
}: {
    title: string,
    isOpen: boolean,
    onToggle: () => void,
    children: any,
}) {
    return (
        <div className="border border-white/10 bg-black/20">
            <button
                type="button"
                onClick={onToggle}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-white/5 transition-all"
            >
                <span className="text-[11px] font-black uppercase tracking-widest text-dalca-red">{title}</span>
                <ChevronDown size={16} className={`text-dalca-red transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && <div className="p-4 border-t border-white/10">{children}</div>}
        </div>
    );
}

function StatCard({ icon, label, value, delta }: { icon: any, label: string, value: string, delta: string }) {
    return (
        <div className="dalca-card p-8 group relative overflow-hidden bg-dalca-gray-dark/50">
            <div className="w-10 h-10 bg-dalca-gray-medium flex items-center justify-center mb-6 group-hover:bg-dalca-red transition-all duration-500">
                {icon && React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<any>, { size: 18 }) : null}
            </div>
            <p className="text-zinc-500 text-[12px] uppercase font-black tracking-widest mb-1">{label}</p>
            <div className="flex items-baseline gap-2">
                <h4 className="text-3xl font-black font-heading italic leading-none">{value}</h4>
                <span className="text-[12px] text-dalca-red font-black tracking-tighter uppercase">{delta}</span>
            </div>
        </div>
    );
}

function ProjectCard({ project, onClick }: { project: any, onClick: () => void }) {
    return (
        <div onClick={onClick} className="group dalca-card p-10 cursor-pointer hover:border-dalca-red transition-all bg-dalca-gray-dark/40 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-1 bg-zinc-800 h-full group-hover:bg-dalca-red transition-colors"></div>
            <div className="flex justify-between items-start mb-8">
                <div>
                    <h4 className="text-2xl font-black font-heading italic leading-none">{project.nombre}</h4>
                    <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-3 italic">{project.cliente}</p>
                </div>
                <ArrowRight className="text-zinc-800 group-hover:text-dalca-red transition-all group-hover:translate-x-2" />
            </div>
            <div className="flex items-center gap-4">
                <div className="flex-1 h-1 bg-zinc-900">
                    <div className="h-full bg-dalca-red" style={{ width: '40%' }}></div>
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">{project.espacios?.length || 0} UNI. OBRA</span>
            </div>
        </div>
    );
}

function NavItem({ icon, label, active, onClick }: { icon: any, label: string, active?: boolean, onClick: () => void }) {
    return (
        <button
            onClick={(e) => {
                console.log('NavItem clicked:', label);
                e.preventDefault();
                e.stopPropagation();
                onClick();
            }}
            className={`w-full min-h-12 h-auto flex items-center justify-start gap-3 px-3 py-3 transition-all group relative text-left ${active
                ? 'bg-dalca-red text-white'
                : 'text-zinc-500 hover:bg-zinc-900/50'
                }`}
        >
            <span className={`shrink-0 ${active ? 'text-white' : 'text-zinc-500 group-hover:text-dalca-red'} transition-colors`}>{icon}</span>
            <span className={`block leading-tight text-[11px] font-black uppercase tracking-widest transition-colors ${active ? 'text-white' : 'text-zinc-300 group-hover:text-dalca-red'}`}>{label}</span>
            {active && <div className="absolute right-0 top-0 h-full w-2 bg-white"></div>}
        </button>
    );
}

function SlashOption({ label, shortcut, icon, onClick }: { label: string, shortcut: string, icon: any, onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            className="w-full flex items-center justify-between p-4 hover:bg-dalca-red/10 transition-all group border border-transparent hover:border-dalca-red/20"
        >
            <div className="flex items-center gap-4">
                <div className="text-zinc-500 group-hover:text-dalca-red transition-colors">{icon}</div>
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-300 group-hover:text-white">{label}</span>
            </div>
            <div className="bg-zinc-800 text-zinc-500 px-2 py-1 text-[8px] font-black group-hover:bg-dalca-red group-hover:text-white transition-all uppercase">
                {shortcut}
            </div>
        </button>
    );
}

function HelpTooltip({ text }: { text: string }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="relative inline-block ml-2 align-middle">
            <button
                type="button"
                onMouseEnter={() => setOpen(true)}
                onMouseLeave={() => setOpen(false)}
                onClick={() => setOpen(!open)}
                className="w-4 h-4 rounded-full bg-zinc-700/50 hover:bg-dalca-red text-white flex items-center justify-center text-[10px] font-black transition-all"
                title="Ayuda"
            >
                ?
            </button>
            {open && (
                <div className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-zinc-900 border border-white/20 text-white text-[10px] font-bold rounded shadow-xl text-center pointer-events-none">
                    {text}
                    {/* Flecha del tooltip */}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-zinc-900"></div>
                </div>
            )}
        </div>
    );
}

export default App;
