import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const { Pool } = pg;

const sslEnabled = process.env.DB_SSL === "true";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: sslEnabled ? { rejectUnauthorized: false } : false,
});

export const query = (text, params = []) => pool.query(text, params);
