
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Request, Response, NextFunction } from "express";

const { findFirst } = vi.hoisted(() => ({
  findFirst: vi.fn(),
}));

vi.mock("../lib/prisma", () => ({
  prisma: {
    outlet: {
      findFirst,
    },
  },
}));

import { verifyOutletAccess } from "../middleware/outlet.middleware";

function runOutletAccess(
  companyId?: string,
  outletId: string | string[] = "outlet-123"
) {
  const req = {
    params: { outletId },
  } as unknown as Request;

  const res = {
    locals: companyId
      ? {
          auth: {
            staffId: "staff-123",
            companyId,
            role: "COMPANY_ADMIN",
          },
        }
      : {},
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;

  const next = vi.fn() as unknown as NextFunction;

  return { req, res, next };
}

describe("TableTurn Outlet Isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should allow access to an outlet belonging to the same company", async () => {
    const outlet = {
      id: "outlet-123",
      name: "Main Outlet",
      companyId: "company-A",
    };

    findFirst.mockResolvedValue(outlet);

    const { req, res, next } = runOutletAccess("company-A");

    await verifyOutletAccess(req, res, next);

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: "outlet-123",
        companyId: "company-A",
      },
    });

    expect(res.locals.outlet).toEqual(outlet);
    expect(next).toHaveBeenCalledOnce();
  });

  it("should deny access to another company's outlet", async () => {
    findFirst.mockResolvedValue(null);

    const { req, res, next } = runOutletAccess("company-A");

    await verifyOutletAccess(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(next).not.toHaveBeenCalled();
  });

  it("should reject requests without authentication", async () => {
    const { req, res, next } = runOutletAccess();

    await verifyOutletAccess(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(findFirst).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it("should reject a missing outlet ID", async () => {
    const { req, res, next } = runOutletAccess("company-A", "");

    await verifyOutletAccess(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(findFirst).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
});
