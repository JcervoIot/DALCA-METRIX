ALTER TABLE "Material"
ADD COLUMN IF NOT EXISTS "tipoRendimiento" TEXT NOT NULL DEFAULT 'M2_UNIDAD';

UPDATE "Material"
SET "tipoRendimiento" = 'M2_UNIDAD'
WHERE "tipoRendimiento" IS NULL OR "tipoRendimiento" = '';
