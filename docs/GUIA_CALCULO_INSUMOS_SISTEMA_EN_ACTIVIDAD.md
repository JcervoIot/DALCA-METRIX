# Guia tecnica: calculo de insumos al agregar un sistema a una actividad

Fecha: 2026-03-09
Proyecto: DALCA-METRIX

## 1) Objetivo

Explicar, con base en tablas de BD y archivos de codigo reales, como DALCA-METRIX calcula los insumos cuando se agrega un sistema (via plantilla maestra) a una actividad de un proyecto.

En el flujo actual, "agregar sistema a actividad" ocurre seleccionando una `ActividadTemplate` asociada al sistema, y luego creando/guardando la `Tarea` en una `Espacio` (UDO).

## 2) Tablas de BD involucradas

Definidas en `prisma/schema.prisma`:

- `ActividadTemplate` (`prisma/schema.prisma:288`)
  - Contiene la receta maestra de la actividad.
  - Campos clave para calculo: `formulaVolumenBase`, `variablesJSON`, relacion con `SistemaConstructivo` y con `TemplateInsumo`.

- `TemplateInsumo` (`prisma/schema.prisma:430`, tabla real `templates_insumos`)
  - Une plantilla con materiales.
  - Campo clave: `formulaConsumo` por insumo.
  - Campo clave de orden: `ordenCalculo`.

- `Tarea` (`prisma/schema.prisma:352`)
  - Instancia de actividad en una UDO.
  - Guarda `templateId` y `valoresDinamicos` (inputs operativos).

- `Espacio` (`prisma/schema.prisma:337`)
  - Geometria base de UDO: `area`, `perimetro`, `largo`, `ancho`.

- `Material` (`prisma/schema.prisma:12`)
  - Catalogo de insumos.
  - Campos usados en calculo: `tipoRendimiento`, `rendimientoTeorico`, `desperdicioSugerido`, `unidadComercial`, `unidadMedida`, `activo`, `marcadoParaBorrar`.

- `AsignacionRecurso` (`prisma/schema.prisma:415`)
  - Materializacion de recursos en tarea.
  - Se usa `source` (`TEMPLATE`, `MANUAL`, `EXPERTO`) para rastrear origen.

- `Suministro` (`prisma/schema.prisma:214`)
  - Precio por material y distribuidor.
  - El motor APU toma el precio mas reciente por material para la capa de plantilla.

## 3) Archivos de programacion y funciones clave

- Frontend: `src/App.tsx`
  - Vista previa de calculo de insumos: `getAutoMaterialQuantity` y `templateInsumoCostPreview` (`src/App.tsx:1895`, `src/App.tsx:2102`).
  - Envio de creacion/actualizacion de actividad con plantilla: flujo de guardado de tarea (POST/PUT).

- Backend API: `src/server.ts`
  - Crear actividad: `POST /api/spaces/:id/tasks` (`src/server.ts:6120` aprox).
  - Actualizar actividad: `PUT /api/tasks/:id` (`src/server.ts:6240` aprox).
  - Materializacion de insumos/asignaciones: `syncTaskAssignments(...)` (`src/server.ts:2760` aprox).

- Motor de costos APU: `src/engine/apu-cost-engine.ts`
  - Costo por proyecto/UDO/actividad: `calculateProjectApuCost(...)` y `calculateSpaceApuCost(...)`.

## 4) Flujo end-to-end del calculo

### Paso 1: Seleccion de plantilla (sistema) en UI

En `App.tsx`, al seleccionar `templateId` en el modal de actividad:

- Se detecta `selectedTemplate`.
- Se cargan variables y recursos de base para vista previa.
- La UI calcula preview de insumos dinamicos usando:
  - `formulaConsumo` (si formula explicita), o
  - calculo por rendimiento de `Material` cuando formula generica (`ResultadoBase`, `AREA`, vacia).

Esto es solo preview en pantalla; la persistencia final la decide backend al guardar.

### Paso 2: Guardar actividad (POST/PUT)

Endpoints:

- `POST /api/spaces/:id/tasks`
- `PUT /api/tasks/:id`

Acciones de backend:

1. Valida que proyecto/UDO no este cerrada para cambios.
2. Si hay `templateId`, valida que exista plantilla.
3. Valida variables requeridas segun `ActividadTemplate.variablesJSON`.
4. Crea o actualiza `Tarea` con `templateId` y `valoresDinamicos`.
5. Llama `syncTaskAssignments(...)` para recalcular/materializar recursos.

### Paso 3: Materializacion de insumos en `syncTaskAssignments`

