-- DALCA-METRIX - Fase 0 MVP experto (Semana 1)
-- Fecha: 2026-03-05
-- Objetivo: crear base tecnica sin romper modelo legacy

BEGIN;

-- 1) Funcion tecnica
CREATE TABLE IF NOT EXISTS "FuncionTecnica" (
  "id" TEXT PRIMARY KEY,
  "nombre" TEXT NOT NULL UNIQUE,
  "descripcion" TEXT,
  "categoria" TEXT,
  "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2) Unidad y conversiones
CREATE TABLE IF NOT EXISTS "Unidad" (
  "id" TEXT PRIMARY KEY,
  "nombre" TEXT NOT NULL UNIQUE,
  "simbolo" TEXT NOT NULL,
  "tipo" TEXT NOT NULL,
  "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "ConversionUnidad" (
  "id" TEXT PRIMARY KEY,
  "unidadOrigenId" TEXT NOT NULL,
  "unidadDestinoId" TEXT NOT NULL,
  "factor" DOUBLE PRECISION NOT NULL,
  "offset" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT "ConversionUnidad_unidadOrigenId_fkey"
    FOREIGN KEY ("unidadOrigenId") REFERENCES "Unidad"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ConversionUnidad_unidadDestinoId_fkey"
    FOREIGN KEY ("unidadDestinoId") REFERENCES "Unidad"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ConversionUnidad_origen_destino_unique"
    UNIQUE ("unidadOrigenId", "unidadDestinoId")
);

-- 3) Material tecnico
CREATE TABLE IF NOT EXISTS "MaterialTecnico" (
  "id" TEXT PRIMARY KEY,
  "nombre" TEXT NOT NULL UNIQUE,
  "categoria" TEXT NOT NULL,
  "funcionTecnicaId" TEXT,
  "unidadBaseId" TEXT,
  "descripcion" TEXT,
  "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT "MaterialTecnico_funcionTecnicaId_fkey"
    FOREIGN KEY ("funcionTecnicaId") REFERENCES "FuncionTecnica"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "MaterialTecnico_unidadBaseId_fkey"
    FOREIGN KEY ("unidadBaseId") REFERENCES "Unidad"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

-- 4) Enlaces en Material (legacy -> producto comercial logico)
ALTER TABLE "Material"
  ADD COLUMN IF NOT EXISTS "materialTecnicoId" TEXT,
  ADD COLUMN IF NOT EXISTS "prioridadProveedor" INT,
  ADD COLUMN IF NOT EXISTS "unidadPresentacionId" TEXT,
  ADD COLUMN IF NOT EXISTS "activo" BOOLEAN NOT NULL DEFAULT TRUE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'Material_materialTecnicoId_fkey'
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
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'Material_unidadPresentacionId_fkey'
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

COMMIT;
