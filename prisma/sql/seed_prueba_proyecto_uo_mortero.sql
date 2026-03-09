-- Seed de escenario PRUEBA para DALCA-METRIX
-- Objetivo:
-- 1 Proyecto PRUEBA
-- 1 UO "Piso Cocina" (L=3m, A=3m, H=5m)
-- 1 Planilla Maestra (ActividadTemplate) "Mortero Nivelador de Piso"
-- 1 Actividad (Tarea) "Mortero nivelador" con espesor_max=3cm y espesor_minimo=2cm
-- Insumos: Cemento Gris, Arena Lavada, Plastol 3500
-- Cuadrilla: 4 obreros + 1 supervisor
-- Duración: 3 días
-- Desperdicio: 10%

BEGIN;

-- =========================================================
-- 0) LIMPIEZA CONTROLADA (solo datos PRUEBA)
-- =========================================================

-- Elimina tareas y dependencias del proyecto de prueba previo
DELETE FROM "DependenciaTarea"
WHERE "predecesoraId" IN (
  SELECT t."id"
  FROM "Tarea" t
  JOIN "Espacio" e ON e."id" = t."espacioId"
  JOIN "Proyecto" p ON p."id" = e."proyectoId"
  WHERE p."nombre" = 'PRUEBA - APU MORTERO NIVELADOR'
)
OR "sucesoraId" IN (
  SELECT t."id"
  FROM "Tarea" t
  JOIN "Espacio" e ON e."id" = t."espacioId"
  JOIN "Proyecto" p ON p."id" = e."proyectoId"
  WHERE p."nombre" = 'PRUEBA - APU MORTERO NIVELADOR'
);

DELETE FROM "CuadrillaTarea"
WHERE "tareaId" IN (
  SELECT t."id"
  FROM "Tarea" t
  JOIN "Espacio" e ON e."id" = t."espacioId"
  JOIN "Proyecto" p ON p."id" = e."proyectoId"
  WHERE p."nombre" = 'PRUEBA - APU MORTERO NIVELADOR'
);

DELETE FROM "AsignacionPersonal"
WHERE "tareaId" IN (
  SELECT t."id"
  FROM "Tarea" t
  JOIN "Espacio" e ON e."id" = t."espacioId"
  JOIN "Proyecto" p ON p."id" = e."proyectoId"
  WHERE p."nombre" = 'PRUEBA - APU MORTERO NIVELADOR'
);

DELETE FROM "AsignacionRecurso"
WHERE "tareaId" IN (
  SELECT t."id"
  FROM "Tarea" t
  JOIN "Espacio" e ON e."id" = t."espacioId"
  JOIN "Proyecto" p ON p."id" = e."proyectoId"
  WHERE p."nombre" = 'PRUEBA - APU MORTERO NIVELADOR'
);

DELETE FROM "Tarea"
WHERE "espacioId" IN (
  SELECT e."id"
  FROM "Espacio" e
  JOIN "Proyecto" p ON p."id" = e."proyectoId"
  WHERE p."nombre" = 'PRUEBA - APU MORTERO NIVELADOR'
);

DELETE FROM "Espacio"
WHERE "proyectoId" IN (
  SELECT p."id"
  FROM "Proyecto" p
  WHERE p."nombre" = 'PRUEBA - APU MORTERO NIVELADOR'
);

DELETE FROM "Proyecto"
WHERE "nombre" = 'PRUEBA - APU MORTERO NIVELADOR';

-- Limpia insumos de la planilla de prueba (si existe)
DELETE FROM "templates_insumos"
WHERE "templateId" IN (
  SELECT "id" FROM "ActividadTemplate" WHERE "codigo" = 'PRB-MORT-001'
);

-- =========================================================
-- 1) INSUMOS BASE (MATERIALES)
-- =========================================================

INSERT INTO "Material" (
  "id", "marca", "nombre", "categoria", "descripcion",
  "unidadComercial", "contenidoNeto", "unidadMedida", "pesoBruto",
  "rendimientoTeorico", "desperdicioSugerido"
)
VALUES (
  'mat-cemento-gris-prb', 'GENERICA', 'Cemento Gris', 'CONSTRUCCION',
  'Cemento para mortero nivelador',
  'SACO', 42.5, 'KG', 42.5,
  NULL, 0.10
)
ON CONFLICT ("nombre")
DO UPDATE SET
  "marca" = EXCLUDED."marca",
  "categoria" = EXCLUDED."categoria",
  "unidadComercial" = EXCLUDED."unidadComercial",
  "contenidoNeto" = EXCLUDED."contenidoNeto",
  "unidadMedida" = EXCLUDED."unidadMedida",
  "pesoBruto" = EXCLUDED."pesoBruto",
  "desperdicioSugerido" = EXCLUDED."desperdicioSugerido";

INSERT INTO "Material" (
  "id", "marca", "nombre", "categoria", "descripcion",
  "unidadComercial", "contenidoNeto", "unidadMedida", "pesoBruto",
  "rendimientoTeorico", "desperdicioSugerido"
)
VALUES (
  'mat-arena-lavada-prb', 'GENERICA', 'Arena Lavada', 'CONSTRUCCION',
  'Arena lavada para mezclas de mortero',
  'M3', 1, 'M3', 1600,
  NULL, 0.10
)
ON CONFLICT ("nombre")
DO UPDATE SET
  "marca" = EXCLUDED."marca",
  "categoria" = EXCLUDED."categoria",
  "unidadComercial" = EXCLUDED."unidadComercial",
  "contenidoNeto" = EXCLUDED."contenidoNeto",
  "unidadMedida" = EXCLUDED."unidadMedida",
  "pesoBruto" = EXCLUDED."pesoBruto",
  "desperdicioSugerido" = EXCLUDED."desperdicioSugerido";

INSERT INTO "Material" (
  "id", "marca", "nombre", "categoria", "descripcion",
  "unidadComercial", "contenidoNeto", "unidadMedida", "pesoBruto",
  "rendimientoTeorico", "desperdicioSugerido"
)
VALUES (
  'mat-plastol-3500-prb', 'SIKA', 'Plastol 3500', 'ADITIVO',
  'Aditivo plastificante para mortero',
  'TAMBOR', 200, 'LT', 210,
  NULL, 0.10
)
ON CONFLICT ("nombre")
DO UPDATE SET
  "marca" = EXCLUDED."marca",
  "categoria" = EXCLUDED."categoria",
  "unidadComercial" = EXCLUDED."unidadComercial",
  "contenidoNeto" = EXCLUDED."contenidoNeto",
  "unidadMedida" = EXCLUDED."unidadMedida",
  "pesoBruto" = EXCLUDED."pesoBruto",
  "desperdicioSugerido" = EXCLUDED."desperdicioSugerido";

-- Distribuidor y precios de referencia (usados por motor APU)
INSERT INTO "Distribuidor" (
  "id", "nombre", "origen", "ubicacionBase", "contactoNombre", "telefono", "email", "confiabilidad"
)
VALUES (
  'dist-ferre-materiales-prb',
  'FERRE MATERIALES PRUEBA',
  'NACIONAL',
  'Valencia, Carabobo',
  'Carlos Salcedo',
  '+58-412-000-1111',
  'carlos@ferremateriales-prueba.com',
  5
)
ON CONFLICT ("nombre") DO UPDATE SET
  "telefono" = EXCLUDED."telefono",
  "email" = EXCLUDED."email",
  "contactoNombre" = EXCLUDED."contactoNombre";

INSERT INTO "Suministro" (
  "id", "materialId", "distribuidorId", "precioCompraUSD", "disponibilidad", "fechaUpdate"
)
VALUES (
  'sum-cemento-prb',
  (SELECT "id" FROM "Material" WHERE "nombre" = 'Cemento Gris' LIMIT 1),
  (SELECT "id" FROM "Distribuidor" WHERE "nombre" = 'FERRE MATERIALES PRUEBA' LIMIT 1),
  9.80,
  true,
  now()
)
ON CONFLICT ("materialId", "distribuidorId")
DO UPDATE SET
  "precioCompraUSD" = EXCLUDED."precioCompraUSD",
  "disponibilidad" = EXCLUDED."disponibilidad",
  "fechaUpdate" = now();

INSERT INTO "Suministro" (
  "id", "materialId", "distribuidorId", "precioCompraUSD", "disponibilidad", "fechaUpdate"
)
VALUES (
  'sum-arena-prb',
  (SELECT "id" FROM "Material" WHERE "nombre" = 'Arena Lavada' LIMIT 1),
  (SELECT "id" FROM "Distribuidor" WHERE "nombre" = 'FERRE MATERIALES PRUEBA' LIMIT 1),
  18.00,
  true,
  now()
)
ON CONFLICT ("materialId", "distribuidorId")
DO UPDATE SET
  "precioCompraUSD" = EXCLUDED."precioCompraUSD",
  "disponibilidad" = EXCLUDED."disponibilidad",
  "fechaUpdate" = now();

INSERT INTO "Suministro" (
  "id", "materialId", "distribuidorId", "precioCompraUSD", "disponibilidad", "fechaUpdate"
)
VALUES (
  'sum-plastol-prb',
  (SELECT "id" FROM "Material" WHERE "nombre" = 'Plastol 3500' LIMIT 1),
  (SELECT "id" FROM "Distribuidor" WHERE "nombre" = 'FERRE MATERIALES PRUEBA' LIMIT 1),
  2.50,
  true,
  now()
)
ON CONFLICT ("materialId", "distribuidorId")
DO UPDATE SET
  "precioCompraUSD" = EXCLUDED."precioCompraUSD",
  "disponibilidad" = EXCLUDED."disponibilidad",
  "fechaUpdate" = now();

-- =========================================================
-- 2) PLANILLA MAESTRA (ACTIVIDAD TEMPLATE)
-- =========================================================

INSERT INTO "CategoriaTecnica" (
  "id", "nombre", "codigo"
)
VALUES (
  'cat-preparacion-prb',
  'PREPARACION',
  'PRP'
)
ON CONFLICT ("nombre")
DO UPDATE SET
  "codigo" = EXCLUDED."codigo";

INSERT INTO "ActividadTemplate" (
  "id", "codigo", "nombre", "descripcion", "categoriaId", "rendimientoM2Dia",
  "costoCuadrillaDia", "arquetipo", "variablesJSON", "formulaVolumenBase"
)
VALUES (
  'tpl-mortero-nivelador-prb',
  'PRB-MORT-001',
  'Planilla Maestra - Mortero Nivelador de Piso',
  'Mortero de nivelación para piso interior',
  (SELECT "id" FROM "CategoriaTecnica" WHERE "nombre" = 'PREPARACION' LIMIT 1),
  20,
  195,
  'VOLUMEN',
  '[{"id":"espesor_minimo","label":"Espesor minimo (cm)"},{"id":"espesor_max","label":"Espesor maximo (cm)"}]',
  'Area * (((espesor_minimo + espesor_max) / 2) / 100)'
)
ON CONFLICT ("codigo")
DO UPDATE SET
  "nombre" = EXCLUDED."nombre",
  "descripcion" = EXCLUDED."descripcion",
  "categoriaId" = EXCLUDED."categoriaId",
  "rendimientoM2Dia" = EXCLUDED."rendimientoM2Dia",
  "costoCuadrillaDia" = EXCLUDED."costoCuadrillaDia",
  "arquetipo" = EXCLUDED."arquetipo",
  "variablesJSON" = EXCLUDED."variablesJSON",
  "formulaVolumenBase" = EXCLUDED."formulaVolumenBase";

-- Receta dinámica con desperdicio 10% integrado en fórmula
-- Fórmulas de ejemplo para mortero:
-- Cemento: 7 sacos por m3 * 1.10
-- Arena: 1.15 m3 por m3 * 1.10
-- Plastol: 1% del peso de cemento (7*42.5 kg por m3) * 1.10

DELETE FROM "templates_insumos"
WHERE "templateId" = (SELECT "id" FROM "ActividadTemplate" WHERE "codigo" = 'PRB-MORT-001' LIMIT 1);

INSERT INTO "templates_insumos" ("id", "templateId", "materialId", "formulaConsumo")
VALUES
(
  'tpl-insumo-cemento-prb',
  (SELECT "id" FROM "ActividadTemplate" WHERE "codigo" = 'PRB-MORT-001' LIMIT 1),
  (SELECT "id" FROM "Material" WHERE "nombre" = 'Cemento Gris' LIMIT 1),
  'ResultadoBase * 7 * 1.10'
),
(
  'tpl-insumo-arena-prb',
  (SELECT "id" FROM "ActividadTemplate" WHERE "codigo" = 'PRB-MORT-001' LIMIT 1),
  (SELECT "id" FROM "Material" WHERE "nombre" = 'Arena Lavada' LIMIT 1),
  'ResultadoBase * 1.15 * 1.10'
),
(
  'tpl-insumo-plastol-prb',
  (SELECT "id" FROM "ActividadTemplate" WHERE "codigo" = 'PRB-MORT-001' LIMIT 1),
  (SELECT "id" FROM "Material" WHERE "nombre" = 'Plastol 3500' LIMIT 1),
  '(ResultadoBase * 7 * 42.5 * 0.01) * 1.10'
);

-- =========================================================
-- 3) PROYECTO + UO + ACTIVIDAD INSTANCIA
-- =========================================================

INSERT INTO "Proyecto" (
  "id", "nombre", "cliente", "ubicacion", "telefonoCliente", "cargoCliente", "encargadoDalca",
  "margenUtilidad", "horarioSemanalDiurno", "horarioSemanalNocturno", "horarioFindeDiurno", "horarioFindeNocturno", "diasSeleccionados"
)
VALUES (
  'proj-prueba-mortero-nivelador',
  'PRUEBA - APU MORTERO NIVELADOR',
  'María Fernanda Quintero',
  'Valencia, Carabobo',
  '+58-414-555-1111',
  'Propietaria',
  'Ing. José Cervantes',
  0.20,
  true,
  false,
  false,
  false,
  '[true,true,true,true,true,false,false]'
);

INSERT INTO "Espacio" (
  "id", "nombre", "area", "perimetro", "ancho", "largo", "proyectoId"
)
VALUES (
  'space-piso-cocina-prb',
  'Piso Cocina',
  9.0,
  12.0,
  3.0,
  3.0,
  'proj-prueba-mortero-nivelador'
);

-- Si existe columna "alto" en tu base, la actualiza a 5m
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'Espacio' AND column_name = 'alto'
  ) THEN
    UPDATE "Espacio"
    SET "alto" = 5.0
    WHERE "id" = 'space-piso-cocina-prb';
  END IF;
END $$;

INSERT INTO "Tarea" (
  "id", "nombre", "espacioId", "templateId", "duracionDias", "valoresDinamicos"
)
VALUES (
  'task-mortero-nivelador-prb',
  'Mortero nivelador',
  'space-piso-cocina-prb',
  (SELECT "id" FROM "ActividadTemplate" WHERE "codigo" = 'PRB-MORT-001' LIMIT 1),
  3,
  '{"espesor_max":3,"espesor_minimo":2}'
);

-- Cuadrilla: 4 obreros + 1 supervisor
INSERT INTO "CuadrillaTarea" (
  "id", "nombre", "costoDia", "cantidadPersonas", "tareaId"
)
VALUES (
  'cuad-mortero-prb',
  'Cuadrilla Mortero (4 obreros + 1 supervisor)',
  195,
  5,
  'task-mortero-nivelador-prb'
);

COMMIT;

-- =========================================================
-- 4) CONSULTAS DE VERIFICACIÓN (ejecutar luego del script)
-- =========================================================
-- SELECT p."nombre" AS proyecto, e."nombre" AS uo, e."largo", e."ancho", e."area", e."perimetro"
-- FROM "Proyecto" p
-- JOIN "Espacio" e ON e."proyectoId" = p."id"
-- WHERE p."id" = 'proj-prueba-mortero-nivelador';
--
-- SELECT t."nombre" AS actividad, t."duracionDias", t."valoresDinamicos", at."codigo", at."formulaVolumenBase"
-- FROM "Tarea" t
-- JOIN "ActividadTemplate" at ON at."id" = t."templateId"
-- WHERE t."id" = 'task-mortero-nivelador-prb';
--
-- SELECT ti."formulaConsumo", m."nombre" AS material
-- FROM "templates_insumos" ti
-- JOIN "Material" m ON m."id" = ti."materialId"
-- WHERE ti."templateId" = (SELECT "id" FROM "ActividadTemplate" WHERE "codigo" = 'PRB-MORT-001');
