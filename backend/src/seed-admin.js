import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { query, pool } from "./db.js";

dotenv.config();

const main = async () => {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD before seeding admin");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const { rows } = await query(
    `
      INSERT INTO admins (email, password_hash, role)
      VALUES ($1, $2, 'admin')
      ON CONFLICT (email)
      DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = now()
      RETURNING id, email, role
    `,
    [email.toLowerCase(), passwordHash],
  );

  console.log("✅ Admin ready:", rows[0]);
};

main()
  .catch((error) => {
    console.error("❌ Failed to seed admin:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
