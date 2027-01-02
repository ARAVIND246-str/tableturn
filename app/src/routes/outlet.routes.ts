import { Router, type Request, type Response } from "express";
import { prisma } from "../prisma";
import { authenticateToken } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/role.middleware";
import { verifyOutletAccess } from "../middleware/outlet.middleware";

const router = Router();

router.get(
  "/",
  authenticateToken,
  authorizeRoles("COMPANY_ADMIN", "OUTLET_MANAGER"),
  async (_req: Request, res: Response) => {
    try {
      const auth = res.locals.auth;
      const where =
        auth.role === "COMPANY_ADMIN" || !auth.outletId
          ? { companyId: auth.companyId }
          : { companyId: auth.companyId, id: auth.outletId };

      const outlets = await prisma.outlet.findMany({
        where,
        select: {
          id: true,
          name: true,
          address: true,
          companyId: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { name: "asc" },
      });

      return res.status(200).json({
        status: "success",
        count: outlets.length,
        data: outlets,
      });
    } catch (error) {
      console.error("Failed to list outlets:", error);

      return res.status(500).json({
        status: "error",
        message: "Failed to fetch outlets",
      });
    }
  }
);

router.get(
  "/:outletId",
  authenticateToken,
  authorizeRoles("COMPANY_ADMIN", "OUTLET_MANAGER"),
  verifyOutletAccess,
  (_req: Request, res: Response) => {
    const outlet = res.locals.outlet;

    return res.status(200).json({
      status: "success",
      message: "Outlet access granted",
      data: {
        id: outlet.id,
        name: outlet.name,
        companyId: outlet.companyId,
      },
    });
  }
);

export default router;
