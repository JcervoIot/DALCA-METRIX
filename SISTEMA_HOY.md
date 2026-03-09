# DALCA-METRIX — Cómo funciona el sistema hoy (lógica) + herramientas informáticas

Fecha: 2026-03-09

## Actualización operativa 2026-03-09 (IMP-002)

- Caso estabilizado en Asignación de actividades para `[IMP-002] Impermeabilización Acrílica Reforzada`:
   - La malla de refuerzo dejó de calcularse con sobreconsumo por fórmula de plantilla.
   - La fórmula efectiva de malla en plantilla quedó en `ResultadoBase` para habilitar cálculo por rendimiento.
- Precio unitario de malla alineado con valor esperado de operación:
   - Fuente de costo activa: `Suministro.precioCompraUSD` (último por `fechaUpdate`).
   - Valor ajustado y vigente: `100`.
- Comportamiento esperado de cálculo (área de referencia `100 m2`):
   - cantidad real aproximada `2.1875`
   - compra discreta `3`.

---

## 1) Qué es DALCA-METRIX (en 1 minuto)
DALCA-METRIX es un sistema de **presupuestación (BIM 5D / APU)** para construcción que modela:

- **Proyecto** (contrato y presupuesto)
- **Unidades de Obra (UO / Espacios)** con geometría (área, perímetro, dimensiones)
- **Actividades (Tareas)** que se ejecutan en cada UO
- **Recursos** asociados a cada actividad: **materiales (incl. aditivos), consumibles, equipos/herramientas y mano de obra**

El objetivo operativo actual es: **armar actividades por UO a partir de plantillas maestras**, precargar recursos, permitir ajustes manuales y **calcular costos por tipo y totales** a nivel actividad/UO/proyecto.

## 2) Herramientas informáticas (stack real del repo)

### 2.1 Lenguajes y runtime
- **TypeScript** (frontend + backend + scripts)
- **Node.js** (ejecución del backend y tooling)

### 2.2 Frontend
- **React 19** (UI)
- **Vite 7** (dev server + build)
- **Tailwind CSS 4** (estilos)
- **react-hook-form** (formularios dinámicos: plantillas, actividades, asignaciones)
- **lucide-react** (iconografía)

Dev server:
- Vite corre en **puerto 3000** (ver `vite.config.ts`).

### 2.3 Backend (API)
- **Express 5** (API HTTP JSON)
- **cors** (CORS)
- **dotenv** (variables de entorno)

API:
- Corre en **puerto 3002** (ver `src/server.ts`).

### 2.4 Base de datos y ORM
- **PostgreSQL** como base de datos (conexión por `DATABASE_URL`).
- **Prisma 7** como ORM:
  - `@prisma/client`
  - `@prisma/adapter-pg` + `pg` para conexión.

Nota: además del esquema Prisma, el backend crea/asegura algunas tablas por SQL directo cuando hace falta (ej. herramientas mínimas por plantilla).

### 2.5 Ejecución local (scripts npm)
- `npm run dev`: frontend (Vite)
- `npm run server`: backend (Express con `tsx --watch`)
- `npm start`: corre ambos con **concurrently**
- `npm run prestart`: ejecuta `scripts/preflight-schema.mjs` (chequeos previos de esquema)

## 3) Modelo lógico (entidades principales y cómo se conectan)

> Esto está basado en `prisma/schema.prisma` y en el comportamiento real del backend.

### 3.1 Catálogo (el “saber hacer”)
- **Material**: productos comprables y valorizables. Incluye categoría (p.ej. `IMPERMEABILIZANTE`, `ADITIVO`, `SELLADOR`), unidad comercial y parámetros de rendimiento.
- **Suministro**: precio por material y distribuidor (se usa el último por fecha para costear).
- **Equipo**: todo lo que hoy se considera “herramienta/equipo” vive aquí (no hay tabla separada de herramienta). Tiene `costoDia` y campos extendidos (`tarifaDiaria`, `tipoPertenencia`, etc.).
- **Consumible**: recurso consumible valorizable.
- **Personal / Especialidad**: catálogo de personal y costos diarios.

### 3.2 Plantillas maestras (recetas reutilizables)
- **ActividadTemplate**: plantilla maestra de una actividad (código, nombre, categoría, rendimiento, etc.).
- **TemplateInsumo** (`templates_insumos`): receta de **materiales** por plantilla con `formulaConsumo`.
- **TemplateHerramienta** (tabla creada por SQL en runtime): receta de **herramientas/equipos mínimos** por plantilla, con `equipoId` y `formulaConsumo`.

### 3.3 Ejecución (proyecto real)
- **Proyecto**: contenedor contractual/financiero.
- **Espacio**: unidad de obra (UO) con geometría (área, perímetro, largo, ancho; alto se maneja por columna/consulta).
- **Tarea**: actividad instanciada dentro de un `Espacio`, opcionalmente vinculada a una `ActividadTemplate`.
- **AsignacionRecurso**: recursos asignados a una tarea en ejecución (material/consumible/equipo), con `cantidad` y `costoUnitario` congelado.
- **CuadrillaTarea** y **AsignacionPersonal**: mano de obra por cuadrilla o por personal específico, costeo diario.

