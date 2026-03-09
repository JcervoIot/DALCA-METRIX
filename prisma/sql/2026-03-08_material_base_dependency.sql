-- Adds suggested base-material dependency reference for non-BASE materials

ALTER TABLE "Material"
  ADD COLUMN IF NOT EXISTS "dependeDeMaterialBaseId" text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'Material_dependeDeMaterialBaseId_fkey'
  ) THEN
    ALTER TABLE "Material"
      ADD CONSTRAINT "Material_dependeDeMaterialBaseId_fkey"
      FOREIGN KEY ("dependeDeMaterialBaseId")
      REFERENCES "Material"("id")
      ON UPDATE CASCADE
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "Material_dependeDeMaterialBaseId_idx"
  ON "Material" ("dependeDeMaterialBaseId");
