import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

const { findFirst } = vi.hoisted(() => ({
  findFirst: vi.fn(),
}));

vi.mock("../prisma", () => ({
  prisma: {
    outlet: {
      findFirst,
    },
  },
  default: {
    outlet: {
      findFirst,
    },
  },
}));

import { verifyOutletAccess } from "../middleware/outlet.middleware";

function runOutletAccess(
  companyId?: number,
  outletId: string | string[] = "outlet-123",
  role: string = "COMPANY_ADMIN",
  assignedOutletId: string | null = null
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
            outletId: assignedOutletId,
            role,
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

  it("should allow COMPANY_ADMIN access to an outlet belonging to the same company", async () => {
    const outlet = {
      id: "outlet-123",
      name: "Main Outlet",
      companyId: 1,
    };

    findFirst.mockResolvedValue(outlet);

    const { req, res, next } = runOutletAccess(1);

    await verifyOutletAccess(req, res, next);

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: "outlet-123",
        companyId: 1,
      },
    });

    expect(res.locals.outlet).toEqual(outlet);
    expect(next).toHaveBeenCalledOnce();
  });

  it("should deny access to another company's outlet", async () => {
    findFirst.mockResolvedValue(null);

    const { req, res, next } = runOutletAccess(1);

    await verifyOutletAccess(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(next).not.toHaveBeenCalled();
  });

  it("should deny OUTLET_MANAGER access to a different outlet in the same company", async () => {
    const { req, res, next } = runOutletAccess(
      1,
      "outlet-other",
      "OUTLET_MANAGER",
      "outlet-assigned"
    );

    await verifyOutletAccess(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(findFirst).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it("should allow OUTLET_MANAGER access to their assigned outlet", async () => {
    const outlet = {
      id: "outlet-assigned",
      name: "Murthal",
      companyId: 1,
    };
    findFirst.mockResolvedValue(outlet);

    const { req, res, next } = runOutletAccess(
      1,
      "outlet-assigned",
      "OUTLET_MANAGER",
      "outlet-assigned"
    );

    await verifyOutletAccess(req, res, next);

    expect(res.locals.outlet).toEqual(outlet);
    expect(next).toHaveBeenCalledOnce();
  });

  it("should reject requests without authentication", async () => {
    const { req, res, next } = runOutletAccess();

    await verifyOutletAccess(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(findFirst).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it("should reject a missing outlet ID", async () => {
    const { req, res, next } = runOutletAccess(1, "");

    await verifyOutletAccess(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(findFirst).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
});
