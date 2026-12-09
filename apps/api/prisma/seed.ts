import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

import { seedAgilidadeGeralTrail, seedPoProductOwnerTrail } from "./seed-trail";
import { seedFeedbackForms } from "./seed-feedback";

async function main() {
  // Prefer the direct (non-pooled) URL when available, as in prisma.config.ts.
  const databaseUrl =
    process.env.DIRECT_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL environment variable is not set (nor DIRECT_URL / DATABASE_URL_UNPOOLED).",
    );
  }

  const adapter = new PrismaPg({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter });

  try {
    await seedAgilidadeGeralTrail(prisma);
    await seedPoProductOwnerTrail(prisma);
    await seedFeedbackForms(prisma);
    console.log(
      "Seed executado com sucesso: Trilhas Agilidade Geral e PO — Product Owner, e formulários de feedback.",
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Falha ao executar seed:", error);
  process.exit(1);
});
