# 7. Distribuidores (`distributors`)

## Objetivo del modulo

Administrar proveedores y su informacion comercial para alimentar precios de insumos.

## Entradas principales

- Nombre, origen, contacto, telefono, email, ubicacion.

## Endpoints usados

- `GET /api/distribuidores`
- `POST /api/distribuidores`
- `PUT /api/distribuidores/:id`
- `DELETE /api/distribuidores/:id`
- Relacion indirecta por `POST /api/suministros` desde modulo de `Insumos`.

## Como se relaciona con otros menus

- Con `Insumos`: cada distribuidor publica ofertas para materiales.
- Con `Diagnostico Experto`: los escenarios comerciales usan disponibilidad/costos por proveedor.
- Con `Proyectos` y `Tablero Ejecutivo`: afectan el costo final al cambiar precios de compra.

## Flujo operativo entre menus

1. Crear distribuidor.
2. Asociar ofertas en `Insumos`.
3. Ejecutar escenarios comerciales expertos.
4. Validar efecto en costo de proyecto.
