import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

function parseArgs(argv) {
  const args = {
    baseline: "tmp/db_full_snapshot.json",
    out: "",
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = String(argv[i] || "");
    if (token === "--baseline" && argv[i + 1]) {
      args.baseline = String(argv[i + 1]);
      i += 1;
      continue;
    }
    if (token === "--out" && argv[i + 1]) {
      args.out = String(argv[i + 1]);
      i += 1;
    }
  }

  return args;
}

function nowStamp() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${yyyy}${mm}${dd}-${hh}${mi}${ss}`;
}

function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function toCell(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function asFlatMaterialRow(item) {
  return {
    id: String(item?.id || "").trim(),
    nombre: String(item?.nombre || "").trim(),
    categoria: item?.categoria ?? "",
    familiaTecnica: item?.familiaTecnica ?? "",
    subfamiliaTecnica: item?.subfamiliaTecnica ?? "",
    rolRecetaSugerido: item?.rolRecetaSugerido ?? "",
    categoriaId: item?.categoriaId ?? "",
    familiaTecnicaId: item?.familiaTecnicaId ?? "",
    subfamiliaTecnicaId: item?.subfamiliaTecnicaId ?? "",
    rolRecetaSugeridoId: item?.rolRecetaSugeridoId ?? "",
    activo: item?.activo ?? "",
    marcadoParaBorrar: item?.marcadoParaBorrar ?? "",
  };
}

function extractBaselineMaterials(payload) {
  if (!payload || typeof payload !== "object") return [];

  if (Array.isArray(payload.materials)) return payload.materials.map(asFlatMaterialRow);
  if (Array.isArray(payload?.data?.materials?.value)) {
    return payload.data.materials.value.map(asFlatMaterialRow);
  }
  if (Array.isArray(payload?.data?.materials)) {
    return payload.data.materials.map(asFlatMaterialRow);
  }
  if (Array.isArray(payload)) return payload.map(asFlatMaterialRow);

  return [];
}

function pickBaselineByBestMatch(current, byId, byName) {
  const currentId = String(current?.id || "").trim();
  const currentNameKey = normalizeText(current?.nombre);

  if (currentId && byId.has(currentId)) {
    return byId.get(currentId);
  }

  if (currentNameKey && byName.has(currentNameKey)) {
    return byName.get(currentNameKey);
  }

  return null;
}

function buildOutputPath(outArg) {
  if (outArg && outArg.trim()) return outArg.trim();
  return path.join("logs", `material-taxonomy-before-after-${nowStamp()}.csv`);
}

async function readJsonIfExists(filePath) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const sanitized = raw.replace(/^\uFEFF/, "");
    return JSON.parse(sanitized);
  } catch {
    return null;
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const outPath = buildOutputPath(args.out);

  const baselinePayload = await readJsonIfExists(args.baseline);
  const baselineRows = extractBaselineMaterials(baselinePayload);

  const baselineById = new Map();
  const baselineByName = new Map();
  for (const row of baselineRows) {
    if (row.id) baselineById.set(row.id, row);
    const key = normalizeText(row.nombre);
    if (key && !baselineByName.has(key)) baselineByName.set(key, row);
  }

  const currentRowsRaw = await prisma.material.findMany({
    select: {
      id: true,
      nombre: true,
      categoria: true,
      familiaTecnica: true,
      subfamiliaTecnica: true,
      rolRecetaSugerido: true,
      categoriaId: true,
      familiaTecnicaId: true,
      subfamiliaTecnicaId: true,
      rolRecetaSugeridoId: true,
      activo: true,
      marcadoParaBorrar: true,
    },
    orderBy: { nombre: "asc" },
  });

  const currentRows = currentRowsRaw.map(asFlatMaterialRow);

  const seenBaselineKeys = new Set();
  const mergedRows = [];

  for (const current of currentRows) {
    const before = pickBaselineByBestMatch(current, baselineById, baselineByName);
    if (before?.id) seenBaselineKeys.add(`id:${before.id}`);
    if (before?.nombre) seenBaselineKeys.add(`name:${normalizeText(before.nombre)}`);

    mergedRows.push({ before, after: current });
  }

  // Include materials that existed in baseline but are missing now.
  for (const before of baselineRows) {
    const idKey = before.id ? `id:${before.id}` : "";
    const nameKey = before.nombre ? `name:${normalizeText(before.nombre)}` : "";
    if ((idKey && seenBaselineKeys.has(idKey)) || (nameKey && seenBaselineKeys.has(nameKey))) {
      continue;
    }

    mergedRows.push({ before, after: null });
  }

  mergedRows.sort((a, b) => {
    const left = normalizeText(a?.after?.nombre || a?.before?.nombre || "");
    const right = normalizeText(b?.after?.nombre || b?.before?.nombre || "");
    return left.localeCompare(right);
  });

  const headers = [
    "materialId_actual",
    "materialId_antes",
    "nombre",
    "categoria_antes",
    "categoria_despues",
    "familiaTecnica_antes",
    "familiaTecnica_despues",
    "subfamiliaTecnica_antes",
    "subfamiliaTecnica_despues",
    "rolRecetaSugerido_antes",
    "rolRecetaSugerido_despues",
    "categoriaId_antes",
    "categoriaId_despues",
    "familiaTecnicaId_antes",
    "familiaTecnicaId_despues",
    "subfamiliaTecnicaId_antes",
    "subfamiliaTecnicaId_despues",
    "rolRecetaSugeridoId_antes",
    "rolRecetaSugeridoId_despues",
    "activo_antes",
    "activo_despues",
    "marcadoParaBorrar_antes",
    "marcadoParaBorrar_despues",
  ];

  const lines = [headers.join(",")];

  for (const row of mergedRows) {
    const before = row.before || {};
    const after = row.after || {};

    const values = [
      after.id || "",
      before.id || "",
      after.nombre || before.nombre || "",
      before.categoria || "",
      after.categoria || "",
      before.familiaTecnica || "",
      after.familiaTecnica || "",
      before.subfamiliaTecnica || "",
      after.subfamiliaTecnica || "",
      before.rolRecetaSugerido || "",
      after.rolRecetaSugerido || "",
      before.categoriaId || "",
      after.categoriaId || "",
      before.familiaTecnicaId || "",
      after.familiaTecnicaId || "",
      before.subfamiliaTecnicaId || "",
      after.subfamiliaTecnicaId || "",
      before.rolRecetaSugeridoId || "",
      after.rolRecetaSugeridoId || "",
      before.activo === "" ? "" : String(Boolean(before.activo)),
      after.activo === "" ? "" : String(Boolean(after.activo)),
      before.marcadoParaBorrar === "" ? "" : String(Boolean(before.marcadoParaBorrar)),
      after.marcadoParaBorrar === "" ? "" : String(Boolean(after.marcadoParaBorrar)),
    ];

    lines.push(values.map(toCell).join(","));
  }

  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, `${lines.join("\n")}\n`, "utf8");

  const baselineInfo = baselineRows.length
    ? `${baselineRows.length} materiales baseline desde ${args.baseline}`
    : `sin baseline valido en ${args.baseline}`;

  console.log(`[taxonomy-report] OK -> ${outPath}`);
  console.log(`[taxonomy-report] current=${currentRows.length}, merged=${mergedRows.length}, ${baselineInfo}`);
}

main()
  .catch((err) => {
    console.error(`[taxonomy-report] FAILED: ${err?.message || err}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
