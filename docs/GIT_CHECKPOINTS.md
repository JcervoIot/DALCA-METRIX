# GIT CHECKPOINTS DALCA-METRIX

Este documento define como crear y restaurar puntos de avance (checkpoints) de manera simple y repetible.

## 1) Punto de partida (hecho)
- Repositorio inicializado.
- Primer checkpoint base creado con commit y tag.

## 2) Flujo recomendado por sesion

### Comandos rapidos (npm)
- Contexto de inicio de sesion: `npm run session:context`
- Inicio de sesion completo (contexto + recordatorio): `npm run session:start`
- Crear checkpoint: `npm run checkpoint:create`
- Listar checkpoints: `npm run checkpoint:list`
- Restaurar checkpoint en rama nueva:
   - `npm run checkpoint:restore -- -Ref checkpoint-YYYY-MM-DD-HHMM -BranchName restore/<nombre-corto>`

### Inicio de sesion
1. `git pull` (si trabajas con remoto)
2. `git log --oneline --decorate -n 8`
3. Revisar `AVANCES.md` y ultimo tag `checkpoint-*`

### Durante la sesion
1. Guardar cambios atomicos por bloque funcional.
2. Crear commit descriptivo:
   - `git add -A`
   - `git commit -m "feat: <bloque funcional>"`

### Cierre de sesion
1. Crear checkpoint etiquetado:
   - `git tag -a checkpoint-YYYY-MM-DD-HHMM -m "Checkpoint fin de sesion"`
2. Actualizar bitacora en `AVANCES.md` con:
   - Fecha
   - Cambios principales
   - Riesgos pendientes
   - Siguiente paso
3. `git push && git push --tags` (si hay remoto)

## 3) Restaurar un checkpoint

### Ver checkpoints
- `git tag -l "checkpoint-*" --sort=-creatordate`

### Restaurar sin perder historial (recomendado)
- Crear rama desde checkpoint:
  - `git switch -c restore/<nombre-corto> <tag-o-commit>`

### Volver el branch actual a un checkpoint (solo si estas seguro)
- `git reset --hard <tag-o-commit>`

## 4) Convencion de mensajes
- `feat:` nueva funcionalidad
- `fix:` correccion
- `refactor:` reorganizacion sin cambiar comportamiento
- `docs:` documentacion
- `chore:` mantenimiento

## 5) Regla de oro
Antes de cambios grandes, crear checkpoint:
- `git add -A`
- `git commit -m "chore: checkpoint antes de <cambio>"`
- `git tag -a checkpoint-YYYY-MM-DD-HHMM -m "Antes de <cambio>"`
