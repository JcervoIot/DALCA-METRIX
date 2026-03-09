# 2. Proyectos (`projects`)

## Objetivo del modulo

Gestionar el ciclo de vida de cada obra: datos de proyecto, UDO (espacios), actividades (tareas), recursos y costos.

## Entradas principales

- Datos de proyecto: cliente, ubicacion, horarios.
- UDO: area, perimetro y sub-geometrias.
- Actividades: plantilla asociada, duracion, variables dinamicas.
- Recursos y personal por actividad.

## Endpoints usados

- `GET /api/projects`
- `POST /api/projects`
- `DELETE /api/projects/:id`
- `GET /api/projects/:id/analysis`
- `POST /api/projects/:id/spaces`
- `PUT /api/spaces/:id`
- `DELETE /api/spaces/:id`
- `GET /api/spaces/:id`
- `POST /api/spaces/:id/tasks`
- `PUT /api/tasks/:id`
- `DELETE /api/tasks/:id`

## Como se relaciona con otros menus

- Con `Plantillas Maestras`: instancia plantillas en tareas concretas.
- Con `Insumos`: consume materiales definidos para costos y consumo.
- Con `Herramientas/Equipos`: asigna equipo a actividades.
- Con `Talento Humano`: asigna personal operativo/tecnico.
- Con `Diagnostico Experto`: recibe decisiones y overlays expertos en tareas.
- Con `Tablero Ejecutivo`: es la fuente principal de KPIs.

## Flujo operativo entre menus

1. Crear proyecto.
2. Crear UDO.
3. Asignar actividades basadas en plantillas.
4. Ajustar recursos y personal.
5. Ejecutar diagnostico experto si aplica.
6. Revisar resultado economico en analisis y tablero.
