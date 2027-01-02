import { Router, Response } from "express";
import prisma from "../../prisma";

import {
    Prisma,
    OrderSource,
    OrderStatus
} from "../../generated/prisma/client";

import {
    calculateMenuPrice,
    PricingError
} from "../menu/menu.pricing";
import { authenticateToken } from "../../middleware/auth.middleware";

const router = Router();

function positiveInt(value: unknown): number | null {
    if (typeof value === "string") {
        const trimmed = value.trim();
        if (!/^\d+$/.test(trimmed)) {
            return null;
        }
        value = Number(trimmed);
    }

    if (typeof value !== "number") {
        return null;
    }

    return Number.isInteger(value) &&
        value > 0 &&
        value <= 2147483647
        ? value
        : null;
}

function normalize(value: unknown): string {
    return typeof value === "string"
        ? value.trim().toLowerCase()
        : "";
}

function handleError(error: unknown, res: Response) {
    if (error instanceof PricingError) {
        res.status(error.statusCode).json({
            status: "error",
            message: error.message
        });
        return;
    }

    console.error(error);

    res.status(500).json({
        status: "error",
        message: "Order operation failed"
    });
}

// Company scope via JWT authentication (or explicit local demo mode)
router.use((req, res, next) => {
    const isLocal =
        req.socket.remoteAddress === "127.0.0.1" ||
        req.socket.remoteAddress === "::1" ||
        req.socket.remoteAddress === "::ffff:127.0.0.1";

    if (
        !req.headers.authorization &&
        process.env.ORDERING_DEMO === "true" &&
        process.env.NODE_ENV !== "production" &&
        isLocal
    ) {
        const companyId = positiveInt(
            process.env.ORDERING_DEMO_COMPANY_ID
        );

        if (companyId !== null) {
            res.locals.companyId = companyId;
            next();
            return;
        }
    }

    authenticateToken(req, res, () => {
        const authenticatedCompany = positiveInt(
            res.locals.auth?.companyId
        );

        if (authenticatedCompany === null) {
            res.status(401).json({
                status: "error",
                message: "Authenticated company required"
            });
            return;
        }

        res.locals.companyId = authenticatedCompany;
        next();
    });
});

// Create an order
router.post("/", async (req, res) => {
    try {
        const companyId = res.locals.companyId;

        const source = normalize(
            req.body?.source
        ).toUpperCase() as OrderSource;

        const outlet = normalize(req.body?.outlet);
        const seatingArea = normalize(
            req.body?.seatingArea
        );

        const items = req.body?.items;

        if (
            !Object.values(OrderSource).includes(source) ||
            !outlet ||
            !seatingArea ||
            !Array.isArray(items) ||
            items.length === 0
        ) {
            res.status(400).json({
                status: "error",
                message: "Invalid order details"
            });
            return;
        }

        const order = await prisma.$transaction(async tx => {
            let total = new Prisma.Decimal(0);

            const lines = [];

            for (const item of items) {
                const menuItemId = positiveInt(
                    item?.menuItemId
                );

                const quantity = positiveInt(
                    item?.quantity
                );

                const portion = normalize(item?.portion);

                if (!menuItemId || !quantity || !portion) {
                    throw new PricingError(
                        400,
                        "Invalid order item"
                    );
                }

                const pricing = await calculateMenuPrice(
                    tx,
                    companyId,
                    menuItemId,
                    outlet,
                    seatingArea,
                    portion
                );

                // Never trust prices sent by the client
                const unitPrice = pricing.finalPrice;
                const lineTotal = unitPrice.mul(quantity);

                total = total.plus(lineTotal);

                if (
                    unitPrice.lt(0) ||
                    unitPrice.gt("99999999.99") ||
                    total.gt("9999999999.99")
                ) {
                    throw new PricingError(
                        400,
                        "Order amount is out of range"
                    );
                }

                lines.push({
                    companyId,
                    menuItemId,
                    quantity,
                    portion,
                    unitPrice,
                    lineTotal
                });
            }

            const created = await tx.order.create({
                data: {
                    companyId,
                    source,
                    outlet,
                    seatingArea,
                    tableNumber:
                        typeof req.body.tableNumber === "string"
                            ? req.body.tableNumber.trim() || null
                            : null,
                    total
                }
            });

            await tx.orderItem.createMany({
                data: lines.map(line => ({
                    ...line,
                    orderId: created.id
                }))
            });

            return tx.order.findFirst({
                where: {
                    id: created.id,
                    companyId
                },
                include: {
                    items: true
                }
            });
        });

        res.status(201).json({
            status: "success",
            data: order
        });
    } catch (error) {
        handleError(error, res);
    }
});

// Retrieve an order
router.get("/:id", async (req, res) => {
    try {
        const id = positiveInt(req.params.id);
        const companyId = res.locals.companyId;

        const order = id
            ? await prisma.order.findFirst({
                where: { id, companyId },
                include: { items: true }
            })
            : null;

        if (!order) {
            res.status(404).json({
                status: "error",
                message: "Order not found"
            });
            return;
        }

        res.json({
            status: "success",
            data: order
        });
    } catch (error) {
        handleError(error, res);
    }
});

// Allowed status transitions
const nextStatus: Partial<
    Record<OrderStatus, OrderStatus>
> = {
    PLACED: "PREPARING",
    PREPARING: "READY",
    READY: "SERVED"
};

// Update order status
router.post("/:id/status", async (req, res) => {
    try {
        const id = positiveInt(req.params.id);
        const companyId = res.locals.companyId;

        const requestedStatus = normalize(
            req.body?.status
        ).toUpperCase() as OrderStatus;

        if (
            !id ||
            !Object.values(OrderStatus).includes(
                requestedStatus
            )
        ) {
            res.status(400).json({
                status: "error",
                message: "Invalid status request"
            });
            return;
        }

        const order = await prisma.order.findFirst({
            where: { id, companyId }
        });

        if (!order) {
            res.status(404).json({
                status: "error",
                message: "Order not found"
            });
            return;
        }

        if (nextStatus[order.status] !== requestedStatus) {
            res.status(400).json({
                status: "error",
                message: "Illegal order status transition",
                currentStatus: order.status
            });
            return;
        }

        const updated = await prisma.order.updateMany({
            where: {
                id,
                companyId,
                status: order.status
            },
            data: {
                status: requestedStatus
            }
        });

        if (updated.count !== 1) {
            res.status(409).json({
                status: "error",
                message: "Order status has changed"
            });
            return;
        }

        res.json({
            status: "success",
            data: {
                id,
                status: requestedStatus
            }
        });
    } catch (error) {
        handleError(error, res);
    }
});

export default router;