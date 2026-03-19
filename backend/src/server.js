import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import { createToken, requireAuth } from "./auth.js";
import { query } from "./db.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3001);

const defaultTutorialLinks = {
  colour_prediction: "",
  aviator: "",
  chicken_road: "",
  mines: "",
  k3: "",
  "5d": "",
  slot_games: "",
  casino_games: "",
  card_games: "",
  crash_game: "",
};

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

const normalizeOrigin = (originValue) => {
  if (!originValue || originValue === "*") return true;
  const allowed = originValue.split(",").map((item) => item.trim());
  return (origin, callback) => {
    if (!origin || allowed.includes(origin)) return callback(null, true);
    return callback(new Error("CORS origin not allowed"));
  };
};

const toJsonObject = (value, fallback = {}) => {
  if (!value || typeof value !== "object") return fallback;
  return value;
};

const ensureSettingsRow = async () => {
  const existing = await query("SELECT * FROM bot_settings WHERE id = 1");
  if (existing.rows.length > 0) return existing.rows[0];

  const inserted = await query(
    `
      INSERT INTO bot_settings (id, bot_name, welcome_message, welcome_media_type, tutorial_links, official_site_url)
      VALUES (1, 'My Bot', 'Welcome! Choose an option below:', 'photo', $1::jsonb, 'https://win91.com')
      RETURNING *
    `,
    [JSON.stringify(defaultTutorialLinks)],
  );

  return inserted.rows[0];
};

app.use(
  cors({
    origin: normalizeOrigin(process.env.CORS_ORIGIN),
    credentials: true,
  }),
);
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, message: "Self-hosted backend running" });
});

app.post(
  "/api/auth/login",
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const { rows } = await query("SELECT id, email, password_hash, role FROM admins WHERE email = $1 LIMIT 1", [email]);
    const admin = rows[0];

    if (!admin) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const isValid = await bcrypt.compare(password, admin.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = createToken(admin);
    return res.json({ token, user: { id: admin.id, email: admin.email, role: admin.role } });
  }),
);

app.get(
  "/api/auth/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    return res.json({ user: req.admin });
  }),
);

app.post(
  "/api/auth/logout",
  requireAuth,
  asyncHandler(async (_req, res) => {
    return res.json({ message: "Logged out" });
  }),
);

app.get(
  "/api/bot-settings",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const settings = await ensureSettingsRow();
    return res.json({
      ...settings,
      tutorial_links: toJsonObject(settings.tutorial_links, defaultTutorialLinks),
    });
  }),
);

app.put(
  "/api/bot-settings",
  requireAuth,
  asyncHandler(async (req, res) => {
    await ensureSettingsRow();

    const allowedFields = [
      "bot_name",
      "bot_token",
      "official_site_url",
      "welcome_message",
      "welcome_media_url",
      "welcome_media_type",
      "tutorial_links",
    ];

    const updates = [];
    const values = [];

    for (const field of allowedFields) {
      if (field in req.body) {
        if (field === "tutorial_links") {
          values.push(JSON.stringify(toJsonObject(req.body[field], defaultTutorialLinks)));
          updates.push(`${field} = $${values.length}::jsonb`);
        } else {
          values.push(req.body[field]);
          updates.push(`${field} = $${values.length}`);
        }
      }
    }

    if (updates.length === 0) {
      const current = await ensureSettingsRow();
      return res.json(current);
    }

    values.push(1);
    const { rows } = await query(
      `UPDATE bot_settings SET ${updates.join(", ")}, updated_at = now() WHERE id = $${values.length} RETURNING *`,
      values,
    );

    return res.json({
      ...rows[0],
      tutorial_links: toJsonObject(rows[0].tutorial_links, defaultTutorialLinks),
    });
  }),
);

app.get(
  "/api/bot-buttons",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const { rows } = await query("SELECT * FROM bot_buttons ORDER BY row_order ASC, position_order ASC");
    return res.json(rows);
  }),
);

