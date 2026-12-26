import { Router } from "express";
import prisma from "../../prisma";

const router = Router();

// Health check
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
    isFree = false,
    isAddon = false
} = req.body ?? {};
        if (
        (nameHindi != null && typeof nameHindi !== "string") ||
        (remark != null && typeof remark !== "string") ||
        typeof isFree !== "boolean" ||
        typeof isAddon !== "boolean"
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
        isFree,
        isAddon,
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
        const { mrp } = req.body ?? {};

        if (!Number.isSafeInteger(id) || id <= 0) {
            res.status(400).json({
                status: "error",
                message: "Invalid menu item ID"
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
                message: "Invalid MRP"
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
                mrp: mrp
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

export default router;