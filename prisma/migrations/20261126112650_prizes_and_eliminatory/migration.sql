-- AlterTable
ALTER TABLE "Criterion" ADD COLUMN     "isEliminatory" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Team" ADD COLUMN     "specialPrizes" TEXT;
