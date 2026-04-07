# 📊 AVANCES DALCAMETRIX - LOG DE INGENIERÍA

## 📅 Sesión: 26 de Marzo, 2026 - Registro de trabajo realizado en categorización de insumos

### ✅ Avances aplicados
- Se consolidó la estructura de categorización técnica de insumos bajo el esquema:
  - `categoria`
  - `familiaTecnica`
  - `subfamiliaTecnica`
  - `rolRecetaSugerido`
- Se mantuvo la decisión de continuar con la categorización actual como base operativa del sistema, sin desmantelar la taxonomía relacional ya implementada.
- Se revisó la coherencia de la clasificación existente en materiales ya cargados:
  - `familiaTecnica`, `subfamiliaTecnica` y `rolRecetaSugerido` quedaron en términos generales consistentes para uso operativo.
  - Se detectó que el nivel `categoria` presenta mayor dispersión de nombres y un grado de atomización superior al deseado.
- Se dejaron operativos mecanismos de consulta y auditoría para la categorización:
  - consultas/listados por categoría, familia y subfamilia
  - exportación tabular de taxonomía
  - comparación antes/después para trazabilidad
- Se confirmó que la categorización no quedó solo textual, sino también enlazada a catálogos relacionales mediante IDs para soportar consistencia futura y limpieza incremental.

### 🔎 Resultado validado
- La taxonomía actual puede seguir utilizándose como estructura base de trabajo.
- La información relacional ya permite consultar, exportar, auditar y corregir la clasificación sin perder trazabilidad.
- El principal punto de mejora identificado no está en familia/subfamilia/rol, sino en la estandarización del nivel `categoria`.

### 📌 Notas de continuidad
- La línea de trabajo recomendada para categorización es refinar nombres y consolidar categorías equivalentes, evitando crear categorías nuevas innecesariamente.
- Cualquier ajuste futuro debe priorizar homologación y depuración de `categoria`, preservando la estructura ya estable de familia, subfamilia y rol.

## 📅 Sesión: 26 de Marzo, 2026 - Módulo de Presupuesto standalone + sensor DB + salidas

### ✅ Avances aplicados
- Se implementó el módulo independiente de presupuesto en UI y backend:
  - Nueva vista de Presupuesto integrada en la aplicación.
  - Creación, edición, listado y eliminación de presupuestos standalone.
  - Asociación opcional del presupuesto a proyecto.
- Se incorporó persistencia backend para presupuestos e ítems:
  - Endpoints `GET/POST/PUT/DELETE /api/budgets`.
  - Soporte para ítems de tipo `MATERIAL` y `PARTIDA_GLOBAL`.
- Se habilitó trabajo mixto de presupuestación:
  - Selección de insumos desde BD con cantidad, precio base, descuento y precio final.
  - Líneas globales de monto único para trabajos resumidos en una sola partida.
- Se mejoró la UX del editor de presupuesto:
  - Búsqueda dinámica por nombre/marca.
  - Agrupación y orden por categoría.
  - La selección de insumo ahora queda siempre como última fila del cuadro de insumos y se reinicia vacía tras anexar cada elemento.
- Se agregó exportación de catálogo de insumos desde backend:
  - `GET /api/export/materials?format=csv|xlsx`.
  - Generación de archivos en `logs/exports`.
- Se añadió impresión preliminar del presupuesto desde frontend mediante ventana imprimible.
- Se estabilizó el sensor de conexión a BD:
  - Chequeo al iniciar.
  - Chequeo al volver a foco.
  - Polling cada 60s solo como respaldo.
  - Chequeo previo a acciones críticas del módulo de presupuesto (abrir, guardar, eliminar y exportar).
  - Reducción de ruido visual y logs rutinarios.

### 🔎 Resultado validado
- `npm run build` compila correctamente después de los cambios.
- `GET /api/health/db` responde `200` con `ok=true`.
- CRUD de presupuestos validado incluyendo ítems `PARTIDA_GLOBAL`.
- Exportaciones CSV/XLSX de insumos validadas con respuesta `HTTP 200`.

### 📌 Notas de continuidad
- El módulo de presupuesto ya está operativo como base funcional, pero la capa de salida todavía requiere cierre fino.
- La impresión actual es útil como borrador, pero aún no está cuadrada para flujo formal en impresora física o salida documental consistente.
- La exportación XLSX/CSV existente cubre catálogo de insumos; falta cerrar la exportación formal del presupuesto generado con su estructura final de presentación.

## 📅 Sesión: 18 de Marzo, 2026 - Export CSV antes/después de taxonomía de insumos

### ✅ Avances aplicados
- Se implementó script reproducible de reporte tabular por insumo:
  - `scripts/export-material-taxonomy-before-after.mjs`.
  - Comando npm: `npm run report:taxonomy:before-after`.
- El reporte compara baseline vs estado actual en BD y exporta columnas `_antes` y `_despues` para:
  - `categoria`, `familiaTecnica`, `subfamiliaTecnica`, `rolRecetaSugerido`.
  - `categoriaId`, `familiaTecnicaId`, `subfamiliaTecnicaId`, `rolRecetaSugeridoId`.
