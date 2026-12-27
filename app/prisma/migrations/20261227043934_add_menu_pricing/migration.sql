/*
  Warnings:

  - A unique constraint covering the columns `[companyId,id]` on the table `MenuItem` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateTable
CREATE TABLE "MenuPrice" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "menuItemId" INTEGER NOT NULL,
    "outlet" TEXT NOT NULL,
    "seatingArea" TEXT NOT NULL,
    "portion" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuPrice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MenuPrice_companyId_menuItemId_outlet_seatingArea_portion_key" ON "MenuPrice"("companyId", "menuItemId", "outlet", "seatingArea", "portion");

-- CreateIndex
CREATE UNIQUE INDEX "MenuItem_companyId_id_key" ON "MenuItem"("companyId", "id");

-- AddForeignKey
ALTER TABLE "MenuPrice" ADD CONSTRAINT "MenuPrice_companyId_menuItemId_fkey" FOREIGN KEY ("companyId", "menuItemId") REFERENCES "MenuItem"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
