import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import request from "supertest";
import express from "express";
import jwt from "jsonwebtoken";
import { Prisma } from "../generated/prisma/client";

const mockPrisma = vi.hoisted(() => ({
  menuItem: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  },
  menuPrice: {
    findFirst: vi.fn(),
    upsert: vi.fn(),
  },
}));

vi.mock("../prisma", () => ({
  prisma: mockPrisma,
  default: mockPrisma,
}));

import menuRoutes from "../modules/menu/menu.routes";

const app = express();
app.use(express.json());
app.use("/api/v1/menu", menuRoutes);

const originalJwtSecret = process.env.JWT_SECRET;

function signToken(companyId: number, role: string = "COMPANY_ADMIN") {
  return jwt.sign(
    { staffId: `staff-${companyId}-${role}`, companyId, outletId: null, role },
    process.env.JWT_SECRET!
  );
}

describe("TableTurn Menu Management API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_SECRET = "test-secret-for-vitest";
  });

  afterAll(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  it("allows unauthenticated access to /health", async () => {
    const res = await request(app).get("/api/v1/menu/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
  });

  it("rejects unauthenticated requests to menu endpoints", async () => {
    const res = await request(app).get("/api/v1/menu");
    expect(res.status).toBe(401);
    expect(mockPrisma.menuItem.findMany).not.toHaveBeenCalled();
  });

  it("scopes menu listing strictly to the authenticated company", async () => {
    mockPrisma.menuItem.findMany.mockResolvedValue([]);

    const res = await request(app)
      .get("/api/v1/menu")
      .set("Authorization", `Bearer ${signToken(7, "CAPTAIN")}`);

    expect(res.status).toBe(200);
    expect(mockPrisma.menuItem.findMany).toHaveBeenCalledWith({
      where: { companyId: 7, isActive: true },
      orderBy: { name: "asc" },
    });
  });

  it("forbids CAPTAIN from creating menu items", async () => {
    const res = await request(app)
      .post("/api/v1/menu")
      .set("Authorization", `Bearer ${signToken(2, "CAPTAIN")}`)
      .send({
        code: "PR101",
        name: "Aloo Paratha",
        category: "Paratha",
        station: "Tandoor",
        mrp: 100,
      });

    expect(res.status).toBe(403);
    expect(mockPrisma.menuItem.create).not.toHaveBeenCalled();
  });

  it("creates a menu item using the authenticated companyId", async () => {
    mockPrisma.menuItem.create.mockResolvedValue({
      id: 10,
      companyId: 2,
      code: "PR101",
      name: "Aloo Paratha",
    });

    const res = await request(app)
      .post("/api/v1/menu")
      .set("Authorization", `Bearer ${signToken(2, "COMPANY_ADMIN")}`)
      .send({
        code: "PR101",
        name: "Aloo Paratha",
        category: "Paratha",
        station: "Tandoor",
        mrp: 100,
      });

    expect(res.status).toBe(201);
    expect(mockPrisma.menuItem.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ companyId: 2, code: "PR101" }),
      })
    );
  });

  it("enforces MRP equality when saving selling price for MRP items", async () => {
    mockPrisma.menuItem.findFirst.mockResolvedValue({
      id: 5,
      companyId: 3,
      isActive: true,
      isMrpItem: true,
      mrp: new Prisma.Decimal(20),
    });

    const res = await request(app)
      .post("/api/v1/menu/5/prices")
      .set("Authorization", `Bearer ${signToken(3, "OUTLET_MANAGER")}`)
      .send({
        outlet: "murthal",
        seatingArea: "ac",
        portion: "full",
        price: 25,
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Selling price must equal MRP");
    expect(mockPrisma.menuPrice.upsert).not.toHaveBeenCalled();
  });

  it("prevents cross-company access when fetching prices", async () => {
    mockPrisma.menuItem.findFirst.mockResolvedValue(null);

    const res = await request(app)
      .get("/api/v1/menu/5/prices")
      .set("Authorization", `Bearer ${signToken(2, "COMPANY_ADMIN")}`);

    expect(res.status).toBe(404);
    expect(mockPrisma.menuItem.findFirst).toHaveBeenCalledWith({
      where: { id: 5, companyId: 2, isActive: true },
      include: { prices: true },
    });
  });

  it("applies Murthal AC curry surcharge of 10 using authenticated companyId", async () => {
    mockPrisma.menuItem.findFirst.mockResolvedValue({
      id: 12,
      companyId: 4,
      name: "Dal Makhani",
      category: "Curry",
      isMrpItem: false,
      mrp: null,
      isFree: false,
      isActive: true,
    });
    mockPrisma.menuPrice.findFirst.mockResolvedValue({
      price: new Prisma.Decimal(200),
    });

    const res = await request(app)
      .get("/api/v1/menu/12/calculate-price?outlet=murthal&seatingArea=ac&portion=full")
      .set("Authorization", `Bearer ${signToken(4, "CAPTAIN")}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      menuItemId: 12,
      name: "Dal Makhani",
      outlet: "murthal",
      seatingArea: "ac",
      portion: "full",
      basePrice: 200,
      surcharge: 10,
      finalPrice: 210,
    });
    expect(mockPrisma.menuPrice.findFirst).toHaveBeenCalledWith({
      where: {
        companyId: 4,
        menuItemId: 12,
        outlet: "murthal",
        seatingArea: "non-ac",
        portion: "full",
      },
    });
  });

  it("rejects repeated query parameters in calculate-price", async () => {
    const res = await request(app)
      .get("/api/v1/menu/12/calculate-price?outlet=murthal&outlet=panipat&seatingArea=ac&portion=full")
      .set("Authorization", `Bearer ${signToken(4, "CAPTAIN")}`);

    expect(res.status).toBe(400);
    expect(mockPrisma.menuItem.findFirst).not.toHaveBeenCalled();
  });
});
