# Plan de migración idóneo v2 — DALCA-METRIX → Sistema experto real de recubrimientos

Fecha: 2026-03-05

## Anexo operativo (2026-03-09)

- Diseno tecnico ejecutable de catalogo de insumos experto:
  - `docs/DISENO_TECNICO_EJECUTABLE_CATALOGO_INSUMOS.md`

Este anexo define delta de esquema, precedencias de motor, contratos API, plan por sprints, pruebas y rollback para ejecutar la evolucion sin romper V3.

## 1) Criterios de éxito (no negociables)

1) El flujo actual **Proyecto -> UO -> Tarea -> APU** sigue operativo en todo momento.
2) No se pierde trazabilidad de costos, cantidades, fórmulas y precios congelados.
3) El sistema incorpora desde el inicio estas piezas obligatorias:
   - Motor de compatibilidad química/técnica.
   - Sistema universal de unidades y conversiones.
   - Motor de recomendación por restricciones + scoring.
  - Motor de validación técnica automática pre-APU.
  - Versionado formal de sistemas/reglas/fórmulas.
  - Trazabilidad explicable de decisiones (explainability).
4) La evolución evita el big bang y usa rollout incremental con compatibilidad hacia atrás.

## 2) Marco conceptual obligatorio (4 niveles de conocimiento)

DALCA-METRIX debe separar explícitamente:

1) **ProductoComercial**: Vulkem 350, Plastol, Sikalastic 560.
2) **MaterialTecnico**: poliuretano autonivelante, plastificante, primer epóxico.
3) **FuncionTecnica**: impermeabilizar, adherir, sellar, proteger UV.
4) **SistemaConstructivo**: solución completa multicapa para una condición de obra.

Regla de oro:
- El diagnóstico y la ingeniería deciden en niveles 3 y 4.
- La compra y presupuesto detallado aterrizan en niveles 1 y 2.

## 3) Diagnóstico del estado actual (repo actual)

Hoy el sistema funciona, pero mezcla conceptos:

- `Material` actúa como producto comprable y parcialmente como material técnico.
- `TemplateInsumo` referencia `Material` directo.
- APU suma receta + asignación manual y puede duplicar recursos.
- No existe capa formal de compatibilidad química.
- Unidades están heterogéneas (kg, lt, gal, saco, m2, m3) sin motor universal.

Conclusión:
- El sistema actual es un buen motor APU paramétrico.
- Para ser sistema experto, faltan restricciones técnicas y normalización metrológica.

## 4) Decisión de migración (idónea para DALCA-METRIX)

### 4.1 Estrategia principal
Migración incremental de doble modelo:

- `Material` se mantiene como tabla operativa legacy para no romper APU.
- Se introduce `ProductoComercial` como vista lógica sobre `Material` (fase inicial).
- Se incorpora `MaterialTecnico` y `FuncionTecnica`.
- Se amplía `SistemaConstructivo` con `SistemaCapa` + restricciones.
- Se resuelve la selección final a `Material` por prioridad/disponibilidad/precio.

### 4.2 Justificación
- Cero interrupción operativa del flujo actual.
- Permite habilitar funciones expertas por módulo sin rehacer todo el backend.
- Mantiene plantillas y costos actuales mientras se integra inteligencia técnica real.

## 5) Modelo de datos objetivo mínimo (obligatorio)

### 5.1 Ingeniería y catálogo técnico
- `FuncionTecnica`
  - `id`, `nombre`, `descripcion`
- `MaterialTecnico`
  - `id`, `nombre`, `categoria`, `funcionTecnicaId`, `unidadBaseId`, `descripcion`
- `ProductoComercial` (fase 1 reutiliza `Material`)
  - `id`, `nombre`, `marca`, `materialTecnicoId`, `presentacion`, `unidadPresentacionId`, `prioridadProveedor`, `activo`

### 5.2 Sistemas y capas
- `SistemaConstructivo`
  - `id`, `nombre`, `descripcion`, `categoria`, `nivelTrafico`, `exposicionUV`, `exposicionQuimica`, `exposicionAgua`, `prioridad`
- `SistemaCapa`
  - `id`, `sistemaId`, `orden`, `nombre`, `materialTecnicoId`, `espesor`, `unidadEspesorId`, `formulaConsumo`

### 5.3 Unidades y conversiones (obligatorio)
- `Unidad`
  - `id`, `nombre`, `simbolo`, `tipo` (`MASA`, `VOLUMEN`, `AREA`, `LONGITUD`, `UNIDAD`)
