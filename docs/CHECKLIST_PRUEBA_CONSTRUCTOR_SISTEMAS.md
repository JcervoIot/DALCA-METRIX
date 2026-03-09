# Checklist de prueba — Constructor de Sistemas (Flujo Experto D2–D6)

Fecha: 2026-03-08

Objetivo: validar que el módulo “constructor de sistemas” (flujo experto) funciona **con una tarea nueva** en un espacio de un proyecto y que deja recursos aplicados en APU con trazabilidad.

---

## Modelo esperado (y correspondencia con la implementación actual)

### Lógica esperada (negocio)
- Un Proyecto puede tener múltiples Espacios (UO).
- Cada Espacio puede tener múltiples tramos (segmentos) que conforman su geometría.
- Cada Espacio puede tener múltiples actividades (Tareas), entendidas como fases de ejecución.
- Las actividades se crean desde “sistemas” ya establecidos en el constructor (plantillas/recetas).
- El constructor contiene:
  - una fórmula base de cálculo (ej: área/volumen) que define qué variables se requieren,
  - y una receta de insumos con relaciones (ej: cemento y arena por volumen, aditivo en función del cemento).
- El constructor también anexa herramientas básicas que deben verificarse/actualizarse en la actividad.

### Cómo está implementado hoy (DALCA-METRIX actual)

1) Jerarquía Proyecto → Espacio → Tarea
- En BD (Prisma): `Proyecto` → `Espacio` → `Tarea`.

2) “Tramos”
- Ya existen como `Espacio.subGeometrias` (JSONB) y se guardan/leen desde API.
- En UI se muestran como “Tramos / Sub-espacios de la UDO”.

3) “Sistema/Constructor” (Plantilla maestra)
- El equivalente operativo hoy es `ActividadTemplate`:
  - `variablesJSON`: define variables que el usuario debe llenar.
  - `formulaVolumenBase`: define la base de cálculo (por ejemplo, para pasar de área a volumen).
- La receta de insumos vive en `TemplateInsumo` (tabla `templates_insumos`) como `insumosDinamicos`.

4) Insumos por categoría y relaciones (cemento → aditivo)
- `TemplateInsumo` soporta: `formulaConsumo`, `ordenCalculo`, `tipoDependenciaCalculo`, `dependeDeMaterialId`.
- Materialización real a la actividad:
  - `syncTaskAssignments(...)` aplica `insumosDinamicos` de plantilla a `AsignacionRecurso` con `source='TEMPLATE'`.
  - Evalúa fórmulas de forma secuencial por `ordenCalculo` y va registrando cantidades en un `scope`.
  - Esto permite dependencias prácticas si la fórmula del insumo dependiente referencia una variable ya calculada.
    - Ejemplo típico: aditivo usando `CementoKg` (o tokens `MAT_<ID>_QTY`) cuando el cemento se calcula antes.
- Nota de estado:
  - Hoy el motor no aplica reglas especiales por `tipoDependenciaCalculo/dependeDeMaterialId`; la dependencia se logra por (a) orden de cálculo y (b) fórmula que referencia el `scope`.

5) Herramientas básicas en actividades
- Plantillas soportan herramientas mínimas vía tabla runtime `TemplateHerramienta` (campo UI/API: `herramientasMinimas`).
- Estado actual:
  - Se guardan y se devuelven en `GET/POST/PUT /api/templates`.
  - No se materializan automáticamente a `AsignacionRecurso` dentro de `syncTaskAssignments` (si se requiere auto-precarga, es un ajuste pendiente).

---

## 0) Prerrequisitos

1) Sistema arriba:
- Comando: `npm start`
- API: `http://127.0.0.1:3002/api/units` debe devolver `200`.
- UI: abrir `http://127.0.0.1:5173`.

2) Proyecto sin cierre de presupuesto:
- Si el proyecto está “cerrado”, el apply-expert puede bloquearse (política de adendas).

---

## 1) Crear el escenario (UI)

1) En UI → Proyectos:
- Crear (o seleccionar) un Proyecto.

2) Crear/seleccionar una UO (Espacio):
- Crear un Espacio con geometría.