app.post(
  "/api/bot-buttons",
  requireAuth,
  asyncHandler(async (req, res) => {
    const label = String(req.body?.label || "").trim();
    if (!label) return res.status(400).json({ error: "Label is required" });

    const callbackData = String(req.body?.callback_data || label.toLowerCase().replace(/\s+/g, "_")).trim();
    const messageText = req.body?.message_text || null;
    const mediaUrl = req.body?.media_url || null;
    const mediaType = req.body?.media_type || "photo";
    const linkUrl = req.body?.link_url || null;
    const rowOrder = Number(req.body?.row_order || 0);
    const positionOrder = Number(req.body?.position_order || 0);
    const isActive = req.body?.is_active !== false;

    const { rows } = await query(
      `
        INSERT INTO bot_buttons (label, callback_data, message_text, media_url, media_type, link_url, row_order, position_order, is_active)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        RETURNING *
      `,
      [label, callbackData, messageText, mediaUrl, mediaType, linkUrl, rowOrder, positionOrder, isActive],
    );

    return res.status(201).json(rows[0]);
  }),
);

app.put(
  "/api/bot-buttons/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const allowedFields = ["label", "callback_data", "message_text", "media_url", "media_type", "link_url", "row_order", "position_order", "is_active"];

    const updates = [];
    const values = [];

    for (const field of allowedFields) {
      if (field in req.body) {
        values.push(req.body[field]);
        updates.push(`${field} = $${values.length}`);
      }
    }

    if (updates.length === 0) return res.status(400).json({ error: "No valid update fields provided" });

    values.push(req.params.id);
    const { rows } = await query(
      `UPDATE bot_buttons SET ${updates.join(", ")}, updated_at = now() WHERE id = $${values.length} RETURNING *`,
      values,
    );

    if (rows.length === 0) return res.status(404).json({ error: "Button not found" });
    return res.json(rows[0]);
  }),
);

app.delete(
  "/api/bot-buttons/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { rowCount } = await query("DELETE FROM bot_buttons WHERE id = $1", [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: "Button not found" });
    return res.status(204).send();
  }),
);

app.get(
  "/api/bot-users",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const { rows } = await query("SELECT * FROM bot_users ORDER BY coins DESC");
    return res.json(rows);
  }),
);

app.get(
  "/api/game-history",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const { rows } = await query("SELECT id, telegram_id, game_type, coins_won, created_at FROM game_history ORDER BY created_at DESC");
    return res.json(rows);
  }),
);

app.get(
  "/api/redemption-codes",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const { rows } = await query("SELECT * FROM redemption_codes ORDER BY created_at DESC");
    return res.json(rows);
  }),
);

app.post(
  "/api/redemption-codes/bulk",
  requireAuth,
  asyncHandler(async (req, res) => {
    const coinCost = Number(req.body?.coinCost || 1000);
    const codes = Array.isArray(req.body?.codes)
      ? req.body.codes.map((code) => String(code || "").trim()).filter(Boolean)
      : [];

    if (codes.length === 0) {
      return res.status(400).json({ error: "At least one code is required" });
    }

    const uniqueCodes = Array.from(new Set(codes));
    const values = [];
    const placeholders = uniqueCodes.map((code, index) => {
      values.push(code, coinCost);
      const offset = index * 2;
      return `($${offset + 1}, $${offset + 2})`;
    });

    await query(
      `INSERT INTO redemption_codes (code, coin_cost) VALUES ${placeholders.join(", ")} ON CONFLICT (code) DO NOTHING`,
      values,
    );

    return res.status(201).json({ message: `Added ${uniqueCodes.length} code(s)` });
  }),
);

app.delete(
  "/api/redemption-codes/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { rowCount } = await query("DELETE FROM redemption_codes WHERE id = $1 AND is_claimed = false", [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: "Code not found or already claimed" });
    return res.status(204).send();
  }),
);

