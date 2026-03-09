# 3. Plantillas Maestras (`activities`)

## Objetivo del modulo

Centralizar el conocimiento tecnico reusable: formulas, variables, insumos dinamicos y herramientas minimas para actividades tipo.

## Entradas principales

- Nombre y descripcion tecnica de plantilla.
- Formula base (`formulaVolumenBase`).
- Variables (`variablesJSON`).
- Insumos dinamicos (`insumosDinamicos`).
- Herramientas minimas (`herramientasMinimas`).

## Endpoints usados

- `GET /api/templates`
- `POST /api/templates`
- `PUT /api/templates/:id`
- `DELETE /api/templates/:id`

## Como se relaciona con otros menus

- Con `Proyectos`: cada tarea de proyecto referencia una plantilla.
- Con `Insumos`: los insumos dinamicos referencian materiales del catalogo.
- Con `Herramientas/Equipos`: las herramientas minimas referencian equipos del catalogo.
- Con `Diagnostico Experto`: el motor experto se aplica sobre tareas creadas desde estas plantillas.

## Flujo operativo entre menus

1. Definir plantilla maestra.
2. Vincular insumos y herramientas del catalogo.
3. Validar formula y variables.
4. Usar plantilla desde `Proyectos` para crear actividades.
