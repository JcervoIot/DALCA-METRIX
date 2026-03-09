# ADR-0002: Catalogo tecnico-comercial y dosificacion inteligente de insumos

Fecha: 2026-03-06
Estado: Aprobado para implementacion
Autor: Equipo DALCA-METRIX

## Contexto
DALCA-METRIX requiere soportar catalogos amplios de aditivos y materiales tecnicos de cualquier marca y proveedor (grandes, medianos y pequenos), con reglas de dosificacion que no dependen solo de m2, sino de variables como:
- porcentaje sobre peso de cemento,
- gramos por m3,
- litros por m2,
- volumen de vacio a rellenar,
- conversion de unidad tecnica a presentacion comercial.

Hoy el sistema tiene avances funcionales:
- calculo secuencial de insumos con dependencias (ej. cemento -> aditivo),
- soporte parcial para DOSIS_CEMENTO_PCT,
- categorias basicas en catalogo de materiales,
- visualizacion de categorias dentro de la Plantilla Maestra.

Sin embargo, aun falta formalizar la arquitectura tecnico-comercial para escalar a cientos de productos, multiples presentaciones y recomendacion experta automatizada.

## Problema
El manejo manual de insumos, conversiones y presentaciones comerciales produce:
- errores de especificacion tecnica,
- errores de compra (unidad/presentacion incorrecta),
- sobrecostos por combinaciones no optimizadas,
- dificultad para auditar decisiones de recomendacion.

## Decision
Se adopta una arquitectura de 4 capas, incremental y compatible con el sistema actual:

1. Capa tecnica (que es el material y como se dosifica).
2. Capa de receta (como la Plantilla Maestra consume materiales tecnicos).
3. Capa comercial (que presentaciones/marcas/proveedores existen y cuanto cuestan).
4. Capa experta (que opcion tecnica-comercial recomendar segun contexto de obra).

La implementacion sera por fases, priorizando continuidad operativa y migracion sin ruptura.

## Corazon del diseno universal
Para que DALCA-METRIX sea realmente multimarca, el sistema debe operar por funcion tecnica y no por nombre comercial.

### Estructura universal de 4 capas
| Capa | Nombre | Que hace | Ejemplo universal |
| --- | --- | --- | --- |
| Capa 1 | Categoria Funcional | Define para que sirve el material. | Plastificante de alto rango |
| Capa 2 | ADN Tecnico | Define unidad base y regla de calculo. | Unidad: LT / Calculo: % sobre cemento |
| Capa 3 | Producto Comercial | Representa el nombre de cada fabricante. | Sika ViscoCrete / Eucon 37 / producto local |
| Capa 4 | Presentacion | Define como se compra en mercado real. | Garrafa 20L / Tambor 200L |

### Mapa de equivalencias (normalizacion)
No importa como lo exprese el fabricante: DALCA-METRIX traduce todo a variables logicas internas.

| Expresion del fabricante | Traduccion DALCA | Variable/Formula motor |
| --- | --- | --- |
| Dosificar al 1% del peso del cemento | Relacion insumo-insumo | `VAR_CEMENTO * 0.01` |
| Consumo de 0.5 kg por m2 | Rendimiento por area | `AREA * 0.5` |
| Mezclar 1 parte de A con 2 de B | Relacion estequiometrica | `BASE_A * 2` |
| Aplicar 1 galon por cada 20 m2 | Rendimiento por unidad + conversion | `AREA / (3.785 * 20)` |

### Regla de oro de modelado
1. Toda marca entra por categoria funcional y ADN tecnico.
2. Ninguna formula critica debe depender del nombre comercial.
3. Las decisiones comerciales se aplican despues del calculo tecnico.

## Alcance funcional
### 1) Categorizacion tecnica en catalogo
Se formaliza una taxonomia de familias funcionales:
- PLASTIFICANTES
- ACELERANTES
- RETARDANTES
- FIBRAS
- CURADORES
- GROUTING
- ADHERENCIA
- IMPERMEABILIZACION
- SELLADORES
- OTROS

Cada material tecnico debe tener al menos:
- familiaTecnica
- unidadTecnicaBase
- tipoDependenciaCalculo
- factorBaseCalculo
- desperdicioBase
- densidad (si aplica conversion masa/volumen)

### 2) Categorizacion tecnica en Plantilla Maestra
Cada insumo de receta debe poder clasificarse por rol de receta:
- BASE
- DEPENDIENTE
- CONSUMIBLE
- ADITIVO_COMPATIBLE

Y registrar:
- ordenCalculo
- dependeDeMaterialTecnicoId (opcional)
- formulaConsumo

### 3) Motor de calculo con dependencias
Reglas obligatorias:
- evaluacion secuencial por ordenCalculo,
- variables de salida publicadas al scope para formulas siguientes,
- deteccion de ciclos de dependencia,
- trazabilidad por insumo (entrada, formula, salida tecnica, salida comercial).

### 4) Conversion tecnica -> comercial
El motor debe:
- calcular demanda en unidad tecnica,
- convertir a unidad comercial usando factores y densidad,
- resolver cantidad de presentaciones comprables,
- exponer sobrante tecnico/comercial.

