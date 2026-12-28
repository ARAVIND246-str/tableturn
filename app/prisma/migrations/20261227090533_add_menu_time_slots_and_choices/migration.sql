-- AlterTable
ALTER TABLE "MenuItem" ADD COLUMN     "choices" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "timeSlots" TEXT[] DEFAULT ARRAY[]::TEXT[];
