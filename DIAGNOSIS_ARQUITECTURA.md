# 🏗️ DIAGNÓSTICO DE ARQUITECTURA: DALCAMETRIX ENGINE

*Última Actualización: 1 de Marzo, 2026 - 9:30 PM (VET)*

Este documento detalla la estructura lógica y técnica del sistema tal como está configurado actualmente. Se ha diseñado bajo un esquema de **SaaS Industrial Local**, priorizando la velocidad de respuesta y la precisión técnica.

---

## 1. Mapa de Conexiones (Flujo de Datos)

El sistema opera en un ciclo cerrado de 5 capas:

`INTERFAZ (React) <--> API (Express) <--> MOTORES (Engine) <--> PRISMA (ORM) <--> DATABASE (PostgreSQL)`

1.  **Capa de Usuario (Frontend)**: Captura geometrías (m2, ml) y asigna actividades. Se comunica con la API vía JSON sobre HTTP.
2.  **Capa de Orquestación (API Server)**: Valida las peticiones y llama a los motores de cálculo antes de persistir la información.
3.  **Capa Inteligente (Engines)**:
    *   `bom-calc.ts`: El "cerebro" que cruza áreas con rendimientos Toxement para generar listas de compra. **Actualizado para manejo resiliente de tareas ad-hoc (Null-Safe).**
    *   `cpm-logic.ts`: Calcula fechas de inicio y fin (Ruta Crítica) basándose en dependencias.
4.  **Capa de Abstracción (Prisma 7)**: Traduce las operaciones de código a lenguaje SQL, asegurando que los datos sigan el esquema predefinido.
5.  **Capa de Persistencia (PostgreSQL)**: Conexión vía `DATABASE_URL`. El backend aplica SQL idempotente en arranque (ver `src/server.ts`) para crear/actualizar tablas y columnas cuando es necesario.

---

## 2. Estructura de Módulos (Directorio)

### 📁 `/src`
*   **`App.tsx`**: El corazón visual. Contiene la lógica de navegación, los modales de proyecto, sistema de **Event Log** (Auditoría), **paneles dinámicos**, **menús contextuales**, **selección interactiva de días**, **módulo UO completo**, **sistema de depuración avanzado** y **manejo global de errores**.
*   **`server.ts`**: El servidor backend. Expone los endpoints para CRUD de materiales, proyectos y el análisis de presupuestos.
*   **`/engine`**:
    *   `bom-calc.ts`: Transforma metros cuadrados en sacos y dólares. Es modular y escalable. **Soporta ahora tareas sin plantillas.**
    *   `cpm-logic.ts`: Implementa el algoritmo Forward/Backward pass para la planificación de obra.

### 📁 `/prisma`
*   **`schema.prisma`**: La "Tabla de Mandamientos". **Actualizado con soporte para dimensiones (ancho/largo) y banderas de edición manual en Espacios.**

---

## 3. El Sistema de Datos (La Lógica de Negocio)

He diseñado la base de datos dividida en tres bloques lógicos:

*   **Bloque 1: El Saber Hacer (Catálogo)**: Materiales, Equipos y Plantillas de Actividad. Es tu biblioteca técnica.
*   **Bloque 2: La Realidad (Proyecto)**: Instancias físicas (Residencias Bucarey) con sus medidas reales. **Espacios incluyen ahora Ancho, Largo y Perímetro calculado/manual.**
*   **Bloque 3: El Consumo (Asignación)**: La unión de ambos. Cuando "inyectas" una actividad a un espacio, el sistema crea una **Asignación de Recurso** que congela el precio y cantidad en ese momento.

---

## 4. Sistema de Interfaz Avanzado (Nuevas Funcionalidades)

### 🏢 **Módulo de Gestión de Unidades de Obra (UO) - VERSIÓN FINAL**
- **Navegación Completa**: Flujo completo: Proyecto → Lista UO → Vista Detallada UO
- **Dimensionamiento Preciso**: Campos de Ancho y Largo con cálculo automático de M2.
- **Control de Geometría**: Marcado de `perimetroModificado` cuando el usuario ajusta el ML manualmente.
- **Dashboard Estadístico**: 4 métricas clave (Área, Actividades, Productos, Duración)
- **CRUD Completo**: Crear, Leer, Actualizar, Eliminar actividades con confirmación
- **UI Profesional**: Iconos Lucide React, animaciones suaves, diseño DALCA-Metrix

---

## 5. Estado del Avance - 1 de Marzo, 2026 (Noche)

*   **Core Engine (Backend)**: 100% estable. DB sincronizada (`db push`) sin pérdida de datos para soportar dimensiones de obra.
*   **Motor de Presupuestos**: Blindado contra datos nulos. Soporta levantamientos rápidos ad-hoc.
*   **Módulo UO**: Totalmente funcional y alineado con la base de datos.
*   **Infraestructura**: Migración de esquema completada exitosamente.

---

## Control de versiones (recomendado)

Para cambios en documentación y código se sugiere usar ramas temáticas y Pull Requests. Flujo mínimo recomendado:

- Crear rama local:

    `git checkout -b feature/docs/diag-update`

- Añadir y commitear el cambio en `DIAGNOSIS_ARQUITECTURA.md`:

    `git add DIAGNOSIS_ARQUITECTURA.md`
    `git commit -m "docs: actualizar diagnóstico a PostgreSQL y runtime SQL"`

- Subir la rama y abrir PR:

    `git push -u origin feature/docs/diag-update`

En el Pull Request incluí referencias a `src/server.ts` y `prisma/schema.prisma` para facilitar la revisión del runtime SQL y el esquema Prisma.

*Próxima Fase: Exportación de Informes Técnicos a PDF y visualización de Ruta Crítica (CPM) avanzada.*

*Fin del reporte de arquitectura - Versión 2.1.0*