- Se agregó soporte a snapshot con BOM UTF-8 para baseline (`tmp/db_full_snapshot.json`).
- Salida validada en `logs/material-taxonomy-before-after-20260318-065635.csv`.

### 🔎 Resultado validado
- Ejecución OK: `current=35`, `baseline=33`, `merged=35`.
- El CSV queda listo para auditoría de consistencia y trazabilidad de normalización relacional.

## 📅 Sesión: 11 de Marzo, 2026 - Registro de personal + estabilización de cálculo PRB-MORT-001

### ✅ Avances aplicados
- Se implementó carnet de talento humano con formato consecutivo automático:
  - Prefijo fijo `DCS-`.
  - Secuencia incremental (`DCS-0001` en adelante).
  - Persistencia y unicidad garantizada en backend.
- Se actualizó el formulario de personal técnico:
  - Nuevo campo `ID/Carnet` (opcional; vacío = autogenerado).
  - Botón principal renombrado a `GUARDAR`.
- Se rediseñó el listado de personal técnico para mayor densidad visual:
  - Formato alargado tipo listado (similar al de insumos).
  - Registro compacto en dos líneas para visualizar más filas por pantalla.
- Se corrigió la validación de variables dinámicas para tareas:
  - Compatibilidad por alias entre `esp_min/esp_max` y `espesor_minimo/espesor_max`.
  - Evita rechazos falsos al guardar actividad cuando la plantilla y la carga usan nombres equivalentes.
- Se estabilizó el cálculo base en backend y frontend para plantillas paramétricas:
  - Se añadieron alias legacy al scope de evaluación.
  - Se evitó fallback agresivo a `Area` cuando una fórmula no resuelve variables.
  - Se sincronizó `ResultadoBase` real dentro del scope en backend para no inflar insumos de fórmula.

### ✅ Avances aplicados (blindaje de plantillas y coherencia de medición)
- Se auditó y formalizó el estado real de `arquetipo` (Comportamiento Físico):
  - Frontend usa lista fija.
  - Backend/BD persistían string libre.
- Se reforzó backend para normalizar `arquetipo` (aliases tipo `M2`, `ML`, `LINEAL`, etc.) a valores canónicos (AREA/VOLUMEN/LINEAL/UNIDAD/GLOBAL).
- Se añadió validación “inteligente” de la fórmula maestra (`formulaVolumenBase`) como raíz del sistema:
  - Bloqueo de guardado cuando la fórmula está vacía o tiene variables no definidas.
  - Reglas mínimas por arquetipo (ej: AREA requiere referenciar `Area`).
  - Detección de tokens no resueltos (variables usadas pero no declaradas).
- Se implementó validación mínima de **coherencia dimensional** entre arquetipo y receta de insumos de la plantilla:
  - Reglas base para `tipoRendimiento` (ej: `M3_UNIDAD` incompatible con plantillas AREA/LINEAL/UNIDAD).
  - Reglas para `DOSIS_CEMENTO_PCT` (requiere referencia/cemento disponible para cálculo coherente).
  - Se exigió `rendimientoTeorico > 0` cuando aplica (no-MANUAL).
- Se ajustó el enforcement para no romper flujo de trabajo:
  - Al guardar plantilla: la coherencia dimensional retorna **warnings** (no bloquea).
  - Al asignar/actualizar tarea con plantilla: incoherencias **bloquean** (hard fail) para evitar resultados inválidos en ejecución.
- Se mejoró diagnóstico en UI al guardar/actualizar plantilla:
  - Se muestran/registran `details` del backend.
  - Se exponen `warnings` (si existen) para acción correctiva sin frenar guardado.
- Se verificó existencia de plantilla por nombre:
  - No existe exactamente “Vaciado de Losa (Cemento + Arena + Granson) segun Espesor”.
  - Se encontró coincidencia cercana “Vaciado de Losa”.

### 🔎 Resultado validado
- Sistema operativo en local con API en `http://127.0.0.1:3002`.
- Frontend operativo (con fallback de puerto de Vite cuando 5173 está ocupado).
- Reproceso de `PRB-MORT-001` ya no falla por variables faltantes cuando se envían alias equivalentes.
- Build compilando OK posterior a cambios (warning conocido de chunk-size en Vite, sin romper build).

### 📌 Notas de continuidad
- En esta sesión se trabajó sobre la causa raíz del cálculo inflado de cemento:
  - variables de espesor no mapeadas + uso de `ResultadoBase` no actualizado en scope de backend.
- Queda pendiente validación funcional final en UI sobre el bloque de “Cálculo Automático de Insumos de la Planilla” para cerrar evidencia visual.

### 📌 Notas de continuidad (fase recetas)
- El motor actual usa `formulaConsumo` por insumo y metadatos (`dependeDeMaterialId`) principalmente para orden/validación, no como driver numérico general.
- Aún no existe modelo persistido de unidades/dimensiones (conversiones, densidades, rendimiento de mezclas); la coherencia implementada es MVP para bloquear combinaciones obvias y guiar corrección.

## 📅 Sesión: 9 de Marzo, 2026 - Corrección de Cálculo de Malla en Asignación de Actividades

