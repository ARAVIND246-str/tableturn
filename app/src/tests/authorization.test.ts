import { describe, it, expect, vi } from "vitest";
import { authorizeRoles } from "../middleware/role.middleware";
import type { Request, Response, NextFunction } from "express";

function runAuthorization(role?: string, companyId: unknown = 1) {
  const req = {} as Request;

  const res = {
    locals: role
      ? {
          auth: {
            staffId: "test-staff",
            companyId,
            outletId: "test-outlet",
            role,
          },
        }
      : {},
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;

  const next = vi.fn() as unknown as NextFunction;

  authorizeRoles("COMPANY_ADMIN")(req, res, next);

  return { res, next };
}

describe("TableTurn Role Authorization", () => {
  it("should allow COMPANY_ADMIN access", () => {
    const { next } = runAuthorization("COMPANY_ADMIN");

    expect(next).toHaveBeenCalledOnce();
  });

  it("should deny CAPTAIN access to admin-only routes", () => {
    const { res, next } = runAuthorization("CAPTAIN");

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("should deny CASHIER access to admin-only routes", () => {
    const { res, next } = runAuthorization("CASHIER");

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("should deny KITCHEN_STAFF access to admin-only routes", () => {
    const { res, next } = runAuthorization("KITCHEN_STAFF");

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("should reject requests without authentication", () => {
    const { res, next } = runAuthorization();

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("should reject requests with invalid companyId", () => {
    const { res, next } = runAuthorization("COMPANY_ADMIN", "not-a-number");

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("should reject an unknown staff role", () => {
    const { res, next } = runAuthorization("UNKNOWN_ROLE");

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
