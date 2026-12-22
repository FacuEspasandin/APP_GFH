-- CreateEnum
CREATE TYPE "TipoControl" AS ENUM ('INR', 'NIVELES_PLASMATICOS', 'FUNCION_RENAL', 'POTASEMIA', 'NATREMIA', 'CALCEMIA', 'HEPATOGRAMA', 'TSH', 'HEMOGRAMA', 'CPK', 'ECG', 'VITAMINA_B12', 'RADIOGRAFIA_TORAX', 'OFTALMOLOGICO', 'CLINICO');

-- CreateEnum
CREATE TYPE "BaseDosis" AS ENUM ('MG_KG_DIA', 'MG_KG_DOSIS', 'MG_DIA', 'MG_DOSIS');

-- CreateTable
CREATE TABLE "control_farmaco" (
    "id" TEXT NOT NULL,
    "principioActivoId" TEXT NOT NULL,
    "control" "TipoControl" NOT NULL,
    "frecuencia" TEXT,
    "seccion" TEXT NOT NULL,
    "frase" TEXT NOT NULL,
    "estadoValidacion" "EstadoValidacion" NOT NULL DEFAULT 'PENDIENTE',
    "revisadoPor" TEXT,
    "revisadoEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "control_farmaco_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dosis_pediatrica_farmaco" (
    "id" TEXT NOT NULL,
    "principioActivoId" TEXT NOT NULL,
    "via" "ViaAdministracion" NOT NULL DEFAULT 'NO_ESPECIFICADA',
    "indicacion" TEXT NOT NULL,
    "base" "BaseDosis" NOT NULL,
    "dosisMin" DOUBLE PRECISION NOT NULL,
    "dosisMax" DOUBLE PRECISION,
    "cadaHorasMin" INTEGER,
    "cadaHorasMax" INTEGER,
    "maximoDiaMg" DOUBLE PRECISION,
    "maximoDiaMgKg" DOUBLE PRECISION,
    "maximoDosisMg" DOUBLE PRECISION,
    "edadMinMeses" INTEGER,
    "edadMaxMeses" INTEGER,
    "pesoMinKg" DOUBLE PRECISION,
    "pesoMaxKg" DOUBLE PRECISION,
    "seccion" TEXT NOT NULL,
    "frase" TEXT NOT NULL,
    "estadoValidacion" "EstadoValidacion" NOT NULL DEFAULT 'PENDIENTE',
    "revisadoPor" TEXT,
    "revisadoEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dosis_pediatrica_farmaco_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "control_farmaco_principioActivoId_control_key" ON "control_farmaco"("principioActivoId", "control");

-- CreateIndex
CREATE UNIQUE INDEX "dosis_pediatrica_farmaco_principioActivoId_via_indicacion_key" ON "dosis_pediatrica_farmaco"("principioActivoId", "via", "indicacion");

-- AddForeignKey
ALTER TABLE "control_farmaco" ADD CONSTRAINT "control_farmaco_principioActivoId_fkey" FOREIGN KEY ("principioActivoId") REFERENCES "principio_activo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dosis_pediatrica_farmaco" ADD CONSTRAINT "dosis_pediatrica_farmaco_principioActivoId_fkey" FOREIGN KEY ("principioActivoId") REFERENCES "principio_activo"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Row Level Security (ver 20260930160000_rls_en_todas_las_tablas).
ALTER TABLE "control_farmaco" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "dosis_pediatrica_farmaco" ENABLE ROW LEVEL SECURITY;
