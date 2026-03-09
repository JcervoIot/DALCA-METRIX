# Kit Inicial de Gobernanza Tecnica

Fecha: 2026-03-05

Este directorio contiene plantillas base para mantener DALCA-METRIX modular, documentado y mantenible.

## Contenido
- `docs/adr/ADR-0001-template.md`: plantilla de Architecture Decision Record.
- `docs/modules/MODULO-README-template.md`: plantilla de README por modulo.
- `docs/process/PR_CHECKLIST.md`: checklist minimo obligatorio para PRs.

## Modo de uso
1. Al crear o cambiar arquitectura relevante, duplicar la plantilla ADR y numerarla (`ADR-0002`, `ADR-0003`, etc.).
2. Cada modulo nuevo debe incluir un README basado en la plantilla de modulo.
3. Cada pull request debe completar el checklist antes de solicitar review.

## Regla operativa
Ninguna fase del plan de migracion se considera cerrada si:
- falta ADR para decisiones clave,
- falta README del modulo afectado,
- no se completo el checklist de PR.