- `ConversionUnidad`
  - `id`, `unidadOrigenId`, `unidadDestinoId`, `factor`, `offset` (default 0)

Ejemplos base:
- `1 gal = 3.78541 L`
- `1 saco_cemento = 42.5 kg`

### 5.4 Diagnóstico y conocimiento
- `Patologia`
  - `id`, `nombre`, `descripcion`, `severidadBase`
- `Diagnostico`
  - `id`, `proyectoId`, `tipoSuperficie`, `trafico`, `exposicionUV`, `exposicionAgua`, `exposicionQuimica`, `temperatura`, `humedad`
- `DiagnosticoPatologia`
  - `diagnosticoId`, `patologiaId`, `severidad`

### 5.5 Reglas y compatibilidad
- `ReglaTecnica`
  - `id`, `nombre`, `condicion`, `pesoScore`, `sistemaConstructivoId`, `prioridad`
- `CompatibilidadMaterial`
  - `id`, `materialAId`, `materialBId`, `tipo` (`COMPATIBLE`, `INCOMPATIBLE`, `CONDICIONAL`), `descripcion`, `condicion`

### 5.6 Variables y snapshots
- `VariableTecnica`
  - `id`, `contextoTipo`, `contextoId`, `nombre`, `formula`, `unidadId`, `orden`
- `ProyectoSnapshotTecnico`
  - `id`, `proyectoRevisionId`, `payloadJson` (fórmulas, dosificación, rendimientos, conversiones, precios)

### 5.7 Versionado, validacion y trazabilidad explicable
- `SistemaConstructivoVersion`
  - `id`, `sistemaConstructivoId`, `version`, `vigenteDesde`, `vigenteHasta`, `estado`, `payloadJson`
- `ReglaTecnicaVersion`
  - `id`, `reglaTecnicaId`, `version`, `vigenteDesde`, `vigenteHasta`, `payloadJson`
- `ValidacionTecnicaRegla`
  - `id`, `nombre`, `severidad` (`ERROR`, `WARNING`, `INFO`), `condicion`, `mensaje`, `orden`
- `RecommendationTrace`
  - `id`, `diagnosticoId`, `sistemaConstructivoId`, `scoreTotal`, `restriccionesEvaluadas`, `reglasAplicadas`, `incompatibilidades`, `warnings`, `payloadJson`

### 5.8 Rendimientos avanzados y precios historicos
- `FactorRendimiento`
  - `id`, `tipo` (`RUGOSIDAD`, `POROSIDAD`, `METODO_APLICACION`, `CLIMA`), `codigo`, `factor`, `descripcion`
- `ProductoPrecioHistorico`
  - `id`, `materialId`, `proveedorId`, `moneda`, `precio`, `vigenteDesde`, `vigenteHasta`, `fuente`

### 5.9 Alternativas y aprendizaje
- `SistemaAlternativa`
  - `id`, `diagnosticoId`, `escenario` (`PREMIUM`, `BALANCEADO`, `ECONOMICO`), `sistemaConstructivoId`, `score`, `costoTotal`, `vidaUtilEstimada`, `costoAnual`
- `ProjectFeedback`
  - `id`, `proyectoId`, `sistemaConstructivoId`, `consumoRealJson`, `fallasJson`, `resultado`, `fecha`

## 6) Motores obligatorios (arquitectura funcional)

### 6.1 Motor de variables (grafo DAG)
Funciones mínimas:
- Parsear dependencias de fórmulas.
- Detectar ciclos.
- Orden topológico.
- Recalcular incremental cuando cambia una entrada.

Caso crítico de aditivos cementicios:
- `VolumenMortero = Area * Espesor`
- `CementoKg = VolumenMortero * CementoPorM3`
- `AditivoKg = CementoKg * 0.008`

La tabla `DosificacionMortero` debe alimentar `CementoPorM3`.

### 6.2 Motor de fórmulas seguras
Prohibido en modo experto:
- `eval()`
- `new Function()`

Obligatorio:
- parser matemático seguro (`mathjs` o `expr-eval`)
- lista blanca de funciones
- validación de variables permitidas

### 6.3 Motor de compatibilidad técnica/química
Responsabilidad:
- validar secuencia de capas
- detectar combinaciones incompatibles (ej. PU sobre bitumen)
- bloquear o degradar score cuando haya incompatibilidad

