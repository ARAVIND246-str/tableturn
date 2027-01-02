import { readFileSync } from "node:fs";
import prisma from "../src/prisma";

type MenuRow = Record<string, unknown>;
const hindiTranslations: Record<string, string> = {
    PR139: "कुल्हड़ चाय",
    PR117: "पनीर बटर मसाला (फुल)",
    PR111: "दाल मखनी",
    PR133: "मिक्स पकोड़ा",
    PR154: "मिनरल वाटर 1 लीटर",
    PR148: "सफेद मक्खन (अतिरिक्त)",
    PR105: "प्याज पराठा",
    PR136: "नमकीन लस्सी",
    PR145: "ढाबा थाली",
    PR149: "दही कटोरी",
    PR152: "पापड़",
    PR158: "जूस टेट्रा पैक 200 मिली",
    PR102: "गोभी पराठा",
    PR140: "कॉफी",
    PR159: "चिप्स पैकेट",
    PR151: "हरा सलाद",
    PR141: "गुलाब जामुन",
    PR109: "बटर नान",
    PR125: "दाल तड़का (हाफ)",
    PR122: "सरसों का साग (हाफ)",
    PR113: "शाही पनीर (फुल)",
    PR155: "मिनरल वाटर 500 मिली",
    PR106: "मूली पराठा",
    PR103: "पनीर पराठा",
    PR129: "वेज बिरयानी",
    PR114: "कड़ाही पनीर (हाफ)",
    PR150: "रायता",
    PR157: "कोल्ड ड्रिंक 250 मिली",
    PR153: "अचार",
    PR156: "कोल्ड ड्रिंक 600 मिली",
    PR101: "आलू पराठा",
    PR120: "राजमा (फुल)",
    PR160: "बिस्कुट पैकेट",
    PR143: "खीर",
    PR108: "तंदूरी रोटी",
    PR107: "लच्छा पराठा",
    PR123: "सरसों का साग (फुल)"
};

const englishTranslations: Record<string, string> = {
    PR131: "Amritsari Kulcha",
    PR121: "Mixed Veg",
    PR138: "Tea",
    PR142: "Gajar Halwa",
    PR110: "Missi Roti",
    PR146: "Special Punjabi Thali",
    PR147: "Driver Thali",
    PR135: "Sweet Lassi"
};
function extractHindi(name: string): string | null {
    const matches = name.match(/[\u0900-\u097F]+/g);

    return matches ? matches.join(" ") : null;
}

async function main() {
    const input = process.argv[2];

    if (!input) {
        throw new Error("Please provide the menu JSON path");
    }

    const rows: MenuRow[] = JSON.parse(
        readFileSync(input, "utf-8")
    );

    const companyArg = process.argv
        .find(arg => arg.startsWith("--company-id="))
        ?.split("=")[1];
    const rawCompanyId = companyArg ?? process.env.COMPANY_ID ?? "1";
    const companyId = Number(rawCompanyId);

    if (!Number.isInteger(companyId) || companyId <= 0 || companyId > 2147483647) {
        throw new Error("Invalid company ID: must be a positive integer");
    }

    let updated = 0;
    let hindiAvailable = 0;
    let hindiMissing = 0;

    await prisma.$transaction(async (tx) => {
        for (const row of rows) {
            const code = String(row.CODE ?? "")
                .trim()
                .toUpperCase();

            const name = String(row.ITEM ?? "").trim();

            const englishName = englishTranslations[code];
            const category = String(row.CATEGORY ?? "")
                .trim()
                .toLowerCase();

            const isActive =
                String(row.CHALU ?? "").trim().toLowerCase() === "y";

            const timeSlots = isActive ? ["all-day"] : [];

            const choices =
                category === "paratha"
                    ? ["PR148"]
                    : [];
            const nameHindi =
                extractHindi(name) ??
                hindiTranslations[code] ??
                null;

            if (nameHindi) {
                hindiAvailable++;

                await tx.menuItem.update({
                    where: {
                        companyId_code: {
                            companyId,
                            code
                        }
                    },
                    data: {
                        nameHindi,
                        ...(englishName ? { name: englishName } : {}),
                        timeSlots,
                        choices
                    }

                });

                updated++;
            } else {
                hindiMissing++;
            }
        }
    }, {
        maxWait: 10000,
        timeout: 120000
    });

    console.log("\n=== MENU METADATA UPDATE ===");
    console.log("Total menu items:", rows.length);
    console.log("Items updated:", updated);
    console.log("Hindi names available:", hindiAvailable);
    console.log("Hindi names requiring review:", hindiMissing);
    console.log("Price records changed: NONE");
}

main()
    .catch((error) => {
        console.error("Metadata update failed:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });