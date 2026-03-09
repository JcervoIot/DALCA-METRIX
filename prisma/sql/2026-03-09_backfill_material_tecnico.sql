-- Sprint 1: Backfill inicial Material -> MaterialTecnico
-- Crea una referencia tecnica por material cuando no existe mapeo previo.

INSERT INTO "MaterialTecnico" (
  "id",
  "nombre",
  "nombreGenerico",
  "categoria",
  "tipoInsumo",
  "baseQuimica",
  "descripcion",
  "activo"
)
SELECT
  ('mt-auto-' || md5(m."id")) AS "id",
  m."nombre" AS "nombre",
  m."nombre" AS "nombreGenerico",
  COALESCE(NULLIF(m."categoria", ''), 'OTRO') AS "categoria",
  COALESCE(NULLIF(m."rolRecetaSugerido", ''), 'BASE') AS "tipoInsumo",
  'OTRO' AS "baseQuimica",
  m."descripcion",
  COALESCE(m."activo", TRUE) AS "activo"
FROM "Material" m
LEFT JOIN "MaterialTecnico" mt ON mt."id" = m."materialTecnicoId"
WHERE mt."id" IS NULL
ON CONFLICT ("nombre") DO NOTHING;

UPDATE "Material" m
SET "materialTecnicoId" = mt."id"
FROM "MaterialTecnico" mt
WHERE m."materialTecnicoId" IS NULL
  AND mt."nombre" = m."nombre";
