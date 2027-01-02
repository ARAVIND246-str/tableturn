import prisma from "../src/prisma";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";

type MenuRow = Record<string, unknown>;

function clean(value: unknown): string {
    return String(value ?? "").trim();
}

function normalizeStation(value: unknown): string {
    const station = clean(value)
        .toLowerCase()
        .replace(/\s+/g, " ");

    const stationMap: Record<string, string> = {
    "tandoor": "Tandoor",
    "bhatti": "Tandoor",
    "tawa": "Tandoor",
    "paratha tawa": "Tandoor",
    "main": "Main",
    "main kitchen": "Main",
    "kadhai": "Main",
    "halwai": "Halwai",
    "sweet": "Halwai",
    "fry": "Halwai",
    "chai": "Chai",
    "lassi": "Chai"
    };
    return stationMap[station] ?? clean(value);
}


function parsePrice(value: unknown): number | null {
    const raw = clean(value).replace(/\/-$/, "").trim();

    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
        return null;
    }

    const price = Number(raw);

    return Number.isFinite(price) &&
        price >= 0 &&
        price <= 99999999.99
        ? price
        : null;
}

async function main() {
    const input = process.argv[2];

    if (!input) {
        throw new Error("Please provide the menu JSON file path");
    }

    const inputPath = resolve(input);

    const rows: MenuRow[] = JSON.parse(
        readFileSync(inputPath, "utf-8")
    );

    if (!Array.isArray(rows)) {
        throw new Error("Invalid menu JSON format");
    }

    const codeCounts = new Map<string, number>();

    for (const row of rows) {
        const code = clean(row.CODE).toUpperCase();

        codeCounts.set(
            code,
            (codeCounts.get(code) ?? 0) + 1
        );
    }

    const nameCounts = new Map<string, number>();

    for (const row of rows) {
        const name = clean(row.ITEM)
            .normalize("NFC")
            .toLowerCase()
            .replace(/\s+/g, " ");

        if (name) {
            nameCounts.set(
                name,
                (nameCounts.get(name) ?? 0) + 1
            );
        }
    }

    const validRows: {
        code: string;
        name: string;
        category: string;
        station: string;
        remark: string | null;
        mrp: number | null;
        openPrice: number | null;
        acPrice: number | null;
        isActive: boolean;
        isFree: boolean;
        isMrpItem: boolean;
        isAddon: boolean;
        correction: {
            reason: string;
            originalOpenPrice: number | null;
            originalAcPrice: number | null;
            correctedOpenPrice: number | null;
            correctedAcPrice: number | null;
    } | null;
}[] = [];
    const rejectedRows = [];

    for (const [index, row] of rows.entries()) {
        const errors: string[] = [];

        const code = clean(row.CODE).toUpperCase();
        const name = clean(row.ITEM);
        const category = clean(row.CATEGORY);
        const station = normalizeStation(row["BHATTI/STATION"]);
        const remark = clean(row.REMARK);

        const availability = clean(row.CHALU).toLowerCase();

        const openPrice = parsePrice(row.RATE_OPEN);
        const acPrice = parsePrice(row.RATE_AC);
        const isMrpItem = category.toLowerCase() === "mrp items";

        const mrpMatch = remark.match(/^MRP\s+(\d+(?:\.\d{1,2})?)$/i);

        const mrp = isMrpItem && mrpMatch
            ? parsePrice(mrpMatch[1])
            : null;

        if (isMrpItem && (mrp === null || mrp <= 0)) {
            errors.push("Missing or invalid MRP");
        }

        if (!code) errors.push("Missing item code");
        if (!name) errors.push("Missing item name");
        if (!category) errors.push("Missing category");
        if (!station) errors.push("Missing kitchen station");

        if ((codeCounts.get(code) ?? 0) > 1) {
            errors.push("Duplicate item code");
        }
        const normalizedName = name
    .normalize("NFC")
    .toLowerCase()

    .replace(/\s+/g, " ");

    if (name && (nameCounts.get(normalizedName) ?? 0) > 1) {
        errors.push("Duplicate item name - review required");
    }

        if (openPrice === null) {
            errors.push("Missing or invalid open price");
        }

        if (acPrice === null) {
            errors.push("Missing or invalid AC price");
        }

        if (!["y", "n", "band"].includes(availability)) {
            errors.push("Invalid availability status");
        }

        if (errors.length > 0) {
            rejectedRows.push({
                recordNumber: index + 1,
                code,
                name,
                errors,
                originalData: row
            });

            continue;
        }

    validRows.push({
        code,
        name,
        category,
        station,
        remark: remark || null,
        mrp,
        openPrice: isMrpItem ? mrp : openPrice,
        acPrice: isMrpItem ? mrp : acPrice,
        isActive: availability === "y",
        isFree: !isMrpItem && openPrice === 0 && acPrice === 0,
        isMrpItem,
        isAddon: category.toLowerCase() === "add-on",
        correction: isMrpItem &&
            (openPrice !== mrp || acPrice !== mrp)
            ? {
                reason: "MRP pricing rule",
                originalOpenPrice: openPrice,
                originalAcPrice: acPrice,
                correctedOpenPrice: mrp,
                correctedAcPrice: mrp
            }
            : null
    })
    }

    const report = {
        mode: "DRY RUN",
        totalRecords: rows.length,
        validRecords: validRows.length,
        rejectedRecords: rejectedRows.length,
        validRows,
        rejectedRows
    };

    const reportPath = resolve(
        dirname(inputPath),
        "menu-import-report.json"
    );

    writeFileSync(
        reportPath,
        JSON.stringify(report, null, 2),
        "utf-8"
    );

    console.log("\n=== MENU IMPORT DRY RUN ===");
    console.log("Total records:", rows.length);
    console.log("Valid records:", validRows.length);
    console.log("Rejected records:", rejectedRows.length);
    console.log("Report saved to:", reportPath);
    if (!process.argv.includes("--apply")) {
    console.log("Database changes: NONE");
    return;
}

if (rejectedRows.length > 0) {
    throw new Error("Import blocked: rejected records exist");
}

const companyArg = process.argv
    .find(arg => arg.startsWith("--company-id="))
    ?.split("=")[1];
const rawCompanyId = companyArg ?? process.env.COMPANY_ID ?? "1";
const companyId = Number(rawCompanyId);

if (!Number.isInteger(companyId) || companyId <= 0 || companyId > 2147483647) {
    throw new Error("Invalid company ID: must be a positive integer");
}

const outlets = [
    "murthal",
    "panipat",
    "karnal",
    "ambala"
];

let importedItems = 0;
let importedPrices = 0;

await prisma.$transaction(async (tx) => {
    for (const row of validRows) {

        if (row.openPrice === null || row.acPrice === null) {
            throw new Error("Invalid price: " + row.code);
        }

        const data = {
            name: row.name,
            category: row.category,
            station: row.station,
            remark: row.remark,
            mrp: row.mrp,
            isActive: row.isActive,
            isFree: row.isFree,
            isMrpItem: row.isMrpItem,
            isAddon: row.isAddon
        };

        const item = await tx.menuItem.upsert({
            where: {
                companyId_code: {
                    companyId,
                    code: row.code
                }
            },
            update: data,
            create: {
                companyId,
                code: row.code,
                ...data
            }
        });

        const portion = /\bhalf\b/i.test(row.name)
            ? "half"
            : "full";

        importedItems++;

        for (const outlet of outlets) {

            const acPrice =
                outlet === "murthal" &&
                row.category.toLowerCase() === "curry"
                    ? row.openPrice
                    : row.acPrice;

            const rates = [
                {
                    seatingArea: "non-ac",
                    price: row.openPrice
                },
                {
                    seatingArea: "ac",
                    price: acPrice
                }
            ];

            for (const rate of rates) {

                const key = {
                    companyId,
                    menuItemId: item.id,
                    outlet,
                    seatingArea: rate.seatingArea,
                    portion
                };

                await tx.menuPrice.upsert({
                    where: {
                        companyId_menuItemId_outlet_seatingArea_portion:
                            key
                    },
                    update: {
                        price: rate.price
                    },
                    create: {
                        ...key,
                        price: rate.price
                    }
                });

                importedPrices++;
            }
        }
    }
}, {
    maxWait: 10000,
    timeout: 120000
});

console.log("\n=== DATABASE IMPORT SUCCESS ===");
console.log("Menu items processed:", importedItems);
console.log("Price records processed:", importedPrices)
}

main()
    .catch((error) => {
        console.error("Menu import failed:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    })