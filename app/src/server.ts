
import express from "express";
import menuRoutes from "./modules/menu/menu.routes";

const app = express();

app.use(express.json());
app.use("/api/v1/menu", menuRoutes);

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

app.listen(PORT, "0.0.0.0", () => {
  console.log(`TableTurn API running on port ${PORT}`);
});

