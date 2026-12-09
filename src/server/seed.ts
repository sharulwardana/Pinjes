import "dotenv/config";
import { access, copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PrismaClient, type RoleKey } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { createPgPool } from "./pg-pool";
import { readS3ConfigFromEnv, s3PutObject } from "./storage/s3-sign";

const connectionString = process.env.DATABASE_URL ?? "";
if (!connectionString.startsWith("postgres://") && !connectionString.startsWith("postgresql://")) {
  throw new Error("Seeder membutuhkan DATABASE_URL PostgreSQL (mis. dari Supabase).");
}

const pool = createPgPool(connectionString);
const db = new PrismaClient({ adapter: new PrismaPg(pool) });
const s3Config = readS3ConfigFromEnv();

const UPLOAD_DIR = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "storage/uploads", "product");
const SEED_ASSETS_DIR = path.resolve(process.cwd(), "prisma/seed-assets");

async function hash(pw: string) {
  return bcrypt.hash(pw, 12);
}

async function copySeedImage(assetFilename: string, targetName: string): Promise<string> {
  const src = path.join(SEED_ASSETS_DIR, assetFilename);
  const relativePath = `product/${targetName}`;

  if (s3Config) {
    const buf = await readFile(src);
    await s3PutObject(s3Config, relativePath, buf, "image/jpeg");
    return relativePath;
  }

  const dest = path.join(UPLOAD_DIR, targetName);
  try {
    await access(dest);
  } catch {
    await copyFile(src, dest);
  }
  return relativePath;
}