### 6.4 Motor de validacion tecnica automatica (pre-APU)
Responsabilidad:
- ejecutar chequeos de ingenieria antes de aprobar sistema o calcular APU final.
- emitir `ERROR`, `WARNING`, `INFO` por regla.

Chequeos minimos iniciales:
- espesor minimo por sistema/capa
- consumo minimo tecnico
- humedad maxima de sustrato
- temperatura de aplicacion
- pendiente minima para impermeabilizacion
- relacion agua/cemento cuando aplique

### 6.5 Motor de recomendación por restricciones + scoring
No usar solo reglas booleanas.

Modelo mixto:
- Filtro por restricciones duras (must-have).
- Score ponderado por afinidad técnica y económica.

Ejemplo:
- +50 tráfico vehicular
- +20 exposición UV alta
- -40 presupuesto bajo

Gana el sistema con mayor score entre los válidos.

### 6.6 Motor de rendimientos avanzados
Responsabilidad:
- ajustar consumos base segun factores de superficie/ejecucion/ambiente.

Formula base:
- `consumoAjustado = consumoBase * factorRugosidad * factorPorosidad * factorMetodo * factorClima`

### 6.7 Motor de productos
Entrada: `MaterialTecnico` requerido por capa.

Orden de selección:
1) `prioridadProveedor` (Toxement primero)
2) disponibilidad (`activo` + suministro vigente)
3) precio

Salida:
- escenario `Premium`
- escenario `Balanceado`
- escenario `Economico`

### 6.8 Motor de alternativas
Responsabilidad:
- presentar top-N sistemas viables con trade-off tecnico/economico.
- reportar para cada alternativa: score, costo, vida util, costo anual, riesgos.

### 6.9 Motor de trazabilidad explicable
Responsabilidad:
- responder por que se eligio o descarto cada sistema.
- persistir rastro de decisiones para auditoria tecnica.

## 7) Fases de migración (actualizadas)

### Fase 0 — Fundaciones estructurales
Entregables:
- `FuncionTecnica`, `MaterialTecnico`, `Unidad`, `ConversionUnidad`.
- columnas de enlace en `Material`: `materialTecnicoId`, `prioridadProveedor`.

Aceptación:
- APU actual intacto.
- catálogo soporta mapeo técnico + unidad base.

### Fase 1 — Normalización metrológica y backfill
Entregables:
- tabla base de unidades y conversiones certificadas.
- mapeo de `Material` a `MaterialTecnico` con `unidadBase`.
- normalización de presentaciones (ej. saco -> kg).

Aceptación:
- todo consumo puede convertirse a unidad base sin ambiguedad.

### Fase 2 — Sistemas multicapa y funciones técnicas
Entregables:
- `SistemaCapa` + ampliación de `SistemaConstructivo`.
- asociación explícita a `FuncionTecnica`.

Aceptación:
- cada sistema define capas ordenadas con objetivo técnico trazable.

### Fase 3 — Variables DAG + fórmulas seguras
Entregables:
- `VariableTecnica` + motor DAG.
- evaluación segura con parser.
- soporte de `DosificacionMortero`.

Aceptación:
- cambiar dosificación 1:3 -> 1:4 recalcula cemento/arena/aditivo automáticamente.

### Fase 4 — Compatibilidad técnica/química
Entregables:
- `CompatibilidadMaterial` + validador de capas.
- bloqueos y advertencias en UI/API.

Aceptación:
- no se puede aprobar sistema incompatible.

### Fase 5 — Validacion tecnica automatica (pre-APU)
Entregables:
- `ValidacionTecnicaRegla` y motor de validacion.
- pipeline de validaciones con severidad `ERROR/WARNING/INFO`.

Aceptación:
- no se genera APU final si existe `ERROR` de ingenieria.
- warnings quedan visibles en UI y exportables.

### Fase 6 — Diagnóstico, patologías y recomendación por scoring
Entregables:
- `Patologia`, `Diagnostico`, `ReglaTecnica` con pesos.
- motor de selección: restricciones + scoring.
- `RecommendationTrace` persistente.

Aceptación:
- el sistema explica por qué seleccionó un sistema (score + reglas aplicadas).

### Fase 7 — Selección comercial de productos
Entregables:
- resolución `MaterialTecnico -> ProductoComercial(Material)`.
- tres escenarios comerciales (Premium/Balanceado/Economico).
- `ProductoPrecioHistorico` para precios versionables.

