-- DALCA-METRIX | Propuesta SQL para versionado de plantillas, cierre de presupuesto y snapshots
-- Fecha: 2026-03-03
-- Objetivo: asegurar inmutabilidad, trazabilidad por revisión y cálculo exacto por UO/Proyecto.

BEGIN;

-- =====================================================
-- A) Ajustes mínimos a tablas existentes (jerarquía física)
-- =====================================================

ALTER TABLE "Proyecto"
  ADD COLUMN IF NOT EXISTS "moneda" VARCHAR(10) NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS "estadoPresupuesto" VARCHAR(20) NOT NULL DEFAULT 'BORRADOR', -- BORRADOR | CERRADO
  ADD COLUMN IF NOT EXISTS "revisionActual" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "Espacio"
  ADD COLUMN IF NOT EXISTS "alto" NUMERIC(12,4) NOT NULL DEFAULT 2.40,
  ADD COLUMN IF NOT EXISTS "tipoUO" VARCHAR(50),
  ADD COLUMN IF NOT EXISTS "codigoUO" VARCHAR(50);

ALTER TABLE "Tarea"
  ADD COLUMN IF NOT EXISTS "variableVinculada" VARCHAR(30) NOT NULL DEFAULT 'AREA_PISO', -- AREA_PISO|AREA_PAREDES|VOLUMEN|PERIMETRO|L|A|H
  ADD COLUMN IF NOT EXISTS "templateVersionId" UUID,
  ADD COLUMN IF NOT EXISTS "parametrosOverride" JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS "resultadoBaseSnapshot" NUMERIC(18,6),
  ADD COLUMN IF NOT EXISTS "unidadResultadoBase" VARCHAR(30);

CREATE INDEX IF NOT EXISTS "idx_tarea_template_version" ON "Tarea"("templateVersionId");

-- =====================================================
-- B) Versionado obligatorio de plantillas y recursos APU
-- =====================================================

CREATE TABLE IF NOT EXISTS "ActividadTemplateVersion" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "templateRootId" TEXT NOT NULL,                 -- referencia lógica a ActividadTemplate.id (raíz)
  "version" INTEGER NOT NULL,
  "estado" VARCHAR(20) NOT NULL DEFAULT 'ACTIVA', -- ACTIVA|ARCHIVADA
  "nombre" TEXT NOT NULL,
  "descripcion" TEXT,
  "categoria" TEXT,
  "arquetipo" VARCHAR(30) NOT NULL DEFAULT 'AREA_PISO',
  "variableVinculada" VARCHAR(30) NOT NULL DEFAULT 'AREA_PISO',
  "formulaBase" TEXT NOT NULL,                    -- Ej: Area_Piso * Espesor
  "parametros" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "creadoPor" TEXT,
  CONSTRAINT "uq_template_root_version" UNIQUE ("templateRootId", "version")
);

CREATE INDEX IF NOT EXISTS "idx_template_version_root" ON "ActividadTemplateVersion"("templateRootId", "version" DESC);

CREATE TABLE IF NOT EXISTS "TemplateVersionInsumo" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "templateVersionId" UUID NOT NULL REFERENCES "ActividadTemplateVersion"("id") ON DELETE CASCADE,
  "tipoRecurso" VARCHAR(20) NOT NULL, -- MATERIAL|MANO_OBRA|EQUIPO|CONSUMIBLE
  "materialId" TEXT,
  "personalId" TEXT,
  "equipoId" TEXT,
  "consumibleId" TEXT,
  "formulaConsumo" TEXT NOT NULL,
  "unidad" VARCHAR(30),
  "desperdicioPct" NUMERIC(8,6) NOT NULL DEFAULT 0,
  "precioReferencia" NUMERIC(18,6),
  "moneda" VARCHAR(10) NOT NULL DEFAULT 'USD',
  "observaciones" TEXT,
  CHECK ("desperdicioPct" >= 0),
  CHECK (
    (CASE WHEN "materialId" IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN "personalId" IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN "equipoId" IS NOT NULL THEN 1 ELSE 0 END) +
    (CASE WHEN "consumibleId" IS NOT NULL THEN 1 ELSE 0 END)
    = 1
  )
);

CREATE INDEX IF NOT EXISTS "idx_template_version_insumos" ON "TemplateVersionInsumo"("templateVersionId");

-- FK opcional hacia Tarea.templateVersionId (si ya existe tabla y columna)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name='Tarea' AND column_name='templateVersionId'
  ) THEN
    BEGIN
      ALTER TABLE "Tarea"
      ADD CONSTRAINT "Tarea_templateVersionId_fkey"
      FOREIGN KEY ("templateVersionId") REFERENCES "ActividadTemplateVersion"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END IF;
END $$;

-- =====================================================
-- C) Cierre de presupuesto y revisiones (snapshot inmutable)
-- =====================================================

CREATE TABLE IF NOT EXISTS "ProyectoRevision" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "proyectoId" TEXT NOT NULL REFERENCES "Proyecto"("id") ON DELETE CASCADE,
  "numeroRevision" INTEGER NOT NULL,
  "estado" VARCHAR(20) NOT NULL DEFAULT 'BORRADOR', -- BORRADOR|CERRADA|ANULADA
  "motivo" TEXT,
  "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "cerradoEn" TIMESTAMPTZ,
  "cerradoPor" TEXT,
  "moneda" VARCHAR(10) NOT NULL DEFAULT 'USD',
  "tipoCambio" NUMERIC(18,6),
  CONSTRAINT "uq_proyecto_revision" UNIQUE ("proyectoId", "numeroRevision")
);

