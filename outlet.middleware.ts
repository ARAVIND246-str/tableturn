
import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";

export async function verifyOutletAccess(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const auth = res.locals.auth;
    const outletId = req.params.outletId;

    if (!auth || !auth.companyId) {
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

    const outlet = await prisma.outlet.findFirst({
      where: {
        id: outletId,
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
