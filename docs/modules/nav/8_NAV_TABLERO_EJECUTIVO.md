# 8. Tablero Ejecutivo (`dashboard`)

## Objetivo del modulo

Consolidar vista gerencial del sistema: volumen de proyectos, actividad operativa y estado general de costos.

## Entradas principales

- Conteos cargados por `loadInitialData`: proyectos, insumos, personal, etc.
- Seleccion de proyecto para abrir detalle en `Proyectos`.
- Log de eventos del sistema.

## Endpoints usados

- No agrega endpoints propios; depende de la data inicial de:
- `GET /api/projects`
- `GET /api/materials`
- `GET /api/equipment`
- `GET /api/templates`
- `GET /api/personal`
- `GET /api/distribuidores`
- `GET /api/especialidades`

## Como se relaciona con otros menus

- Con `Proyectos`: permite saltar a proyecto seleccionado para gestion.
- Con todos los catalogos: resume el estado global operativo.
- Con `Diagnostico Experto`: refleja indirectamente trazas y cambios de costos aplicados.

## Flujo operativo entre menus

1. Revisar estado general en tablero.
2. Entrar a proyecto/modulo con desviacion o pendiente.
3. Ejecutar ajustes en catalogo o obra.
4. Volver a tablero para verificar mejora.
