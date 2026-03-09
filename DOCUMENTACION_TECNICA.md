# 📋 DOCUMENTACIÓN TÉCNICA DALCA-METRIX (ACTUALIZADA POR AUDITORÍA)
**Fecha de auditoría:** 3 de Marzo, 2026  
**Versión documento:** 4.1  
**Estado del sistema:** Operativo en desarrollo (Frontend + API + Motores APU/CPM + Revisión/Cierre)

---

## 0) Addendum de Cambios Recientes (03-03-2026)

### 0.1 UX de Asignación (UO → Actividad)
- Insumos precargados en formato compacto de 2 líneas.
- `Rend: <valor>(<tipo>)` junto al nombre del insumo.
- Cantidad de compra redondeada hacia arriba (`Math.ceil`) para evitar fracciones no comprables.
- `Costo unitario $` editable con total por insumo recalculado en vivo.
- Exclusión por fila de insumo precargado con toggle **Eliminar/Restaurar**.
- Fila excluida atenuada visualmente y fuera del total referencial.

### 0.2 Comportamiento de precargas
- Solo se precarga lo que venga definido en plantilla.
- Si la plantilla no define base para herramientas/personal, la asignación queda vacía para carga manual.

### 0.3 Menú y navegación
- Etiqueta NAV actualizada a **Herramientas/Equipos**.
- Corregido `NavItem` para mostrar cambio de tono del título al hover.
- Corregido render faltante de la pestaña `equipment`.

### 0.4 CRUD de Herramientas/Equipos
- UI del módulo habilitada con formulario de alta/edición y acciones por tarjeta.
- API ampliada:
  - `POST /api/equipment`
  - `PUT /api/equipment/:id`
  - `DELETE /api/equipment/:id`
- Estado: **módulo de Herramientas/Equipos iniciado** y operativo en primera versión.

### 0.5 Estructura de datos de Equipo (extendida)
- Campos soportados:
  - `codigo` (ej: `EQ-MEZ-01`)
  - `nombre`
  - `categoria`
  - `tarifaDiaria`
  - `tipoPertenencia` (`PROPIO` / `ALQUILADO`)
  - `descripcion`
- Compatibilidad con motores vigentes preservada mediante `costoDia` (map de `tarifaDiaria` → `costoDia`).
- SQL incremental agregado: `prisma/sql/2026-03-03_equipo_campos_extendidos.sql`.

> Nota operativa: para persistir campos nuevos en DB existente se debe ejecutar ese SQL incremental en PostgreSQL.

### 0.6 Pendientes del módulo de Herramientas
- Clasificación funcional: `HERRAMIENTA_MENOR` vs `EQUIPO_MAYOR`.
- Costeo de herramientas menores por porcentaje de mano de obra (parámetro configurable).
- Costeo de equipos mayores por fórmula de tarifa/rendimiento × cantidad.
- Configuración por plantilla maestra de base de herramientas y personal mínimo.
- Reglas anti-duplicidad para evitar doble carga de herramientas entre precarga y edición manual.

### 0.7 Operacion basica de regresion Semana 1 (D7)
- Objetivo: validar en una corrida unica que D1-D6 permanecen operativos antes de demo/piloto.
- Comando de ejecucion:
  - `npm run regression:week1`
- Script:
  - `scripts/regression-week1.mjs`
- Requisitos:
  - API activa en `http://127.0.0.1:3002`.
  - Al menos una tarea existente (o definir `TASK_ID` por variable de entorno).
- Resultado esperado:
  - salida con `D1 OK ... D6 OK` y mensaje final `D7 STARTED: automated regression suite is operational`.

---

## 1) Resumen Ejecutivo

Esta documentación fue reconstruida **desde el código fuente actual** (`src`, `prisma`, `package.json`, SQL incrementales), sustituyendo información histórica desactualizada.

### Estado real hoy
- Frontend React + Vite funcional.
- API Express sobre `127.0.0.1:3002` funcional.
- DB principal PostgreSQL (Prisma + `@prisma/adapter-pg`).
- Motor de costos APU jerárquico activo.
- Motor CPM activo por unidad de obra.
- Flujo de revisiones/cierre con snapshots implementado en backend.
- Versionado de plantillas disponible por endpoints y SQL incremental.

---

## 2) Arquitectura Actual

## 2.1 Stack
- **Frontend:** React 19 + TypeScript + Vite + Tailwind + react-hook-form.
- **Backend:** Express 5 + TypeScript (`tsx --watch`) + Prisma 7.
- **DB:** PostgreSQL (nube), con SQL incrementales manuales para funcionalidades avanzadas.
- **Motores:**
  - `apu-cost-engine.ts` (costeo por UO/proyecto)
  - `cpm-logic.ts` (ruta crítica)
  - `revision-engine.ts` (cierre/adendas/snapshots)

