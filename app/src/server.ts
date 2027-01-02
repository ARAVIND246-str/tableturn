import express from "express";
import authRoutes from "./routes/auth.routes";
import outletRoutes from "./routes/outlet.routes";
import menuRoutes from "./modules/menu/menu.routes";
import orderRoutes from "./modules/orders/order.routes";

export const app = express();

app.use(express.json());
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/outlets", outletRoutes);
app.use("/api/v1/menu", menuRoutes);
app.use("/api/v1/orders", orderRoutes);

const PORT = Number(process.env.PORT) || 10000;

app.get("/", (_req, res) => {
  res.status(200).json({
    message: "Welcome to TableTurn API",
    status: "running"
  });
});

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "success",
    service: "TableTurn API",
    message: "Application is healthy"
  });
});

const HOST =
  process.env.ORDERING_DEMO === "true" &&
  process.env.NODE_ENV !== "production"
    ? "127.0.0.1"
    : "0.0.0.0";

if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`TableTurn API running on port ${PORT}`);
  });
}

export default app;
