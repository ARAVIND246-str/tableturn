import type { Request, Response, NextFunction } from "express";

export const VALID_ROLES = [
  "COMPANY_ADMIN",
  "OUTLET_MANAGER",
  "CAPTAIN",
  "KITCHEN_STAFF",
  "CASHIER",
] as const;

export type StaffRole = (typeof VALID_ROLES)[number];

export function authorizeRoles(...allowedRoles: StaffRole[]) {
  return (_req: Request, res: Response, next: NextFunction) => {
    const auth = res.locals.auth;

    if (
      !auth ||
      typeof auth.staffId !== "string" ||
      !auth.staffId ||
      typeof auth.companyId !== "number" ||
      !Number.isInteger(auth.companyId) ||
      auth.companyId <= 0
    ) {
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
