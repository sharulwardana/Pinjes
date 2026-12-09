import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // CLI (prisma db push / migrate) memakai DIRECT_URL (port 5432 session pooler) bila ada.
    url: process.env.DIRECT_URL || process.env.DATABASE_URL,
  },
});
