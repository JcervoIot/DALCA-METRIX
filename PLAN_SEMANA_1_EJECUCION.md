# Planilla de Ejecucion - Semana 1 (MVP experto)

Fecha inicio: 2026-03-05
Objetivo: tener flujo experto minimo operando en 7 dias sin romper APU legacy.

## 1) Tablero diario

| Dia | Objetivo | Tareas clave | Entregable verificable | Estado |
|---|---|---|---|---|
| D1 | Base tecnica | Schema minimo + seeds + APIs catalogo | Catalogo tecnico operativo + APU intacto | Completado |
| D2 | Diagnostico y scoring | Diagnostico/Patologia/Regla + top-3 sistemas | Endpoint recomendacion con score | Completado |
| D3 | Motor variables | DAG + parser seguro + caso aditivo | Recalculo automatico por cambios | Completado |
| D4 | Validacion y compatibilidad | Reglas de validacion + incompatibilidades | Bloqueo de sistemas invalidos | Completado |
| D5 | Motor comercial | Resolucion de productos + 3 escenarios | Premium/Balanceado/Economico | Completado |
| D6 | Integracion APU | `source=EXPERTO` + anti-duplicidad + trace | APU experto sin doble conteo | Completado |
| D7 | Cierre operativo | Pruebas regresion + bugs + demo | Release piloto interna | Completado |

## 2) Criterios de aceptacion por dia

### D1
- Migraciones aplicadas sin romper endpoints existentes.
- Seed de unidades y conversiones base listo.
- Endpoint de lectura de MaterialTecnico responde.

### D2
- Recomendacion devuelve minimo 3 candidatos con score.
- Restricciones duras descartan sistemas incompatibles.

### D3
- Variables `VolumenMortero`, `CementoKg`, `AditivoKg` recalculan al modificar entrada.
- No se usa `eval` ni `new Function`.

### D4
- Validaciones generan `ERROR/WARNING/INFO`.
- `ERROR` bloquea aprobacion y APU final.

### D5
- Escenarios comparables muestran costo total.
- Prioridad Toxement aplicada en `Premium`.

### D6
- APU marca origen de recursos (`EXPERTO`).
- No hay duplicado de partidas con `MANUAL` o `TEMPLATE`.
- Se guarda trace de decision.

### D7
- Suite minima de regresion verde.
- Demo completa ejecutada en ambiente local.
- Documento de operacion basica actualizado.

## 3) Decisiones cerradas para arrancar hoy
- DSL de reglas: JSON estructurado simple.
- Conversiones oficiales iniciales:
  - 1 gal = 3.78541 L
  - 1 saco cemento = 42.5 kg
- Politica de escenarios:
  - Premium = prioridadProveedor minima (Toxement)
  - Balanceado = prioridad + costo
  - Economico = costo minimo compatible

## 4) Bloqueadores permitidos (escalar inmediato)
- Error de migracion de DB.
- Inconsistencia de unidades base.
- Duplicidad de costos en APU.
- Incompatibilidad quimica no modelada en casos criticos.

## 5) Regla de ejecucion
Si hay tension entre plazo y alcance:
1) preservar flujo tecnico end-to-end,
2) preservar exactitud minima,
3) recortar UX/no criticos.

## 6) Evidencia de avance

### D1 completado
- `GET /api/units` responde `200` con unidades seed (`L`, `gal`, `kg`, `saco`, `m2`, `m3`).
- `GET /api/technical-materials` responde `200` con materiales tecnicos iniciales.
- Bootstrap de tablas MVP experto activo en backend sin romper API legacy.

### D2 completado
- `POST /api/expert/recommendation` responde `200` con top-N recomendado y descartes por restricciones.
- Persistencia de `Diagnostico` activa en cada evaluacion.
- Seed minimo de `Patologia`, `ReglaTecnica` y `SistemaConstructivo` para scoring inicial.

