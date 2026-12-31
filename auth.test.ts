
import { describe, it, expect } from "vitest";
import request from "supertest";
import express from "express";
import authRoutes from "../routes/auth.routes";

const app = express();

app.use(express.json());
app.use("/api/v1/auth", authRoutes);

describe("TableTurn Authentication API", () => {
  it("should reject login when email and password are missing", async () => {
    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.status).toBe("error");
    expect(response.body.message).toBe(
      "Email and password are required"
    );
  });

  it("should reject invalid login credentials", async () => {
    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "invalid-user@example.com",
        password: "WrongPassword123",
      });

    expect(response.status).toBe(401);
    expect(response.body.status).toBe("error");
    expect(response.body.message).toBe(
      "Invalid email or password"
    );
  });
});