Funcion: `syncTaskAssignments(tareaId, recursosAsignados, personalAsignado, context)`.

#### 3.1 Base geometrica y scope de formula

- Lee `Espacio` (area, perimetro, largo, ancho).
- Construye `scope` con variables:
  - `Area`, `Perimetro`, `Largo`, `Ancho`, `Volumen`, `ResultadoBase`.
- Mezcla `valoresDinamicos` de la actividad en ese `scope`.
- Si existe `templateId` y `formulaVolumenBase`, calcula `baseQuantity` con evaluador de formula.

#### 3.2 Limpieza de asignaciones previas

- En modo normal (no experto), borra asignaciones previas de la tarea:
  - `AsignacionRecurso`
  - `AsignacionPersonal`

Esto evita acumulaciones al guardar multiples veces.

#### 3.3 Insumos de plantilla (`TemplateInsumo`)

Si la tarea tiene plantilla:

1. Carga `insumosDinamicos` de plantilla con su `material`.
2. Ordena por `ordenCalculo` (y luego por `materialId`).
3. Para cada insumo:
   - Evalua `cantidadTeorica = evaluate(formulaConsumo, scope)`.
   - Aplica desperdicio del material: `cantidadReal = cantidadTeorica * (1 + desperdicioSugerido)`.
   - Normaliza a cantidad de compra segun unidad:
     - unidades discretas -> `ceil`
     - unidades continuas -> 3 decimales
   - Registra variables derivadas en scope (ej: `CementoKg`) para formulas dependientes.
   - Inserta en `AsignacionRecurso` con:
     - `materialId`
     - `cantidad`
     - `costoUnitario = 0` (el costo real se calcula en motor APU por precios de suministro)
     - `source = 'TEMPLATE'`

#### 3.4 Recursos manuales/experto

Luego procesa `recursosAsignados` enviados por UI:

- Si `tipo=material` y `cantidad<=0`, puede autocalcular por `tipoRendimiento` del material.
- Inserta/actualiza en `AsignacionRecurso` con `source` (`MANUAL` o `EXPERTO`).
- Equipos y personal se materializan en sus tablas respectivas.

## 5) Como se transforma en costo final (APU)

En `calculateProjectApuCost(...)`:

1. Carga proyecto completo con espacios, tareas, plantilla e insumos dinamicos.
2. Construye mapa de precio por material (`materialPriceMap`) usando `Suministro` mas reciente.
3. Para cada tarea:
   - Recalcula `ResultadoBase` segun geometria + `formulaVolumenBase`.
   - Recorre `template.insumosDinamicos` y calcula:
     - `cantidadTeorica`
     - `cantidadReal`
     - `precioUnitario` (suministro mas reciente)
     - `subtotal`
   - Suma tambien recursos de `AsignacionRecurso` (manual/expert/template materializados).
4. Entrega totales por tipo (`materiales`, `consumibles`, `equipos`, `manoObra`) y total por actividad/UDO/proyecto.

## 6) Formula operativa resumida

Para un insumo de plantilla:

1. `ResultadoBase = formulaVolumenBase(Area, Perimetro, Largo, Ancho, variables)`
2. `cantidadTeorica = formulaConsumo(ResultadoBase, scope)`
3. `cantidadReal = cantidadTeorica * (1 + desperdicio)`
4. `cantidadCompra = normalizarPorUnidad(cantidadReal)`
5. `subtotal = cantidadReal * precioUnitario`

Nota:

- En persistencia de asignacion de plantilla, `costoUnitario` se guarda en 0.
- El precio unitario efectivo para costo se toma en motor APU desde `Suministro`.

## 7) Reglas importantes para evitar errores

- `TemplateInsumo.formulaConsumo` debe ser consistente con el rendimiento del material.
- Evitar formulas que vuelvan a aplicar desperdicio si ya se aplica en pipeline.
- Mantener `Material.rendimientoTeorico` y `desperdicioSugerido` correctamente cargados.
- Si se requiere idempotencia estricta al guardar, revisar siempre que el ciclo de borrado+reinsercion en `syncTaskAssignments` se ejecute completo.

## 8) Checklist de depuracion rapida

1. Confirmar `templateId` correcto en `Tarea`.
2. Confirmar filas de `templates_insumos` para esa plantilla (`formulaConsumo`, `ordenCalculo`).
3. Confirmar geometria de `Espacio` y `valoresDinamicos` de `Tarea`.
4. Confirmar `Material` (`tipoRendimiento`, `rendimientoTeorico`, `desperdicioSugerido`, unidad).
5. Confirmar `Suministro` mas reciente y precio.
6. Revisar salida de `calculateSpaceApuCost(espacioId)` para ver detalle por recurso.

