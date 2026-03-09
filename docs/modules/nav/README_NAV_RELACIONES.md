# NAV DALCA-METRIX - Mapa de Modulos y Relaciones

Este paquete documenta cada menu visible del NAV en `src/App.tsx`:

1. Diagnostico Experto (`expert`)
2. Proyectos (`projects`)
3. Plantillas Maestras (`activities`)
4. Insumos (`materials`)
5. Herramientas/Equipos (`equipment`)
6. Talento Humano (`personal`)
7. Distribuidores (`distributors`)
8. Tablero Ejecutivo (`dashboard`)

## Relacion global entre modulos

- `Tablero Ejecutivo` consume el estado general de `Proyectos` y conteos de catalogos.
- `Proyectos` ejecuta obra real: usa `Plantillas Maestras`, `Insumos`, `Herramientas/Equipos` y `Talento Humano`.
- `Plantillas Maestras` define la logica tecnica reusable que luego se instancia en `Proyectos`.
- `Insumos` se conecta con `Distribuidores` por precios/ofertas (`suministros`).
- `Diagnostico Experto` usa datos de `Proyectos`, `Plantillas`, `Insumos` y trazas para recomendar y aplicar decisiones.

## Orden operativo recomendado

1. Cargar catalogos base: `Insumos`, `Herramientas/Equipos`, `Talento Humano`, `Distribuidores`.
2. Definir `Plantillas Maestras` (variables, formulas, insumos y herramientas).
3. Crear `Proyectos` y UDO, luego asignar actividades.
4. Ejecutar `Diagnostico Experto` y aplicar paquete experto a tareas.
5. Revisar indicadores en `Tablero Ejecutivo`.

## Documentos por menu

- `docs/modules/nav/1_NAV_DIAGNOSTICO_EXPERTO.md`
- `docs/modules/nav/2_NAV_PROYECTOS.md`
- `docs/modules/nav/3_NAV_PLANTILLAS_MAESTRAS.md`
- `docs/modules/nav/4_NAV_INSUMOS.md`
- `docs/modules/nav/5_NAV_HERRAMIENTAS_EQUIPOS.md`
- `docs/modules/nav/6_NAV_TALENTO_HUMANO.md`
- `docs/modules/nav/7_NAV_DISTRIBUIDORES.md`
- `docs/modules/nav/8_NAV_TABLERO_EJECUTIVO.md`

## Resumen ejecutivo

- `docs/modules/nav/RESUMEN_EJECUTIVO_NAV_RACI.md`