### ✅ Avances aplicados
- Se identificó la causa del cálculo inflado en `IMP-002` para `Malla de refuerzo poliester`:
  - En `templates_insumos`, la fórmula estaba como `ResultadoBase * 1.05`.
  - Esto duplicaba el impacto del desperdicio en el flujo de cálculo y generaba cantidades muy altas.
- Se corrigió la configuración de plantilla en BD:
  - `formulaConsumo` de malla en `IMP-002` actualizada a `ResultadoBase`.
  - `tipoDependenciaCalculo` mantenido en `POR_RESULTADO_BASE`.
- Se verificó y ajustó precio unitario en fuente efectiva de costo:
  - En `Material`, `precioReferencial` estaba en `100`.
  - En `Suministro` (fuente usada por asignación), estaba en `95`.
  - Se actualizó `Suministro.precioCompraUSD` a `100` y se refrescó `fechaUpdate`.

### 🔎 Resultado validado
- Costo unitario en Asignación de actividades: correcto (`100`).
- Con área de referencia `100 m2`, la malla queda en rango operativo esperado:
  - cálculo real aproximado `2.1875`
  - compra discreta redondeada `3`.

### 📌 Notas operativas
- La fuente de costo usada por UI para insumos de planilla sigue siendo `Suministro` más reciente por `fechaUpdate`.
- El `precioReferencial` de `Material` actúa como respaldo y referencia, no como primera fuente cuando existe suministro activo.

## 📅 Sesión: 8 de Marzo, 2026 - Baseline de Git + Checkpoints de Sesión

### ✅ Avances aplicados
- Se consolidó el proyecto bajo control de versiones con primer checkpoint base.
- Se definió flujo operativo de checkpoints para inicio/cierre de sesión.
- Se creó la guía `docs/GIT_CHECKPOINTS.md` con:
  - Convención de commits.
  - Comandos de creación de checkpoint (`tag checkpoint-*`).
  - Procedimiento de restauración por rama o por referencia exacta.
- Se automatizó el flujo con scripts:
  - `scripts/git-checkpoint.ps1` para commit + tag `checkpoint-*`.
  - `scripts/git-restore-checkpoint.ps1` para restauración segura en rama nueva.
  - Atajos NPM: `checkpoint:create`, `checkpoint:list`, `checkpoint:restore`.

### 🎯 Resultado
- Queda trazabilidad clara de avance técnico por sesión y un mecanismo formal para retomar contexto y restaurar puntos estables.

## 📅 Sesión: 6 de Marzo, 2026 - Normalización Relacional de Taxonomía + Carga Masiva

### ✅ Avances aplicados
- Se normalizó la taxonomía técnica de insumos en esquema relacional:
  - Nuevos catálogos: `MaterialCategoria`, `MaterialFamiliaTecnica`, `MaterialSubfamiliaTecnica`, `MaterialRolReceta`.
  - Nuevas llaves foráneas en `Material`: `categoriaId`, `familiaTecnicaId`, `subfamiliaTecnicaId`, `rolRecetaSugeridoId`.
- Se actualizó `prisma/schema.prisma` para reflejar relaciones y modelos nuevos, manteniendo compatibilidad con campos de texto existentes.
- Se incorporó bootstrap SQL en backend (`src/server.ts`) para:
  - Crear tablas/campos/constraints/índices faltantes en runtime.
  - Poblar catálogos desde datos existentes.
  - Sincronizar `Material` con IDs relacionales.
- Se ajustaron endpoints de insumos para persistencia normalizada:
  - `POST /api/materials` y `PUT /api/materials/:id` ahora resuelven y guardan referencias a catálogos.
  - Helpers de upsert para categoría/familia/subfamilia/rol implementados en servidor.
- Se regeneró cliente Prisma (`npx prisma generate`) y se validó compilación (`npm run build` OK).

### ⚙️ Carga masiva ejecutada hoy
- Se creó y ejecutó script: `scripts/bulk-classify-material-taxonomy.mjs`.
- Objetivo de la carga:
  - Clasificar masivamente insumos por reglas de nombre/categoría.
  - Rellenar `familiaTecnica`, `subfamiliaTecnica`, `rolRecetaSugerido`.
  - Poblar/actualizar catálogos relacionales y enlazar FKs en `Material`.
- Resultado de ejecución:
  - `Material`: 33 total, `with_familia=33`, `with_subfamilia=33`, `with_rol=33`.
  - Catálogos: `categorias=26`, `familias=7`, `subfamilias=14`, `roles=5`.

### 🧩 Actualización de continuidad (misma fecha)
- Se completó materialización automática de insumos de plantilla al crear/editar tareas:
  - `syncTaskAssignments` en `src/server.ts` ahora toma `insumosDinamicos` de la plantilla y los persiste en `AsignacionRecurso` con `source='TEMPLATE'`.
  - Evaluación secuencial por `ordenCalculo` con `scope` acumulado para fórmulas dependientes entre insumos.
  - Normalización de cantidad de compra según unidad comercial (discreta vs continua).
- Se aplicó ajuste responsive del módulo de insumos para laptop:
  - Modal de asignación y cajas de insumos sin desborde horizontal.
  - Cards de catálogo de insumos (nombre, descripción, características, proveedores y acciones) en layout adaptable con `wrap` y control de ancho.
