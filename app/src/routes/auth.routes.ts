import { Router, type Request, type Response } from "express";
import { loginStaff } from "../services/auth.service";
import { authenticateToken } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/role.middleware";

const router = Router();

router.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body ?? {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        status: "error",
        message: "Email and password are required",
      });
    }

    const result = await loginStaff(email, password);

    if (!result) {
      return res.status(401).json({
        status: "error",
        message: "Invalid email or password",
      });
    }

    return res.status(200).json({
      status: "success",
      message: "Login successful",
      data: result,
    });
  } catch (error) {
    console.error("Staff login failed:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to process login",
    });
  }
});

router.get("/me", authenticateToken, (_req: Request, res: Response) => {
  return res.status(200).json({
    status: "success",
    data: res.locals.auth,
  });
});

router.get(
  "/admin-only",
  authenticateToken,
  authorizeRoles("COMPANY_ADMIN"),
  (_req: Request, res: Response) => {
    return res.status(200).json({
      status: "success",
      message: "Company admin access granted",
    });
  }
);

export default router;
