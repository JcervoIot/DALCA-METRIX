import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });

const classifySql = `
UPDATE "Material" m
SET
  "familiaTecnica" = CASE
    WHEN UPPER(COALESCE(m."categoria", '')) ~ '(CONSTRUCCION|CEMENTO|MORTERO|CEMENTICIO)' THEN 'CEMENTANTE'
    WHEN UPPER(COALESCE(m."categoria", '')) ~ '(ADITIVO)' THEN 'ADITIVO'
    WHEN UPPER(COALESCE(m."categoria", '')) ~ '(IMPERMEABILIZANTE|RECUBRIMIENTO|CRISTALINO)' THEN 'MEMBRANA'
    WHEN UPPER(COALESCE(m."categoria", '')) ~ '(SELLANTE|SELLADOR)' THEN 'SELLADO'
    WHEN UPPER(COALESCE(m."categoria", '')) ~ '(MALLA|TELA|FIBRA)' THEN 'REFUERZO'
    WHEN UPPER(COALESCE(m."categoria", '')) ~ '(ADHESIVO|REPARACION|CURADOR)' THEN 'COMPLEMENTARIO'
    WHEN UPPER(COALESCE(m."categoria", '')) ~ '(AUXILIAR)' THEN 'AUXILIAR'
    ELSE 'COMPLEMENTARIO'
  END,
  "subfamiliaTecnica" = CASE
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(CEMENTO)' THEN 'CEMENTO_PORTLAND'
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(ARENA|PIEDRA)' THEN 'AGREGADO_MINERAL'
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(PLASTOL|TOXEMENT)' THEN 'PLASTIFICANTE_HIDROFUGO'
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(AQUAZERO)' THEN 'MEMBRANA_ACRILICA'
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(VULKEM 35|VULKEM 34)' THEN 'MEMBRANA_POLIURETANO_LIQUIDA'
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(VANDEX)' THEN 'CRISTALINO_CEMENTICIO'
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(EUCOPLUS SMART|EUCOPLUS 1000)' THEN 'RECUBRIMIENTO_CEMENTICIO_FLEXIBLE'
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(VULKEM 116|VULKEM 45|EUCO SISMO)' THEN 'SELLANTE_ELASTOMERICO'
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(MALLA|FIBRA|MAXTEN|EUCONET|EUCOFELT)' THEN 'MALLA_Y_FIBRA_REFUERZO'
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(EPOTOC)' THEN 'ADHESIVO_EPOXICO'
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(CURASEAL)' THEN 'CURADOR_SUPERFICIE'
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(DISOLVENTE)' THEN 'LIMPIEZA_TECNICA'
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(REPAIR)' THEN 'MORTERO_REPARACION'
    ELSE 'GENERAL_TECNICO'
  END,
  "rolRecetaSugerido" = CASE
    WHEN UPPER(COALESCE(m."nombre", '')) ~ '(MALLA|FIBRA|MAXTEN|EUCONET|EUCOFELT)' THEN 'REFUERZO'
    WHEN UPPER(COALESCE(m."categoria", '')) ~ '(ADITIVO)' THEN 'MODIFICADOR'
    WHEN UPPER(COALESCE(m."categoria", '')) ~ '(SELLANTE|SELLADOR)' THEN 'COMPLEMENTARIO'
    WHEN UPPER(COALESCE(m."categoria", '')) ~ '(CURADOR|RECUBRIMIENTO ALIFATICO|PINTURA)' THEN 'ACABADO'
    WHEN UPPER(COALESCE(m."categoria", '')) ~ '(AUXILIAR|ADHESIVO|REPARACION)' THEN 'COMPLEMENTARIO'
    ELSE 'BASE'
  END
WHERE COALESCE(TRIM(m."familiaTecnica"), '') = ''
   OR COALESCE(TRIM(m."subfamiliaTecnica"), '') = ''
   OR COALESCE(TRIM(m."rolRecetaSugerido"), '') = '';
`;

