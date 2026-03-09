# DOCUMENTACION TECNICA V3 - DALCA-METRIX

Fecha: 2026-03-05
Estado: V3 operativa (MVP experto + integracion APU)

## 1. Objetivo de V3
V3 consolida DALCA-METRIX como plataforma de presupuesto tecnico con capa experta integrada.
La meta no es solo catalogar recursos, sino ejecutar decision tecnica/comercial y llevarla a APU con trazabilidad.

V3 incorpora:
- Flujo experto end-to-end (D2-D6): recomendacion, variables, validacion, comercial y apply-expert.
- Integracion APU con source/trace y control anti-duplicidad.
- Auditoria tecnica visible desde UI para validar estado real de migracion.

## 2. Arquitectura V3
### 2.1 Stack
- Frontend: React + TypeScript + Vite (`src/App.tsx`)
- Backend: Express + TypeScript (`src/server.ts`)
- DB: PostgreSQL via Prisma + SQL runtime idempotente
- Motor experto: reglas + DAG de variables + validacion tecnica + motor comercial

### 2.2 Componentes de ejecucion
- API base: `http://127.0.0.1:3002`
- Frontend Vite: `http://localhost:3000` (puede variar por colision de puertos)
- Bootstrap tecnico: `ensureExpertMvpCore()` en `src/server.ts`

## 3. Cambios estructurales V3 (DB)
## 3.1 Modelo base Prisma
Se mantienen entidades nucleares:
- Proyecto, Espacio, Tarea
- ActividadTemplate, TemplateInsumo
- Material, Equipo, Consumible, Personal, Distribuidor, Suministro
- AsignacionRecurso, AsignacionPersonal

Archivo: `prisma/schema.prisma`

## 3.2 Extensiones runtime SQL (V3)
V3 agrega campos/tablas por SQL idempotente en backend:
- `AsignacionRecurso.source` (MANUAL | TEMPLATE | EXPERTO)
- `AsignacionRecurso.traceId`
- `ExpertDecisionTrace` para trazabilidad de decisiones expertas

Archivo: `src/server.ts` (bloque `ensureExpertMvpCore`)

Nota tecnica:
- Estas extensiones no estan declaradas en `schema.prisma` actual.
- Se exponen por SQL directo y endpoints de inspeccion.

## 4. Cambios logicos V3
## 4.1 Overlay experto y anti-duplicidad
En `syncTaskAssignments(...)`:
- Si `source=EXPERTO`, aplica overlay (no borra toda la tarea).
- Antes de insertar, elimina recurso equivalente por clave (`materialId` o `equipoId`) para evitar doble conteo.
- Registra `source` y `traceId` al insertar.

## 4.2 Aplicacion de paquete experto
En `applyExpertPackageToTask(...)`:
- Traduce lineas comerciales seleccionadas a recursos de tarea.
- Persiste traza en `ExpertDecisionTrace`.
- Aplica asignaciones con `source=EXPERTO` y `traceId` compartido.

## 4.3 Auditoria de migracion
Nuevo endpoint:
- `GET /api/expert/migration-status`

Entrega:
- Estado estructural DB (`source`, `traceId`, `ExpertDecisionTrace`, `Diagnostico`).
- Contadores (`asignaciones`, `traces`, `diagnosticos`).
- Estado logico (`duplicateResourceKeys`, `expertAssignmentsWithTrace`, etc.).

## 5. API V3 (modulo experto)
- `POST /api/expert/recommendation`
- `POST /api/expert/variables/compute`
- `POST /api/expert/technical-validation`
- `POST /api/expert/commercial-options`
- `POST /api/tasks/:id/apply-expert`
- `GET /api/tasks/:id/resources`
- `GET /api/tasks/:id/expert-traces`
- `GET /api/expert/migration-status`

Implementacion: `src/server.ts`

## 6. UI V3
Archivo principal: `src/App.tsx`

### 6.1 Flujo en NAV
Orden alineado a operacion V3:
1. Diagnostico Experto
2. Proyectos
3. Plantillas Maestras
4. Insumos
5. Herramientas/Equipos
6. Talento Humano
7. Distribuidores
8. Tablero Ejecutivo

### 6.2 Pantalla Diagnostico Experto
Incluye:
- Estado de Migracion (DB + Codigo)
- Integraciones Estructurales y Logicas V3
- Ejecucion manual de:
  - Recomendacion
  - Variables (DAG)
  - Validacion tecnica
  - Escenarios comerciales
  - Apply-expert a tarea

## 7. Validaciones y evidencia operativa
V3 valida en runtime:
- Fuente experta en asignaciones (`source=EXPERTO`)
- Trazas persistidas (`ExpertDecisionTrace`)
- Anti-duplicidad activa (`duplicateResourceKeys=0` cuando esta sano)