Aceptación:
- 3 propuestas comparables para un mismo diagnóstico/sistema.

### Fase 8 — Integración APU sin duplicidad
Entregables:
- `AsignacionRecurso.source = TEMPLATE | MANUAL | EXPERTO`.
- política de override sin doble conteo.
- ajuste de motor APU por origen.

Aceptación:
- receta + manual + experto no duplica partidas.

### Fase 9 — Snapshots técnicos, memoria y versionado
Entregables:
- snapshot al cierre de revisión: precio, rendimiento, dosificación, fórmulas, conversiones.
- memoria técnica automática (Markdown/HTML).
- `SistemaConstructivoVersion` y `ReglaTecnicaVersion` activos por vigencia.

Aceptación:
- proyecto cerrado siempre reproducible, aunque cambie el catálogo.

### Fase 10 — Rendimientos avanzados, alternativas y aprendizaje
Entregables:
- `FactorRendimiento` y ajustes de consumo.
- `SistemaAlternativa` (top-N soluciones).
- `ProjectFeedback` para recalibracion.

Aceptación:
- el sistema entrega alternativas con costo, vida util y costo anual.
- datos de obra real se pueden usar para ajustar factores/pesos versionados.

### Fase 11 — UX multinivel por rol
Entregables:
- vistas diferenciadas para `OBRERO`, `TECNICO`, `INGENIERO`.
- permisos por rol para diagnostico, formulas, validaciones y override.

Aceptación:
- cada rol ve solo el nivel de complejidad necesario sin perder trazabilidad.

## 8) Estrategia de compatibilidad (dual read / dual write)

Durante transición:
- Modo legacy: plantillas actuales (`TemplateInsumo`) siguen operando.
- Modo experto: calcula por `MaterialTecnico` y aterriza a `Material` al final.
- Ambos modos pueden coexistir por proyecto o por plantilla con bandera de versión.

## 9) Riesgos críticos y mitigaciones

- Riesgo: conversiones inconsistentes.
  - Mitigación: grafo de conversión cerrado por tipo + pruebas de coherencia.
- Riesgo: fórmulas inseguras o no deterministas.
  - Mitigación: parser seguro, sandbox, lista blanca y validación previa.
- Riesgo: recomendaciones inestables.
  - Mitigación: separar restricciones duras de score blando y versionar pesos.
- Riesgo: incompatibilidades químicas omitidas.
  - Mitigación: compatibilidad obligatoria antes de aprobar sistema.
- Riesgo: decisiones no auditables ante cliente/supervision.
  - Mitigación: `RecommendationTrace` obligatorio por diagnostico.
- Riesgo: deriva de precios y rendimientos en el tiempo.
  - Mitigación: historial de precios + versionado tecnico por vigencia.

## 10) Decisiones que debemos cerrar ya

1) Convención oficial de unidades base por categoría técnica.
2) DSL de reglas/restricciones (JSON estructurado recomendado para auditar).
3) Política de scoring y pesos iniciales por segmento (industrial, residencial, comercial).
4) Política de precio para selección comercial (ultimo suministro, proveedor preferido, fallback).
5) Criterio de bloqueo por validación técnica (`ERROR` bloquea, `WARNING` permite con justificación).
6) Estrategia de recalibración con feedback (manual asistida vs automática controlada).

## 11) Estandar de programacion modular y documentada (obligatorio)

Para garantizar mantenimiento futuro por cualquier programador/IDE, este plan adopta practicas obligatorias de ingenieria de software.

### 11.1 Arquitectura modular por dominios
- Estructurar backend por modulos de dominio:
  - `catalogo/` (MaterialTecnico, ProductoComercial, Unidad)
  - `ingenieria/` (SistemaConstructivo, SistemaCapa, VariableTecnica, Compatibilidad)
  - `diagnostico/` (Patologia, Diagnostico, Reglas)
  - `motor/` (MotorVariables, MotorCompatibilidad, MotorRecomendacion, MotorProductos)
  - `costos/` (APU, asignaciones, snapshots)
- Separar capas tecnicas por modulo:
  - `domain` (entidades y reglas de negocio)
  - `application` (casos de uso)
  - `infrastructure` (Prisma, HTTP, adapters)
  - `interfaces` (controllers/routes/DTOs)
- Prohibir logica de negocio compleja en controladores HTTP.

