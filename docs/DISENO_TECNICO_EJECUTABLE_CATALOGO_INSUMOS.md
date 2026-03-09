# Diseno tecnico ejecutable - Catalogo de insumos experto (DALCA-METRIX)

Fecha: 2026-03-09
Estado: Propuesto para ejecucion
Base actual: V3 operativa (MVP experto + APU)

## 1. Objetivo

Implementar el catalogo de insumos en 3 capas (Tecnica, Relacional, Comercial) con compatibilidad hacia atras, sin romper el flujo actual:

`Proyecto -> UO -> Tarea -> APU`

Resultado esperado:
- Calculo tecnico reproducible y trazable.
- Validacion de compatibilidad tecnica/quimica.
- Seleccion comercial explicable por politica (premium/balanceado/economico).

## 2. Principios de implementacion

1. No big-bang. Todo va por fases y feature flags.
2. Formula principal en contexto de receta (`TemplateInsumo`), no en nombre comercial.
3. Catalogo tecnico desacoplado de producto comercial.
4. Cualquier cambio debe mantener `syncTaskAssignments` y `apply-expert` funcionales.
5. Rollback posible por fase.

## 3. Estado actual resumido (confirmado en codigo)

- `Material` mezcla hoy atributos tecnicos y comerciales.
- Dependencia base existe: `dependeDeMaterialBaseId`.
- Tipos de dependencia permitida existen: `tiposDependenciaPermitidos`.
- Rendimiento existe: `tipoRendimiento`, `rendimientoTeorico`, `desperdicioSugerido`.
- Formula de consumo vive en `TemplateInsumo.formulaConsumo`.
- Seleccion comercial ya usa `prioridadProveedor` + costo en escenarios.

## 4. Modelo objetivo (minimo ejecutable)

### 4.1 Capa tecnica (nuevo o consolidado)

Entidad: `MaterialTecnico`
- `id` (uuid)
- `code` (unique)
- `nombreGenerico`
- `tipoInsumo` (BASE, DEPENDIENTE, CONSUMIBLE, HERRAMIENTA)
- `baseQuimica` (EPOXICA, CEMENTICIA, ACUOSA, SOLVENTE, OTRO)
- `unidadBaseId` (FK `Unidad`)
- `densidad` (nullable, kg/l)
- `esKit` (bool)
- `activo`

### 4.2 Capa relacional (constructor)

Entidad: `MaterialDependencia` (nueva, multi-padre)
- `id`
- `materialTecnicoId` (hijo)
- `materialTecnicoPadreId`
- `fuenteCalculo` (GEOMETRIA_UDO, INSUMO_PADRE, CONSTANTE)
- `ratioMezcla` (nullable)
- `orden`

Entidad: `MaterialCompatibilidad` (nueva)
- `id`
- `materialTecnicoAId`
- `materialTecnicoBId`
- `tipo` (COMPATIBLE, INCOMPATIBLE, CONDICIONAL)
- `regla`
- `mensaje`

Nota de precedencia:
- La formula por defecto puede existir en `MaterialTecnico`, pero la formula efectiva de ejecucion es `TemplateInsumo.formulaConsumo`.

### 4.3 Capa comercial (producto comprable)

Entidad: `ProductoComercial` (fase 1 puede mapear a `Material`)
- `id`
- `materialTecnicoId`
- `fabricante`
- `nombreComercial`
- `presentacionComercial`
- `contenidoUnidad`
- `unidadPresentacionId`
- `prioridadProveedor`
- `precioReferencial`
- `activo`

Integracion con existentes:
- `Suministro` sigue siendo la fuente primaria de precio real por distribuidor.
- `precioReferencial` es fallback cuando no haya oferta activa.

## 5. Delta de esquema (Prisma + SQL)

## 5.1 Cambios Prisma (faseados)

Fase A (segura):
- Extender `MaterialTecnico` con: `code`, `nombreGenerico`, `tipoInsumo`, `baseQuimica`, `densidad`, `esKit`, `activo`.
- Crear `MaterialDependencia`.
- Crear `MaterialCompatibilidad`.
- Agregar en `Material` (si no esta en Prisma): `materialTecnicoId`, `prioridadProveedor`, `unidadPresentacionId`.

Fase B:
- Crear `ProductoComercial` formal.
- Mantener `Material` como compat layer temporal.

## 5.2 SQL incremental sugerido

Crear archivos nuevos en `prisma/sql/`:
1. `2026-03-09_material_tecnico_extensiones.sql`
2. `2026-03-09_material_dependencias.sql`
3. `2026-03-09_material_compatibilidad.sql`
4. `2026-03-09_producto_comercial_base.sql`
5. `2026-03-09_backfill_material_producto.sql`

Regla de ejecucion:
- Idempotente (`IF NOT EXISTS`) y con indices desde el inicio.

## 6. Reglas de precedencia funcional (critico)

1. Formula efectiva:
- `TemplateInsumo.formulaConsumo` > `MaterialTecnico.formulaDefault` > fallback por `tipoRendimiento`.

2. Dependencias:
- Multi-padre por `MaterialDependencia`.
- Si hay ciclo, bloquear con error de validacion tecnica.

