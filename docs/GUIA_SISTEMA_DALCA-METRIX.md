# Guía del sistema — DALCA-METRIX

Fecha: 2026-03-08

Esta guía explica **cómo funciona DALCA-METRIX hoy** (arquitectura, BD, flujos y archivos involucrados) para que puedas:

- Entender el ciclo completo **Catálogo → Plantillas → Tareas (UO) → APU**.
- Entender el ciclo **Experto (D2–D6) → Apply → APU** ("constructor de sistemas" / decisión técnico-comercial).
- Navegar el repo rápidamente (qué archivo mirar para cada cosa).

---

## 1) Qué es DALCA-METRIX (visión operativa)
DALCA-METRIX es un sistema de **presupuestación (BIM 5D / APU)** para construcción.

Modelo mental:

- **Proyecto**: contenedor contractual/financiero.
- **Unidad de Obra (UO / Espacio)**: partición física con geometría (área, perímetro, largo, ancho; alto se infiere por datos/variables).
- **Actividad (Tarea)**: ejecución concreta dentro de una UO, opcionalmente basada en una **Plantilla Maestra**.
- **Recursos** asociados a cada actividad: materiales, consumibles, equipos/herramientas, mano de obra.

DALCA-METRIX tiene dos formas de “llegar a recursos”:

1) **Receta de plantilla (TEMPLATE)**: `ActividadTemplate` → `TemplateInsumo` → se materializa en `AsignacionRecurso`.
2) **Paquete experto (EXPERTO)**: recomendación + validación + motor comercial → se aplica a una tarea y se persiste en `AsignacionRecurso` con trazabilidad.

En ambos casos, el costeo final se consolida en el motor APU.

---

## 2) Stack tecnológico y ejecución local

### 2.1 Runtime y lenguajes
- TypeScript (frontend, backend, scripts)
- Node.js (ejecución)

### 2.2 Frontend
- React (UI) + Vite (dev/build)
- Tailwind CSS
- react-hook-form (formularios)

Archivo principal:
- `src/App.tsx` (UI y navegación)

Entrada:
- `src/main.tsx`

Configuración:
- `vite.config.ts`

### 2.3 Backend
- Express (API HTTP JSON)
- `src/server.ts` (router + bootstrap SQL idempotente + lógica de orquestación)

### 2.4 Base de datos y ORM
- PostgreSQL
- Prisma (client + schema)

Esquema principal:
- `prisma/schema.prisma`

Configuración Prisma:
- `prisma.config.ts` (toma `DATABASE_URL` y `DIRECT_URL`)

Importante: parte del schema se **asegura por SQL runtime** en `src/server.ts` (esto genera “drift controlado” entre lo que está en Prisma y lo que existe en BD).

### 2.5 Comandos útiles
Ver scripts:
- `package.json`

Comandos típicos:
- `npm start`: backend + frontend (concurrently)
- `npm run server`: API
- `npm run dev`: Vite
- `npm run build`: typecheck + build Vite

---

## 3) Puertos y endpoints

- Frontend (Vite): por defecto `127.0.0.1:5173` (ver `vite.config.ts` y `package.json`)
- API (Express): `127.0.0.1:3002` (ver `src/server.ts`)

Endpoints base (alto nivel):

- Proyectos/UO/Tareas
  - `GET/POST/PUT/DELETE /api/projects`
  - `POST /api/projects/:id/spaces`
  - `POST /api/spaces/:id/tasks`
  - `PUT /api/tasks/:id`

- Catálogos
  - `GET/POST/PUT/DELETE /api/materials`
  - `GET/POST/PUT/DELETE /api/equipment`
  - `GET/POST/PUT/DELETE /api/consumibles` (si aplica en tu build)
  - `GET/POST/PUT/DELETE /api/distribuidores` + suministros

- APU
  - `GET /api/projects/:id/apu-costs`
  - `GET /api/spaces/:id/apu-costs`

- Experto (V3)
  - `POST /api/expert/recommendation`
  - `POST /api/expert/variables/compute`
  - `POST /api/expert/technical-validation`
  - `POST /api/expert/commercial-options`
  - `POST /api/tasks/:id/apply-expert`
  - `GET /api/tasks/:id/resources`
  - `GET /api/tasks/:id/expert-traces`
  - `GET /api/expert/migration-status`