- Se implementó reordenamiento de insumos del catálogo mediante **handle de arrastre** (drag) por subfamilia:
  - Reemplazo de botones `Subir/Bajar` por un handle tipo “dos líneas” al inicio de cada card.
  - Drag por puntero (mouse/touch) iniciado solo desde el handle y persistencia vía `POST /api/materials/reorder`.
  - Corrección de tracking del “drop target” usando `elementFromPoint(...)` para que el reordenamiento aplique aun con captura de puntero.
  - Se serializaron llamadas al endpoint de reorder en frontend (cola simple) para evitar requests simultáneos y mejorar estabilidad.
- Se robusteció backend para reorder de catálogo:
  - `POST /api/materials/reorder` ahora usa `$transaction` con `maxWait/timeout` más tolerantes y retry corto ante error intermitente de inicio de transacción.
- Se estabilizó arranque local del frontend:
  - Vite dejó de fallar cuando `5173` está ocupado (`strictPort: false`) y puede tomar el siguiente puerto disponible.
- Validación técnica posterior a cambios: `npm run build` OK.

### 📌 Estado final de la sesión
- Taxonomía técnica quedó normalizada y enlazada relacionalmente.
- Catálogo de insumos quedó clasificado de forma masiva con cobertura completa en familia/subfamilia/rol.
- Constructor de sistemas quedó con cálculo y persistencia de insumos de plantilla más robusto y UI responsive para listados extensos.

---

## 📅 Sesión: 4 de Marzo, 2026 - Plantillas Maestras (Herramientas + Preview)

### ✅ Avances aplicados
- Se habilitó en backend la persistencia de **herramientas mínimas por plantilla** con fórmula por herramienta (`formulaConsumo`).
- Se extendió `POST/PUT/GET /api/templates` para guardar y devolver `herramientasMinimas`.
- En el modal de Plantillas se agregó sección para anexar herramientas con su fórmula.
- Se agregó **preview de cálculo numérico** por herramienta antes de guardar (escenario de prueba visible en UI).
- Se corrigió visibilidad del selector de herramientas para que el nombre sea legible sin hover.
- Se agregó filtro por **categoría** en selector de herramientas para evitar recorrer todo el catálogo.

### ⏳ Pendientes actuales
- Validar reglas de negocio para evitar duplicidad de la misma herramienta en una plantilla.
- Añadir validación de fórmulas por herramienta (mensaje de error si fórmula inválida o con variables no definidas).
- Permitir presets de consumo por tipo de trabajo (ej: impermeabilización, pintura, albañilería).
- Definir política de redondeo por tipo de recurso (entero vs decimal) para cantidades de herramientas.
- Agregar edición masiva por categoría dentro del modal de Plantillas (opcional de productividad).

---

## 📅 Sesión: 3 de Marzo, 2026 - Herramientas/Equipos + UX de Asignación

### 🚀 Objetivos Logrados
Se consolidó la UX de asignación paramétrica y se habilitó gestión operativa de **Herramientas/Equipos** con formulario completo y CRUD en API.

### 🧭 Estado de avance del módulo de Herramientas
- **Inicio formal del módulo de Herramientas/Equipos** completado en esta sesión.
- Se dejó operativa la primera versión funcional (catálogo + formulario + API CRUD).

---

### ⏳ Pendientes
- Clasificar herramientas en `HERRAMIENTA_MENOR` y `EQUIPO_MAYOR` para reglas de costeo diferenciadas.
- Implementar regla de herramientas menores como % de mano de obra (3% a 5% configurable).
- Implementar costeo de equipo mayor por tarifa diaria / rendimiento diario × cantidad ejecutada.
- Permitir configuración explícita en plantilla maestra de herramientas base y personal mínimo.
- Añadir validaciones de negocio para evitar duplicidad de equipo entre precarga y asignación manual.

---

### 1. Asignación de actividad (modal UO) reforzada
- Insumos precargados de planilla en formato compacto (2 líneas por insumo).
- `Rend` colocado junto al nombre del insumo.
- Cantidad de compra con redondeo hacia arriba (ej: 4.2 → 5).
- Campo de costo visible como **Costo unitario $** y total recalculado en vivo.
- Toggle por insumo precargado: **Eliminar / Restaurar**.
- Insumo excluido se muestra atenuado y no suma al total referencial.

### 2. Precargas base (plantilla → asignación)
- Se mantiene precarga editable para insumos dinámicos de plantilla.
- Regla operativa actual: si plantilla no trae base de herramientas/personal, queda vacío (carga desde cero).
- Se removió fallback automático de catálogo para evitar autollenado no deseado.

### 3. Módulo NAV y visual
- Menú renombrado a **Herramientas/Equipos**.
- Corregido estado hover del título en `NavItem` (cambio de tono visible al pasar puntero).
- Corregido bug funcional: pestaña `equipment` no renderizaba contenido.

### 4. CRUD de Herramientas/Equipos habilitado
- Backend (`src/server.ts`):
  - `GET /api/equipment`
  - `POST /api/equipment`
  - `PUT /api/equipment/:id`
  - `DELETE /api/equipment/:id`
