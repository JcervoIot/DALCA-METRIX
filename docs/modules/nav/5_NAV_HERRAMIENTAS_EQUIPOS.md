# 5. Herramientas/Equipos (`equipment`)

## Objetivo del modulo

Administrar el catalogo de herramientas y equipos usados por plantillas y tareas de proyecto.

## Entradas principales

- Codigo, nombre y categoria.
- Tarifa diaria/costo dia.
- Tipo de pertenencia (alquilado, propio, etc).
- Descripcion tecnica.

## Endpoints usados

- `GET /api/equipment`
- `POST /api/equipment`
- `PUT /api/equipment/:id`
- `DELETE /api/equipment/:id`

## Como se relaciona con otros menus

- Con `Plantillas Maestras`: define herramientas minimas por plantilla.
- Con `Proyectos`: las tareas pueden heredar o asignar equipo.
- Con `Tablero Ejecutivo`: sus costos afectan el total del proyecto.

## Flujo operativo entre menus

1. Registrar equipos en catalogo.
2. Asociarlos a plantillas maestras.
3. Revisar su uso en actividades de proyecto.
4. Ajustar tarifas para reflejar costo real.
