import { Router } from "express";
import prisma from "../../prisma";

const router = Router();

//Health Check

router.get("/health", (_req, res) => {
    res.status(200).json({
        status: "success",
        message: "Menu Management API is working"
    });
});

// Get menu items - local development
router.get("/", async (_req, res) => {
    try {
        const menuItems = await prisma.menuItem.findMany({
            where: {
                companyId: 1,
                isActive: true
            },
            orderBy: {
                name: "asc"
            }
        });

        res.status(200).json({
            status: "success",
            count: menuItems.length,
            data: menuItems
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            status: "error",
            message: "Failed to fetch menu items"
        });
    }
});

// Create a new menu item
router.post("/", async (req, res) => {
    try {
        const {
    code,
    name,
    category,
    station,
    mrp,
    nameHindi,
    remark,
    timeSlots = [],
    choices = [],
    isFree = false,
    isAddon = false,
    isMrpItem = false
    } = req.body ?? {};
        if (
        (nameHindi != null && typeof nameHindi !== "string") ||
        (remark != null && typeof remark !== "string") ||
        typeof isFree !== "boolean" ||
        typeof isAddon !== "boolean" ||
        typeof isMrpItem !== "boolean" ||
        !Array.isArray(timeSlots) ||
        !timeSlots.every(
            (slot: unknown) =>
                typeof slot === "string" && slot.trim().length > 0
        ) ||
        !Array.isArray(choices) ||
        !choices.every(
            (choice: unknown) =>
                typeof choice === "string" && choice.trim().length > 0
)
    ) {
        res.status(400).json({
            status: "error",
            message: "Invalid optional menu fields"
        });
        return;
}

        if (
            typeof code !== "string" || !code.trim() ||
            typeof name !== "string" || !name.trim() ||
            typeof category !== "string" || !category.trim() ||
            typeof station !== "string" || !station.trim()
        ) {
            res.status(400).json({
                status: "error",
                message: "Required fields are missing or invalid"
            });
            return;
        }

        if (
            typeof mrp !== "number" ||
            !Number.isFinite(mrp) ||
            mrp < 0 ||
            mrp > 99999999.99 ||
            Math.abs(mrp * 100 - Math.round(mrp * 100)) > 0.000001
        ) {
            res.status(400).json({
                status: "error",
                message: "Invalid menu price"
            });
            return;
        }

        // Validate MRP item configuration
        if (isMrpItem && (mrp <= 0 || isFree)) {
            res.status(400).json({
                status: "error",
                message: "MRP items must have a positive MRP and cannot be free"
            });
            return;
        }

        const menuItem = await prisma.menuItem.create({
        data: {
        companyId: 1,
        code: code.trim(),
        name: name.trim(),
        category: category.trim(),
        station: station.trim(),
        mrp,
        nameHindi: nameHindi?.trim() || null,
        remark: remark?.trim() || null,
        timeSlots: timeSlots.map((slot: string) => slot.trim()),
        choices: choices.map((choice: string) => choice.trim()),
        isFree,
        isAddon,
        isMrpItem,
        isActive: true
    }
});

        res.status(201).json({
            status: "success",
            message: "Menu item created successfully",
            data: menuItem
        });

    } catch (error) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "P2002"
        ) {
            res.status(409).json({
                status: "error",
                message: "Menu item code already exists"
            });
            return;
        }

        console.error(error);

        res.status(500).json({
            status: "error",
            message: "Failed to create menu item"
        });
    }
});