---

## 4) Modelo de datos (Prisma) — entidades clave

Referencia: `prisma/schema.prisma`

### 4.1 Catálogos (lo comprable y costeo)
- `Material`: producto comprable (marca, nombre, unidad comercial, rendimiento, desperdicio, etc.).
- `Suministro`: precio por distribuidor y material.
- `Equipo`: herramientas/equipos (hoy comparten la misma entidad).
- `Consumible`: consumibles valorizables.
- `Personal` + `Especialidad`: costos y disponibilidad.

### 4.2 Taxonomía normalizada de materiales
En `Material` existen:

- campos texto: `categoria`, `familiaTecnica`, `subfamiliaTecnica`, `rolRecetaSugerido`
- y sus llaves foráneas: `categoriaId`, `familiaTecnicaId`, `subfamiliaTecnicaId`, `rolRecetaSugeridoId`

Catálogos relacionales:

- `MaterialCategoria`
- `MaterialFamiliaTecnica`
- `MaterialSubfamiliaTecnica`
- `MaterialRolReceta`

Esto permite:

- seguir mostrando texto por compatibilidad,
- pero también tener relaciones y llaves estables para reglas/consultas.

### 4.3 Plantillas maestras (recetas)
- `ActividadTemplate`: plantilla maestra (código, nombre, arquetipo, `variablesJSON`, `formulaVolumenBase`).
- `TemplateInsumo` (tabla `templates_insumos`): receta por material con `formulaConsumo`, `ordenCalculo` y metadata de dependencia.

Relación:
- `ActividadTemplate.insumosDinamicos` → lista de `TemplateInsumo`.

### 4.4 Ejecución (proyecto real)
- `Proyecto`
- `Espacio` (UO)
- `Tarea` (actividad instanciada; opcionalmente vinculada a `ActividadTemplate`)

Recursos en obra:
- `AsignacionRecurso`: material/equipo/consumible con cantidad y costo congelado.
- `AsignacionPersonal` y `CuadrillaTarea`: mano de obra.

---

## 5) Extensiones por SQL runtime (drift controlado)

Referencia: `src/server.ts`

Hay tablas/columnas que no necesariamente existen en Prisma pero se crean/aseguran con SQL idempotente al iniciar el backend.

### 5.1 Plantillas: herramientas mínimas
- Tabla runtime: `TemplateHerramienta` (creada por `ensureTemplateToolTable()` en `src/server.ts`).

### 5.2 Experto (V3): catálogo técnico y trazabilidad
Se crea/asegura:

- `MaterialTecnico` (requerimiento técnico)
- `Unidad`, `ConversionUnidad`, `FuncionTecnica` (infra del motor experto)
- columnas en `Material` como `materialTecnicoId`, `prioridadProveedor`, etc.

Trazabilidad y overlay:

- `AsignacionRecurso.source` (MANUAL | TEMPLATE | EXPERTO)
- `AsignacionRecurso.traceId`
- tabla `ExpertDecisionTrace`

Nota: si una columna/tabla no existe, endpoints expertos o auditoría pueden reportar faltantes.

---

## 6) Flujos principales (cómo “corre” el sistema)

### 6.1 Flujo A — Plantilla → Tarea → Recursos (TEMPLATE)
1) Se define una `ActividadTemplate` con:
   - `variablesJSON`
   - `formulaVolumenBase`
   - `insumosDinamicos` (`TemplateInsumo`) con `formulaConsumo`.

2) Se crea una `Tarea` en un `Espacio`, referenciando la plantilla.

3) Se sincronizan asignaciones en backend con `syncTaskAssignments(...)` (`src/server.ts`):
   - arma un `scope` con geometría (Area, Perimetro, Largo, Ancho) + variables dinámicas (`Tarea.valoresDinamicos`)
   - evalúa `formulaVolumenBase` para obtener `ResultadoBase`
   - recorre insumos ordenados por `ordenCalculo`
   - evalúa `formulaConsumo` por insumo
   - normaliza cantidad según unidad comercial (discreta → `ceil`, continua → redondeo)
   - inserta en `AsignacionRecurso` con `source='TEMPLATE'`

Resultado:
- La Tarea queda “materializada” con recursos listos para costeo APU.

