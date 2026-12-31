
import { Request, Response, NextFunction } from "express";

const VALID_ROLES = [
  "COMPANY_ADMIN",
  "OUTLET_MANAGER",
  "CAPTAIN",
  "KITCHEN_STAFF",
  "CASHIER",
] as const;

type StaffRole = (typeof VALID_ROLES)[number];

export function authorizeRoles(...allowedRoles: StaffRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const auth = res.locals.auth;

    if (!auth || !auth.staffId || !auth.companyId) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    if (!VALID_ROLES.includes(auth.role as StaffRole)) {
      return res.status(403).json({
        status: "error",
        message: "Invalid staff role",
      });
    }

    if (!allowedRoles.includes(auth.role as StaffRole)) {
      return res.status(403).json({
        status: "error",
        message: "You do not have permission to perform this action",
      });
    }

    return next();
  };
}