## 2.2 Runtime / Puertos
- **API:** `http://127.0.0.1:3002/api`
- **Frontend Vite:** puerto **3000** (según `vite.config.ts`)

> Nota: existe un script `.bat` que menciona `localhost:5173`, pero el puerto de Vite en código está configurado en `3000`.

---

## 3) Estructura de Módulos

## 3.1 Frontend
- `src/App.tsx`
  - Dashboard y módulos de gestión.
  - CRUD de proyecto, UO, actividades, materiales, distribuidores, personal.
  - Formulario paramétrico de plantilla maestra (variables + fórmula + receta de insumos).
  - Asignación de actividad a UO con validación de variables y envío de recursos/personal.

## 3.2 Backend
- `src/server.ts`
  - API completa de catálogo, proyecto, APU, revisiones y plantillas.
  - Validaciones de negocio para tareas, variables y presupuesto cerrado.
  - Integración con motores de cálculo.

## 3.3 Motores
- `src/engine/apu-cost-engine.ts`
  - Costeo jerárquico: Proyecto → UO → Actividad → Recursos.
  - Evalúa `formulaVolumenBase` y `formulaConsumo` por recurso.
- `src/engine/cpm-logic.ts`
  - Forward/Backward pass, holgura y ruta crítica.
- `src/engine/revision-engine.ts`
  - Cierre de revisión con snapshots inmutables y estado de proyecto.

---

## 4) Modelo de Datos (Prisma + SQL incremental)

## 4.1 Núcleo APU
- `ActividadTemplate` = plantilla maestra.
- `TemplateInsumo` (`templates_insumos`) = receta dinámica de materiales por plantilla.
- `Tarea` = actividad ejecutable en una UO (`Espacio`) que referencia `templateId`.
- `valoresDinamicos` (JSON en `Tarea`) = parámetros concretos de ejecución.

## 4.2 Catálogo
- `Material` (incluye `tipoRendimiento`, `rendimientoTeorico`, `desperdicioSugerido`)
- `Distribuidor`, `Suministro` (precios por material/distribuidor)
- `Personal`, `Especialidad`, `Equipo`, `Consumible`

## 4.3 Extensiones avanzadas por SQL incremental (03-03-2026)
- Versionado:
  - `ActividadTemplateVersion`
  - `TemplateVersionInsumo`
- Revisiones/snapshots:
  - `ProyectoRevision`
  - `RevisionUOSnapshot`
  - `RevisionActividadSnapshot`
  - `RevisionInsumoSnapshot`
  - `RevisionTotalSnapshot`
- Bloqueo de cambios en revisión cerrada (trigger)

---

## 5) API Actual (inventario completo)

## 5.1 Proyectos y análisis
- `GET /api/projects`
- `POST /api/projects`
- `DELETE /api/projects/:id`
- `GET /api/projects/:id/analysis`
- `GET /api/projects/:id/apu-costs`

## 5.2 Unidades de obra / actividades
- `POST /api/projects/:id/spaces`
- `PUT /api/spaces/:id`
- `DELETE /api/spaces/:id`
- `GET /api/spaces/:id/apu-costs`
- `POST /api/spaces/:id/tasks`
- `PUT /api/tasks/:id`
- `POST /api/tasks/dependencies`

## 5.3 Plantillas maestras APU
- `GET /api/templates`
- `POST /api/templates`
- `PUT /api/templates/:id`
- `DELETE /api/templates/:id`
- `GET /api/templates/:id/versions`
- `POST /api/templates/:id/versions`
- `POST /api/templates/:id/materials`

## 5.4 Catálogo
- `GET /api/materials`
- `POST /api/materials`
- `PUT /api/materials/:id`
- `DELETE /api/materials/:id`
- `GET /api/equipment`
- `POST /api/equipment`
- `PUT /api/equipment/:id`
- `DELETE /api/equipment/:id`
- `GET /api/personal`
- `POST /api/personal`
- `GET /api/especialidades`
- `POST /api/especialidades`
- `GET /api/distribuidores`
- `POST /api/distribuidores`
- `PUT /api/distribuidores/:id`
- `DELETE /api/distribuidores/:id`
- `POST /api/suministros`

## 5.5 Revisiones y cierre
- `GET /api/projects/:id/revisions`
- `POST /api/projects/:id/revisions/addendum`
- `POST /api/projects/:id/revisions/close`

---

## 6) Flujo técnico: Plantilla maestra → Insumos → Actividad

## 6.1 Creación de plantilla maestra
1. Frontend captura:
   - `nombre`, `categoria`, `arquetipo`, `rendimientoM2Dia`
   - `variablesJSON`
   - `formulaVolumenBase`
   - `insumosDinamicos[]` con `materialId` + `formulaConsumo`
