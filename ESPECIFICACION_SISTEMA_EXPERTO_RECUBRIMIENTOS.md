# Especificación — Evolución de DALCA-METRIX a sistema experto flexible de ingeniería de recubrimientos

Fecha: 2026-03-05

## 0) Propósito
Definir una evolución de DALCA-METRIX hacia un **sistema experto SaaS de ingeniería de recubrimientos** que pueda:

- Diagnosticar condiciones de obra.
- Seleccionar un **sistema constructivo** técnicamente compatible.
- Descomponerlo en **capas**.
- Calcular consumos mediante variables técnicas y fórmulas.
- Seleccionar **productos comerciales** (priorizando Toxement) sin amarrar la lógica a una marca.
- Generar **APU/presupuesto** y **memoria técnica** automáticamente.

Este documento está pensado para ser **implementable** sobre el código actual (React + Express + Prisma/Postgres + motor APU).

## 1) Principio central (3 niveles separados)
DALCA-METRIX debe operar con tres niveles independientes:

1) **Sistema constructivo (ingeniería)**
2) **Material técnico (genérico)**
3) **Producto comercial (marca/fabricante)**

### 1.1 Beneficios esperados
- Diseñar soluciones técnicas correctas (independiente de marcas).
- Priorizar productos Toxement (estrategia comercial) sin romper el motor.
- Mantener flexibilidad para usar otros fabricantes.
- Evitar que la lógica técnica dependa de un SKU específico.

## 2) Arquitectura conceptual del sistema experto
Flujo objetivo del motor:

Diagnóstico → Selección de sistema → Definición de capas → Cálculo técnico → Selección de productos → APU/presupuesto → Memoria técnica

### 2.1 Salidas mínimas del flujo
- Lista de actividades (capas) generadas.
- Lista consolidada de materiales (genéricos) con cantidades.
- Lista de productos comerciales seleccionados por política (Premium/Balanceado/Económico).
- APU por actividad y total proyecto.
- Memoria técnica + especificación de aplicación.

## 3) Línea base (cómo está hoy) y brechas

### 3.1 Qué existe hoy
- `SistemaConstructivo` en Prisma, pero como catálogo simple (sin campos técnicos ni capas).
- `Material` como catálogo central de productos (hoy mezcla “genérico” y “comercial”).
- `Suministro` como precios por distribuidor/material.
- `ActividadTemplate` + `TemplateInsumo` para receta paramétrica.
- `Equipo` y “herramientas mínimas” por plantilla guardadas en una tabla SQL (`TemplateHerramienta`).
- Motor APU que:
  - calcula `ResultadoBase` por geometría + `formulaVolumenBase`.
  - calcula materiales por `TemplateInsumo`.
  - suma asignaciones manuales (`AsignacionRecurso`) para material/consumible/equipo.

### 3.2 Brechas para ser “sistema experto”
- Falta separación explícita **material genérico** vs **producto comercial**.
- Falta modelo de **capas** por sistema (y reglas de compatibilidad).
- Fórmulas y variables técnicas requieren un motor seguro (evitar `eval`/`new Function`).
- Falta motor de reglas (diagnóstico → sistema recomendado).
- Falta control formal de duplicidad con trazabilidad de origen (`source = TEMPLATE | MANUAL`).
- Falta generar opciones “Premium/Balanceado/Económico” como paquetes alternativos.

## 4) Modelo de datos objetivo (propuesta)

> Nota: se propone **extender** el esquema actual. Los nombres pueden adaptarse a las convenciones existentes.

### 4.1 SistemaConstructivo (ingeniería)
Representa una solución técnica completa (no una marca).

Campos propuestos:
- `id`
- `nombre`
- `descripcion`
- `categoria`
- `nivelTrafico` (p.ej. BAJO/MEDIO/PESADO)
- `exposicionUV` (BAJA/MEDIA/ALTA)
- `exposicionQuimica` (BAJA/MEDIA/ALTA)
- `exposicionAgua` (BAJA/MEDIA/ALTA)
- `espesorTotal` (num)
- `prioridad` (orden recomendado)

Relación:
- `SistemaConstructivo` 1 → N `SistemaCapa`

### 4.2 SistemaCapa (capas de un sistema)
Cada sistema tiene varias capas (primer, membrana, top coat, etc.).

Campos propuestos:
- `id`
- `sistemaId`
- `orden` (int)
- `nombre` (texto)
- `materialBaseId` (ref a MaterialTecnico)
- `espesor` (num)
- `unidadEspesor` (mm / cm)
- `formulaConsumo` (fórmula basada en variables)

Relación:
- `SistemaCapa` N → 1 `SistemaConstructivo`
- `SistemaCapa` N → 1 `MaterialTecnico`

### 4.3 MaterialTecnico (genérico)
Representa el tipo técnico (membrana PU, primer epóxico, mortero polimérico, aditivo plastificante, etc.).