3. Seleccion comercial:
- Escenario PREMIUM: Toxement preferido, luego `prioridadProveedor`, luego costo.
- Escenario BALANCEADO: score 65% prioridad / 35% costo.
- Escenario ECONOMICO: menor costo unitario compatible.

4. Precio para APU:
- Primero `Suministro` activo.
- Fallback `precioReferencial`.
- Si ninguno existe, warning y subtotal en 0 con traza obligatoria.

## 7. Contratos API (delta)

## 7.1 Catalogo tecnico
- `GET /api/material-tech`
- `POST /api/material-tech`
- `PUT /api/material-tech/:id`
- `POST /api/material-tech/:id/dependencies`
- `POST /api/material-tech/:id/compatibility`

## 7.2 Catalogo comercial
- `GET /api/commercial-products`
- `POST /api/commercial-products`
- `PUT /api/commercial-products/:id`

## 7.3 Validacion experta pre-APU
- `POST /api/expert/technical-validation`

Extensiones de respuesta:
- `compatibilityErrors[]`
- `compatibilityWarnings[]`
- `dependencyGraph` (nodos, aristas, ciclo)

## 8. Cambios backend (src/server.ts)

1. Bootstrap:
- Mover cambios SQL runtime estables al schema Prisma y dejar runtime solo para contingencia.

2. Material create/update:
- Mantener endpoints actuales.
- Agregar mapeo a `materialTecnicoId`.
- Validar integridad de dependencias y compatibilidad base.

3. Motor comercial:
- Mantener politicas actuales.
- Incorporar fallback `precioReferencial`.

4. Auditoria:
- Extender trazas para explicar:
  - Por que producto fue elegido.
  - Por que otro fue descartado (incompatibilidad, inactivo, sin precio, prioridad menor).

## 9. Cambios frontend (src/App.tsx)

1. Modulo Insumos:
- Form tecnico: base quimica, unidad base, densidad, tipo insumo, kit.
- Form comercial: fabricante, presentacion, contenido, prioridad, precio referencial.

2. Plantillas:
- Dejar formula en `TemplateInsumo`.
- Mostrar dependencia multi-padre si aplica.

3. Diagnostico experto:
- Mostrar bloque de compatibilidad (errores/warnings) previo a apply-expert.

## 10. Plan de ejecucion por sprints

Sprint 1 (2-3 dias):
- Prisma schema delta fase A.
- SQL incrementales 1-3.
- Endpoints base `material-tech`.
- Backfill inicial `Material -> MaterialTecnico`.

Sprint 2 (2-3 dias):
- API comercial y fallback de precio referencial.
- UI catalogo tecnico/comercial.
- Validaciones de dependencia y compatibilidad.

Sprint 3 (2-4 dias):
- Integracion completa en `technical-validation` y `commercial-options`.
- Trazas completas + pruebas de regresion.
- Hardening de performance e indices.

## 11. Pruebas obligatorias

## 11.1 Unitarias
- Normalizacion enums (`tipoInsumo`, `baseQuimica`, `fuenteCalculo`).
- Resolucion de precedencia de formula.
- Deteccion de ciclos en dependencias.

## 11.2 Integracion
- Crear material tecnico + producto comercial + suministro.
- Escenarios premium/balanceado/economico con mismo requerimiento.
- Caso sin suministro y con precio referencial.

## 11.3 Regresion
- Ejecutar `npm run regression:week1`.
- Verificar que APU no duplica recursos (`duplicateResourceKeys=0`).

## 12. Criterios de aceptacion

1. No rompe CRUD actual de materiales ni plantillas.
2. Formula por plantilla sigue siendo la efectiva.
3. Existe validacion de compatibilidad antes de apply-expert.
4. Motor comercial responde con traza explicable por escenario.
5. Datos historicos siguen consultables y comparables.

## 13. Rollback por fase

Fase A rollback:
- Deshabilitar feature flags nuevas.
- Mantener lectura/escritura por modelo actual `Material`.

Fase B rollback:
- Revertir routing a `ProductoComercial`.
- Mantener `Material` como source of truth temporal.

Regla:
- Ninguna migracion elimina columnas legacy durante fase de convivencia.

## 14. Feature flags recomendadas

- `FF_MATERIAL_TECH_V1`
- `FF_MATERIAL_COMPAT_V1`
- `FF_COMMERCIAL_PRODUCT_V1`
- `FF_PRICE_FALLBACK_REFERENCIAL`

## 15. Orden exacto de implementacion (checklist)

1. Actualizar Prisma schema (fase A).
2. Generar cliente Prisma.
3. Crear SQL incrementales idempotentes y aplicarlos.
4. Implementar endpoints `material-tech`.
5. Implementar validacion de dependencias + compatibilidad.
6. Integrar fallback `precioReferencial` en motor comercial.
7. Ajustar UI Insumos y Diagnostico.
8. Ejecutar regresion y smoke tests.
9. Documentar trazas y decisiones.
10. Activar flags progresivamente por modulo.

## 16. Decisiones cerradas

- Se mantiene `TemplateInsumo` como lugar principal de formula de consumo.
- `Material` no se rompe en esta etapa; se usa como compat layer.
- Compatibilidad quimica no se modela como tags libres, se normaliza en tabla.
- Se habilita precio referencial solo como fallback, no como fuente primaria.
