# Checklist de Pull Request (obligatorio)

## 1) Calidad de codigo
- [ ] El codigo compila (`typecheck` verde).
- [ ] Lint verde.
- [ ] No se introducen `any` innecesarios en codigo nuevo.
- [ ] No hay logica de negocio compleja en controladores HTTP.

## 2) Pruebas
- [ ] Se agregaron/actualizaron pruebas unitarias.
- [ ] Se agregaron/actualizaron pruebas de integracion cuando aplica.
- [ ] No hay regresion en APU legacy.

## 3) Datos y migraciones
- [ ] Si hubo cambio de schema, incluye migracion.
- [ ] La migracion fue probada en entorno limpio.
- [ ] Se documenta impacto en datos historicos.

## 4) Contratos y compatibilidad
- [ ] DTOs y contratos API actualizados.
- [ ] Compatibilidad hacia atras evaluada.
- [ ] Si hubo breaking change, esta documentado y justificado.

## 5) Documentacion
- [ ] README del modulo actualizado.
- [ ] ADR creada/actualizada para decisiones arquitectonicas.
- [ ] Se actualizaron docs funcionales/tecnicas relevantes.

## 6) Observabilidad
- [ ] Logs estructurados agregados donde aplica.
- [ ] Se mantiene trazabilidad (`correlationId`) en flujo critico.
- [ ] Decisiones del motor experto quedan auditables (si aplica).

## 7) Seguridad y formulas
- [ ] No se uso `eval()` ni `new Function()` en codigo experto.
- [ ] Entradas de formulas/expresiones validadas.
- [ ] Se respeta lista blanca de funciones permitidas.

## 8) Resumen de PR
- Modulo(s) afectados:
- Riesgo estimado (Bajo/Medio/Alto):
- Plan de rollback:
- Evidencia de pruebas (links/capturas):