CREATE INDEX IF NOT EXISTS "idx_revision_proyecto" ON "ProyectoRevision"("proyectoId", "numeroRevision" DESC);

CREATE TABLE IF NOT EXISTS "RevisionUOSnapshot" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "revisionId" UUID NOT NULL REFERENCES "ProyectoRevision"("id") ON DELETE CASCADE,
  "espacioId" TEXT,
  "nombreUO" TEXT NOT NULL,
  "largo" NUMERIC(18,6) NOT NULL,
  "ancho" NUMERIC(18,6) NOT NULL,
  "alto" NUMERIC(18,6) NOT NULL,
  "perimetro" NUMERIC(18,6) NOT NULL,
  "areaPiso" NUMERIC(18,6) NOT NULL,
  "areaParedes" NUMERIC(18,6) NOT NULL,
  "volumen" NUMERIC(18,6) NOT NULL,
  "totalUO" NUMERIC(18,6) NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS "idx_uo_snapshot_revision" ON "RevisionUOSnapshot"("revisionId");

CREATE TABLE IF NOT EXISTS "RevisionActividadSnapshot" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "revisionUOId" UUID NOT NULL REFERENCES "RevisionUOSnapshot"("id") ON DELETE CASCADE,
  "tareaId" TEXT,
  "templateVersionId" UUID,
  "nombreActividad" TEXT NOT NULL,
  "variableVinculada" VARCHAR(30) NOT NULL,
  "formulaBase" TEXT,
  "parametrosAplicados" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "resultadoBase" NUMERIC(18,6) NOT NULL,
  "totalActividad" NUMERIC(18,6) NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS "idx_actividad_snapshot_uo" ON "RevisionActividadSnapshot"("revisionUOId");

CREATE TABLE IF NOT EXISTS "RevisionInsumoSnapshot" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "revisionActividadId" UUID NOT NULL REFERENCES "RevisionActividadSnapshot"("id") ON DELETE CASCADE,
  "tipoRecurso" VARCHAR(20) NOT NULL,
  "recursoId" TEXT,
  "nombreRecurso" TEXT NOT NULL,
  "formulaConsumo" TEXT,
  "cantidadTeorica" NUMERIC(18,6) NOT NULL,
  "desperdicioPct" NUMERIC(8,6) NOT NULL DEFAULT 0,
  "cantidadReal" NUMERIC(18,6) NOT NULL,
  "precioUnitario" NUMERIC(18,6) NOT NULL,
  "subtotal" NUMERIC(18,6) NOT NULL,
  "moneda" VARCHAR(10) NOT NULL DEFAULT 'USD'
);

CREATE INDEX IF NOT EXISTS "idx_insumo_snapshot_actividad" ON "RevisionInsumoSnapshot"("revisionActividadId");

CREATE TABLE IF NOT EXISTS "RevisionTotalSnapshot" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "revisionId" UUID NOT NULL UNIQUE REFERENCES "ProyectoRevision"("id") ON DELETE CASCADE,
  "totalMateriales" NUMERIC(18,6) NOT NULL DEFAULT 0,
  "totalManoObra" NUMERIC(18,6) NOT NULL DEFAULT 0,
  "totalEquipos" NUMERIC(18,6) NOT NULL DEFAULT 0,
  "totalConsumibles" NUMERIC(18,6) NOT NULL DEFAULT 0,
  "totalProyecto" NUMERIC(18,6) NOT NULL DEFAULT 0,
  "margenUtilidadPct" NUMERIC(8,6),
  "totalConMargen" NUMERIC(18,6)
);

-- =====================================================
-- D) Trigger anti-cambio cuando revisión está cerrada
-- =====================================================

CREATE OR REPLACE FUNCTION prevent_changes_on_closed_revision()
RETURNS trigger AS $$
DECLARE
  v_estado TEXT;
BEGIN
  SELECT "estado" INTO v_estado
  FROM "ProyectoRevision"
  WHERE "id" = COALESCE(NEW."revisionId", OLD."revisionId");

  IF v_estado = 'CERRADA' THEN
    RAISE EXCEPTION 'No se permiten cambios en snapshots de una revisión cerrada';
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
  BEGIN
    CREATE TRIGGER trg_lock_uo_snapshot
    BEFORE INSERT OR UPDATE OR DELETE ON "RevisionUOSnapshot"
    FOR EACH ROW EXECUTE FUNCTION prevent_changes_on_closed_revision();
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    CREATE TRIGGER trg_lock_actividad_snapshot
    BEFORE INSERT OR UPDATE OR DELETE ON "RevisionActividadSnapshot"
    FOR EACH ROW EXECUTE FUNCTION prevent_changes_on_closed_revision();
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    CREATE TRIGGER trg_lock_total_snapshot
    BEFORE INSERT OR UPDATE OR DELETE ON "RevisionTotalSnapshot"
    FOR EACH ROW EXECUTE FUNCTION prevent_changes_on_closed_revision();
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

COMMIT;
