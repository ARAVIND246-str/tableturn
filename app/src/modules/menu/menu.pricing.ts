import { Prisma } from "../../generated/prisma/client";

export class PricingError extends Error {
    constructor(
        public statusCode: number,
        message: string
    ) {
        super(message);
    }
}

export async function calculateMenuPrice(
    db: Pick<
        Prisma.TransactionClient,
        "menuItem" | "menuPrice"
    >,
    companyId: number,
    menuItemId: number,
    outlet: string,
    seatingArea: string,
    portion: string
) {
    const item = await db.menuItem.findFirst({
        where: {
            id: menuItemId,
            companyId,
            isActive: true
        }
    });

    if (!item) {
        throw new PricingError(404, "Menu item not found");
    }

    const zero = new Prisma.Decimal(0);

    if (item.isMrpItem) {
        if (
            item.mrp === null ||
            item.mrp.lte(0) ||
            item.isFree
        ) {
            throw new PricingError(
                400,
                "Invalid MRP item configuration"
            );
        }

        return {
            menuItemId,
            name: item.name,
            basePrice: item.mrp,
            surcharge: zero,
            finalPrice: item.mrp
        };
    }

    const appliesSurcharge =
        outlet === "murthal" &&
        seatingArea === "ac" &&
        item.category.trim().toLowerCase() === "curry";

    const rate = await db.menuPrice.findFirst({
        where: {
            companyId,
            menuItemId,
            outlet,
            seatingArea: appliesSurcharge
                ? "non-ac"
                : seatingArea,
            portion
        }
    });

    if (!rate && !item.isFree) {
        throw new PricingError(
            404,
            "Menu price not configured"
        );
    }

    const basePrice = item.isFree
        ? zero
        : rate!.price;

    const surcharge = new Prisma.Decimal(
        appliesSurcharge && !item.isFree ? 10 : 0
    );

    return {
        menuItemId,
        name: item.name,
        basePrice,
        surcharge,
        finalPrice: basePrice.plus(surcharge)
    };
}