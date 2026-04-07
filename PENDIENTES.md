# PENDIENTES

## 2026-03-26

- [ ] Seguir trabajando el módulo de presupuesto standalone hasta cierre operativo completo.
- [ ] Cuadrar formato de impresión del presupuesto para impresora física:
  - encabezado comercial
  - datos de proyecto/cliente
  - tabla final con totales, IVA, observaciones y mejor paginación
- [ ] Definir salida formal del presupuesto a archivo descargable:
  - estructura final de documento
  - nombre de archivo
  - consistencia visual entre impresión y archivo
- [ ] Implementar exportación del presupuesto a Excel con el detalle real del presupuesto generado, no solo catálogo de insumos.
- [ ] Evaluar exportación adicional a PDF o alternativa equivalente desde frontend/backend según el flujo más estable.
- [ ] Revisar comportamiento de impresión para líneas `PARTIDA_GLOBAL` y materiales mezclados en el mismo presupuesto.
- [ ] Validar punta a punta el flujo: crear presupuesto -> guardar -> reabrir -> imprimir -> exportar archivo -> exportar Excel.

## 2026-03-11

- [ ] Validar en UI la actividad `PRB-MORT-001` en el bloque “Cálculo Automático de Insumos de la Planilla” y confirmar que el cemento queda en rango esperado para 3 casos (espesor bajo/medio/alto).
- [ ] Registrar evidencia en bitácora (capturas + valores): `Area`, `espesor`, `ResultadoBase`, `Cemento`, `Arena`, `Total productos planilla`.
- [ ] Estandarizar nombres de variables de espesor en plantillas de mortero (`esp_min/esp_max` vs `espesor_minimo/espesor_max`) para reducir dependencia de alias.
- [ ] Revisar y limpiar puertos locales ocupados por sesiones previas para volver a usar frontend en `5173` cuando se requiera.
- [ ] Ejecutar smoke de creación/edición de talento humano verificando carnet autoincremental (`DCS-xxxx`) y listado compacto en dos líneas.

## 2026-03-11 (blindaje fórmula/arquetipo + coherencia de medición)

- [x] Normalizar `arquetipo` (Comportamiento Físico) en backend a valores canónicos.
- [x] Bloquear guardado de plantilla cuando `formulaVolumenBase` es inválida (vacía, tokens no resueltos, reglas mínimas por arquetipo).
- [x] Implementar validación MVP de coherencia dimensional de receta de insumos (por `tipoRendimiento`).
- [x] Ajustar enforcement: warnings al guardar plantilla, bloqueo al asignar/actualizar tarea.
- [x] Mejorar en UI el surfacing de errores (`details`) y `warnings` al guardar/actualizar plantillas.

- [ ] Definir y documentar (ADR/spec) la política de validación en 2 fases: diseño (warning) vs ejecución (bloqueo).
- [ ] Cerrar el ejemplo base (LASTOL/cemento/arena/fibra + geometría 100m2 @ 4cm):
  - Aclarar convención “1:3” (masa vs volumen seco) y factor de rendimiento de mezcla.
  - Definir unidades técnicas base por insumo (kg/m3, L/m3, g/m3, % sobre cemento, etc.).
- [ ] Proponer migración e implementación incremental (sin romper datos actuales):
  - Persistir `unidadResultado` en plantillas (hoy se infiere).
  - Introducir `unidadTecnicaBase` + conversiones a unidad comercial (contenido neto, densidad si aplica).
  - Separar cantidad técnica vs cantidad de compra en asignación/costeo.

## 2026-03-09

- [x] Corregir fórmula de malla en `IMP-002` para evitar sobrecálculo (`ResultadoBase * 1.05` -> `ResultadoBase`).
- [x] Alinear costo unitario de malla en fuente efectiva (`Suministro.precioCompraUSD=100`).
- [ ] Validar en UI 3 casos de área para `IMP-002` (pequeña/media/grande) y registrar evidencia en bitácora.
- [ ] Agregar traza visible por insumo en Asignación (fórmula aplicada, rendimiento, desperdicio, cantidad teórica, cantidad compra).
- [ ] Eliminar duplicación de sistema al guardar actividad: actualmente cada guardado vuelve a agregar el mismo sistema a la actividad y queda repetido.
- [ ] Corregir guardado de sistema en actividad: actualmente no persiste correctamente la asignación del sistema al grabar.

## 2026-03-06

- [x] Generar reporte tabular CSV de antes/despues por insumo:
  - `nombre`
  - `categoria`
  - `familiaTecnica`
  - `subfamiliaTecnica`
  - `rolRecetaSugerido`
  - `categoriaId`
  - `familiaTecnicaId`
  - `subfamiliaTecnicaId`
  - `rolRecetaSugeridoId`

## 2026-03-12 (Propuesta: Dosificación / Prioridades)

- Estado hoy: NO avanzamos en código — priorizar diseño, seeds y APIs mínimas.

- Objetivo: permitir generación de presupuestos ahora (overrides manuales) y diseñar motor de dosificación para futuro.

- Pasos propuestos (priorizados):
  1. Analizar requisitos de dosificación y reglas (tipos de regla, unidades técnicas, restricciones).
  2. Diseñar modelo DB `InsumoDosificacionRule` (esquema, scope, prioridad, unidad técnica base).
  3. Extender `AsignacionRecurso` y plan de migración segura (persistir `cantidadTeorica`, `unidadTeorica`, `cantidadComercial`, `unidadComercial`).
  4. Actualizar motor de cálculo (`src/engine/expert-variables.ts`, `src/engine/apu-cost-engine.ts`) para soportar reglas encadenadas y conversiones.
  5. Añadir API endpoints para CRUD de reglas y para override manual de `AsignacionRecurso.cantidadTeorica`.
  6. Implementar UI mínima para editar cantidades teóricas/comerciales (MVP para presupuestos).
  7. Seed catálogo focal: impermeabilizantes y aditivos + conversiones unitarias de ejemplo.
  8. Pruebas E2E y plan de rollout (staging → prod), incluyendo fixtures y smoke tests.

- Notas de decisión rápidas:
  - Prioridad inmediata: 1) endpoint para persistir `cantidadTeorica` + 2) seed de materiales clave.
  - Riesgos: ambigüedades en conversiones (densidad, rendimiento); mitigar con validaciones y límites de ejecución.
  - Estimación: MVP (override + UI mínima + seeds) = 1–3 días; motor completo = 2–3 semanas.

- Acción solicitada: confirmá si querés que pase estos ítems a `TODO` formal (y cuándo empezamos desarrollo).