Geometría sugerida para prueba:
- Largo: 10
- Ancho: 12
- (Alto si aplica/si existe en tu UI): 3
- Área aproximada: 120

3) Crear una Actividad (Tarea) nueva dentro del Espacio:
- Nombre sugerido: “Prueba Constructor Experto”.
- (Opcional) Asociar una plantilla si tu flujo lo requiere; el experto puede aplicar recursos igual, pero depende de cómo estés usando la tarea.

---

## 2) Ejecutar el flujo experto (UI)

En UI → “Diagnóstico Experto” (o módulo experto):

1) D2 — Recomendación
- Ejecutar recomendación con un set de condiciones.

2) D3 — Variables (DAG)
- Ejecutar cálculo de variables.

3) D4 — Validación técnica
- Ejecutar validación; confirmar si el caso permite APU.

4) D5 — Comercial
- Ejecutar escenarios comerciales y verificar que retorne `PREMIUM`, `BALANCEADO`, `ECONOMICO`.

5) D6 — Apply
- Aplicar uno de los escenarios (recomendado: `BALANCEADO`) sobre la tarea nueva.

---

## 3) Valores de entrada recomendados (dos casos)

Estos dos casos están alineados con los criterios ya usados en la regresión Semana 1.

### Caso A (permitido / allowApu=true)
Usar valores moderados para pasar validación:
- `area`: 120
- `espesorMm`: 3.5
- `humedadPct`: 4.5
- `pendientePct`: 2
- `temperaturaC`: 28
- `trafico`: `VEHICULAR`
- `exposicionUV`: `ALTA`
- `exposicionAgua`: `ALTA`
- `exposicionQuimica`: `MEDIA`

Resultado esperado:
- Validación: `allowApu=true` (sin errores bloqueantes globales).

### Caso B (bloqueado / allowApu=false)
Usar valores críticos para forzar bloqueo:
- `area`: 85
- `espesorMm`: 1.5
- `humedadPct`: 9.2
- `pendientePct`: 0.5
- `temperaturaC`: 42
- `trafico`: `VEHICULAR`
- `exposicionUV`: `ALTA`
- `exposicionAgua`: `ALTA`
- `exposicionQuimica`: `MEDIA`

Resultado esperado:
- Validación: `allowApu=false` con varios `ERROR`.

---

## 4) Verificación posterior (API) — 2 minutos

Con la tarea nueva ya aplicada (D6):

1) Confirmar que hay recursos expertos en la tarea:
- Endpoint: `GET /api/tasks/:id/resources`
- Esperado: al menos 1 fila con `source="EXPERTO"`.

2) Confirmar trazabilidad:
- Endpoint: `GET /api/tasks/:id/expert-traces`
- Esperado: al menos 1 traza (traceId) para esa tarea.

3) Confirmar impacto en APU:
- Endpoint: `GET /api/spaces/:spaceId/apu-costs`
- Esperado: totales (materiales) > 0 y recursos listados.

---

## 5) Comandos PowerShell (opcionales) para verificar rápido

Reemplaza `TASK_ID` y `SPACE_ID`:

- Recursos por tarea:
  - `Invoke-RestMethod http://127.0.0.1:3002/api/tasks/TASK_ID/resources`

- Trazas:
  - `Invoke-RestMethod http://127.0.0.1:3002/api/tasks/TASK_ID/expert-traces`

- APU por UO:
  - `Invoke-RestMethod http://127.0.0.1:3002/api/spaces/SPACE_ID/apu-costs`

---

## 6) Troubleshooting rápido

- Apply-expert falla por proyecto cerrado:
  - Crear una adenda o probar con proyecto abierto.

- Comercial devuelve `unresolved > 0`:
  - Falta mapping de `MaterialTecnico` a productos `Material` o faltan `Suministro`/precios.

- No se ven recursos `EXPERTO` tras apply:
  - Verificar `GET /api/expert/migration-status` (si la BD no tiene `source`, `traceId` o `ExpertDecisionTrace`, el flujo puede quedar incompleto).

- UI llama a otra API:
  - Confirmar que usa `http://127.0.0.1:3002/api`.
