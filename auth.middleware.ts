
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { AuthPayload } from "../services/auth.service";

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

  const token = authorization.slice(7);
  const secret = process.env.JWT_SECRET;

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
      typeof decoded.companyId !== "string" ||
      typeof decoded.role !== "string" ||
      !(
        decoded.outletId === null ||
        typeof decoded.outletId === "string"
      )
    ) {
      return res.status(401).json({
        status: "error",
        message: "Invalid authentication token",
      });
    }

    res.locals.auth = decoded as AuthPayload;

    return next();
  } catch {
    return res.status(401).json({
      status: "error",
      message: "Invalid or expired authentication token",
    });
  }
}
