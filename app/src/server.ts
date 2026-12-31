
import express from "express";
import { createServer } from "node:http";
import menuRoutes from "./modules/menu/menu.routes";
import { setupKitchenSocket }
    from "./modules/kitchen/kitchen.socket";

const app = express();
const server = createServer(app);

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

setupKitchenSocket(server, app);

server.listen(PORT, "0.0.0.0", () => {
    console.log("TableTurn API running on port" + PORT);
})