Comando de regresion:
- `npm run regression:week1`

Script:
- `scripts/regression-week1.mjs`

## 8. Operacion recomendada
1. Levantar backend:
- `npm run server`

2. Levantar frontend:
- `npm run dev`

3. Abrir UI:
- `http://localhost:3000`

4. Ir a:
- `Diagnostico Experto` para ejecutar y auditar el flujo completo.

## 9. Riesgos y consideraciones
- Si hay multiples instancias Node/Vite, puede verse UI vieja o puertos alternos.
- V3 depende de bootstrap SQL en arranque; si backend no inicia, no se aplican extensiones runtime.
- Hay drift controlado entre Prisma schema y campos runtime (source/trace/table de traza).

## 10. Estado actual de V3
- D1-D7 ejecutados y cerrados para MVP interno.
- Integracion experta activa en backend y visible en UI.
- Auditoria tecnica integrada para seguimiento continuo en tiempo real.

## 11. Configuracion de entorno
Variables recomendadas para ejecucion local:

Archivo: `.env`

- `DATABASE_URL=...` (conexion principal PostgreSQL)
- `DIRECT_URL=...` (conexion directa para tareas de Prisma/migracion)

Notas:
- `prisma.config.ts` toma `DATABASE_URL` y `DIRECT_URL`.
- Si `DIRECT_URL` no existe en entorno, ajustar estrategia de migracion antes de ejecutar comandos Prisma.
- Para validaciones locales de conectividad usar backend en `http://127.0.0.1:3002`.

## 12. Contratos API minimos (V3)
### 12.1 Recomendacion experta
Endpoint:
- `POST /api/expert/recommendation`

Entrada minima (ejemplo):
```json
{
  "categoria": "IMPERMEABILIZACION",
  "condicion": "HUMEDAD_ASCENDENTE"
}
```

Salida esperada (resumen):
- Recomendacion tecnica priorizada.
- Metadata de soporte (regla/factores).

### 12.2 Variables y validacion
Endpoints:
- `POST /api/expert/variables/compute`
- `POST /api/expert/technical-validation`

Salida esperada (resumen):
- Variables derivadas (DAG) con trazabilidad.
- Resultado de validacion tecnica con flags y mensajes.

### 12.3 Comercial y aplicacion
Endpoints:
- `POST /api/expert/commercial-options`
- `POST /api/tasks/:id/apply-expert`

Efecto esperado de `apply-expert`:
- Inserta/actualiza recursos con `source=EXPERTO`.
- Persiste `traceId` comun para auditoria.
- Evita duplicidad por clave tecnica de recurso.

## 13. Checklist de validacion V3
Checklist rapido para cierre tecnico:

1. Backend arriba en `127.0.0.1:3002`.
2. Frontend consumiendo API correcta.
3. `GET /api/expert/migration-status` sin errores estructurales.
4. `duplicateResourceKeys = 0` en estado logico.
5. Existen asignaciones `source=EXPERTO` con `traceId` valido.
6. Flujo D2-D6 ejecuta completo desde UI (Diagnostico Experto).
7. `npm run regression:week1` finaliza sin fallos criticos.

## 14. Troubleshooting rapido
### 14.1 UI no refleja cambios
- Verificar puerto real de Vite.
- Confirmar que no hay otra instancia vieja en paralelo.
- Hard refresh del navegador tras reinicio backend/frontend.

### 14.2 Endpoints expertos fallan
- Confirmar bootstrap `ensureExpertMvpCore()` ejecutado en arranque.
- Revisar `GET /api/expert/migration-status` para detectar columnas/tablas faltantes.
- Validar variables de entorno DB (`DATABASE_URL`, `DIRECT_URL`).

### 14.3 Duplicidad de recursos
- Revisar resultado de auditoria (`duplicateResourceKeys`).
- Confirmar que la carga experta usa overlay (`source=EXPERTO`) y no insercion ciega.
- Re-ejecutar flujo apply-expert sobre tarea controlada y re-auditar.

## 15. Objetivo extendido (post Semana 1)
### 15.1 Descomposicion por capas
Se incorporo descomposicion tecnica por capas de sistema constructivo:
- Tabla runtime: `SistemaCapa` (bootstrap en backend).
- Endpoint de consulta de capas:
  - `GET /api/systems/:id/layers`
- Endpoint de desglose con formulas por capa:
  - `POST /api/expert/system-breakdown`

### 15.2 Memoria tecnica automatica
Se habilito generacion automatica de memoria tecnica por proyecto:
- Endpoint:
  - `GET /api/projects/:id/technical-memory`
- Formatos:
  - JSON (default)
  - Markdown (`?format=markdown`)

La memoria consolida diagnostico, sistemas/capas, resumen APU, recursos principales y estado de revision.