Campos propuestos:
- `id`
- `nombre`
- `categoria` (CEMENTO/ARENA/ADITIVO/RESINA/MEMBRANA/SELLADOR/CONSUMIBLE/etc.)
- `unidadBase` (KG/LT/GAL/M2/etc.)
- `densidad` (opcional)
- `tipoRendimiento` (tipo de cálculo)
- `descripcion`

Relación:
- `MaterialTecnico` 1 → N `Producto`

### 4.4 Producto (marca/fabricante)
Representa la opción comercial concreta.

Campos propuestos:
- `id`
- `nombre`
- `fabricante`
- `materialTecnicoId`
- `presentacion` (p.ej. 25 kg, 1 gal)
- `rendimiento` (opcional, si aplica por producto)
- `activo` (bool)
- `prioridadProveedor` (int: 1=Toxement, 2=Aliado, 3=Importado, 4=Genérico)

Relación:
- `Producto` N → 1 `MaterialTecnico`
- `Producto` 1 → N `ProductoPrecio` (si se requiere historial por distribuidor/fecha)

### 4.5 Diagnostico (condiciones de proyecto)
Alimenta el motor de reglas.

Campos propuestos:
- `id`
- `proyectoId`
- `tipoSuperficie`
- `trafico`
- `exposicionUV`
- `exposicionAgua`
- `exposicionQuimica`
- `temperatura`
- `humedad`
- `observaciones`

Relación:
- `Diagnostico` N → 1 `Proyecto`

### 4.6 ReglaTecnica (motor experto)
Define reglas que mapearán diagnósticos a sistemas recomendados.

Campos propuestos:
- `id`
- `condicion` (expresión)
- `resultadoSistemaId`
- `prioridad` (mayor = más fuerte, o menor = más alta prioridad; definir convención)
- `descripcion`

### 4.7 VariableTecnica (variables derivadas)
Variables calculadas por dependencia, definidas como un grafo.

Campos propuestos:
- `id`
- `nombre` (identificador estable, p.ej. `VolumenMortero`, `CementoKg`)
- `formula` (expresión)
- `unidad`
- `descripcion`

Relación recomendada:
- `VariableTecnica` puede asociarse a:
  - un `SistemaConstructivo` (variables específicas de un sistema)
  - una `SistemaCapa` (variables específicas por capa)
  - o ser global.

### 4.8 RegistroObra (aprendizaje y trazabilidad)
Captura consumo real, rendimiento, fallas.

Campos propuestos:
- `id`
- `tareaId`
- `materialId` o `productoId` (según diseño final)
- `consumoReal`
- `observacion`
- `fecha`

## 5) Motor matemático: variables por dependencias (grafo dirigido)

### 5.1 Objetivo
Recalcular automáticamente cantidades cuando cambian:
- Geometría (Area/Perimetro/Largo/Ancho/Alto)
- Espesor
- Dosificación (1:3, 1:4, 1:5)
- Parámetros de sistema (capas)

### 5.2 Ejemplo de dependencias
- `Area` → `VolumenMortero`
- `VolumenMortero` → `CementoKg`
- `CementoKg` → `AditivoPlastificanteKg`

Ejemplo:
- `VolumenMortero = Area * Espesor`
- `proporcionCemento = cementoDosificacion / (cementoDosificacion + arenaDosificacion)`
- `CementoKg = VolumenMortero * proporcionCemento * densidadCemento`

### 5.3 Evaluación segura de fórmulas (requisito)
Evitar `eval()` / `new Function()`.

Recomendación:
- Usar un parser matemático (p.ej. `mathjs` o `expr-eval`).

Aplicación:
- `formulaVolumenBase`
- `formulaConsumo` de capas y materiales
- fórmulas de `VariableTecnica`
- condiciones de `ReglaTecnica` (si se expresan como expresiones)

## 6) Manejo de aditivos (regla técnica)

Principio:
- Aditivos dependen del **cemento**, no del volumen total del mortero.

Ejemplo:
- `AditivoPlastificante = CementoKg * dosis`
- `dosis` típico: 0.005 a 0.01

Expresión ejemplo:
- `CementoKg * 0.008`

## 7) Motor experto: recomendación de sistemas

### 7.1 Proceso
1) Crear/editar `Diagnostico` del proyecto.
2) Evaluar `ReglaTecnica` compatibles.
3) Seleccionar `SistemaConstructivo` recomendado según prioridad y compatibilidad.

### 7.2 Compatibilidad
Las reglas deben poder expresar:
- tráfico
- UV
- agua
- química
- superficie
- clima

Definir una forma estable de describir atributos (enums) para evitar texto libre.

## 8) Selección de productos comerciales (priorizando Toxement)

### 8.1 Política de prioridad
Campo: `prioridadProveedor` (1=Toxement, 2=Aliado, 3=Importado, 4=Genérico)

Regla:
- Para cada `MaterialTecnico`, seleccionar el `Producto` activo con **menor prioridadProveedor** que sea compatible.