## 4) Lógica de funcionamiento (flujo end-to-end)

### 4.1 Flujo A: crear plantilla maestra
1) Usuario crea/edita una **ActividadTemplate**.
2) Define:
   - `variablesJSON` (variables requeridas: espesor, densidad, etc.)
   - `formulaVolumenBase` (ecuación que calcula la base de medición: `ResultadoBase`)
   - `insumosDinamicos` (lista de `Material` + `formulaConsumo`)
   - `herramientasMinimas` (lista de `Equipo` + `formulaConsumo`)
3) Backend persiste:
   - `ActividadTemplate` + `TemplateInsumo` (Prisma)
   - `TemplateHerramienta` (SQL directo; se reescribe por reemplazo)

Resultado: una plantilla queda lista para ser aplicada a UOs.

### 4.2 Flujo B: asignar actividad (Tarea) a una UO
1) Usuario crea una `Tarea` dentro de un `Espacio`, eligiendo (o no) una plantilla.
2) Se guardan `valoresDinamicos` (JSON) con las variables de la plantilla.
3) Se sincronizan asignaciones:
   - Se borran asignaciones previas y se insertan las nuevas (recursos y personal).
   - Materiales pueden calcular cantidad automáticamente en algunos casos si la cantidad viene vacía/0.

Regla importante: hoy existen dos fuentes de recursos:
- **Receta de plantilla** (insumos dinámicos / herramientas mínimas)
- **Asignaciones manuales en la tarea** (`AsignacionRecurso`)

El motor de costos suma ambas. Si se carga “lo mismo” por los dos caminos, puede haber doble conteo (esto es una regla de negocio a controlar en fase de diseño).

### 4.3 Flujo C: costeo APU (actividad → UO → proyecto)
El motor `apu-cost-engine.ts` calcula:

1) Construye un **scope geométrico** desde la UO:
   - `Largo`, `Ancho`, `Alto`, `Area_Piso`, `Area_Paredes`, `Perimetro`, `Volumen`
2) Determina la **variable vinculada** (unidad base) de la tarea/plantilla.
3) Calcula `cantidadBase` (según variable vinculada) y luego `ResultadoBase`:
   - Si hay `formulaVolumenBase` en plantilla, evalúa esa fórmula.
4) Aplica receta de materiales (`TemplateInsumo`):
   - `cantidadTeorica = eval(formulaConsumo)`
   - `cantidadReal = cantidadTeorica × (1 + desperdicio)`
   - `precioUnitario` desde último `Suministro` (USD)
   - acumula en `totalesPorTipo.materiales`
5) Suma asignaciones reales (`AsignacionRecurso`):
   - Si es `materialId`: suma a materiales
   - Si es `consumibleId`: suma a consumibles
   - Si es `equipoId`: suma a equipos
6) Mano de obra:
   - Por cuadrilla y por personal: costo = `duracionDias × costoDia`.

Salida:
- Totales por actividad, por UO y por proyecto
- Totales por tipo: materiales, consumibles, equipos, mano de obra

## 5) Reglas actuales (implícitas en el código)

### 5.1 Aditivos
- No existe “tabla aditivos”: son **Material** con `categoria` (p.ej. `ADITIVO`).
- Hay un `tipoRendimiento` especial `DOSIS_CEMENTO_PCT` que permite calcular cantidades en función del cemento (si existe la variable/campo correspondiente en el scope dinámico).

### 5.2 Equipos vs herramientas
- Actualmente, “herramientas/equipos” comparten la entidad `Equipo`.
- Las “herramientas mínimas por plantilla” se guardan en `TemplateHerramienta`.
- A nivel de costeo final, lo que suma como equipo es `AsignacionRecurso` con `equipoId` (y su `costoUnitario`).

### 5.3 Riesgo de doble conteo
- El motor APU suma:
  - receta de plantilla (materiales)
  - + asignaciones de tarea (material/consumible/equipo)
- Si un mismo material/equipo se carga por ambas vías, se suman ambos subtotales.

## 6) Puertos y endpoints (referencia)
- Frontend: `http://127.0.0.1:3000`
- API: `http://127.0.0.1:3002/api`

Endpoints relevantes:
- Plantillas: `GET/POST/PUT/DELETE /api/templates`
- Catálogo: `GET/POST/PUT/DELETE /api/materials`, `GET/POST/PUT/DELETE /api/equipment`
- Proyectos/UO/Tareas: `GET/POST/PUT/DELETE /api/projects`, `POST /api/projects/:id/spaces`, `POST /api/spaces/:id/tasks`, `PUT /api/tasks/:id`
- Análisis: `GET /api/projects/:id/analysis`, `GET /api/spaces/:id/apu-costs`

## 7) Notas de diseño (para la siguiente fase)
- Definir una convención única para equipos/herramientas: qué significa `cantidad` (días-equipo vs unidades) y cómo se calcula el subtotal.
- Formalizar reglas anti-duplicidad (receta vs asignación manual) para eliminar doble conteo.
- Opcional: separar “herramienta menor” vs “equipo mayor” (solo si cambia reglas de costeo o de reporte).