// Update an existing menu item's price
router.patch("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { mrp, timeSlots, choices } = req.body ?? {};

        if (!Number.isSafeInteger(id) || id <= 0) {
            res.status(400).json({
                status: "error",
                message: "Invalid menu item ID"
            });
            return;
        }

        if (
            mrp === undefined &&
            timeSlots === undefined &&
            choices === undefined
        ) {
            res.status(400).json({
                status: "error",
                message: "No fields provided for update"
            });
            return;
        }

        if (
            mrp !== undefined &&
            (
                typeof mrp !== "number" ||
                !Number.isFinite(mrp) ||
                mrp < 0 ||
                mrp > 99999999.99 ||
                Math.abs(
                    mrp * 100 - Math.round(mrp * 100)
                ) > 0.000001
            )
        ) {
            res.status(400).json({
                status: "error",
                message: "Invalid MRP"
            });
            return;
        }

        if (
            timeSlots !== undefined &&
            (
                !Array.isArray(timeSlots) ||
                !timeSlots.every(
                    (slot: unknown) =>
                        typeof slot === "string" &&
                        slot.trim().length > 0
                )
            )
        ) {
            res.status(400).json({
                status: "error",
                message: "Invalid time slots"
            });
            return;
        }

        if (
            choices !== undefined &&
            (
                !Array.isArray(choices) ||
                !choices.every(
                    (choice: unknown) =>
                        typeof choice === "string" &&
                        choice.trim().length > 0
                )
            )
        ) {
            res.status(400).json({
                status: "error",
                message: "Invalid choices"
            });
            return;
        }

        const item = await prisma.menuItem.findFirst({
            where: {
                id,
                companyId: 1,
                isActive: true
            },
            include: {
                prices: true
            }
        });

        if (!item) {
            res.status(404).json({
                status: "error",
                message: "Menu item not found"
            });
            return;
        }

        if (mrp !== undefined && item.isMrpItem) {
            if (mrp <= 0) {
                res.status(400).json({
                    status: "error",
                    message: "MRP must be greater than zero"
                });
                return;
            }

            const hasConflictingPrice = item.prices.some(
                rate => !rate.price.equals(mrp)
            );

            if (hasConflictingPrice) {
                res.status(400).json({
                    status: "error",
                    message: "New MRP conflicts with existing selling prices"
                });
                return;
            }
        }

        const result = await prisma.menuItem.updateMany({
            where: {
                id,
                companyId: 1,
                isActive: true
            },
            data: {
                ...(mrp !== undefined ? { mrp } : {}),
                ...(timeSlots !== undefined
                    ? {
                        timeSlots: timeSlots.map(
                            (slot: string) => slot.trim()
                        )
                    }
                    : {}),
                ...(choices !== undefined
                    ? {
                        choices: choices.map(
                            (choice: string) => choice.trim()
                        )
                    }
                    : {})
            }
        });

        if (result.count === 0) {
            res.status(404).json({
                status: "error",
                message: "Menu item not found"
            });
            return;
        }

        res.status(200).json({
            status: "success",
            message: "Menu item updated successfully"
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            status: "error",
            message: "Failed to update menu item"
        });
    }
});


// Deactivate a menu item
router.delete("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            res.status(400).json({
                status: "error",
                message: "Invalid menu item ID"
            });
            return;
        }

        const result = await prisma.menuItem.updateMany({
            where: {
                id: id,
                companyId: 1,
                isActive: true
            },
            data: {
                isActive: false
            }
        });

        if (result.count === 0) {
            res.status(404).json({
                status: "error",
                message: "Active menu item not found"
            });
            return;
        }

        res.status(200).json({
            status: "success",
            message: "Menu item deactivated successfully"
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            status: "error",
            message: "Failed to deactivate menu item"
        });
    }
});

// Get prices for a menu item
router.get("/:id/prices", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            res.status(400).json({
                status: "error",
                message: "Invalid menu item ID"
            });
            return;
        }

        const item = await prisma.menuItem.findFirst({
            where: {
                id,
                companyId: 1,
                isActive: true
            },
            include: {
                prices: true
            }
        });

        if (!item) {
            res.status(404).json({
                status: "error",
                message: "Menu item not found"
            });
            return;
        }

        res.status(200).json({
            status: "success",
            data: item.prices
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            status: "error",
            message: "Failed to fetch prices"
        });
    }
});

