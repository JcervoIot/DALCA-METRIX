-- Sprint 1: Compatibilidad tecnica/quimica entre materiales tecnicos

CREATE TABLE IF NOT EXISTS "MaterialCompatibilidad" (
  "id" TEXT PRIMARY KEY,
  "materialTecnicoAId" TEXT NOT NULL,
  "materialTecnicoBId" TEXT NOT NULL,
  "tipo" TEXT NOT NULL,
  "regla" TEXT,
  "mensaje" TEXT,
  "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT "MaterialCompatibilidad_materialTecnicoAId_fkey"
    FOREIGN KEY ("materialTecnicoAId") REFERENCES "MaterialTecnico"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MaterialCompatibilidad_materialTecnicoBId_fkey"
    FOREIGN KEY ("materialTecnicoBId") REFERENCES "MaterialTecnico"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MaterialCompatibilidad_unique"
    UNIQUE ("materialTecnicoAId", "materialTecnicoBId")
);

CREATE INDEX IF NOT EXISTS "idx_material_compat_a"
  ON "MaterialCompatibilidad" ("materialTecnicoAId");

CREATE INDEX IF NOT EXISTS "idx_material_compat_b"
  ON "MaterialCompatibilidad" ("materialTecnicoBId");