2. Backend:
   - genera `codigo` automático
   - crea `ActividadTemplate`
   - crea `TemplateInsumo` hijos
   - intenta registrar versión en `ActividadTemplateVersion`

## 6.2 Asignación de actividad a UO
1. Usuario elige `templateId` en UO (`Espacio`).
2. Front valida variables requeridas según `variablesJSON`.
3. Backend vuelve a validar variables requeridas.
4. Crea `Tarea` con `valoresDinamicos`.
5. Sincroniza recursos/personal (`syncTaskAssignments`).
6. Calcula costos de UO y proyecto.

## 6.3 Costeo
- Se construye `scope` geométrico (`Area`, `Perimetro`, `Largo`, `Ancho`, `Volumen`).
- `formulaVolumenBase` produce `ResultadoBase`.
- Cada `formulaConsumo` produce cantidades/costos por insumo.

## 6.4 Relación Detallada: Proyecto → UO → Planilla Maestra → Recursos

### 6.4.1 Nivel Proyecto (Contrato / Presupuesto)
- Entidad: `Proyecto`.
- Función: encapsula cliente, alcance, margen de utilidad, estado de presupuesto y ciclo de revisión.
- Gobernanza:
  - `estadoPresupuesto = BORRADOR | CERRADO`
  - Si está `CERRADO`, no permite crear/editar actividades sin abrir adenda.

### 6.4.2 Nivel Unidad de Obra (Desglose físico)
- Entidad: `Espacio`.
- Función: representa una unidad medible del proyecto (ej. terraza, muro, pasillo técnico).
- Variables geométricas base usadas en cálculo:
  - `area`, `perimetro`, `largo`, `ancho`, `alto`.
- Resultado: cada UO agrupa sus actividades y acumula `totalUO`.

### 6.4.3 Nivel Planilla Maestra (Receta de ingeniería reusable)
- Entidad: `ActividadTemplate`.
- Función: define la lógica maestra de una actividad estándar.
- Componentes:
  - `arquetipo` (tipo geométrico base)
  - `variablesJSON` (variables requeridas de entrada)
  - `formulaVolumenBase` (ecuación para obtener `ResultadoBase`)
  - relación a `TemplateInsumo` (receta de insumos)

### 6.4.4 Nivel Insumos (Materiales)
- Entidad principal: `TemplateInsumo`.
- Relación: `ActividadTemplate 1:N TemplateInsumo`.
- Cada fila define:
  - `materialId`
  - `formulaConsumo` (usa `ResultadoBase` y variables)
- En ejecución:
  - Se calcula cantidad teórica.
  - Se aplica desperdicio.
  - Se valoriza con precio de suministro/material.

### 6.4.5 Nivel Actividad Ejecutada en Obra
- Entidad: `Tarea` (instancia concreta de una planilla en una UO).
- Relación:
  - `Espacio 1:N Tarea`
  - `ActividadTemplate 1:N Tarea` (opcional para tareas ad-hoc)
- Persistencia clave:
  - `templateId`
  - `valoresDinamicos` (JSON de parámetros reales)
  - `templateVersionId` (si está disponible en esquema SQL incremental)

### 6.4.6 Mano de Obra
- Vía cuadrilla: `CuadrillaTarea` (costo diario por grupo operativo).
- Vía personal nominal: `AsignacionPersonal` (personal específico por tarea, costo congelado).
- Cálculo:
  - `subtotal = duracionDias * costoDia` para cada asignación de mano de obra.

### 6.4.7 Herramientas / Equipos
- Entidad: `AsignacionRecurso` con `equipoId`.
- Cálculo:
  - `subtotal = cantidadReal * costoUnitario`.
- Puede coexistir con insumos de plantilla y recursos manuales.

### 6.4.8 Relación operativa completa (cadena)
1. Se crea `Proyecto`.
2. Se crean `Espacios` (UO) con geometría.
3. Se selecciona una `ActividadTemplate` (Planilla Maestra).
4. Se instancia una `Tarea` en la UO con `valoresDinamicos`.
5. Se sincronizan recursos:
   - Insumos de receta (`TemplateInsumo`) evaluados por fórmula.
   - Recursos manuales (`AsignacionRecurso`).
   - Mano de obra (`CuadrillaTarea`/`AsignacionPersonal`).
6. Motor APU consolida por actividad, luego por UO y finalmente por proyecto.

### 6.4.9 Importante (consistencia de negocio)
- Si un mismo material se registra por receta dinámica y además manualmente, puede existir doble conteo en costo final.
- El versionado de planilla está disponible; el snapshot de insumos por versión debe reforzarse para trazabilidad histórica completa.

## 6.5 Diagrama Relacional y Flujo Operativo (Mermaid)