### 8.2 Tres niveles de propuesta
El sistema debe poder generar 3 opciones para el cliente:

- **Premium**: 100% Toxement.
- **Balanceado**: mezcla Toxement + alternativas nacionales.
- **Económico**: alternativas compatibles.

Esto requiere que el motor genere 3 “paquetes” de selección de `Producto` por `MaterialTecnico`.

## 9) Generación automática de actividades desde capas

### 9.1 Regla
Cada `SistemaCapa` genera una `Tarea` en la UO.

### 9.2 Herencia
Cada tarea hereda:
- materiales
- equipos/herramientas
- consumibles
- mano de obra

Fuente recomendada:
- Plantillas (`ActividadTemplate`) como mecanismo de estandarización.

Implementación conceptual:
- `SistemaCapa` → mapea a `ActividadTemplate` (o crea una tarea ad-hoc con receta)

## 10) Integración con APU existente

### 10.1 Qué se reutiliza
- `ActividadTemplate` + `TemplateInsumo`
- `Tarea` + `AsignacionRecurso` + `CuadrillaTarea`/`AsignacionPersonal`
- Motor APU (agregación por tipo)

### 10.2 Extensiones necesarias (mínimas)
- `TemplateEquipo` (formalizar herramientas mínimas por plantilla en Prisma o mantener SQL pero con API estable)
- `TemplateConsumible` (consumibles por plantilla)
- `TemplateVariable` (variables/parametrización por plantilla, más allá de `variablesJSON`)

### 10.3 Control de duplicidad (requisito)
Agregar trazabilidad de origen para evitar doble conteo:

- En `AsignacionRecurso`: `source = TEMPLATE | MANUAL`
- Reglas:
  - Si proviene de plantilla, no debe duplicarse en manual (o el manual debe “override”).

## 11) Generación de documentos (salidas)
DALCA-METRIX debe producir:
- Memoria técnica
- Especificaciones
- APU detallado
- Presupuesto
- Listado de materiales

Plantilla de texto ejemplo:
- “Sistema de impermeabilización poliuretano elastomérico basado en Vulkem 350 de Toxement…”

Recomendación:
- Generar primero Markdown/HTML (más fácil), luego exportación a PDF en una fase posterior.

## 12) Experiencia de usuario (dos modos)

### 12.1 Modo básico (obrero)
- Pasos de aplicación
- Cantidades
- Herramientas

### 12.2 Modo técnico (ingeniero)
- Variables
- Fórmulas
- APU completo
- Diagnóstico técnico

## 13) Roadmap sugerido por fases (implementable)

### Fase 0 — Alineación (sin romper lo actual)
- Introducir entidades nuevas sin cambiar UX principal.
- Mantener APU funcionando.

### Fase 1 — Separación MaterialTecnico vs Producto
- Crear `MaterialTecnico` y `Producto`.
- Mapear `Material` actual:
  - opción A: migrar a `Producto` y crear `MaterialTecnico` correspondiente.
  - opción B: mantener `Material` como “producto” y agregar `materialTecnicoId`.

### Fase 2 — SistemaConstructivo con capas
- Crear `SistemaCapa` y relacionarla.
- Permitir definir fórmulas por capa.

### Fase 3 — Motor de variables (grafo) + evaluación segura
- Implementar evaluación segura con parser.
- Implementar grafo de dependencias y recálculo.

### Fase 4 — Reglas técnicas + diagnóstico + recomendaciones
- Persistir diagnósticos.
- Motor de reglas y selección de sistema.

### Fase 5 — Paquetes Premium/Balanceado/Económico
- Selección multi-escenario de productos.
- Comparador de costo y narrativa.

### Fase 6 — Documentos + feedback de obra
- Memoria técnica y especificaciones.
- Registro de consumo real y aprendizaje.

## 14) Decisiones abiertas (para cerrar antes de implementar)
- ¿`Material` actual se redefine como “Producto” o se mantiene y se agrega `Producto` aparte?
- ¿La compatibilidad “producto ↔ sistema/capa” se modela como reglas (flexible) o como constraints (más rígido)?
- ¿Cómo representaremos condiciones de `ReglaTecnica` (DSL, JSON rules, expresiones parseadas)?
- Convención de unidades (KG/LT/GAL/M2/M3) y conversiones por presentación.

---

## Apéndice A — Mapa rápido de correspondencias con el sistema actual
- `ActividadTemplate` ~ plantilla de capa/actividad
- `TemplateInsumo` ~ receta de materiales
- `Equipo` ~ herramientas/equipos
- `Suministro` ~ precios
- `Tarea` ~ actividad en UO
- `AsignacionRecurso` ~ recursos en obra (congelados)

## Apéndice B — Requisito de seguridad técnica
El sistema no debe ejecutar fórmulas con `eval()` ni `new Function()` en su versión “experta”. Se requiere un parser matemático seguro (mathjs/expr-eval) y una lista controlada de funciones/operadores.
