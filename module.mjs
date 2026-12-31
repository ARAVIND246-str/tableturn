// @ts-check
import { appRoot } from "@prisma/composer";
import { postgres, dataContract } from "@prisma/composer-prisma-cloud/orm";
import tableturnApiContractJson from "./app/src/prisma/contract.json" with { type: "json" };
import tableturnApiService from "./app/src/service.mts";

export default appRoot("2026-12-31T03-54-03-770Z", ({ provision }) => {
  const database = provision(
    postgres({
      name: "database",
      contract: dataContract(tableturnApiContractJson),
      config: "./app/prisma.config.ts",
      targetRef: "@contract",
    }),
  );
  provision(tableturnApiService, { id: "tableturnapi", deps: { db: database } });
});
