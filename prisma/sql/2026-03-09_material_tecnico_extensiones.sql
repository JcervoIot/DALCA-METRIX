-- Sprint 1: Extensiones de MaterialTecnico y enlace comercial en Material

ALTER TABLE "MaterialTecnico"
  ADD COLUMN IF NOT EXISTS "code" TEXT,
  ADD COLUMN IF NOT EXISTS "nombreGenerico" TEXT,
  ADD COLUMN IF NOT EXISTS "tipoInsumo" TEXT,
  ADD COLUMN IF NOT EXISTS "baseQuimica" TEXT,
  ADD COLUMN IF NOT EXISTS "densidad" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "esKit" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS "activo" BOOLEAN NOT NULL DEFAULT TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS "MaterialTecnico_code_key"
  ON "MaterialTecnico" ("code")
  WHERE "code" IS NOT NULL;

ALTER TABLE "Material"
  ADD COLUMN IF NOT EXISTS "materialTecnicoId" TEXT,
  ADD COLUMN IF NOT EXISTS "prioridadProveedor" INT,
  ADD COLUMN IF NOT EXISTS "unidadPresentacionId" TEXT,
  ADD COLUMN IF NOT EXISTS "precioReferencial" DOUBLE PRECISION;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Material_materialTecnicoId_fkey'
  ) THEN
    ALTER TABLE "Material"
      ADD CONSTRAINT "Material_materialTecnicoId_fkey"
      FOREIGN KEY ("materialTecnicoId") REFERENCES "MaterialTecnico"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Material_unidadPresentacionId_fkey'
  ) THEN
    ALTER TABLE "Material"
      ADD CONSTRAINT "Material_unidadPresentacionId_fkey"
      FOREIGN KEY ("unidadPresentacionId") REFERENCES "Unidad"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "idx_material_materialTecnicoId"
  ON "Material" ("materialTecnicoId");

CREATE INDEX IF NOT EXISTS "idx_material_prioridadProveedor"
  ON "Material" ("prioridadProveedor");
