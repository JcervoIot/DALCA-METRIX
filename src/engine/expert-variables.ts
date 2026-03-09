import { abs, ceil, floor, max, min, pow, round, sqrt, parse } from "mathjs";

export interface VariableFormula {
  name: string;
  formula: string;
  unit?: string | null;
}

export interface ComputeVariablesInput {
  inputs: Record<string, number>;
  variables: VariableFormula[];
}

export interface ComputeVariablesResult {
  order: string[];
  values: Record<string, number>;
  formulas: Array<{ name: string; formula: string; unit?: string | null }>;
}

const ALLOWED_FUNCTIONS: Record<string, (...args: number[]) => number> = {
  min: min as any,
  max: max as any,
  abs: abs as any,
  ceil: ceil as any,
  floor: floor as any,
  round: round as any,
  pow: pow as any,
  sqrt: sqrt as any,
};

function ensureFiniteNumber(value: unknown, label: string): number {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    throw new Error(`Valor no numerico para ${label}`);
  }
  return n;
}

function getSymbolDependencies(formula: string): string[] {
  const node = parse(formula);
  const deps = new Set<string>();

  node.traverse((child: any) => {
    if (child?.isSymbolNode) {
      const symbolName = String(child.name || "").trim();
      if (!symbolName) return;
      if (Object.prototype.hasOwnProperty.call(ALLOWED_FUNCTIONS, symbolName)) return;
      deps.add(symbolName);
    }

    if (child?.isFunctionNode) {
      const fnName = String(child?.fn?.name || "").trim();
      if (!Object.prototype.hasOwnProperty.call(ALLOWED_FUNCTIONS, fnName)) {
        throw new Error(`Funcion no permitida en formula: ${fnName || "<anonima>"}`);
      }
    }
  });

  return Array.from(deps);
}

function topologicalSort(nodes: string[], depsMap: Map<string, Set<string>>): string[] {
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const node of nodes) {
    inDegree.set(node, 0);
    adjacency.set(node, []);
  }

  for (const node of nodes) {
    const deps = depsMap.get(node) || new Set<string>();
    for (const dep of deps) {
      if (!inDegree.has(dep)) continue;
      inDegree.set(node, (inDegree.get(node) || 0) + 1);
      adjacency.get(dep)?.push(node);
    }
  }

  const queue: string[] = [];
  for (const [node, degree] of inDegree.entries()) {
    if (degree === 0) queue.push(node);
  }

  const order: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    order.push(current);

    const neighbors = adjacency.get(current) || [];
    for (const neighbor of neighbors) {
      const next = (inDegree.get(neighbor) || 0) - 1;
      inDegree.set(neighbor, next);
      if (next === 0) queue.push(neighbor);
    }
  }

  if (order.length !== nodes.length) {
    throw new Error("Ciclo detectado en variables tecnicas");
  }

  return order;
}

export function computeVariablesDAG(input: ComputeVariablesInput): ComputeVariablesResult {
  const formulas = Array.isArray(input.variables) ? input.variables : [];
  const values: Record<string, number> = {};

  for (const [key, value] of Object.entries(input.inputs || {})) {
    if (!key) continue;
    values[key] = ensureFiniteNumber(value, key);
  }

  const formulaByName = new Map<string, VariableFormula>();
  const depsMap = new Map<string, Set<string>>();

  for (const item of formulas) {
    const name = String(item?.name || "").trim();
    const formula = String(item?.formula || "").trim();
    if (!name || !formula) continue;

    formulaByName.set(name, { ...item, name, formula });
    const deps = getSymbolDependencies(formula)
      .filter((dep) => dep !== name)
      .filter((dep) => formulaByName.has(dep) || Object.prototype.hasOwnProperty.call(values, dep));
    depsMap.set(name, new Set(deps));
  }

  const formulaNodes = Array.from(formulaByName.keys());

  // Recompute dependencies once we know complete formula set.
  for (const name of formulaNodes) {
    const formula = formulaByName.get(name)?.formula || "";
    const deps = getSymbolDependencies(formula)
      .filter((dep) => dep !== name)
      .filter((dep) => formulaByName.has(dep) || Object.prototype.hasOwnProperty.call(values, dep));
    depsMap.set(name, new Set(deps));
  }

  const order = topologicalSort(formulaNodes, depsMap);

  for (const name of order) {
    const formula = formulaByName.get(name)?.formula;
    if (!formula) continue;

    const compiled = parse(formula).compile();
    const scope = {
      ...ALLOWED_FUNCTIONS,
      ...values,
    } as Record<string, unknown>;

    const result = compiled.evaluate(scope);
    values[name] = ensureFiniteNumber(result, name);
  }

  return {
    order,
    values,
    formulas: order.map((name) => {
      const item = formulaByName.get(name) as VariableFormula;
      return {
        name: item.name,
        formula: item.formula,
        unit: item.unit || null,
      };
    }),
  };
}
