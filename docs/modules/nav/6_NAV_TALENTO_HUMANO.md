# 6. Talento Humano (`personal`)

## Objetivo del modulo

Gestionar personal tecnico por equipo, nivel y especialidad para su asignacion en tareas.

## Entradas principales

- Nombre, equipo (gestion/supervision/operativo), nivel tecnico.
- Especialidad y certificacion.
- Puntuacion y costo dia.
- Disponibilidad.

## Endpoints usados

- `GET /api/personal`
- `POST /api/personal`
- `GET /api/especialidades`
- `POST /api/especialidades`

## Como se relaciona con otros menus

- Con `Proyectos`: se asigna personal a tareas para costo y ejecucion.
- Con `Plantillas Maestras`: puede usarse como base de personal minimo.
- Con `Tablero Ejecutivo`: su costo acumulado impacta KPIs.

## Flujo operativo entre menus

1. Crear especialidades.
2. Registrar personal.
3. Asignar personal en tareas de proyecto.
4. Revisar impacto de costo y disponibilidad.