// Create or update a menu price
router.post("/:id/prices", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const {
            outlet,
            seatingArea,
            portion,
            price
        } = req.body ?? {};

        if (
            !Number.isSafeInteger(id) ||
            id <= 0 ||
            typeof outlet !== "string" ||
            !outlet.trim() ||
            typeof seatingArea !== "string" ||
            !seatingArea.trim() ||
            typeof portion !== "string" ||
            !portion.trim() ||
            typeof price !== "number" ||
            !Number.isFinite(price) ||
            price < 0 ||
            price > 99999999.99 ||
            Math.abs(
                price * 100 - Math.round(price * 100)
            ) > 0.000001
        ) {
            res.status(400).json({
                status: "error",
                message: "Invalid pricing details"
            });
            return;
        }

        const item = await prisma.menuItem.findFirst({
            where: {
                id,
                companyId: 1,
                isActive: true
            }
        });

        if (!item) {
            res.status(404).json({
                status: "error",
                message: "Menu item not found"
            });
            return;
        }
        // Enforce MRP pricing for packaged items
if (item.isMrpItem) {
    if (item.mrp === null) {
        res.status(400).json({
            status: "error",
            message: "MRP is required for MRP items"
        });
        return;
    }

    if (!item.mrp.equals(price)) {
        res.status(400).json({
            status: "error",
            message: "Selling price must equal MRP"
        });
        return;
    }
}

        const pricingKey = {
            companyId: 1,
            menuItemId: id,
            outlet: outlet.trim().toLowerCase(),
            seatingArea: seatingArea.trim().toLowerCase(),
            portion: portion.trim().toLowerCase()
        };

        const menuPrice = await prisma.menuPrice.upsert({
            where: {
                companyId_menuItemId_outlet_seatingArea_portion:
                    pricingKey
            },
            update: {
                price
            },
            create: {
                ...pricingKey,
                price
            }
        });

        res.status(200).json({
            status: "success",
            message: "Menu price saved successfully",
            data: menuPrice
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            status: "error",
            message: "Failed to save menu price"
        });
    }
});

// Calculate final menu price
router.get("/:id/calculate-price", async (req, res) => {
    try {
        const id = Number(req.params.id);

        const outlet = String(req.query.outlet ?? "")
            .trim().toLowerCase();

        const seatingArea = String(req.query.seatingArea ?? "")
            .trim().toLowerCase();

        const portion = String(req.query.portion ?? "")
            .trim().toLowerCase();

        if (
            !Number.isSafeInteger(id) ||
            id <= 0 ||
            !outlet ||
            !seatingArea ||
            !portion
        ) {
            res.status(400).json({
                status: "error",
                message: "Invalid pricing request"
            });
            return;
        }

        const item = await prisma.menuItem.findFirst({
            where: {
                id,
                companyId: 1,
                isActive: true
            }
        });

        if (!item) {
            res.status(404).json({
                status: "error",
                message: "Menu item not found"
            });
            return;
        }

        // MRP items must be charged at their configured MRP
if (item.isMrpItem) {
    if (item.mrp === null || item.mrp.lte(0) || item.isFree) {
        res.status(400).json({
            status: "error",
            message: "Invalid MRP item configuration"
        });
        return;
    }

    const mrpPrice = Number(item.mrp);

    res.status(200).json({
        status: "success",
        data: {
            menuItemId: id,
            name: item.name,
            outlet,
            seatingArea,
            portion,
            basePrice: mrpPrice,
            surcharge: 0,
            finalPrice: mrpPrice
        }
    });

    return;
}

        const appliesSurcharge =
            !item.isMrpItem &&
            outlet === "murthal" &&
            seatingArea === "ac" &&
            item.category.trim().toLowerCase() === "curry";

        const rate = await prisma.menuPrice.findFirst({
            where: {
                companyId: 1,
                menuItemId: id,
                outlet,
                seatingArea: appliesSurcharge
                    ? "non-ac"
                    : seatingArea,
                portion
            }
        });

        if (!rate && !item.isFree) {
            res.status(404).json({
                status: "error",
                message: "Menu price not configured"
            });
            return;
        }

        const basePrice = item.isFree
            ? 0
            : Number(rate!.price);

        const surcharge =
            appliesSurcharge && !item.isFree ? 10 : 0;

        const finalPrice = basePrice + surcharge;

        res.status(200).json({
            status: "success",
            data: {
                menuItemId: id,
                name: item.name,
                outlet,
                seatingArea,
                portion,
                basePrice,
                surcharge,
                finalPrice
            }
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            status: "error",
            message: "Failed to calculate menu price"
        });
    }
});

export default router;