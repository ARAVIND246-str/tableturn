import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import request from "supertest";
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const { findUnique } = vi.hoisted(() => ({
  findUnique: vi.fn(),
}));

vi.mock("../prisma", () => ({
  prisma: {
    staff: {
      findUnique,
    },
  },
  default: {
    staff: {
      findUnique,
    },
  },
}));

import authRoutes from "../routes/auth.routes";

const app = express();
app.use(express.json());
app.use("/api/v1/auth", authRoutes);

const originalJwtSecret = process.env.JWT_SECRET;

describe("TableTurn Authentication API", () => {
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

  it("should reject login when email and password are missing", async () => {
    const response = await request(app).post("/api/v1/auth/login").send({});

    expect(response.status).toBe(400);
    expect(response.body.status).toBe("error");
    expect(response.body.message).toBe("Email and password are required");
  });

  it("should reject invalid login credentials", async () => {
    findUnique.mockResolvedValue(null);

    const response = await request(app).post("/api/v1/auth/login").send({
      email: "invalid-user@example.com",
      password: "WrongPassword123",
    });

    expect(response.status).toBe(401);
    expect(response.body.status).toBe("error");
    expect(response.body.message).toBe("Invalid email or password");
    expect(findUnique).toHaveBeenCalledWith({
      where: { email: "invalid-user@example.com" },
    });
  });

  it("should reject login for inactive staff accounts", async () => {
    const passwordHash = await bcrypt.hash("ValidPass123!", 4);
    findUnique.mockResolvedValue({
      id: "staff-1",
      companyId: 1,
      outletId: "outlet-1",
      name: "Inactive User",
      email: "inactive@example.com",
      passwordHash,
      role: "COMPANY_ADMIN",
      isActive: false,
    });

    const response = await request(app).post("/api/v1/auth/login").send({
      email: "inactive@example.com",
      password: "ValidPass123!",
    });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
  });

  it("should return a JWT with numeric companyId on valid login", async () => {
    const passwordHash = await bcrypt.hash("ValidPass123!", 4);
    findUnique.mockResolvedValue({
      id: "staff-1",
      companyId: 42,
      outletId: "outlet-1",
      name: "Admin User",
      email: "admin@example.com",
      passwordHash,
      role: "COMPANY_ADMIN",
      isActive: true,
    });

    const response = await request(app).post("/api/v1/auth/login").send({
      email: "  Admin@Example.com ",
      password: "ValidPass123!",
    });

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("success");
    expect(response.body.data.staff.companyId).toBe(42);
    expect(response.body.data.staff).not.toHaveProperty("passwordHash");

    const decoded = jwt.verify(
      response.body.data.token,
      process.env.JWT_SECRET!
    ) as Record<string, unknown>;
    expect(decoded.companyId).toBe(42);
    expect(decoded.staffId).toBe("staff-1");
    expect(decoded.role).toBe("COMPANY_ADMIN");
  });

  it("should reject tokens with non-numeric companyId", async () => {
    const badToken = jwt.sign(
      {
        staffId: "staff-1",
        companyId: "company-A",
        outletId: null,
        role: "COMPANY_ADMIN",
      },
      process.env.JWT_SECRET!
    );

    const response = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${badToken}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid authentication token");
  });

  it("should allow COMPANY_ADMIN on /admin-only and deny CAPTAIN", async () => {
    const adminToken = jwt.sign(
      {
        staffId: "staff-admin",
        companyId: 1,
        outletId: null,
        role: "COMPANY_ADMIN",
      },
      process.env.JWT_SECRET!
    );
    const captainToken = jwt.sign(
      {
        staffId: "staff-captain",
        companyId: 1,
        outletId: "outlet-1",
        role: "CAPTAIN",
      },
      process.env.JWT_SECRET!
    );

    const adminRes = await request(app)
      .get("/api/v1/auth/admin-only")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);

    const captainRes = await request(app)
      .get("/api/v1/auth/admin-only")
      .set("Authorization", `Bearer ${captainToken}`);
    expect(captainRes.status).toBe(403);
  });
});
