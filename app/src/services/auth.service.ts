import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { prisma } from "../prisma";
import type { StaffRole } from "../generated/prisma/client";

export interface AuthPayload {
  staffId: string;
  companyId: number;
  outletId: string | null;
  role: StaffRole;
}

export async function loginStaff(email: string, password: string) {
  const staff = await prisma.staff.findUnique({
    where: { email: email.toLowerCase().trim() },
  });

  // Use the same response for invalid email, inactive account, and wrong password.
  if (!staff || !staff.isActive) {
    return null;
  }

  const passwordMatches = await bcrypt.compare(password, staff.passwordHash);

  if (!passwordMatches) {
    return null;
  }

  const secret = process.env.JWT_SECRET?.trim();

  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }

  const payload: AuthPayload = {
    staffId: staff.id,
    companyId: staff.companyId,
    outletId: staff.outletId,
    role: staff.role,
  };

  const expiresIn = (process.env.JWT_EXPIRES_IN || "8h") as SignOptions["expiresIn"];

  const token = jwt.sign(payload, secret, { expiresIn });

  return {
    token,
    staff: {
      id: staff.id,
      name: staff.name,
      email: staff.email,
      role: staff.role,
      companyId: staff.companyId,
      outletId: staff.outletId,
    },
  };
}
