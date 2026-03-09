-- Historical normalization for Material catalog values.
-- Safe to run multiple times.

BEGIN;

UPDATE "Material"
SET
  "marca" = NULLIF(REGEXP_REPLACE(UPPER(TRIM(COALESCE("marca", ''))), '\s+', ' ', 'g'), ''),
  "unidadComercial" = NULLIF(REGEXP_REPLACE(UPPER(TRIM(COALESCE("unidadComercial", ''))), '\s+', ' ', 'g'), ''),
  "categoria" = NULLIF(REGEXP_REPLACE(UPPER(TRIM(COALESCE("categoria", ''))), '\s+', ' ', 'g'), ''),
  "familiaTecnica" = NULLIF(REGEXP_REPLACE(UPPER(TRIM(COALESCE("familiaTecnica", ''))), '\s+', ' ', 'g'), ''),
  "subfamiliaTecnica" = NULLIF(REGEXP_REPLACE(UPPER(TRIM(COALESCE("subfamiliaTecnica", ''))), '\s+', ' ', 'g'), ''),
  "unidadMedida" = CASE UPPER(TRIM(COALESCE("unidadMedida", '')))
    WHEN 'KG' THEN 'KG'
    WHEN 'KILO' THEN 'KG'
    WHEN 'KILOGRAMO' THEN 'KG'
    WHEN 'KILOGRAMA' THEN 'KG'
    WHEN 'LT' THEN 'LT'
    WHEN 'L' THEN 'LT'
    WHEN 'LITRO' THEN 'LT'
    WHEN 'LITROS' THEN 'LT'
    WHEN 'UND' THEN 'UND'
    WHEN 'UNIDAD' THEN 'UND'
    WHEN 'UNIDADES' THEN 'UND'
    ELSE 'KG'
  END,
  "rolRecetaSugerido" = CASE UPPER(TRIM(COALESCE("rolRecetaSugerido", '')))
    WHEN '' THEN NULL
    WHEN 'BASE' THEN 'BASE'
    WHEN 'DEP' THEN 'DEPENDIENTE'
    WHEN 'DEPENDIENTE' THEN 'DEPENDIENTE'
    WHEN 'MOD' THEN 'MODIFICADOR'
    WHEN 'MODIFICADOR' THEN 'MODIFICADOR'
    WHEN 'ACTIVADOR' THEN 'ACTIVADOR'
    WHEN 'CONSUMIBLE' THEN 'CONSUMIBLE'
    WHEN 'HERRAMIENTA' THEN 'HERRAMIENTA'
    ELSE UPPER(TRIM("rolRecetaSugerido"))
  END,
  "prioridadProveedor" = CASE
    WHEN "prioridadProveedor" IS NULL THEN NULL
    WHEN "prioridadProveedor" < 1 THEN 1
    WHEN "prioridadProveedor" > 999 THEN 999
    ELSE "prioridadProveedor"
  END;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'Material'
      AND column_name = 'rolRecetaSugeridoId'
  )
  AND EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_name = 'MaterialRolReceta'
  ) THEN
    UPDATE "Material" m
    SET "rolRecetaSugeridoId" = r."id"
    FROM "MaterialRolReceta" r
    WHERE r."codigo" = UPPER(TRIM(COALESCE(m."rolRecetaSugerido", '')));
  END IF;
END $$;

COMMIT;