app.get(
  "/api/force-join-channels",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const { rows } = await query("SELECT * FROM force_join_channels ORDER BY position_order ASC");
    return res.json(rows);
  }),
);

app.post(
  "/api/force-join-channels",
  requireAuth,
  asyncHandler(async (req, res) => {
    const buttonName = String(req.body?.button_name || "").trim();
    const channelId = String(req.body?.channel_id || "").trim();
    const channelLink = String(req.body?.channel_link || "").trim();

    if (!buttonName || !channelId || !channelLink) {
      return res.status(400).json({ error: "button_name, channel_id and channel_link are required" });
    }

    const isActive = req.body?.is_active !== false;
    const positionOrder = Number(req.body?.position_order || 0);

    const { rows } = await query(
      `
        INSERT INTO force_join_channels (button_name, channel_id, channel_link, is_active, position_order)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `,
      [buttonName, channelId, channelLink, isActive, positionOrder],
    );

    return res.status(201).json(rows[0]);
  }),
);

app.put(
  "/api/force-join-channels/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const allowedFields = ["button_name", "channel_id", "channel_link", "is_active", "position_order"];

    const updates = [];
    const values = [];

    for (const field of allowedFields) {
      if (field in req.body) {
        values.push(req.body[field]);
        updates.push(`${field} = $${values.length}`);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: "No valid update fields provided" });
    }

    values.push(req.params.id);
    const { rows } = await query(
      `UPDATE force_join_channels SET ${updates.join(", ")}, updated_at = now() WHERE id = $${values.length} RETURNING *`,
      values,
    );

    if (rows.length === 0) return res.status(404).json({ error: "Channel not found" });
    return res.json(rows[0]);
  }),
);

app.patch(
  "/api/force-join-channels/:id/toggle",
  requireAuth,
  asyncHandler(async (req, res) => {
    const isActive = Boolean(req.body?.is_active);
    const { rows } = await query(
      `UPDATE force_join_channels SET is_active = $1, updated_at = now() WHERE id = $2 RETURNING *`,
      [isActive, req.params.id],
    );

    if (rows.length === 0) return res.status(404).json({ error: "Channel not found" });
    return res.json(rows[0]);
  }),
);

app.delete(
  "/api/force-join-channels/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { rowCount } = await query("DELETE FROM force_join_channels WHERE id = $1", [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: "Channel not found" });
    return res.status(204).send();
  }),
);

app.post(
  "/api/bot/webhook",
  requireAuth,
  asyncHandler(async (req, res) => {
    const action = req.body?.action === "delete" ? "delete" : "set";
    const settings = await ensureSettingsRow();
    const botToken = settings.bot_token || process.env.BOT_TOKEN;

    if (!botToken) {
      return res.status(400).json({ error: "Bot token missing. Add it in Bot Settings first." });
    }

    const telegramEndpoint = `https://api.telegram.org/bot${botToken}`;

    if (action === "delete") {
      const response = await fetch(`${telegramEndpoint}/deleteWebhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ drop_pending_updates: false }),
      });

      const payload = await response.json();
      if (!response.ok || payload.ok === false) {
        return res.status(500).json({ error: payload.description || "Failed to remove webhook" });
      }

      return res.json({ message: "Webhook removed successfully" });
    }

    const webhookUrl = process.env.TELEGRAM_WEBHOOK_URL;
    if (!webhookUrl) {
      return res.status(400).json({ error: "TELEGRAM_WEBHOOK_URL is not configured on the backend" });
    }

    const response = await fetch(`${telegramEndpoint}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: webhookUrl,
        allowed_updates: ["message", "callback_query"],
      }),
    });

    const payload = await response.json();
    if (!response.ok || payload.ok === false) {
      return res.status(500).json({ error: payload.description || "Failed to set webhook" });
    }

    return res.json({ message: "Webhook set successfully" });
  }),
);

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: error.message || "Internal server error" });
});

app.listen(port, () => {
  console.log(`✅ Self-hosted API running on port ${port}`);
});
