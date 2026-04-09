# BITACORA - DALCA-METRIX

Fecha: 2026-04-07

- Acción: Clonado el repositorio DALCA-METRIX en /home/dalca-iot/DALCA-METRIX
- Acción: Generado `docker-compose.dalca.yml` (no intrusivo) — actualizado para crear red `dalca-metrix`
- Acción: Añadida plantilla `.env.supabase.example` con placeholders para Supabase
- Acción: Añadida plantilla de unidad systemd en `packaging/dalca-metrix.service`

Próximos pasos realizados por operador o por este asistente:

1. Verificar y completar `/home/dalca-iot/DALCA-METRIX/.env` con el `DATABASE_URL` de Supabase y las claves pertinentes.
2. (Opcional) Si desea usar Supabase en lugar del Postgres local, reemplace `DATABASE_URL` con la cadena provista por Supabase.
3. Crear la red Docker `dalca-metrix` (si no existe) y ejecutar `docker compose -f docker-compose.dalca.yml up -d --build`.
4. Ejecutar migraciones Prisma: `docker compose -f docker-compose.dalca.yml exec dalca-app npx prisma migrate deploy` — requiere `DATABASE_URL` correcto.
5. Habilitar la unidad systemd (si desea arranque al boot): copiar `packaging/dalca-metrix.service` a `/etc/systemd/system/` y `systemctl enable --now dalca-metrix.service`.

Notas de seguridad:
- Mantenga `/home/dalca-iot/DALCA-METRIX/.env` con permisos 600.
- No comparta las claves de Supabase; use `SUPABASE_SERVICE_ROLE_KEY` sólo en servidores de confianza.

## Ejecución: docker-compose — errores, diagnóstico y acciones (2026-04-07)

- Comando inicial ejecutado:

  - `sudo docker-compose -f /home/dalca-iot/DALCA-METRIX/docker-compose.dalca.yml up -d --build`

- Errores detectados y acciones realizadas:

  1. Error: `unable to evaluate symlinks in Dockerfile path: .../Dockerfile: no such file or directory` (build fallido).
	  - Acción: Añadido `Dockerfile` en el repositorio para permitir la construcción de la imagen.

  2. Error: Transform/ESBuild al compilar: `Multiple exports with the same name "initAuth"` en `src/auth.ts`.
	  - Acción: Eliminada la copia duplicada en `src/auth.ts` para resolver el conflicto de exportación.

  3. Error: `Could not find Prisma Schema` durante `prisma generate` en la fase de build (schema no estaba en la imagen aún).
	  - Acción: Modificado `Dockerfile` para copiar el código antes de ejecutar `npx prisma generate`, y ajustar la secuencia de instalación/prune.

  4. Error: `SyntaxError: The requested module '@prisma/client' does not provide an export named 'PrismaClient'` al arrancar (cliente Prisma no generado/visible).
	  - Acción: Añadida ejecución de `npx prisma generate` dentro del Dockerfile y reconstruida la imagen; verificado que `node_modules/@prisma/client` se generó.

  5. Error en runtime (bootstrap): `relation "ActividadTemplate" does not exist` repetido en logs al iniciar la API.
	  - Acción: Ejecutadas migraciones Prisma manualmente contra la base de datos local con el siguiente comando (resultado: migración aplicada):

		 - `sudo docker run --rm --network dalca-metrix_dalca-metrix -v /home/dalca-iot/DALCA-METRIX:/app -w /app node:20-bullseye-slim bash -lc "npm ci && npx prisma migrate deploy"`

	  - Resultado: La migración `20260302235057_init` se aplicó correctamente.

- Estado actual:

  - Red Docker `dalca-metrix` creada.
  - Contenedores: `dalca-metrix_db_1` (Up), `dalca-metrix_dalca-app_1` (Up).
  - Logs: persisten entradas de error relacionadas con la ejecución de consultas raw en el bootstrap (`relation "ActividadTemplate" does not exist`), aunque la API muestra finalmente `🚀 API DalcaMetrix activa en http://127.0.0.1:3002`.

- Observaciones y pasos siguientes recomendados (pendientes):

  1. Revisar el SQL de bootstrap y las migraciones para `ActividadTemplate` — comprobar nombres de tablas y mayúsculas/minúsculas. Comando útil para inspección directa en Postgres:

	  ```sh
	  sudo docker exec -it dalca-metrix_db_1 psql -U postgres -d dalca -c "SELECT tablename FROM pg_catalog.pg_tables WHERE tablename ILIKE '%actividadtemplate%';"
	  ```

  2. Ejecutar los seeds si la app los requiere (ver `prisma/seed.ts`):

	  ```sh
	  sudo docker-compose -f /home/dalca-iot/DALCA-METRIX/docker-compose.dalca.yml exec dalca-app npx tsx prisma/seed.ts
	  ```

  3. Completar y asegurar `/home/dalca-iot/DALCA-METRIX/.env` con el `DATABASE_URL` (Supabase o la URL del Postgres local) y claves de Supabase si se va a usar la plataforma remota.

  4. Decidir e implementar la política de arranque automático definitiva: copiar `packaging/dalca-metrix.service` a `/etc/systemd/system/` y `systemctl enable --now dalca-metrix.service` o mantener `restart: unless-stopped` en `docker-compose.dalca.yml` (ya presente en servicios).

  5. Probar acceso desde navegador/LAN a `http://<host_ip>:3002` y revisar CORS/host-bindings si la app no es accesible desde otras máquinas.

  6. Si los errores de bootstrap persisten tras migraciones y seed, capturar las consultas crasheadas en los logs para identificar la causa exacta y ajustar la migración o las consultas raw.

Comandos ejecutados relevantes (resumen):

- `sudo docker network create --driver bridge dalca-metrix` (creación de red)
- `sudo docker-compose -f /home/dalca-iot/DALCA-METRIX/docker-compose.dalca.yml up -d --build` (build/arranque)
- `sudo docker run --rm --network dalca-metrix_dalca-metrix -v /home/dalca-iot/DALCA-METRIX:/app -w /app node:20-bullseye-slim bash -lc "npm ci && npx prisma migrate deploy"` (aplicar migraciones)

---

Actualizado automáticamente por el asistente el 2026-04-07.
