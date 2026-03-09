# 1. Diagnostico Experto (`expert`)

## Objetivo del modulo

Orquestar el flujo experto D2-D6: recomendacion tecnica, calculo de variables, validacion tecnica, analisis comercial y aplicacion a tareas.

## Entradas principales

- Proyecto objetivo (`expertProjectId`).
- Variables de diagnostico: trafico, UV, agua, quimica.
- Requerimientos comerciales en JSON.
- Tarea destino para `apply-expert` (opcional).

## Endpoints usados

- `POST /api/expert/recommendation`
- `POST /api/expert/variables/compute`
- `POST /api/expert/technical-validation`
- `POST /api/expert/commercial-options`
- `POST /api/tasks/:id/apply-expert`
- `GET /api/tasks/:id/resources`
- `GET /api/tasks/:id/expert-traces`
- `GET /api/expert/migration-status`
- `GET /api/projects/:id/expert/diagnostics`

## Como se relaciona con otros menus

- Con `Proyectos`: toma `projectId` y aplica decisiones a tareas reales.
- Con `Plantillas Maestras`: impacta tareas creadas desde plantillas.
- Con `Insumos` y `Distribuidores`: los escenarios comerciales seleccionan productos segun disponibilidad/costo/politica.
- Con `Tablero Ejecutivo`: sus resultados afectan trazas, asignaciones y costos globales.

## Flujo operativo entre menus

1. Seleccionar proyecto creado en `Proyectos`.
2. Ejecutar recomendacion/variables/validacion/comercial.
3. Aplicar escenario balanceado a una tarea del proyecto.
4. Verificar trazas y recursos generados.
5. Confirmar impacto en `Proyectos` y `Tablero Ejecutivo`.
