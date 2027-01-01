import express from "express";
import { createServer } from "node:http";
import menuRoutes from "./modules/menu/menu.routes";
import orderRoutes from "./modules/orders/order.routes";
import { setupKitchenSocket } from "./modules/kitchen/kitchen.socket";

const app = express();
const server = createServer(app);

app.use(express.json());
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

setupKitchenSocket(server, app);

const HOST =
    process.env.ORDERING_DEMO === "true" &&
    process.env.NODE_ENV !== "production"
        ? "127.0.0.1"
        : "0.0.0.0";

server.listen(PORT, HOST, () => {
    console.log("TableTurn API running on port " + PORT);
});