### D3 completado
- Motor DAG implementado en `src/engine/expert-variables.ts` con deteccion de ciclos y orden topologico.
- Endpoint `POST /api/expert/variables/compute` operativo con parser seguro (`mathjs`) sin `eval/new Function`.
- Prueba funcional validada:
  - dosificacion `1:3` => `CementoKg` 1619.9999, `AditivoKg` 12.9599
  - dosificacion `1:4` => `CementoKg` 1259.9999, `AditivoKg` 10.0799
  - el recálculo cambia automaticamente al modificar dosificacion.

### D4 completado
- Endpoint nuevo `POST /api/expert/technical-validation` operativo con salida por severidad `ERROR/WARNING/INFO`.
- Integracion activa en `POST /api/expert/recommendation`:
  - agrega bloque `validacionTecnica` en respuesta,
  - marca sistemas incompatibles como descartados con `validacionTecnica`.
- Pruebas funcionales realizadas:
  - Caso critico (`humedad=9.2`, `pendiente=0.5`, `temperatura=42`, `espesorMm=1.5`): `allowApu=false`, `errors=11`, sistemas bloqueados `sc-pu-vehicular`, `sc-cementicio-flex`, `sc-acrilico-reforzado`.
  - Caso controlado (`humedad=4.5`, `pendiente=2`, `temperatura=28`, `espesorMm=3.5`): `allowApu=true`, `info=1`, sin errores globales bloqueantes.

### D5 completado
- Endpoint nuevo `POST /api/expert/commercial-options` implementado con escenarios:
  - `PREMIUM`: seleccion Toxement cuando exista, con fallback por prioridad/costo.
  - `BALANCEADO`: score ponderado `prioridadProveedor` (65%) + costo (35%).
  - `ECONOMICO`: menor costo compatible.
- El endpoint devuelve por escenario:
  - `total`,
  - `unresolved`,
  - lineas por requerimiento con `selectedProduct`, `alternatives` y `trace` de politica.
- Seeder D5 incorporado en bootstrap experto:
  - mapeo inicial `Material.materialTecnicoId` por reglas de nombre/categoria,
  - asignacion inicial de `prioridadProveedor`,
  - generacion de `Suministro` base cuando faltan precios.
- Pruebas de cierre ejecutadas:
  - Requerimientos tecnicos (`mt-primer-epoxico`, `mt-plastificante-cementicio`, `mt-membrana-pu-autonivelante`) => `unresolved=0`.
  - Totales por escenario:
    - `PREMIUM`: 1655
    - `BALANCEADO`: 1385
    - `ECONOMICO`: 1265
  - Caso adicional (`mt-membrana-pu-autonivelante` + `mt-sellador-pu`) con comparativo consistente:
    - `PREMIUM`: 1300
    - `BALANCEADO`: 910
    - `ECONOMICO`: 910

### D6 completado
- Cambios backend aplicados en `src/server.ts`:
  - Columnas runtime en `AsignacionRecurso`: `source` y `traceId`.
  - Tabla `ExpertDecisionTrace` con indices por `tareaId` y `creadoEn`.
  - Endpoint `POST /api/tasks/:id/apply-expert` para aplicar paquete experto sobre tarea.
  - Endpoints de inspeccion:
    - `GET /api/tasks/:id/resources`
    - `GET /api/tasks/:id/expert-traces`
  - Anti-duplicidad por clave de recurso (`materialId`/`equipoId`) antes de insertar en overlay experto.
- Evidencia E2E en tarea real (`6152f7b5-90c5-4879-a92f-4342dada88e8`):
  - `APPLY_TRACE=aa4f1fcf-fa0c-4e1f-ace6-c23fa576a394`
  - `APPLY_RESOURCES=2`
  - `AFTER_COUNT=2`
  - `EXPERT_COUNT=2`
  - `DUP_KEYS=0`
  - `TRACE_COUNT=1`

### D7 (inicio de ejecucion)
- Se inicia suite automatizada de regresion Semana 1:
  - Script: `scripts/regression-week1.mjs`
  - Comando: `npm run regression:week1`
