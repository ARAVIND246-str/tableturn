import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import request from "supertest";
import express from "express";
import jwt from "jsonwebtoken";
import { Prisma } from "../generated/prisma/client";

const mockTx = vi.hoisted(() => ({
  menuItem: {
    findFirst: vi.fn(),
  },
  menuPrice: {
    findFirst: vi.fn(),
  },
  order: {
    create: vi.fn(),
    findFirst: vi.fn(),
  },
  orderItem: {
    createMany: vi.fn(),
  },
}));

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
  order: {
    findFirst: vi.fn(),
    updateMany: vi.fn(),
  },
}));

vi.mock("../prisma", () => ({
  prisma: mockPrisma,
  default: mockPrisma,
}));

import orderRoutes from "../modules/orders/order.routes";

const app = express();
app.use(express.json());
app.use("/api/v1/orders", orderRoutes);

const originalJwtSecret = process.env.JWT_SECRET;
const originalOrderingDemo = process.env.ORDERING_DEMO;

function signToken(companyId: number, role: string = "CAPTAIN") {
  return jwt.sign(
    { staffId: `staff-${companyId}`, companyId, outletId: null, role },
    process.env.JWT_SECRET!
  );
}

describe("TableTurn Orders API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_SECRET = "test-secret-for-vitest";
    delete process.env.ORDERING_DEMO;
    delete process.env.ORDERING_DEMO_COMPANY_ID;
  });

  afterAll(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
    if (originalOrderingDemo === undefined) {
      delete process.env.ORDERING_DEMO;
    } else {
      process.env.ORDERING_DEMO = originalOrderingDemo;
    }
  });

  it("rejects unauthenticated requests when demo mode is off", async () => {
    const res = await request(app).get("/api/v1/orders/1");
    expect(res.status).toBe(401);
  });

  it("computes order prices server-side and ignores client-supplied unit prices", async () => {
    mockTx.menuItem.findFirst.mockResolvedValue({
      id: 1,
      companyId: 5,
      name: "Dal Makhani",
      category: "Curry",
      isMrpItem: false,
      mrp: null,
      isFree: false,
      isActive: true,
    });
    mockTx.menuPrice.findFirst.mockResolvedValue({
      price: new Prisma.Decimal(200),
    });
    mockTx.order.create.mockResolvedValue({ id: 99 });
    mockTx.orderItem.createMany.mockResolvedValue({ count: 1 });
    mockTx.order.findFirst.mockResolvedValue({
      id: 99,
      companyId: 5,
      total: "420.00",
      items: [],
    });

    const res = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${signToken(5)}`)
      .send({
        source: "CAPTAIN",
        outlet: "Murthal",
        seatingArea: "AC",
        tableNumber: "   ",
        items: [{ menuItemId: 1, quantity: 2, portion: "full", unitPrice: 1 }],
      });

    expect(res.status).toBe(201);
    expect(mockTx.order.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: 5,
        outlet: "murthal",
        seatingArea: "ac",
        tableNumber: null,
        total: new Prisma.Decimal(420),
      }),
    });
    expect(mockTx.orderItem.createMany).toHaveBeenCalledWith({
      data: [
        {
          companyId: 5,
          orderId: 99,
          menuItemId: 1,
          quantity: 2,
          portion: "full",
          unitPrice: new Prisma.Decimal(210),
          lineTotal: new Prisma.Decimal(420),
        },
      ],
    });
  });

  it("rejects non-digit numeric strings for item ID or quantity", async () => {
    const res = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${signToken(5)}`)
      .send({
        source: "CAPTAIN",
        outlet: "murthal",
        seatingArea: "ac",
        items: [{ menuItemId: "1e2", quantity: 1, portion: "full" }],
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Invalid order item");
  });

  it("rejects illegal status transitions", async () => {
    mockPrisma.order.findFirst.mockResolvedValue({
      id: 10,
      companyId: 5,
      status: "PLACED",
    });

    const res = await request(app)
      .post("/api/v1/orders/10/status")
      .set("Authorization", `Bearer ${signToken(5)}`)
      .send({ status: "SERVED" });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Illegal order status transition");
    expect(mockPrisma.order.updateMany).not.toHaveBeenCalled();
  });

  it("allows valid sequential status transition", async () => {
    mockPrisma.order.findFirst.mockResolvedValue({
      id: 10,
      companyId: 5,
      status: "PLACED",
    });
    mockPrisma.order.updateMany.mockResolvedValue({ count: 1 });

    const res = await request(app)
      .post("/api/v1/orders/10/status")
      .set("Authorization", `Bearer ${signToken(5)}`)
      .send({ status: "PREPARING" });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ id: 10, status: "PREPARING" });
  });

  it("returns 409 when order status changed concurrently", async () => {
    mockPrisma.order.findFirst.mockResolvedValue({
      id: 10,
      companyId: 5,
      status: "PLACED",
    });
    mockPrisma.order.updateMany.mockResolvedValue({ count: 0 });

    const res = await request(app)
      .post("/api/v1/orders/10/status")
      .set("Authorization", `Bearer ${signToken(5)}`)
      .send({ status: "PREPARING" });

    expect(res.status).toBe(409);
  });
});