- Frontend (`src/App.tsx`):
  - Vista catálogo `Herramientas/Equipos` con tarjetas.
  - Modal **Registrar/Editar Herramienta/Equipo**.
  - Acciones de editar y eliminar por item.

### 5. Estructura de datos ampliada para Equipo
- Se extendió modelo lógico para soportar:
  - `codigo`, `categoria`, `tarifaDiaria`, `tipoPertenencia`, `descripcion`.
- Compatibilidad preservada con motores actuales usando `costoDia`.
- SQL incremental agregado:
  - `prisma/sql/2026-03-03_equipo_campos_extendidos.sql`

---

## 📅 Sesión: 3 de Marzo, 2026 - Auditoría de Relación Operativa APU

### 🚀 Objetivos Logrados
Se consolidó la relación técnica y operativa entre **Proyecto → Unidad de Obra → Planilla Maestra → Insumos / Mano de Obra / Herramientas**, alineando documentación con la lógica real del backend y motores de cálculo.

---

### 1. Jerarquía de Negocio Confirmada (Modelo Real)
- **Proyecto (`Proyecto`)**: contenedor contractual y financiero (cliente, margen, estado de presupuesto, revisiones).
- **Unidad de Obra (`Espacio`)**: partición física del proyecto con geometría base (área, perímetro, largo, ancho, alto).
- **Actividad Instanciada (`Tarea`)**: ejecución concreta dentro de una UO, opcionalmente vinculada a una **Planilla Maestra**.
- **Planilla Maestra (`ActividadTemplate`)**: receta técnica reusable con fórmula base y variables.

### 2. Relación Planilla Maestra ↔ Insumos
- **Receta paramétrica**: `TemplateInsumo (templates_insumos)` conecta cada planilla con materiales y su `formulaConsumo`.
- **Base matemática**: `formulaVolumenBase` de la planilla calcula `ResultadoBase` según geometría + variables dinámicas.
- **Cálculo por insumo**: cada `formulaConsumo` transforma `ResultadoBase` en cantidad teórica y luego en costo.
- **Persistencia de ejecución**: al crear actividad en UO, los valores quedan en `Tarea.valoresDinamicos`.

### 3. Relación Actividad ↔ Mano de Obra y Herramientas
- **Herramientas / equipos**: se materializan en `AsignacionRecurso` con `equipoId`, `cantidad`, `costoUnitario`.
- **Materiales manuales o automáticos**: también en `AsignacionRecurso` con `materialId`; puede coexistir con receta de planilla.
- **Mano de obra por cuadrilla**: `CuadrillaTarea` permite costo diario por equipo operativo.
- **Mano de obra nominal**: `AsignacionPersonal` vincula personal específico por actividad con costo congelado.

### 4. Implicaciones de Costeo Confirmadas
- El motor APU costea por capas: **Proyecto → UO → Actividad → Recurso**.
- Los totales se separan por tipo: **materiales, consumibles, equipos y mano de obra**.
- Se detectó riesgo de **doble conteo** si se carga el mismo recurso por receta dinámica y asignación manual.

### 5. Trazabilidad y Cierre de Presupuesto
- Flujo de revisión activo: adenda, cierre y snapshots por revisión (`ProyectoRevision`, `Revision*Snapshot`).
- Bloqueo de mutaciones cuando una revisión está cerrada.
- Versionado de planillas habilitado (`ActividadTemplateVersion`), con oportunidad de reforzar snapshot de insumos versionados.

---

## 📅 Sesión: 2 de Marzo, 2026 - 11:30 AM (VET)

### 🚀 Objetivos Logrados
Hoy hemos realizado un salto estructural masivo para DALCA-METRIX, preparando el terreno para el "Motor Dinámico de APUs" basado en arquetipos matemáticos. Migramos la base de datos de SQLite a PostgreSQL (Supabase) en la nube para obtener robustez empresarial y capacidades nativas avanzadas de datos estructurados.

---

### 1. Migración a PostgreSQL (Supabase)
- **Cambio de Motor**: El proveedor en `schema.prisma` se actualizó de `sqlite` a `postgresql`, apuntando a una instancia en la nube (Supabase).
- **Limpieza de Dependencias**: Se eliminaron los adaptadores exclusivos de SQLite (`@prisma/adapter-libsql`, `@libsql/client`) y se inicializó un cliente Prisma estándar, aligerando el backend.
- **Configuración de Conexiones**: Se añadieron `DATABASE_URL` y `DIRECT_URL` al `.env` y el `prisma.config.ts` se configuró para tomarlas dinámicamente.

### 2. Preparación del Motor Dinámico (Schema Evolution)
- **Extensión de `ActividadTemplate`**: Se inyectaron campos vitales para el BIM 5D: `arquetipo` (AREA, VOLUMEN, etc.), `variablesJSON` y `formulaVolumenBase`.
- **Estructuración de Tareas**: Añadido el campo `valoresDinamicos` (String JSON) a las instancias (`Tarea`) para persistir de manera no volátil los inputs paramétricos de los usuarios.
- **Tabla Puente (Receta Paramétrica)**: Creación de la tabla `TemplateInsumo` (`templates_insumos`) vinculando Activity Templates, Materiales y su respectiva `formulaConsumo` aislada de la geometría impuesta del espacio.
- **Librerías Adicionales**: Instalados `mathjs` y `react-hook-form` como pilares del futuro procesamiento matemático y renderizado dinámico en la UI.