### 11.2 Contratos y tipado fuerte
- Definir DTOs de entrada/salida por endpoint y versionarlos cuando cambien.
- Validar payloads de API con esquema (ej. Zod o equivalente).
- Evitar `any` en modulos nuevos; usar tipos explicitos y utilitarios compartidos.
- Establecer errores de dominio tipados (no solo `throw Error` generico).

### 11.3 Documentacion viva del codigo
- Cada modulo debe incluir `README.md` con:
  - objetivo
  - flujo
  - entidades
  - contratos de API/eventos
  - ejemplos minimos
- Mantener `ADR` (Architecture Decision Records) para decisiones clave:
  - parser de formulas
  - DSL de reglas
  - politica de scoring
  - estrategia de conversion de unidades
- Documentar modelos Prisma con comentarios breves en campos no obvios.

### 11.4 Estandar de pruebas
- Cobertura minima por modulo critico:
  - `motor/` >= 85% lineas/ramas
  - `ingenieria/diagnostico/` >= 75%
- Tipos de pruebas obligatorias:
  - unitarias (formulas, conversiones, scoring, compatibilidad)
  - integracion (API + Prisma)
  - regresion de APU (fixtures comparables legacy vs experto)
- Crear fixtures canonicos:
  - dosificaciones 1:2, 1:3, 1:4
  - conversiones gal<->L, saco<->kg
  - casos compatibles/incompatibles de materiales

### 11.5 Observabilidad y trazabilidad tecnica
- Logging estructurado por request con `correlationId`.
- Auditoria de decisiones del motor experto:
  - reglas aplicadas
  - score por sistema
  - bloqueos de compatibilidad
  - conversiones ejecutadas
- Exponer modo explicacion para soporte tecnico (debug trace del diagnostico).

### 11.6 Calidad automatizada y CI
- Pipeline CI obligatorio con gates:
  - lint
  - typecheck
  - tests
  - migraciones en entorno efimero
- Politica de ramas/PR:
  - no merge sin tests verdes
  - no merge sin actualizacion de docs del modulo afectado
  - changelog tecnico por release

### 11.7 Convenciones para facilitar mantenimiento en cualquier IDE
- Estructura de carpetas estable y predecible.
- Nombres de funciones/clases orientados a dominio (no abreviaturas opacas).
- Limites de complejidad por funcion (extraer metodos cuando crezca).
- Evitar dependencias circulares entre modulos.
- Mantener scripts reproducibles de bootstrap y seed tecnico.

### 11.8 Definicion de terminado por fase (DoD)
Cada fase del plan se considera terminada solo si cumple:
- Entregable funcional aprobado.
- Documentacion de modulo actualizada.
- ADR registrada si hubo decision arquitectonica.
- Pruebas unitarias/integracion agregadas y verdes en CI.
- Telemetria/logs de decisiones disponibles para soporte.

## 12) Matriz de gobernanza tecnica por fase

- Fase 0-1:
  - crear estructura modular base y convenciones.
  - documentar contratos iniciales de catalogo/unidades.
- Fase 2-4:
  - aplicar ADRs de motor DAG, formulas seguras y compatibilidad.
  - incorporar suites de regresion tecnica.
- Fase 5-8:
  - auditoria completa de decisiones del motor de recomendacion.
  - consolidar manual tecnico de mantenimiento.
- Fase 9-11:
  - gobierno de versionado tecnico y precios historicos.
  - cierre de UX multinivel y aprendizaje operativo.

---

## Veredicto técnico
El plan inicial era correcto para arrancar. Esta version v2 lo convierte en ruta de **sistema experto real**, porque incorpora de forma obligatoria:

- funciones técnicas,
- unidades/conversiones universales,
- grafo de variables,
- compatibilidad química/técnica,
- recomendación por restricciones + scoring,
- biblioteca de patologías,
- snapshots tecnicos reproducibles.

Con esta actualización, el plan tambien cubre de forma explícita:

- validación técnica automática pre-APU,
- rendimientos avanzados por factores,
- versionado de sistemas/reglas/fórmulas,
- trazabilidad explicable de decisiones,
- alternativas automáticas comparables,
- historial de precios desacoplado,
- UX multinivel por rol,
- bucle de aprendizaje de obra real.

Adicionalmente, incorpora un estandar de desarrollo **modular, tipado, probado y documentado** para asegurar mantenibilidad futura por cualquier equipo o IDE.

## 13) Plan acelerado de 1 semana (MVP experto operando)

Objetivo: tener DALCA-METRIX corriendo en 7 dias con capacidades expertas minimas reales, sin romper APU legacy.