### 6.2 Flujo B — Asignación manual (MANUAL)
El usuario puede asignar recursos manualmente.

Regla práctica:
- la persistencia final siempre termina en `AsignacionRecurso`.

### 6.3 Flujo C — Motor APU (costeo)
Referencia:
- `src/engine/apu-cost-engine.ts`

Hace:
- Construye variables geométricas del espacio y determina `variableVinculada`.
- Evalúa fórmulas de receta (y/o sumatoria de asignaciones) y consolida:
  - totales por actividad
  - totales por UO
  - totales por proyecto
  - totales por tipo (materiales/consumibles/equipos/mano de obra)

Salida:
- se consume desde endpoints `GET /api/projects/:id/apu-costs` y `GET /api/spaces/:id/apu-costs`.

### 6.4 Flujo D — Constructor experto (D2–D6) → Apply → APU
Referencia:
- `src/server.ts` (endpoints `POST /api/expert/*` y `POST /api/tasks/:id/apply-expert`)
- `src/engine/expert-variables.ts` (DAG seguro con mathjs)

Pipeline:
1) D2: recomendación técnica (`/api/expert/recommendation`)
2) D3: variables derivadas (DAG) (`/api/expert/variables/compute`)
3) D4: validación técnica (`/api/expert/technical-validation`)
4) D5: motor comercial (`/api/expert/commercial-options`)
   - resuelve requerimientos de `MaterialTecnico` a productos `Material` (catálogo real)
5) D6: apply-expert (`/api/tasks/:id/apply-expert`)
   - persiste `ExpertDecisionTrace`
   - inserta recursos en `AsignacionRecurso` con `source='EXPERTO'` y `traceId`
   - aplica anti-duplicidad por clave de recurso

Resultado:
- La Tarea queda con recursos expertos listos para costeo APU, auditables por `traceId`.

---

## 7) Scripts de control y regresión

- `scripts/preflight-schema.mjs`
  - valida que la BD tenga columnas mínimas esperadas (por ejemplo, en `Equipo`).

- `scripts/regression-week1.mjs`
  - valida end-to-end D1–D6 contra la API (unidades, materiales técnicos, recomendación, DAG, validación, escenarios comerciales, apply-expert).

- `npm run reminder:update`
  - recordatorio operativo (PowerShell) para mantener bitácora/memoria.

---

## 8) Índice rápido “qué archivo miro para…”

- Arquitectura/estado operativo y flujos:
  - `SISTEMA_HOY.md`
  - `DOCUMENTACION_TECNICA.md`
  - `DOCUMENTACION_TECNICA_V3.md`
  - `AVANCES.md`

- Backend (API + bootstrap + sync):
  - `src/server.ts`

- Motor APU:
  - `src/engine/apu-cost-engine.ts`

- Motor experto (variables seguras):
  - `src/engine/expert-variables.ts`

- Modelo DB y relaciones:
  - `prisma/schema.prisma`

- Scripts de validación:
  - `scripts/preflight-schema.mjs`
  - `scripts/regression-week1.mjs`

- Frontend (UI):
  - `src/App.tsx`

---

## 9) Notas importantes / riesgos conocidos

- Fórmulas en backend/APU: hoy existen bloques que evalúan expresiones con `new Function` (por ejemplo en `syncTaskAssignments` y en el motor APU). Esto es práctico pero tiene implicaciones de seguridad/consistencia; el motor experto de variables (DAG) sí usa mathjs con lista blanca.

- “Doble conteo”: si el mismo recurso aparece por receta (TEMPLATE) y por asignación manual (MANUAL) o experto (EXPERTO), hay riesgo de sumar dos veces si no hay política clara. En V3 existe anti-duplicidad en overlay experto; la política entre TEMPLATE vs MANUAL debe ser consistente.

- Drift controlado Prisma vs runtime SQL: si cambias tablas/columnas runtime, considera documentarlo y/o migrarlo formalmente si se estabiliza.

---

## 10) Próximos pasos recomendados (para seguir con insumos)

1) Definir “baseline” de taxonomía para el reporte CSV antes/después.
2) Generar script reproducible que exporte CSV por `Material` con texto + IDs + flags (activo/marcadoParaBorrar).
3) Usar ese CSV para auditar consistencia de catálogos y preparar reglas del constructor de sistemas.