```mermaid
flowchart TD
  P[Proyecto]
  UO[Unidad de Obra / Espacio]
  T[Tarea / Actividad Instanciada]
  TM[Planilla Maestra / ActividadTemplate]
  TI[TemplateInsumo / Receta Dinámica]
  AR[AsignacionRecurso]
  AP[AsignacionPersonal]
  CT[CuadrillaTarea]
  MAT[Material]
  EQ[Equipo]
  PER[Personal]
  SUM[Suministro / Precio Compra]
  COST[Motor APU Cost]
  REV[ProyectoRevision + Snapshots]

  P -->|1:N| UO
  UO -->|1:N| T
  TM -->|1:N| T

  TM -->|1:N| TI
  TI -->|N:1| MAT
  MAT -->|1:N| SUM

  T -->|1:N manual/auto| AR
  AR -->|N:1 opcional| MAT
  AR -->|N:1 opcional| EQ

  T -->|1:N| AP
  AP -->|N:1| PER
  T -->|1:N| CT

  UO --> COST
  T --> COST
  TM --> COST
  TI --> COST
  AR --> COST
  AP --> COST
  CT --> COST
  SUM --> COST

  COST -->|total UO / total proyecto| P
  COST -->|cierre| REV
```

### Lectura rápida del diagrama
- `Proyecto` agrupa múltiples `Unidad de Obra`.
- Cada `Unidad de Obra` contiene múltiples `Tarea`.
- Cada `Tarea` puede usar una `Planilla Maestra` y, además, tener recursos/personal manuales.
- La `Planilla Maestra` define su receta por `TemplateInsumo` (material + fórmula de consumo).
- El motor de costos consolida todo (receta + manual) para totalizar por actividad, UO y proyecto.
- El cierre de presupuesto persiste la foto del cálculo en revisiones/snapshots.

---

## 7) Hallazgos de Auditoría (Código Actual)

## 7.1 Hallazgos críticos / importantes
1. **Posible doble conteo de costos en actividades**
   - Se suman insumos dinámicos de plantilla y también recursos manuales de tarea.
   - Si representan el mismo recurso, el costo puede duplicarse.

2. **Versionado parcial de plantillas**
   - Se crea fila en `ActividadTemplateVersion`, pero no se copia automáticamente la receta a `TemplateVersionInsumo`.
   - Trazabilidad histórica de insumos por versión queda incompleta.

3. **Inconsistencia de validación de variables en frontend**
   - El análisis de fórmula usa reglas no 100% homogéneas en todos los bloques (ej. variables reservadas).

4. **Desalineación documental de puertos**
   - Vite en `3000`, pero scripts/documentos heredados aún referencian `5173`.

## 7.2 Buenas prácticas ya implementadas
- Control de cambios cuando el presupuesto está cerrado (bloqueo por backend).
- Snapshots de revisión con tablas dedicadas.
- Validación de variables requeridas en frontend y backend.
- Normalización de `tipoRendimiento` para materiales.

---

## 8) Estado Funcional por Áreas

- **Catálogo técnico:** ✅ operativo
- **Plantillas maestras paramétricas:** ✅ operativo (con mejoras pendientes de versionado profundo)
- **Asignación de actividades a UO:** ✅ operativo
- **Costeo APU por UO/proyecto:** ✅ operativo
- **Ruta crítica CPM:** ✅ operativo
- **Cierre de revisión y snapshots:** ✅ operativo (dependiente de SQL incremental aplicado)
- **Trazabilidad histórica completa de receta por versión:** ⚠️ parcial

---

## 9) Comandos de Operación

```bash
npm install
npm run server   # API 3002
npm run dev      # Frontend 3000
npm start        # ambos en paralelo
npm run seed
npm run build
```

---

## 10) SQL Operativo Requerido

Aplicar en DB activa:
- `prisma/sql/2026-03-03_material_tipo_rendimiento.sql`
- `prisma/sql/2026-03-03_apu_versionado_snapshots.sql`

> Sin estos incrementales, algunos endpoints de versionado/revisión pueden operar de forma degradada o sin persistencia completa.

---

## 11) Prioridades Técnicas Recomendadas (Próximo Sprint)

1. Evitar doble conteo entre receta dinámica y asignación manual de recursos.
2. Persistir snapshot de insumos por versión (`TemplateVersionInsumo`) al crear/editar versión.
3. Unificar validación de fórmulas/variables (frontend + backend).
4. Alinear scripts `.bat` y documentación de puertos.
5. Incorporar pruebas API mínimas para flujos críticos (plantillas, tasks, cierre de revisión).

---

## 12) Conclusión

DALCA-METRIX ya opera con un núcleo APU robusto y una base de trazabilidad de revisiones funcional. El siguiente salto de madurez está en cerrar brechas de consistencia (versionado profundo y reglas anti-duplicación de costos) para garantizar exactitud financiera en producción.
