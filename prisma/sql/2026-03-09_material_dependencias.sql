-- Sprint 1: Dependencias multi-padre por material tecnico

CREATE TABLE IF NOT EXISTS "MaterialDependencia" (
  "id" TEXT PRIMARY KEY,
  "materialTecnicoId" TEXT NOT NULL,
  "materialTecnicoPadreId" TEXT NOT NULL,
  "fuenteCalculo" TEXT NOT NULL,
  "ratioMezcla" DOUBLE PRECISION,
  "orden" INT NOT NULL DEFAULT 0,
  "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT "MaterialDependencia_materialTecnicoId_fkey"
    FOREIGN KEY ("materialTecnicoId") REFERENCES "MaterialTecnico"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MaterialDependencia_materialTecnicoPadreId_fkey"
    FOREIGN KEY ("materialTecnicoPadreId") REFERENCES "MaterialTecnico"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "MaterialDependencia_unique"
    UNIQUE ("materialTecnicoId", "materialTecnicoPadreId", "fuenteCalculo")
);

CREATE INDEX IF NOT EXISTS "idx_material_dependencia_hijo"
  ON "MaterialDependencia" ("materialTecnicoId");

CREATE INDEX IF NOT EXISTS "idx_material_dependencia_padre"
  ON "MaterialDependencia" ("materialTecnicoPadreId");