export async function seed() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Seeder ditolak berjalan saat NODE_ENV=production.");
  }

  console.log(`Menjalankan seeding database PinjeS (storage: ${s3Config ? s3Config.driver.toUpperCase() : "local"})...`);
  if (!s3Config) {
    await mkdir(UPLOAD_DIR, { recursive: true });
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@pinjes.local";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "AdminPinjes123!";
  const demoPassword = process.env.SEED_DEMO_PASSWORD || "DemoPinjes123!";

  // 1. Roles
  const roles: { key: RoleKey; name: string }[] = [
    { key: "ADMIN", name: "Admin" },
    { key: "STORE_OWNER", name: "Pemilik Toko" },
    { key: "CUSTOMER", name: "Pelanggan" },
  ];
  for (const r of roles) {
    await db.role.upsert({
      where: { key: r.key },
      update: { name: r.name },
      create: { key: r.key, name: r.name },
    });
  }

  // 2. Default Admin Settings (idempotent, tidak menimpa setting yang sudah diubah admin)
  const defaultSettings = [
    { key: "platform_name", value: "PinjeS" },
    { key: "service_fee", value: "5000" },
    { key: "minimum_deposit", value: "50000" },
    { key: "low_balance_threshold", value: "10000" },
    { key: "payment_window_hours", value: "3" },
    { key: "admin_bank_name", value: "BCA" },
    { key: "admin_bank_account", value: "1234567890" },
    { key: "admin_bank_account_name", value: "PT PinjeS Lokal Nusantara" },
    { key: "support_whatsapp", value: "6281234567890" },
    { key: "maintenance_mode", value: "false" },
  ];
  for (const s of defaultSettings) {
    await db.adminSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 3. Users (upsert agar idempotent)
  await db.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: "Admin PinjeS",
      email: adminEmail,
      passwordHash: await hash(adminPassword),
      roleKey: "ADMIN",
    },
  });

  await db.user.upsert({
    where: { email: "budi@example.com" },
    update: {},
    create: {
      name: "Penyewa Budi",
      email: "budi@example.com",
      phone: "081234567891",
      passwordHash: await hash(demoPassword),
      roleKey: "CUSTOMER",
    },
  });

  const owner = await db.user.upsert({
    where: { email: "rendi@example.com" },
    update: {},
    create: {
      name: "Rendi Pemilik Toko",
      email: "rendi@example.com",
      phone: "081234567892",
      passwordHash: await hash(demoPassword),
      roleKey: "STORE_OWNER",
    },
  });

  // 4. Categories
  const categories = [
    { id: "kamera", name: "Kamera", slug: "kamera", icon: "camera", sortOrder: 1 },
    { id: "camping", name: "Camping", slug: "camping", icon: "tent", sortOrder: 2 },
    { id: "elektronik", name: "Elektronik", slug: "elektronik", icon: "gamepad-2", sortOrder: 3 },
    { id: "kendaraan", name: "Kendaraan", slug: "kendaraan", icon: "bike", sortOrder: 4 },
    { id: "fashion", name: "Fashion", slug: "fashion", icon: "shirt", sortOrder: 5 },
    { id: "lainnya", name: "Lainnya", slug: "lainnya", icon: "package", sortOrder: 6 },
  ];
  for (const c of categories) {
    await db.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, icon: c.icon, sortOrder: c.sortOrder },
      create: c,
    });
  }

  // 5. Store
  const store = await db.store.upsert({
    where: { ownerId: owner.id },
    update: {},
    create: {
      ownerId: owner.id,
      name: "Rendi Rent & Gear",
      slug: "rendi-rent",
      tagline: "Sewa kamera, outdoor, dan hiburan terpercaya di Jakarta Selatan",
      description: "Pusat penyewaan kamera, perlengkapan camping, dan gadget hiburan dengan kondisi unit terawat.",
      city: "Jakarta Selatan",
      address: "Jl. Kemang Raya No. 45, Jakarta Selatan",
      whatsapp: "6281234567892",
      openingHours: "Setiap hari 08:00 - 21:00 WIB",
      latitude: -6.2607,
      longitude: 106.8136,
      bankName: "BCA",
      bankAccountNumber: "8890123456",
      bankAccountName: "Rendi Pratama",
      depositBalance: 250000,
      status: "ACTIVE",
      verifiedAt: new Date(),
    },
  });

  // 6. Products
  const products = [
    { slug: "seed-canon-eos-r6-mark-ii", name: "Canon EOS R6 Mark II", category: "kamera", price: 350000, dep: 1000000, asset: "canon_eos_r6.jpg", target: "seed-canon-eos-r6.jpg" },
    { slug: "seed-sony-alpha-a7-iv", name: "Sony Alpha A7 IV", category: "kamera", price: 400000, dep: 1200000, asset: "sony_a7iv.jpg", target: "seed-sony-a7iv.jpg" },
    { slug: "seed-fujifilm-x-t30-ii", name: "Fujifilm X-T30 II", category: "kamera", price: 200000, dep: 500000, asset: "fujifilm_xt30.jpg", target: "seed-fujifilm-xt30.jpg" },
    { slug: "seed-dji-mini-3-pro-drone", name: "DJI Mini 3 Pro Drone", category: "elektronik", price: 300000, dep: 1000000, asset: "dji_mini_drone.jpg", target: "seed-dji-mini-drone.jpg" },
    { slug: "seed-gopro-hero-12-black", name: "GoPro HERO 12 Black", category: "kamera", price: 150000, dep: 400000, asset: "gopro_hero12.jpg", target: "seed-gopro-hero12.jpg" },
    { slug: "seed-tenda-dome-4-orang-eiger", name: "Tenda Dome 4 Orang Eiger", category: "camping", price: 75000, dep: 100000, asset: "tenda_dome.jpg", target: "seed-tenda-dome.jpg" },
    { slug: "seed-carrier-bag-60l-consina", name: "Carrier Bag 60L Consina", category: "camping", price: 50000, dep: 100000, asset: "carrier_60l.jpg", target: "seed-carrier-60l.jpg" },
    { slug: "seed-proyektor-epson-eb-x51", name: "Proyektor Epson EB-X51", category: "elektronik", price: 250000, dep: 500000, asset: "proyektor_epson.jpg", target: "seed-proyektor-epson.jpg" },
    { slug: "seed-playstation-5-slim", name: "PlayStation 5 Slim", category: "elektronik", price: 300000, dep: 1500000, asset: "ps5_slim.jpg", target: "seed-ps5-slim.jpg" },
    { slug: "seed-nintendo-switch-oled", name: "Nintendo Switch OLED", category: "elektronik", price: 150000, dep: 800000, asset: "switch_oled.jpg", target: "seed-switch-oled.jpg" },
    { slug: "seed-honda-scoopy-prestige", name: "Honda Scoopy Prestige", category: "kendaraan", price: 140000, dep: 300000, asset: "honda_scoopy.jpg", target: "seed-honda-scoopy.jpg" },
    { slug: "seed-sepeda-lipat-polygon", name: "Sepeda Lipat Polygon Urbano", category: "kendaraan", price: 85000, dep: 200000, asset: "sepeda_lipat.jpg", target: "seed-sepeda-lipat.jpg" },
    { slug: "seed-sound-system-portable", name: "Sound System Portable & Mic", category: "lainnya", price: 220000, dep: 400000, asset: "sound_system.jpg", target: "seed-sound-system.jpg" },
  ];

  for (const p of products) {
    const existing = await db.product.findUnique({ where: { slug: p.slug }, select: { id: true } });
    if (existing) continue;
    const photo = await copySeedImage(p.asset, p.target);
    await db.product.create({
      data: {
        storeId: store.id,
        categoryId: p.category,
        name: p.name,
        slug: p.slug,
        description: `Sewa ${p.name} harian dengan harga bersahabat. Kondisi terawat, bersih, dan siap pakai.`,
        pricePerDay: p.price,
        securityDeposit: p.dep,
        stock: 2,
        city: store.city,
        images: { create: [{ path: photo, sortOrder: 0 }] },
      },
    });
  }

  console.log("Seeding database selesai!");
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  seed()
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await db.$disconnect();
      await pool.end();
    });
}
