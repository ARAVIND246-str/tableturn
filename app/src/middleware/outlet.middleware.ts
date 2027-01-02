import type { Request, Response, NextFunction } from "express";
import { prisma } from "../prisma";

export async function verifyOutletAccess(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const auth = res.locals.auth;
    const outletId = req.params.outletId;

    if (
      !auth ||
      typeof auth.companyId !== "number" ||
      !Number.isInteger(auth.companyId) ||
      auth.companyId <= 0
    ) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    if (typeof outletId !== "string" || !outletId.trim()) {
      return res.status(400).json({
        status: "error",
        message: "Valid outlet ID is required",
      });
    }

    const normalizedOutletId = outletId.trim();

    if (
      auth.role !== "COMPANY_ADMIN" &&
      auth.outletId &&
      auth.outletId !== normalizedOutletId
    ) {
      return res.status(403).json({
        status: "error",
        message: "You do not have access to this outlet",
      });
    }

    const outlet = await prisma.outlet.findFirst({
      where: {
        id: normalizedOutletId,
        companyId: auth.companyId,
      },
    });

    if (!outlet) {
      return res.status(404).json({
        status: "error",
        message: "Outlet not found",
      });
    }

    res.locals.outlet = outlet;

    return next();
  } catch (error) {
    console.error("Outlet authorization failed:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to verify outlet access",
    });
  }
}
