
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, StaffRole } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const name = process.env.SEED_ADMIN_NAME;
  const email = process.env.SEED_ADMIN_EMAIL?.toLowerCase().trim();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const companyName = process.env.SEED_COMPANY_NAME;
  const outletName = process.env.SEED_OUTLET_NAME;

  if (!name || !email || !password || !companyName || !outletName) {
    throw new Error("Missing seed variables in .env");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  let company = await prisma.company.findFirst({
    where: { name: companyName },
  });

  if (!company) {
    company = await prisma.company.create({
      data: { name: companyName },
    });
  }

  let outlet = await prisma.outlet.findFirst({
    where: {
      companyId: company.id,
      name: outletName,
    },
  });

  if (!outlet) {
    outlet = await prisma.outlet.create({
      data: {
        name: outletName,
        companyId: company.id,
      },
    });
  }

  await prisma.staff.upsert({
    where: { email },
    update: {
      name,
      passwordHash,
      role: StaffRole.COMPANY_ADMIN,
      companyId: company.id,
      outletId: outlet.id,
      isActive: true,
    },
    create: {
      name,
      email,
      passwordHash,
      role: StaffRole.COMPANY_ADMIN,
      companyId: company.id,
      outletId: outlet.id,
    },
  });

  console.log("Seed completed successfully!");
  console.log("Company:", company.name);
  console.log("Outlet:", outlet.name);
  console.log("Admin email:", email);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
