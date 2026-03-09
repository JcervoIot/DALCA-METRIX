import "dotenv/config";
import http from "node:http";
import https from "node:https";

const API = process.env.API_BASE_URL || "http://127.0.0.1:3002";

async function callJson(path, options = {}) {
  const method = String(options.method || "GET").toUpperCase();
  const bodyStr = options.body ? String(options.body) : "";
  const url = new URL(`${API}${path}`);
  const isHttps = url.protocol === "https:";
  const transport = isHttps ? https : http;

  const payload = await new Promise((resolve, reject) => {
    const req = transport.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port,
        path: `${url.pathname}${url.search}`,
        method,
        headers: {
          "content-type": "application/json",
          "content-length": Buffer.byteLength(bodyStr),
          ...(options.headers || {}),
        },
        timeout: 20000,
      },
      (res) => {
        let raw = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          raw += chunk;
        });
        res.on("end", () => {
          let parsed = null;
          try {
            parsed = raw ? JSON.parse(raw) : null;
          } catch {
            parsed = { raw };
          }
          resolve({ status: Number(res.statusCode || 0), body: parsed });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error(`Timeout ${method} ${path}`));
    });
    req.on("error", (err) => reject(err));
    if (bodyStr) req.write(bodyStr);
    req.end();
  });

  if (payload.status < 200 || payload.status >= 300) {
    throw new Error(`${method} ${path} -> ${payload.status} ${JSON.stringify(payload.body)}`);
  }
  return payload.body;
}

async function main() {
  console.log(`[smoke-material-tech] API base: ${API}`);

  const list = await callJson("/api/material-tech");
  console.log(`[smoke-material-tech] GET /api/material-tech OK (count=${Array.isArray(list) ? list.length : 0})`);

  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  const code = `MT-SMOKE-${stamp}`;
  const created = await callJson("/api/material-tech", {
    method: "POST",
    body: JSON.stringify({
      code,
      nombre: `Material Tecnico Smoke ${stamp}`,
      nombreGenerico: "Material Tecnico Smoke",
      categoria: "IMPERMEABILIZACION",
      tipoInsumo: "BASE",
      baseQuimica: "CEMENTICIA",
      densidad: 1.15,
      unidadBaseId: "u-kg",
      funcionTecnicaId: "ft-impermeabilizar",
      activo: true,
      esKit: false,
      descripcion: "Smoke test material-tech",
    }),
  });

  const mtId = String(created?.id || "").trim();
  if (!mtId) throw new Error("No se recibio id en la creacion de material-tech");
  console.log(`[smoke-material-tech] POST /api/material-tech OK (id=${mtId})`);

  const dep = await callJson(`/api/material-tech/${mtId}/dependencies`, {
    method: "POST",
    body: JSON.stringify({
      materialTecnicoPadreId: "mt-plastificante-cementicio",
      fuenteCalculo: "INSUMO_PADRE",
      ratioMezcla: 0.01,
      orden: 10,
    }),
  });
  console.log(`[smoke-material-tech] POST dependency OK (id=${dep?.id || "n/a"})`);

  const cmp = await callJson(`/api/material-tech/${mtId}/compatibility`, {
    method: "POST",
    body: JSON.stringify({
      materialTecnicoBId: "mt-membrana-pu-autonivelante",
      tipo: "INCOMPATIBLE",
      regla: "base_quimica_conflict",
      mensaje: "No compatible en capa inmediata",
    }),
  });
  console.log(`[smoke-material-tech] POST compatibility OK (id=${cmp?.id || "n/a"})`);

  const validation = await callJson("/api/expert/technical-validation", {
    method: "POST",
    body: JSON.stringify({
      trafico: "MEDIO",
      exposicionUV: "ALTA",
      exposicionAgua: "ALTA",
      materialTecnicoIds: [mtId, "mt-membrana-pu-autonivelante"],
    }),
  });

  const graphNodes = Array.isArray(validation?.dependencyGraph?.nodes)
    ? validation.dependencyGraph.nodes.length
    : 0;
  const compatErrors = Array.isArray(validation?.compatibilityErrors)
    ? validation.compatibilityErrors.length
    : 0;

  console.log(
    `[smoke-material-tech] POST /api/expert/technical-validation OK (nodes=${graphNodes}, compatibilityErrors=${compatErrors})`
  );

  console.log("[smoke-material-tech] DONE");
}

main().catch((err) => {
  console.error(`[smoke-material-tech] FAILED: ${err.message}`);
  process.exit(1);
});
