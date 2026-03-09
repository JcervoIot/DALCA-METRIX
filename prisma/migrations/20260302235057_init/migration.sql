-- CreateTable
CREATE TABLE "CategoriaTecnica" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,

    CONSTRAINT "CategoriaTecnica_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Material" (
    "id" TEXT NOT NULL,
    "marca" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "descripcion" TEXT,
    "unidadComercial" TEXT NOT NULL,
    "contenidoNeto" DOUBLE PRECISION NOT NULL,
    "unidadMedida" TEXT NOT NULL,
    "pesoBruto" DOUBLE PRECISION NOT NULL,
    "rendimientoTeorico" DOUBLE PRECISION,
    "desperdicioSugerido" DOUBLE PRECISION NOT NULL DEFAULT 0.05,

    CONSTRAINT "Material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Distribuidor" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "origen" TEXT NOT NULL DEFAULT 'NACIONAL',
    "ubicacionBase" TEXT,
    "contactoNombre" TEXT,
    "telefono" TEXT,
    "email" TEXT,
    "confiabilidad" INTEGER NOT NULL DEFAULT 5,

    CONSTRAINT "Distribuidor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Suministro" (
    "id" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "distribuidorId" TEXT NOT NULL,
    "precioCompraUSD" DOUBLE PRECISION NOT NULL,
    "disponibilidad" BOOLEAN NOT NULL DEFAULT true,
    "fechaUpdate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Suministro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Consumible" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "unidad" TEXT NOT NULL,
    "costoUnitario" DOUBLE PRECISION NOT NULL,
    "rendimientoBase" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Consumible_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Equipo" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "costoDia" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Equipo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Personal" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "equipo" TEXT NOT NULL,
    "nivel" TEXT NOT NULL DEFAULT 'JOURNEYMAN',
    "especialidadId" TEXT,
    "certificacion" TEXT,
    "puntuacion" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "costoDia" DOUBLE PRECISION NOT NULL,
    "disponible" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Personal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Especialidad" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "sector" TEXT,

    CONSTRAINT "Especialidad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SistemaConstructivo" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,

    CONSTRAINT "SistemaConstructivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActividadTemplate" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "categoriaId" TEXT,
    "rendimientoM2Dia" DOUBLE PRECISION NOT NULL,
    "costoCuadrillaDia" DOUBLE PRECISION,
    "sistemaId" TEXT,
    "arquetipo" TEXT NOT NULL DEFAULT 'AREA',
    "variablesJSON" TEXT NOT NULL DEFAULT '[]',
    "formulaVolumenBase" TEXT NOT NULL DEFAULT 'Area',
    "materialId" TEXT,
    "consumibleId" TEXT,
    "equipoId" TEXT,

    CONSTRAINT "ActividadTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Proyecto" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "cliente" TEXT NOT NULL,
    "ubicacion" TEXT,
    "telefonoCliente" TEXT,
    "cargoCliente" TEXT,
    "encargadoDalca" TEXT,
    "margenUtilidad" DOUBLE PRECISION NOT NULL DEFAULT 0.20,
    "fechaCreacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "horarioSemanalDiurno" BOOLEAN NOT NULL DEFAULT true,
    "horarioSemanalNocturno" BOOLEAN NOT NULL DEFAULT false,
    "horarioFindeDiurno" BOOLEAN NOT NULL DEFAULT false,
    "horarioFindeNocturno" BOOLEAN NOT NULL DEFAULT false,
    "diasSeleccionados" TEXT,

    CONSTRAINT "Proyecto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Espacio" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "area" DOUBLE PRECISION NOT NULL,
    "perimetro" DOUBLE PRECISION NOT NULL,
    "ancho" DOUBLE PRECISION,
    "largo" DOUBLE PRECISION,
    "perimetroModificado" BOOLEAN NOT NULL DEFAULT false,
    "volumenBrocal" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "proyectoId" TEXT NOT NULL,

    CONSTRAINT "Espacio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tarea" (
    "id" TEXT NOT NULL,
    "nombre" TEXT,
    "espacioId" TEXT NOT NULL,
    "templateId" TEXT,
    "duracionDias" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "inicioTemprano" TIMESTAMP(3),
    "finTemprano" TIMESTAMP(3),
    "inicioTardio" TIMESTAMP(3),
    "finTardio" TIMESTAMP(3),
    "holgura" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "esCritica" BOOLEAN NOT NULL DEFAULT false,
    "valoresDinamicos" TEXT DEFAULT '{}',

    CONSTRAINT "Tarea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DependenciaTarea" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL DEFAULT 'FIN_A_INICIO',
    "lag" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "predecesoraId" TEXT NOT NULL,
    "sucesoraId" TEXT NOT NULL,

    CONSTRAINT "DependenciaTarea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CuadrillaTarea" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "costoDia" DOUBLE PRECISION NOT NULL,
    "cantidadPersonas" INTEGER NOT NULL DEFAULT 2,
    "tareaId" TEXT NOT NULL,

    CONSTRAINT "CuadrillaTarea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AsignacionPersonal" (
    "id" TEXT NOT NULL,
    "tareaId" TEXT NOT NULL,
    "personalId" TEXT NOT NULL,
    "costoDia" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "AsignacionPersonal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AsignacionRecurso" (
    "id" TEXT NOT NULL,
    "tareaId" TEXT NOT NULL,
    "materialId" TEXT,
    "equipoId" TEXT,
    "consumibleId" TEXT,
    "cantidad" DOUBLE PRECISION NOT NULL,
    "costoUnitario" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "AsignacionRecurso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "templates_insumos" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "formulaConsumo" TEXT NOT NULL,

    CONSTRAINT "templates_insumos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParametrosMaestros" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "espesorMorteroCm" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "desperdicioGlobal" DOUBLE PRECISION NOT NULL DEFAULT 1.10,
    "sacosCementoPorM3" DOUBLE PRECISION NOT NULL DEFAULT 7.0,
    "arenaPorM3" DOUBLE PRECISION NOT NULL DEFAULT 1.15,
    "dosificPlastol" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "fibraPorM3" DOUBLE PRECISION NOT NULL DEFAULT 0.6,

    CONSTRAINT "ParametrosMaestros_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_MaterialToSistemaConstructivo" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_MaterialToSistemaConstructivo_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "CategoriaTecnica_nombre_key" ON "CategoriaTecnica"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "CategoriaTecnica_codigo_key" ON "CategoriaTecnica"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Material_nombre_key" ON "Material"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Distribuidor_nombre_key" ON "Distribuidor"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Suministro_materialId_distribuidorId_key" ON "Suministro"("materialId", "distribuidorId");

-- CreateIndex
CREATE UNIQUE INDEX "Consumible_nombre_key" ON "Consumible"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Equipo_nombre_key" ON "Equipo"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Especialidad_nombre_key" ON "Especialidad"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "SistemaConstructivo_nombre_key" ON "SistemaConstructivo"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "ActividadTemplate_codigo_key" ON "ActividadTemplate"("codigo");

-- CreateIndex
CREATE INDEX "_MaterialToSistemaConstructivo_B_index" ON "_MaterialToSistemaConstructivo"("B");

-- AddForeignKey
ALTER TABLE "Suministro" ADD CONSTRAINT "Suministro_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Suministro" ADD CONSTRAINT "Suministro_distribuidorId_fkey" FOREIGN KEY ("distribuidorId") REFERENCES "Distribuidor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Personal" ADD CONSTRAINT "Personal_especialidadId_fkey" FOREIGN KEY ("especialidadId") REFERENCES "Especialidad"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActividadTemplate" ADD CONSTRAINT "ActividadTemplate_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "CategoriaTecnica"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActividadTemplate" ADD CONSTRAINT "ActividadTemplate_sistemaId_fkey" FOREIGN KEY ("sistemaId") REFERENCES "SistemaConstructivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActividadTemplate" ADD CONSTRAINT "ActividadTemplate_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActividadTemplate" ADD CONSTRAINT "ActividadTemplate_consumibleId_fkey" FOREIGN KEY ("consumibleId") REFERENCES "Consumible"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActividadTemplate" ADD CONSTRAINT "ActividadTemplate_equipoId_fkey" FOREIGN KEY ("equipoId") REFERENCES "Equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Espacio" ADD CONSTRAINT "Espacio_proyectoId_fkey" FOREIGN KEY ("proyectoId") REFERENCES "Proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tarea" ADD CONSTRAINT "Tarea_espacioId_fkey" FOREIGN KEY ("espacioId") REFERENCES "Espacio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tarea" ADD CONSTRAINT "Tarea_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "ActividadTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DependenciaTarea" ADD CONSTRAINT "DependenciaTarea_predecesoraId_fkey" FOREIGN KEY ("predecesoraId") REFERENCES "Tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DependenciaTarea" ADD CONSTRAINT "DependenciaTarea_sucesoraId_fkey" FOREIGN KEY ("sucesoraId") REFERENCES "Tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CuadrillaTarea" ADD CONSTRAINT "CuadrillaTarea_tareaId_fkey" FOREIGN KEY ("tareaId") REFERENCES "Tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionPersonal" ADD CONSTRAINT "AsignacionPersonal_tareaId_fkey" FOREIGN KEY ("tareaId") REFERENCES "Tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionPersonal" ADD CONSTRAINT "AsignacionPersonal_personalId_fkey" FOREIGN KEY ("personalId") REFERENCES "Personal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionRecurso" ADD CONSTRAINT "AsignacionRecurso_tareaId_fkey" FOREIGN KEY ("tareaId") REFERENCES "Tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionRecurso" ADD CONSTRAINT "AsignacionRecurso_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionRecurso" ADD CONSTRAINT "AsignacionRecurso_equipoId_fkey" FOREIGN KEY ("equipoId") REFERENCES "Equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionRecurso" ADD CONSTRAINT "AsignacionRecurso_consumibleId_fkey" FOREIGN KEY ("consumibleId") REFERENCES "Consumible"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "templates_insumos" ADD CONSTRAINT "templates_insumos_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "ActividadTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "templates_insumos" ADD CONSTRAINT "templates_insumos_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_MaterialToSistemaConstructivo" ADD CONSTRAINT "_MaterialToSistemaConstructivo_A_fkey" FOREIGN KEY ("A") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_MaterialToSistemaConstructivo" ADD CONSTRAINT "_MaterialToSistemaConstructivo_B_fkey" FOREIGN KEY ("B") REFERENCES "SistemaConstructivo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