## 9) Referencias rapidas de codigo

- `src/server.ts:2760` (aprox) -> `syncTaskAssignments`
- `src/server.ts:6120` (aprox) -> `POST /api/spaces/:id/tasks`
- `src/server.ts:6240` (aprox) -> `PUT /api/tasks/:id`
- `src/engine/apu-cost-engine.ts:224` (aprox) -> `calculateProjectApuCost`
- `src/App.tsx:1895` -> `getAutoMaterialQuantity`
- `src/App.tsx:2102` -> `templateInsumoCostPreview`

## 10) Anexo: ejemplo real `IMP-002` (Aquazero + Malla)

Caso documentado con datos actuales de BD (2026-03-09), codigo `IMP-002`.

### 10.1 Configuracion detectada en BD

Actividad plantilla:

- `codigo`: `IMP-002`
- `nombre`: `Impermeabilizacion Acrilica Reforzada - Aquazero 8 Anos + Malla de Refuerzo`

Insumos de plantilla (`templates_insumos`):

1. Aquazero 8 Anos Rojo
- `formulaConsumo`: `ResultadoBase / 13`
- `tipoRendimiento`: `M2_UNIDAD`
- `rendimientoTeorico`: `13`
- `desperdicioSugerido`: `0.05`
- `unidadComercial`: `CUNETE`
- `precio_ultimo` (`Suministro`): `150`

2. Malla de refuerzo poliester
- `formulaConsumo`: `ResultadoBase`
- `tipoRendimiento`: `M2_UNIDAD`
- `rendimientoTeorico`: `48`
- `desperdicioSugerido`: `0.05`
- `unidadComercial`: `ROLLO50M`
- `precio_ultimo` (`Suministro`): `100`

### 10.2 Ejemplo numerico de referencia (Area = 100 m2)

#### A) Preview UI de asignacion (flujo `templateInsumoCostPreview`)

Para formulas genericas (`ResultadoBase`, `AREA`, vacia), la UI prioriza rendimiento del material (`getAutoMaterialQuantity`).

Malla (`rendimientoTeorico=48`, desperdicio=5%):

1. `cantidadTeorica = 100 / 48 = 2.0833`
2. `cantidadReal = 2.0833 * 1.05 = 2.1875`
3. `cantidadCompra (discreta) = ceil(2.1875) = 3`
4. `subtotal referencial = 2.1875 * 100 = 218.75`

Aquazero (formula explicita `ResultadoBase / 13`):

1. `cantidadTeorica = 100 / 13 = 7.6923`
2. `cantidadReal = 7.6923 * 1.05 = 8.0769`
3. `cantidadCompra (discreta) = ceil(8.0769) = 9`
4. `subtotal referencial = 8.0769 * 150 = 1211.54`

#### B) Persistencia backend al guardar (`syncTaskAssignments`)

En backend, `TemplateInsumo` se evalua directamente por `formulaConsumo` y luego se aplica desperdicio.

Implicacion practica:

- Si la formula de malla es `ResultadoBase`, el backend interpreta base completa (100) y no divide por rendimiento.
- Para que persistencia y preview queden alineados en este caso, la formula backend debe ser explicita, por ejemplo:
  - `ResultadoBase / 48` (si se desea usar rendimiento de 48 m2/unidad), o
  - ajustar la logica backend para tratar formulas genericas igual que la UI.

### 10.3 Query SQL de auditoria recomendada

```sql
SELECT at."codigo", at."nombre" as actividad,
       ti."formulaConsumo", ti."ordenCalculo",
       m."nombre" as material, m."unidadComercial", m."tipoRendimiento", m."rendimientoTeorico", m."desperdicioSugerido",
       (
         SELECT s."precioCompraUSD"
         FROM "Suministro" s
         WHERE s."materialId" = m."id"
         ORDER BY s."fechaUpdate" DESC
         LIMIT 1
       ) as precio_ultimo
FROM "ActividadTemplate" at
JOIN "templates_insumos" ti ON ti."templateId" = at."id"
JOIN "Material" m ON m."id" = ti."materialId"
WHERE at."codigo" = 'IMP-002'
ORDER BY ti."ordenCalculo" ASC, m."nombre" ASC;
```

Este query permite validar rapidamente formula, rendimiento y precio para explicar cualquier desviacion de cantidad o costo.
