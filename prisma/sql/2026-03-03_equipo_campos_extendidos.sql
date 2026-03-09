ALTER TABLE "Equipo"
  ADD COLUMN IF NOT EXISTS "codigo" TEXT,
  ADD COLUMN IF NOT EXISTS "categoria" TEXT,
  ADD COLUMN IF NOT EXISTS "tarifaDiaria" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "tipoPertenencia" TEXT,
  ADD COLUMN IF NOT EXISTS "descripcion" TEXT;

UPDATE "Equipo"
SET "tarifaDiaria" = COALESCE("tarifaDiaria", "costoDia")
WHERE "tarifaDiaria" IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'Equipo_codigo_key'
  ) THEN
    CREATE UNIQUE INDEX "Equipo_codigo_key" ON "Equipo"("codigo");
  END IF;
END $$;