### 5) Seleccion comercial optimizada
Dado un conjunto de presentaciones disponibles por proveedor/marca:
- minimizar costo total,
- minimizar sobrante (o costo + penalizacion configurable),
- priorizar marcas/proveedores segun reglas configurables (sin amarre a una marca unica).

## Principios multimarca
1. Marca agnostica por diseno: la logica tecnica depende de la familia y del comportamiento del insumo, no del nombre comercial.
2. Compatibilidad con cualquier escala de proveedor: el mismo modelo aplica a fabricantes grandes, distribuidores regionales y proveedores locales.
3. Parametrizacion por tenant/cliente: prioridades comerciales, listas de marcas y reglas de compra se configuran por organizacion.
4. Interoperabilidad de catalogo: se permite coexistencia de productos equivalentes de distintas marcas para una misma familia tecnica.

### 6) Diagnostico experto de recomendacion
Entrada minima:
- variables climaticas,
- objetivo tecnico (resistencia inicial, trabajabilidad, etc.),
- restricciones de obra.

Salida:
- familia tecnica recomendada,
- materiales compatibles,
- justificacion de regla aplicada,
- opcion comercial sugerida.

## Modelo de datos propuesto (logico)
Nota: nombres definitivos se cerraran en diseno de migracion.

### Entidades nuevas
- MaterialTecnico
  - id
  - nombre
  - familiaTecnica
  - unidadTecnicaBase
  - tipoDependenciaCalculo
  - factorBaseCalculo
  - densidad
  - desperdicioBase
  - activo

- ProductoComercial
  - id
  - materialTecnicoId
  - marca
  - nombreComercial
  - unidadPresentacion
  - contenidoPresentacion
  - factorConversionATecnica
  - prioridadMarca
  - activo

- ReglaExpertaMaterial
  - id
  - familiaTecnica
  - condicionJSON
  - accionJSON
  - prioridad
  - activo

### Extensiones de receta (Plantilla)
- TemplateInsumo
  - familiaReceta (BASE|DEPENDIENTE|CONSUMIBLE|ADITIVO_COMPATIBLE)
  - ordenCalculo
  - dependeDeMaterialTecnicoId
  - materialTecnicoId (cuando aplique)

## Compatibilidad y migracion
Estrategia sin ruptura:
- Mantener soporte a esquema actual durante fase de transicion.
- Mapear materialId actual a materialTecnico/producto de forma progresiva.
- Conservar formulas actuales (ResultadoBase, CementoKg, MAT_<ID>_QTY).
- Introducir nuevas capacidades por feature flag por modulo.

## Plan de implementacion (fases)
### Fase 1 (inmediata) - Categorizacion operativa
- Formalizar catalogo de familias tecnicas.
- Exponer y persistir familia/rol en Plantilla Maestra.
- Agregar validaciones basicas de consistencia.

### Fase 2 - Dependencias y conversiones
- Incorporar dependencia declarativa por insumo.
- Implementar conversion tecnica-comercial con densidad.
- Emitir trazas de calculo por receta.

### Fase 3 - Optimizacion comercial
- Resolver combinaciones de presentacion optimas.
- Integrar costo optimizado al Tablero Ejecutivo.

### Fase 4 - Motor experto
- Integrar reglas por clima/objetivo/restricciones.
- Seleccion automatica de familia y producto compatible.

## Criterios de aceptacion
1. Plantilla puede mezclar BASE y DEPENDIENTE con resultados reproducibles.
2. Aditivo dependiente de cemento se calcula sin entrada manual adicional.
3. Conversion tecnica-comercial es trazable y auditable.
4. El tablero muestra costo real por presentacion optimizada.
5. Recomendacion experta incluye justificacion de regla aplicada.

## Riesgos y mitigaciones
- Riesgo: complejidad de migracion de datos historicos.
  - Mitigacion: mapping incremental + doble lectura durante transicion.
- Riesgo: inconsistencias por formulas mal definidas.
  - Mitigacion: validador de formulas + deteccion de ciclos + pruebas de regresion.
- Riesgo: impacto en rendimiento del motor.
  - Mitigacion: cache por plantilla/version y evaluacion incremental.

## Metricas de exito
- Reduccion de ajustes manuales de insumos por proyecto.
- Reduccion del error de compra por unidad/presentacion.
- Reduccion de sobrecosto por seleccion no optimizada.
- Tiempo promedio de configuracion de plantilla maestra.

## Estado actual de ejecucion
- Ya implementado: dependencia secuencial entre insumos y navegacion de modulo mejorada.
- Pendiente prioritario: formalizar familias tecnicas + rol de receta en plantilla (Fase 1).

## Proximos pasos obligatorios
1. Crear migracion de esquema para campos de categoria/rol en receta.
2. Ajustar API de templates para leer/escribir esos campos.
3. Ajustar UI de Plantilla Maestra para editar rol y orden de calculo.
4. Agregar pruebas de regresion para casos cemento -> aditivo.