---

## 📅 Sesión: 1 de Marzo, 2026 - 9:25 PM (VET)

### 🚀 Objetivos Logrados
Hoy hemos estabilizado la infraestructura crítica del sistema, sincronizando la base de datos con los requerimientos del frontend y blindando los motores de cálculo contra errores de datos incompletos.

---

### 1. Sincronización de Base de Datos (Zero Data Loss)
- **Extensión del Modelo Espacio**: Añadidos campos `ancho`, `largo` y `perimetroModificado` a la tabla `Espacio` en SQLite.
- **Sincronización Segura**: Utilizado `prisma db push` para actualizar el esquema preservando la información existente de obras y personal.
- **Corrección de Drift**: Sincronizado el historial de migraciones con el estado real de la base de datos (campos de `ActividadTemplate`).

### 2. Blindaje del Motor BOM (Engine Stabilization)
- **Null-Safety**: Implementadas validaciones en `bom-calc.ts` para permitir el cálculo de presupuestos incluso en tareas que no poseen plantillas predefinidas.
- **Resiliencia de Insumos**: El motor ahora ignora componentes faltantes en lugar de interrumpir el proceso de cálculo general.

### 3. Refinamiento de Interfaz y Debug
- **Limpieza de Inspección**: Remoción total de tooltips técnicos residuales en la cabecera.
- **Consistencia Visual**: Verificación de alineación entre los datos de geometría capturados y los persistidos.

---

## 📅 Sesión: 1 de Marzo, 2026 - 8:00 PM (VET)

### 🚀 Objetivos Logrados
Hoy hemos completado la implementación definitiva del módulo de gestión de unidades de obra con navegación completa, depuración avanzada y corrección de errores críticos que impedían el funcionamiento del sistema.

---

### 1. Módulo de Gestión de Unidades de Obra (UO) - VERSIÓN FINAL *[6:00 - 8:00 PM]*
- **Navegación Completa**: Implementado flujo completo: Proyecto → Lista UO → Vista Detallada UO
- **Pantalla Completa**: Vista de gestión UO reemplaza completamente la vista de proyectos
- **Dashboard Estadístico**: 4 métricas clave (Área, Actividades, Productos, Duración)
- **CRUD Completo**: Crear, Leer, Actualizar, Eliminar actividades con confirmación
- **Componentes Detallados**: Visualización de Productos, Consumibles y Equipos por actividad
- **Búsqueda y Filtros**: Sistema de búsqueda y filtrado de actividades
- **UI Profesional**: Iconos Lucide React, animaciones suaves, diseño DALCA-Metrix

### 2. Sistema de Depuración y Manejo de Errores *[7:30 - 8:00 PM]*
- **Error Boundary Global**: Captura automática de errores JavaScript
- **Console Logging**: Depuración detallada en NavItem y eventos del sistema
- **Event Log Mejorado**: Registro completo de errores y eventos del sistema
- **Manejo de Excepciones**: Try-catch en todas las operaciones críticas
- **Feedback Visual**: Mensajes de error específicos y descriptivos

### 3. Corrección de Errores Críticos *[7:45 - 8:00 PM]*
- **Variable Duplicada**: Eliminada definición duplicada de `addLog`
- **Iconos Faltantes**: Agregados `ArrowLeft` y `Copy` a las importaciones
- **Función Ausente**: Implementada `handleDeleteTask` para eliminación de actividades
- **Tipos Inválidos**: Corregido tipo 'warning' a 'error' en logs
- **Sintaxis JSX**: Corregidas duplicaciones en importaciones

### 4. Sistema de Navegación NAV *[7:00 - 7:30 PM]*
- **Depuración Activada**: Console.log en cada clic del menú NAV
- **Eventos Optimizados**: preventDefault y stopPropagation para evitar conflictos
- **Estado Reactivo**: Verificación en tiempo real de cambios de tab
- **Manejo de Errores**: Captura de errores en navegación

### 5. Eliminación de Tooltips de Inspección *[7:15 PM]*
- **Remoción Completa**: Eliminados todos los eventos `onMouseEnter` y `onMouseLeave`
- **UX Limpia**: Sin recuadros emergentes "Módulo técnico detectado"
- **Interfaz Fluida**: Navegación sin interrupciones visuales

---

## 📅 Sesión: 27 de Febrero, 2026 - 3:54 PM (VET)

### 🚀 Objetivos Logrados
Hoy hemos completado una transformación masiva del sistema de gestión de proyectos, implementando edición y eliminación completa, mejorando la visualización de datos y optimizando la experiencia de usuario con controles precisos y formateo profesional.

---

