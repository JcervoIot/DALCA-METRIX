# PENDIENTES

## 2026-03-09

- [x] Corregir fórmula de malla en `IMP-002` para evitar sobrecálculo (`ResultadoBase * 1.05` -> `ResultadoBase`).
- [x] Alinear costo unitario de malla en fuente efectiva (`Suministro.precioCompraUSD=100`).
- [ ] Validar en UI 3 casos de área para `IMP-002` (pequeña/media/grande) y registrar evidencia en bitácora.
- [ ] Agregar traza visible por insumo en Asignación (fórmula aplicada, rendimiento, desperdicio, cantidad teórica, cantidad compra).

## 2026-03-06

- [ ] Generar reporte tabular CSV de antes/despues por insumo:
  - `nombre`
  - `categoria`
  - `familiaTecnica`
  - `subfamiliaTecnica`
  - `rolRecetaSugerido`
  - `categoriaId`
  - `familiaTecnicaId`
  - `subfamiliaTecnicaId`
  - `rolRecetaSugeridoId`
