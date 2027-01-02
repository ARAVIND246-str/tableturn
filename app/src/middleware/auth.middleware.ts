import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { AuthPayload } from "../services/auth.service";

const VALID_ROLES = new Set([
  "COMPANY_ADMIN",
  "OUTLET_MANAGER",
  "CAPTAIN",
  "KITCHEN_STAFF",
  "CASHIER",
]);

function isPositiveInt(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0 &&
    value <= 2147483647
  );
}

export function authenticateToken(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return res.status(401).json({
      status: "error",
      message: "Authentication token required",
    });
  }

  const token = authorization.slice(7).trim();

  if (!token) {
    return res.status(401).json({
      status: "error",
      message: "Authentication token required",
    });
  }

  const secret = process.env.JWT_SECRET?.trim();

  if (!secret) {
    console.error("JWT_SECRET is not configured");

    return res.status(500).json({
      status: "error",
      message: "Authentication is not configured",
    });
  }

  try {
    const decoded = jwt.verify(token, secret);

    if (
      typeof decoded === "string" ||
      typeof decoded.staffId !== "string" ||
      !decoded.staffId.trim() ||
      !isPositiveInt(decoded.companyId) ||
      typeof decoded.role !== "string" ||
      !VALID_ROLES.has(decoded.role) ||
      !(
        decoded.outletId === null ||
        (typeof decoded.outletId === "string" && decoded.outletId.trim().length > 0)
      )
    ) {
      return res.status(401).json({
        status: "error",
        message: "Invalid authentication token",
      });
    }

    res.locals.auth = {
      staffId: decoded.staffId,
      companyId: decoded.companyId,
      outletId: decoded.outletId,
      role: decoded.role,
    } as AuthPayload;

    return next();
  } catch {
    return res.status(401).json({
      status: "error",
      message: "Invalid or expired authentication token",
    });
  }
}