### 1. Sistema de Edición y Eliminación Completo *[3:30 - 3:44 PM]*
- **Botones de Lápiz 🖊️**: Implementados en lista de proyectos y unidades de obra
- **Botones de Barril 🗑️**: Sistema de eliminación con confirmación de seguridad
- **Endpoints CRUD**: PUT y DELETE para proyectos y espacios
- **Precarga de Datos**: Formularios se llenan automáticamente al editar
- **Actualización en Tiempo Real**: Listas se refrescan automáticamente después de operaciones

### 2. Geometría con Cálculo Automático *[3:28 - 3:30 PM]*
- **Campos de Entrada**: Ancho (m) y Largo (m) para cálculo preciso
- **Cálculo Automático**: Área = Ancho × Largo
- **Perímetro Inteligente**: Calculado automáticamente (2 × (ancho + largo))
- **Modificación Manual**: Perímetro puede editarse manualmente si es necesario
- **Estado Persistente**: Sistema recuerda si el perímetro fue modificado manualmente

### 3. Visualización Mejorada de Unidades de Obra *[3:41 - 3:47 PM]*
- **Información Completa**: Ancho, Largo, ML, M2 total por cada unidad
- **Contador de Actividades**: Muestra número de tareas asignadas por espacio
- **Formateo Profesional**: Todos los números con 2 decimales
- **Tipografía Optimizada**: Aumento del 20% en tamaño de fuentes secundarias
- **Jerarquía Visual**: Información clara y legible

### 4. Optimización de Layout *[3:39 PM]*
- **Ancho Completo**: Cuadro "OBRAS EN CURSO" ocupa todo el espacio disponible
- **Espacio Optimizado**: Mejor aprovechamiento entre navegación y bitácora
- **Diseño Responsivo**: Adaptación fluida al contenido

### 5. Sistema de Gestión de Proyecto Refinado *[3:00 - 3:28 PM]*
- **Título Actualizado**: "Gestión de Áreas" → "Gestión de Proyecto"
- **Limpieza Visual**: Eliminación de nombre duplicado debajo del título
- **Títulos Ampliados**: "UNIDADES DE OBRA" con tamaño duplicado (100% más grande)
- **Metraje Integrado**: Área mostrada junto al nombre del espacio
- **Experiencia Unificada**: Pantalla completa para gestión detallada

---

## 📅 Sesión: 27 de Febrero, 2026 - 1:01 PM (VET)

### 🚀 Objetivos Logrados
Hoy hemos transformado completamente la experiencia de usuario del sistema con mejoras críticas en la interfaz, implementando un sistema de menús contextuales avanzados y perfeccionando la operatividad de proyectos con selección visual interactiva.

---

### 1. Sistema de Menús Contextuales (⋮) *[12:55 - 1:01 PM]*
- **Implementación**: Botones de tres puntos en todos los módulos principales (Dashboard, Proyectos, Insumos, Servicios, Personal)
- **Funcionalidad**: Menú flotante con posicionamiento exacto en coordenadas del click
- **Opciones Disponibles**:
  - 🔄 Actualizar Datos: Sincronización con servidor
  - 📄 Exportar: Generación de informes PDF (placeholder)
  - ⚙️ Configurar: Ajustes y preferencias (placeholder)
  - 🗑️ Limpiar Caché: Eliminar datos temporales
- **Context Awareness**: Identificación automática del módulo específico
- **UX Profesional**: Animación zoom-in-95 y backdrop blur

### 2. Sistema de Operatividad Visual Interactiva *[12:49 - 12:55 PM]*
- **Días Clicables**: Click directo para seleccionar/deseleccionar días individuales
- **Estado Independiente**: Array `diasSeleccionados[7]` para control granular
- **Colores Dinámicos**:
  - 🟡 Amarillo: Semanal Diurno (Lunes-Sábado)
  - 🔵 Azul: Semanal Nocturno (Lunes-Sábado)  
  - 🟢 Verde: Finde Diurno (Sábado-Domingo)
  - 🟣 Púrpura: Finde Nocturno (Sábado-Domingo)
- **Gradientes Inteligentes**: Combinación visual para múltiples horarios
- **Feedback Visual**: Efecto hover:scale-105 y transiciones suaves

### 3. Terminología Unificada *[12:53 - 12:54 PM]*
- **Reemplazo Masivo**: Todas las menciones de "ingeniería" → "proyecto"
- **Consistencia**: Terminología uniforme en toda la interfaz
- **Claridad**: Más intuitivo para usuarios de la industria de la construcción
- **Impacto**: 8 reemplazos realizados en botones, logs, títulos y mensajes

### 4. Optimización de Formularios *[12:52 - 12:53 PM]*
- **Eliminación de Redundancia**: Campo "Días Específicos / Restricciones" removido
- **Lógica Simplificada**: Selección visual reemplaza completamente campo de texto manual
- **Estado Limpio**: Remoción de `diasEspecificos` del estado y reseteo
- **UX Mejorada**: Flujo más directo y visual

### 5. Sistema de Layout Avanzado (Paneles Dinámicos) *[10:45 - 11:30 AM]*
- **Implementación**: Sistema de paneles controlables con botones de ocultar/mostrar
- **Funcionalidad**: Control total sobre visibilidad de sidebar y bitácora
- **Transiciones Suaves**: Animaciones de 300ms para experiencia profesional
- **Botones de Control**: Integrados en header con tooltips dinámicos

