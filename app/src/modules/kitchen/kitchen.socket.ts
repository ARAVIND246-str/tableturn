import { Server } from "socket.io";
import type { Server as HttpServer } from "node:http";
import type { Express } from "express";
import { randomUUID } from "node:crypto";

const stations = ["tandoor", "main", "halwai", "chai"];

const allowedOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173"
];

function normalizeStation(value: unknown): string {
    return typeof value === "string"
        ? value.trim().toLowerCase()
        : "";
}

function isLocal(address: string | undefined): boolean {
    return address === "127.0.0.1" ||
        address === "::1" ||
        address === "::ffff:127.0.0.1";
}

type TicketItem = {
    name: string;
    nameHindi?: string;
    quantity: number;
    station: string;
};

type KitchenOrder = {
    orderId: string;
    table: string;
    items: TicketItem[];
};

export function publishKitchenOrder(
    io: Server,
    order: KitchenOrder
) {
    for (const station of stations) {
        const items = order.items.filter(
            item => normalizeStation(item.station) === station
        );

        if (items.length === 0) continue;

        const ticket = {
            id: randomUUID(),
            orderId: order.orderId,
            table: order.table,
            station,
            items,
            createdAt: new Date().toISOString()
        };

        io.to("kitchen:" + station).emit(
            "new-ticket",
            ticket
        );
    }
}

export function setupKitchenSocket(
    server: HttpServer,
    app: Express
) {
    // Local demonstration only.
    if (
        process.env.KITCHEN_DEMO !== "true" ||
        process.env.NODE_ENV === "production"
    ) {
        return;
    }

    const io = new Server(server, {
        cors: {
            origin: allowedOrigins
        },
        allowRequest: (req, callback) => {
            const origin = req.headers.origin;

            callback(
                null,
                isLocal(req.socket.remoteAddress) &&
                (!origin || allowedOrigins.includes(origin))
            );
        }
    });

    io.on("connection", socket => {
        socket.on("join-station", async (value: unknown) => {
            const station = normalizeStation(value);

            if (!stations.includes(station)) {
                socket.emit(
                    "station-error",
                    "Invalid kitchen station"
                );
                return;
            }

            for (const room of socket.rooms) {
                if (room.startsWith("kitchen:")) {
                    await socket.leave(room);
                }
            }

            await socket.join("kitchen:" + station);

            socket.emit("station-joined", station);

            console.log("Kitchen connected:" + station);
        });
    });

    app.post("/api/v1/kitchen/demo/orders", (req, res) => {
        if (!isLocal(req.socket.remoteAddress)) {
            res.sendStatus(403);
            return;
        }

        const { table, items } = req.body ?? {};

        if (
            typeof table !== "string" ||
            !table.trim() ||
            !Array.isArray(items) ||
            items.length === 0 ||
            !items.every(item =>
                item &&
                typeof item.name === "string" &&
                item.name.trim() &&
                Number.isSafeInteger(item.quantity) &&
                item.quantity > 0 &&
                stations.includes(
                    normalizeStation(item.station)
                ) &&
                (
                    item.nameHindi === undefined ||
                    typeof item.nameHindi === "string"
                )
            )
        ) {
            res.status(400).json({
                message: "Invalid order details"
            });
            return;
        }

        const order: KitchenOrder = {
            orderId: randomUUID(),
            table: table.trim(),
            items
        };

        publishKitchenOrder(io, order);

        res.status(201).json({
            status: "success",
            message: "Kitchen tickets sent",
            data: order
        });
    });

    console.log("Kitchen Socket.io demo enabled");
}