# Resumen Ejecutivo NAV DALCA-METRIX con Matriz RACI

## 1. Objetivo

Este documento resume, en formato ejecutivo, como se relacionan los 8 menus del NAV de DALCA-METRIX y define una matriz RACI para clarificar responsabilidades operativas entre modulos.

Menus evaluados:

1. Diagnostico Experto (`expert`)
2. Proyectos (`projects`)
3. Plantillas Maestras (`activities`)
4. Insumos (`materials`)
5. Herramientas/Equipos (`equipment`)
6. Talento Humano (`personal`)
7. Distribuidores (`distributors`)
8. Tablero Ejecutivo (`dashboard`)

## 2. Marco RACI aplicado

- `R` Responsible: modulo que ejecuta la operacion principal.
- `A` Accountable: modulo dueño del resultado funcional.
- `C` Consulted: modulo que aporta informacion o validacion.
- `I` Informed: modulo impactado que debe reflejar o visualizar cambios.

## 3. Cadena operativa ejecutiva

1. Catalogos base: `Insumos`, `Herramientas/Equipos`, `Talento Humano`, `Distribuidores`.
2. Estandar tecnico: `Plantillas Maestras`.
3. Ejecucion de obra: `Proyectos`.
4. Optimizacion inteligente: `Diagnostico Experto`.
5. Seguimiento gerencial: `Tablero Ejecutivo`.

## 4. Matriz RACI por proceso clave

| Proceso Clave | Diagnostico Experto | Proyectos | Plantillas Maestras | Insumos | Herramientas/Equipos | Talento Humano | Distribuidores | Tablero Ejecutivo |
|---|---|---|---|---|---|---|---|---|
| Crear y mantener proyecto/UDO/tareas | C | A/R | C | I | I | I | I | I |
| Definir plantilla tecnica (formula, variables) | C | C | A/R | C | C | I | I | I |
| Gestionar catalogo de insumos | C | C | C | A/R | I | I | C | I |
| Gestionar catalogo de herramientas/equipos | I | C | C | I | A/R | I | I | I |
| Gestionar talento humano y especialidades | I | C | C | I | I | A/R | I | I |
| Gestionar distribuidores/proveedores | C | I | I | C | I | I | A/R | I |
| Asociar precios de compra por proveedor (suministros) | C | I | C | A/R | I | I | C | I |
| Ejecutar recomendacion y validacion experta | A/R | C | C | C | I | I | C | I |
| Aplicar paquete experto a tareas (overlay experto) | A/R | A | C | C | I | I | C | I |
| Auditoria de migracion experta y trazabilidad | A/R | C | I | I | I | I | I | I |
| Seguimiento de KPIs y estado global | I | C | I | I | I | I | I | A/R |

## 5. Mapa de relaciones entre menus

### 5.1 Nucleo de ejecucion

- `Proyectos` es el centro operativo: consume plantillas y catalogos, y produce costo, plan y ejecucion.
- `Plantillas Maestras` es el contrato tecnico reusable: reduce variabilidad entre proyectos.

### 5.2 Nucleo de costo y abastecimiento

- `Insumos` + `Distribuidores` definen el costo de compra.
- `Herramientas/Equipos` y `Talento Humano` completan el costo de ejecucion.

### 5.3 Nucleo de optimizacion

- `Diagnostico Experto` toma contexto del proyecto y sugiere decisiones tecnicas/comerciales.
- Al aplicar experto, deja trazabilidad (`source`, `traceId`) y modifica el comportamiento de costo/seleccion de recursos.

### 5.4 Nucleo de direccion

- `Tablero Ejecutivo` no crea datos base, pero concentra visibilidad para decision.

## 6. Riesgos ejecutivos y controles sugeridos

### 6.1 Riesgos

- Falta de estandar en plantillas: deriva en variacion de costos por proyecto.
- Catalogo incompleto de insumos/proveedores: escenarios comerciales pobres.
- Desalineacion entre diagnostico experto y datos de proyecto: recomendaciones con baja aplicabilidad.

### 6.2 Controles

- Gobernanza de plantillas: versionado y revision tecnica periodica.
- SLA de actualizacion de precios por distribuidor.
- Auditoria semanal de trazas expertas y asignaciones `source=EXPERTO`.
- Checklist de completitud de catalogos antes de iniciar proyectos nuevos.

## 7. KPI ejecutivos recomendados (por modulo)

- `Proyectos`: costo total por UDO, desviacion plan vs real, actividades activas.
- `Plantillas Maestras`: % actividades creadas desde plantilla, cobertura de formulas validadas.
- `Insumos`: % insumos con oferta vigente, volatilidad de precio.
- `Distribuidores`: cobertura por categoria, tiempo de actualizacion de precios.
- `Herramientas/Equipos`: utilizacion y costo diario promedio.
- `Talento Humano`: disponibilidad operativa y costo por perfil.
- `Diagnostico Experto`: tasa de aplicacion de recomendaciones, trazas validas.
- `Tablero Ejecutivo`: tiempo de deteccion de desviaciones y cierre de acciones.

## 8. Recomendacion de adopcion

1. Institucionalizar esta matriz RACI como anexo de gobernanza funcional.
2. Revisar trimestralmente responsables `A` y dependencias `C`.
3. Usar el tablero como entrada de comite operativo semanal.