### 13.1 Alcance MVP obligatorio (Semana 1)
Incluye:
- Diagnostico basico + patologias basicas.
- Recomendacion por restricciones + scoring simple.
- Unidades/conversiones base (L, gal, kg, saco, m2, m3).
- Variables DAG minimas para caso cementicio/aditivos.
- Compatibilidad material basica (tabla + bloqueo INCOMPATIBLE).
- Generacion de escenario Premium/Balanceado/Economico.
- APU integrado con `source = EXPERTO` sin duplicidad.
- Recommendation trace (explicacion corta de por que eligio sistema).

Se difiere a post-semana:
- aprendizaje automatico avanzado,
- UX multinivel completa,
- versionado historico completo de reglas/sistemas,
- motor de vida util avanzado (se deja formula inicial simple opcional).

### 13.2 Criterio de exito de la semana
Demo operativa end-to-end:
1) cargar diagnostico,
2) recomendar sistema,
3) calcular consumos,
4) resolver productos,
5) generar APU,
6) mostrar explicacion de seleccion.

### 13.3 Ruta diaria (D1 a D7)

#### Dia 1 - Hoy: Base tecnica y datos minimos
- Crear/ajustar schema para:
  - `MaterialTecnico`, `FuncionTecnica`, `Unidad`, `ConversionUnidad`
  - campos en `Material`: `materialTecnicoId`, `prioridadProveedor`
- Seed minimo:
  - 10 materiales tecnicos,
  - 20 productos comerciales mapeados,
  - unidades y conversiones base.
- Entregable: API de catalogo tecnico responde y no rompe APU legacy.

#### Dia 2: Diagnostico + reglas + scoring
- Crear `Diagnostico`, `Patologia`, `DiagnosticoPatologia`, `ReglaTecnica`.
- Implementar motor de restricciones duras + scoring simple.
- Entregable: endpoint recomienda top 3 sistemas candidatos con score.

#### Dia 3: Variables DAG + formulas seguras
- Implementar motor DAG para variables criticas:
  - `VolumenMortero`, `CementoKg`, `ArenaKg`, `AditivoKg`.
- Integrar parser seguro (sin `eval`/`new Function`).
- Entregable: recalc consistente al cambiar area/espesor/dosificacion.

#### Dia 4: Compatibilidad + validacion tecnica minima
- Tabla `CompatibilidadMaterial` + bloqueo de incompatibles.
- Validaciones minimas:
  - espesor minimo,
  - humedad maxima,
  - pendiente minima.
- Entregable: no permite aprobar sistema invalido.

#### Dia 5: Motor de productos + 3 escenarios
- Resolver `MaterialTecnico -> Material` por prioridad/disponibilidad/precio.
- Generar escenarios `Premium`, `Balanceado`, `Economico`.
- Entregable: comparativo de 3 escenarios con costo.

#### Dia 6: Integracion APU y trazabilidad
- Integrar flujo experto en creacion de asignaciones con `source = EXPERTO`.
- Evitar duplicidad con manual/template.
- Persistir `RecommendationTrace`.
- Entregable: APU final con explicacion y sin doble conteo.

#### Dia 7: Hardening + demo + documentacion
- Pruebas de regresion APU legacy vs experto.
- Correccion de bugs criticos.
- Manual corto de operacion y script demo.
- Entregable: release interna lista para uso piloto.

### 13.4 Regla de priorizacion de la semana (muy importante)
Orden estricto:
1) Flujo operativo funcionando.
2) Exactitud tecnica minima validada.
3) Estabilidad del sistema.
4) UX y extras.

Si algo compromete el plazo, se recorta UX antes que motor tecnico.

### 13.5 Riesgos de semana y mitigacion rapida
- Riesgo: migraciones de DB tardan.
  - Mitigacion: minimo schema viable + seeds cortos + no refactor masivo.
- Riesgo: formulas inestables.
  - Mitigacion: limitar set de funciones permitidas para semana 1.
- Riesgo: duplicidad APU.
  - Mitigacion: bloquear mezcla conflictiva por `source` desde el primer dia de integracion.

### 13.6 Definicion de listo para arrancar hoy
- Plan aprobado.
- Decisiones cerradas hoy:
  - DSL de reglas (JSON simple),
  - conversiones oficiales base,
  - politica de escenario (Premium/Balanceado/Economico).
- Inicio inmediato: Dia 1 (schema + seed + endpoint minimo).