### 6. Corrección Crítica de Modales *[11:30 - 12:15 PM]*
- **Problema Resuelto**: Modales cubrían toda la pantalla ocultando paneles
- **Solución Técnica**: Posicionamiento fijo con coordenadas específicas
- **Resultado**: Paneles laterales permanecen visibles y funcionales
- **Beneficio UX**: Monitoreo en tiempo real durante uso de formularios

### 7. Mejoras Visuales y Branding *[12:15 - 12:17 PM]*
- **Logo Optimizado**: Aumento del 25% (64px → 80px)
- **Consistencia Visual**: Mantenimiento de proporción y calidad
- **Identidad Corporativa**: Refuerzo de marca DALCA-Metrix

### 8. Arquitectura de Componentes Mejorada *[12:17 - 12:20 PM]*
- **Modal Component v2.0**: Refactorización para posicionamiento avanzado
- **Estado Reactivo**: Implementación de múltiples estados de control
- **Renderizado Condicional**: Optimización de rendimiento

---

## 📅 Sesión: 26 de Febrero, 2026

### 🚀 Objetivos Logrados
Hoy hemos transformado DalcaMetrix de un visualizador estático a una herramienta de ingeniería operativa con motor de cálculo real y auditoría en vivo.

---

### 1. Sistema de Auditoría Industrial (Event Log)
- **Implementación**: Se ha añadido una consola de eventos vertical en el margen derecho de la aplicación con estética de terminal.
- **Función**: Registra en tiempo real cada acción ejecutada (Creación de proyectos, inyección de geometrías, actualizaciones de precios).
- **Control de Errores**: Feedback visual inmediato con códigos de colores (Verde para éxitos en SQLite, Rojo para fallos de API o lógica).

### 2. Motor de Cubicaje (BOM Engine v2)
- **Desglose de Insumos**: El motor ahora calcula el **total acumulado de materiales** (sacos, cuñetes, galones) basándose en el rendimiento técnico de los productos Toxement.
- **Resumen Global**: Se ha integrado una tarjeta de "Insumos Críticos" que muestra exactamente qué comprar para completar la totalidad de la obra seleccionada.
- **Sincronización de Precios**: El presupuesto total se ajusta automáticamente al modificar los valores en el Catálogo Maestro de materiales.

### 3. Ingeniería de Obra y Geometría
- **Ciclo Completo**: Se habilitó el flujo profesional: **Obra** -> **Espacios (m2/ml)** -> **Inyección de Actividad**.
- **Refactorización de Interfaz**: Se estandarizó el lenguaje visual a botones de acción directa como **"Guardar Proyecto"** y **"Guardar Geometría"**, simplificando la UX.
- **Caso Residencias Bucarey**: Se preparó el sistema para recibir la carga manual de 7 espacios técnicos solicitados por el usuario (Adriana Rodriguez).

### 4. Estabilización de Infraestructura (Backend)
- **Migración Prisma 7**: Ajuste de esquema y adaptadores LibSQL para compatibilidad total.
- **Optimización de Red Local**: Uso de `127.0.0.1` para eliminar errores de conexión en Windows.
- **Debugging**: Logs de API mejorados para rastreo de errores en tiempo real.

### 5. Herramientas de Feedback e Interfaz (UI/UX)
- **Inspector Geométrico**: Implementación de un sistema de inspección (3s hover) que identifica componentes técnicos y rutas CSS para agilizar cambios estéticos.
- **Refinamiento de Títulos**: Se ajustó el escalado de fuentes (de 5xl a 3xl) y se implementó el ajuste de texto (word-wrap) para evitar que nombres largos se corten con puntos suspensivos.
- **Generalización de Marca**: Se eliminaron menciones específicas a proveedores (ej. Toxement) en las etiquetas de insumos para permitir una visión multimarca del proyecto.

---

### 📝 Notas Técnicas
- **Base de Datos**: `dev.db` (SQLite) está operativa y sincronizada con el cliente generado.
- **Rendimientos**: Se mantienen cargados los rendimientos base para AquaZero, Manto Edil y productos Toxement.
- **Layout System**: Implementado con Flexbox y transiciones CSS3 para rendimiento óptimo.
- **Modal Positioning**: Solución con coordenadas fijas para compatibilidad cross-browser.
- **Context Menus**: Sistema de menús flotantes con z-index 600 y posicionamiento dinámico.
- **Interactive Days**: Array de estado booleano para control granular de operatividad.
- **CRUD Operations**: Sistema completo de Crear, Leer, Actualizar, Eliminar para proyectos y espacios.
- **Number Formatting**: Todos los valores numéricos con 2 decimales para consistencia.
- **Typography Scaling**: Fuentes secundarias aumentadas 20% para mejor legibilidad.
- **UO Module**: Módulo completo de gestión de unidades de obra con navegación y CRUD.
- **Error Handling**: Sistema global de captura y manejo de errores.
- **Debug System**: Console logging y depuración avanzada en componentes críticos.

**Próximos Pasos**: Exportación de Informes Técnicos a PDF, visualización de Ruta Crítica (CPM) de las tareas asignadas, y sistema de notificaciones en tiempo real.