const syncCatalogsSql = `
INSERT INTO "MaterialCategoria" ("id", "nombre")
SELECT DISTINCT 'cat-' || md5(UPPER(TRIM("categoria"))), UPPER(TRIM("categoria"))
FROM "Material"
WHERE TRIM(COALESCE("categoria", '')) <> ''
ON CONFLICT ("nombre") DO NOTHING;

INSERT INTO "MaterialFamiliaTecnica" ("id", "nombre", "categoriaId")
SELECT
  'fam-' || md5(src.nombre) AS id,
  src.nombre,
  src."categoriaId"
FROM (
  SELECT
    UPPER(TRIM(m."familiaTecnica")) AS nombre,
    MIN(c."id") AS "categoriaId"
  FROM "Material" m
  LEFT JOIN "MaterialCategoria" c ON c."nombre" = UPPER(TRIM(m."categoria"))
  WHERE TRIM(COALESCE(m."familiaTecnica", '')) <> ''
  GROUP BY UPPER(TRIM(m."familiaTecnica"))
) src
ON CONFLICT ("nombre") DO UPDATE
SET "categoriaId" = COALESCE(EXCLUDED."categoriaId", "MaterialFamiliaTecnica"."categoriaId");

INSERT INTO "MaterialSubfamiliaTecnica" ("id", "nombre", "familiaId")
SELECT
  'subfam-' || md5(src.nombre) AS id,
  src.nombre,
  src."familiaId"
FROM (
  SELECT
    UPPER(TRIM(m."subfamiliaTecnica")) AS nombre,
    MIN(f."id") AS "familiaId"
  FROM "Material" m
  LEFT JOIN "MaterialFamiliaTecnica" f ON f."nombre" = UPPER(TRIM(m."familiaTecnica"))
  WHERE TRIM(COALESCE(m."subfamiliaTecnica", '')) <> ''
  GROUP BY UPPER(TRIM(m."subfamiliaTecnica"))
) src
ON CONFLICT ("nombre") DO UPDATE
SET "familiaId" = COALESCE(EXCLUDED."familiaId", "MaterialSubfamiliaTecnica"."familiaId");

INSERT INTO "MaterialRolReceta" ("id", "codigo", "nombre")
SELECT DISTINCT
  'rol-' || md5(UPPER(TRIM("rolRecetaSugerido"))) AS id,
  UPPER(TRIM("rolRecetaSugerido")) AS codigo,
  UPPER(TRIM("rolRecetaSugerido")) AS nombre
FROM "Material"
WHERE TRIM(COALESCE("rolRecetaSugerido", '')) <> ''
ON CONFLICT ("codigo") DO UPDATE
SET "nombre" = EXCLUDED."nombre";

UPDATE "Material" m
SET "categoriaId" = c."id"
FROM "MaterialCategoria" c
WHERE c."nombre" = UPPER(TRIM(COALESCE(m."categoria", '')));

UPDATE "Material" m
SET "familiaTecnicaId" = f."id"
FROM "MaterialFamiliaTecnica" f
WHERE f."nombre" = UPPER(TRIM(COALESCE(m."familiaTecnica", '')));

UPDATE "Material" m
SET "subfamiliaTecnicaId" = s."id"
FROM "MaterialSubfamiliaTecnica" s
WHERE s."nombre" = UPPER(TRIM(COALESCE(m."subfamiliaTecnica", '')));

UPDATE "Material" m
SET "rolRecetaSugeridoId" = r."id"
FROM "MaterialRolReceta" r
WHERE r."codigo" = UPPER(TRIM(COALESCE(m."rolRecetaSugerido", '')));
`;

const summarySql = `
SELECT
  COUNT(*)::int AS total,
  COUNT("familiaTecnicaId")::int AS with_familia,
  COUNT("subfamiliaTecnicaId")::int AS with_subfamilia,
  COUNT("rolRecetaSugeridoId")::int AS with_rol
FROM "Material";
`;

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(classifySql);
    await client.query(syncCatalogsSql);
    const summary = (await client.query(summarySql)).rows[0];

    const counts = {
      categorias: (await client.query('SELECT COUNT(*)::int AS n FROM "MaterialCategoria"')).rows[0].n,
      familias: (await client.query('SELECT COUNT(*)::int AS n FROM "MaterialFamiliaTecnica"')).rows[0].n,
      subfamilias: (await client.query('SELECT COUNT(*)::int AS n FROM "MaterialSubfamiliaTecnica"')).rows[0].n,
      roles: (await client.query('SELECT COUNT(*)::int AS n FROM "MaterialRolReceta"')).rows[0].n,
    };

    await client.query("COMMIT");

    console.log("BULK_TAXONOMY_OK", {
      material: summary,
      catalogs: counts,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("BULK_TAXONOMY_ERROR", error?.message || error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