- Cobertura inicial de la suite:
  - D1: catalogo tecnico y unidades base.
  - D2: recomendacion con minimo de candidatos.
  - D3: recalc de variables (`1:3` vs `1:4`).
  - D4: validacion tecnica bloqueante en caso critico.
  - D5: coherencia de escenarios comerciales.
  - D6: apply-expert, trazabilidad y anti-duplicidad.
- Corrida baseline ejecutada (2026-03-05) con resultado verde:
  - `D1 OK: catalog and units ready`
  - `D2 OK: recommendation candidates=3`
  - `D3 OK: CementoKg 1:3=1620.0000 1:4=1260.0000`
  - `D4 OK: blocking errors=7`
  - `D5 OK: totals P=330 B=200 E=200`
  - `D6 OK: task=6152f7b5-90c5-4879-a92f-4342dada88e8 trace=62d9717a-d568-47ab-b575-53900e5d63cb expert=2 duplicates=0`

### D7 completado (cierre operativo)
- Ejecucion integral validada en esta sesion:
  - Inicio del sistema con task: `Iniciar DALCA-METRIX` (`npm start`).
  - Disponibilidad confirmada:
    - `API_STATUS=200` en `http://127.0.0.1:3002/api/units`
    - `WEB_STATUS=200` en `http://localhost:3000`
  - Regresion automatizada rerun (`npm run regression:week1`) en verde:
    - `D1 OK`
    - `D2 OK`
    - `D3 OK`
    - `D4 OK`
    - `D5 OK`
    - `D6 OK` (trace nuevo: `74026f68-229f-4e6f-bfb9-3b5aed02c217`)
- Estado de release piloto interna: listo para demo funcional de flujo experto MVP.

## 7) Extension posterior a Semana 1 (Objetivo extendido)

### E1 completado - Descomposicion por capas
- Se incorporo tabla runtime `SistemaCapa` en bootstrap experto (`src/server.ts`).
- Seed inicial de capas por sistema base (`sc-pu-vehicular`, `sc-cementicio-flex`, `sc-acrilico-reforzado`).
- Endpoints nuevos:
  - `GET /api/systems/:id/layers`
  - `POST /api/expert/system-breakdown`
- Resultado: el sistema recomendado ahora puede desglosarse tecnicamente por capas con formulas de consumo por capa.

### E2 completado - Memoria tecnica automatica
- Endpoint nuevo:
  - `GET /api/projects/:id/technical-memory`
  - Soporta `?format=markdown` para salida directa en Markdown.
- Contenido generado automaticamente:
  - Diagnostico tecnico mas reciente,
  - Sistemas y capas aplicables,
  - Resumen APU consolidado,
  - Top de recursos valorizados,
  - Estado de revisiones/snapshots.

### E3 trazabilidad de extension
- Auditoria tecnica (`GET /api/expert/migration-status`) ahora reporta:
  - `systemLayersEndpoint`
  - `systemBreakdownEndpoint`
  - `technicalMemoryEndpoint`

### E4 verificacion runtime (post-extension)
- Validacion API realizada en esta sesion sobre `http://127.0.0.1:3002`:
  - `PROJECT_ID=6bbeaec6-0570-41a3-9a3c-0d9fb8dc93e5`
  - `GET /api/systems/sc-pu-vehicular/layers` => `LAYERS_COUNT=3`
  - `POST /api/expert/system-breakdown` (area=120, perimetro=46) => `BREAKDOWN_CAPAS=3`
  - `GET /api/projects/:id/technical-memory` => `MEM_OK_PROJECT=Proyecto Test Beta`, `MEM_OK_SYSTEMS=0`
  - `GET /api/projects/:id/technical-memory?format=markdown` => `MEM_MD_STATUS=200`, `MEM_MD_LEN=852`
  - `GET /api/expert/migration-status`:
    - `FLAG_layers=True`
    - `FLAG_breakdown=True`
    - `FLAG_memory=True`
