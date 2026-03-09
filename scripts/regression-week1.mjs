#!/usr/bin/env node

const API_BASE = process.env.API_BASE || "http://127.0.0.1:3002";
const TASK_ID_OVERRIDE = process.env.TASK_ID || "";

function fail(message) {
  throw new Error(message);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

async function request(method, path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    fail(`HTTP ${res.status} ${method} ${path}: ${typeof data === "string" ? data : JSON.stringify(data)}`);
  }

  return data;
}

function flattenTasks(projects) {
  const tasks = [];
  for (const project of projects || []) {
    for (const space of project?.espacios || project?.spaces || []) {
      for (const task of space?.tareas || space?.tasks || []) {
        if (task?.id) tasks.push(task);
      }
    }
  }
  return tasks;
}

async function run() {
  const lines = [];
  lines.push(`Running Semana 1 regression against ${API_BASE}`);

  // D1
  const units = await request("GET", "/api/units");
  const symbols = new Set((units || []).map((u) => String(u?.simbolo || "").toLowerCase()));
  ["l", "gal", "kg", "saco", "m2", "m3"].forEach((expected) => {
    assert(symbols.has(expected), `D1 failed: missing unit symbol '${expected}'`);
  });
  const technicalMaterials = await request("GET", "/api/technical-materials");
  assert(Array.isArray(technicalMaterials) && technicalMaterials.length > 0, "D1 failed: technical materials empty");
  lines.push("D1 OK: catalog and units ready");

  // D2
  const recommendation = await request("POST", "/api/expert/recommendation", {
    trafico: "VEHICULAR",
    exposicionUV: "ALTA",
    exposicionAgua: "ALTA",
    exposicionQuimica: "MEDIA",
    topN: 3,
  });
  assert(!!recommendation?.diagnosticoId, "D2 failed: diagnosticoId missing");
  const candidateCount = (recommendation?.recomendados?.length || 0) + (recommendation?.descartados?.length || 0);
  assert(candidateCount >= 3, `D2 failed: expected >=3 candidates, got ${candidateCount}`);
  lines.push(`D2 OK: recommendation candidates=${candidateCount}`);

  // D3
  const vars13 = await request("POST", "/api/expert/variables/compute", {
    area: 120,
    espesor: 0.03,
    dosificacion: "1:3",
    aditivoPct: 0.008,
  });
  const vars14 = await request("POST", "/api/expert/variables/compute", {
    area: 120,
    espesor: 0.03,
    dosificacion: "1:4",
    aditivoPct: 0.008,
  });
  const cemento13 = Number(vars13?.values?.CementoKg || 0);
  const cemento14 = Number(vars14?.values?.CementoKg || 0);
  assert(cemento13 > 0 && cemento14 > 0, "D3 failed: CementoKg not computed");
  assert(cemento13 > cemento14, `D3 failed: expected 1:3 > 1:4 (${cemento13} <= ${cemento14})`);
  lines.push(`D3 OK: CementoKg 1:3=${cemento13.toFixed(4)} 1:4=${cemento14.toFixed(4)}`);

  // D4
  const validation = await request("POST", "/api/expert/technical-validation", {
    area: 85,
    espesorMm: 1.5,
    humedadPct: 9.2,
    pendientePct: 0.5,
    temperaturaC: 42,
    trafico: "VEHICULAR",
    exposicionUV: "ALTA",
    exposicionAgua: "ALTA",
    exposicionQuimica: "MEDIA",
  });
  assert(validation?.allowApu === false, "D4 failed: expected allowApu=false in critical case");
  assert(Number(validation?.summary?.errors || 0) > 0, "D4 failed: expected blocking errors > 0");
  lines.push(`D4 OK: blocking errors=${validation.summary.errors}`);

  // D5
  const commercial = await request("POST", "/api/expert/commercial-options", {
    requirements: [
      { materialTecnicoId: "mt-primer-epoxico", cantidad: 2, unidad: "L" },
      { materialTecnicoId: "mt-plastificante-cementicio", cantidad: 4, unidad: "kg" },
    ],
  });
  const scenarios = commercial?.scenarios || [];
  assert(scenarios.length >= 3, `D5 failed: expected 3 scenarios, got ${scenarios.length}`);
  const premium = scenarios.find((s) => s?.scenario === "PREMIUM");
  const balanceado = scenarios.find((s) => s?.scenario === "BALANCEADO");
  const economico = scenarios.find((s) => s?.scenario === "ECONOMICO");
  assert(!!premium && !!balanceado && !!economico, "D5 failed: missing expected scenarios");
  assert(Number(premium.total) >= Number(balanceado.total), "D5 failed: PREMIUM should not be cheaper than BALANCEADO");
  assert(Number(balanceado.total) >= Number(economico.total), "D5 failed: BALANCEADO should not be cheaper than ECONOMICO");
  lines.push(`D5 OK: totals P=${premium.total} B=${balanceado.total} E=${economico.total}`);

  // D6
  const taskId = TASK_ID_OVERRIDE || (() => {
    return "";
  })();

  let selectedTaskId = taskId;
  if (!selectedTaskId) {
    const projects = await request("GET", "/api/projects");
    const tasks = flattenTasks(projects);
    selectedTaskId = String(tasks[0]?.id || "");
  }
  assert(!!selectedTaskId, "D6 failed: no task found. Set TASK_ID env var or create at least one task.");

  const applyScenario = {
    scenario: balanceado.scenario,
    total: balanceado.total,
    unresolved: balanceado.unresolved,
    lines: balanceado.lines,
  };

  const applyResult = await request("POST", `/api/tasks/${selectedTaskId}/apply-expert`, applyScenario);
  const resources = await request("GET", `/api/tasks/${selectedTaskId}/resources`);
  const traces = await request("GET", `/api/tasks/${selectedTaskId}/expert-traces`);

  const expertCount = (resources || []).filter((r) => String(r?.source || "") === "EXPERTO").length;
  assert(expertCount > 0, "D6 failed: no EXPERTO resources found after apply-expert");

  const dupMap = new Map();
  for (const row of resources || []) {
    const key = `${row?.materialId || ""}|${row?.equipoId || ""}|${row?.consumibleId || ""}`;
    dupMap.set(key, (dupMap.get(key) || 0) + 1);
  }
  const duplicates = [...dupMap.values()].filter((v) => v > 1).length;
  assert(duplicates === 0, `D6 failed: duplicate resource keys detected (${duplicates})`);
  assert((traces || []).length > 0, "D6 failed: no expert traces found");
  lines.push(
    `D6 OK: task=${selectedTaskId} trace=${applyResult?.traceId || "n/a"} expert=${expertCount} duplicates=${duplicates}`
  );

  lines.push("D7 STARTED: automated regression suite is operational");
  console.log(lines.join("\n"));
}

run().catch((err) => {
  console.error(`Regression failed: ${err?.message || err}`);
  process.exit(1);
});
