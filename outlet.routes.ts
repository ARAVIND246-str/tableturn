
import { Router, Request, Response } from "express";
import { authenticateToken } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/role.middleware";
import { verifyOutletAccess } from "../middleware/outlet.middleware";

const router = Router();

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
