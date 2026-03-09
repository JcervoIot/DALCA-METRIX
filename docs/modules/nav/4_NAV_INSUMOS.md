# 4. Insumos (`materials`)

## Objetivo del modulo

Administrar el catalogo tecnico/comercial de materiales que se usan en plantillas, tareas y motor experto.

## Entradas principales

- Datos tecnicos: categoria, unidad, contenido, rendimiento, tipo de rendimiento.
- Datos comerciales: marca, descripcion, precio referencial.
- Vinculos de oferta por distribuidor (`suministros`).

## Endpoints usados

- `GET /api/materials`
- `POST /api/materials`
- `PUT /api/materials/:id`
- `DELETE /api/materials/:id`
- `POST /api/suministros`

## Como se relaciona con otros menus

- Con `Distribuidores`: un insumo puede tener multiples ofertas de distribuidores.
- Con `Plantillas Maestras`: se seleccionan materiales para formulas de consumo.
- Con `Proyectos`: impacta costos reales por actividad.
- Con `Diagnostico Experto`: la capa comercial elige productos desde este catalogo.
- Con `Tablero Ejecutivo`: sus costos se reflejan en indicadores globales.

## Flujo operativo entre menus

1. Crear/actualizar insumos.
2. Asociar ofertas de distribuidores.
3. Vincularlos a plantillas maestras.
4. Ejecutar proyectos y validar impacto en costos.
