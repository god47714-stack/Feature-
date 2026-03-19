import dotenv from "dotenv";
import TelegramBot from "node-telegram-bot-api";
import pg from "pg";

dotenv.config();

const BOT_TOKEN = process.env.BOT_TOKEN || "";
const DATABASE_URL = process.env.DATABASE_URL || "";

if (!BOT_TOKEN) {
  console.error("❌ Set BOT_TOKEN in bot/.env before running the bot.");
  process.exit(1);
}

if (!DATABASE_URL) {
  console.error("❌ Set DATABASE_URL in bot/.env");
  process.exit(1);
}

const { Pool } = pg;
const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: process.env.DB_SSL === "false" ? false : { rejectUnauthorized: false },
});

const db = (text, params = []) => pool.query(text, params);

const bot = new TelegramBot(BOT_TOKEN, { polling: true });

let cachedButtons = [];
let cachedSettings = null;

const ensureUser = async (msg) => {
  const telegramId = msg.from?.id || msg.chat.id;
  const firstName = msg.from?.first_name || null;
  const username = msg.from?.username || null;
  const language = msg.from?.language_code || "en";

  try {
    await db(
      `INSERT INTO bot_users (telegram_id, first_name, username, language)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (telegram_id) DO UPDATE
       SET first_name = EXCLUDED.first_name,
           username = EXCLUDED.username,
           language = EXCLUDED.language,
           updated_at = now()`,
      [telegramId, firstName, username, language]
    );
  } catch (err) {
    console.error("❌ ensureUser error:", err.message);
  }
};

const loadConfig = async () => {
  console.log("📡 Reloading bot config from database...");

  try {
    const [buttonsResult, settingsResult] = await Promise.all([
      db(`SELECT * FROM bot_buttons WHERE is_active = true ORDER BY row_order ASC, position_order ASC`),
      db(`SELECT * FROM bot_settings WHERE id = 1 LIMIT 1`),
    ]);

    cachedButtons = buttonsResult.rows || [];
    cachedSettings = settingsResult.rows[0] || {
      bot_name: "My Bot",
      welcome_message: "Welcome! Choose an option below:",
      welcome_media_type: "photo",
      welcome_media_url: null,
    };

    console.log(`✅ Loaded ${cachedButtons.length} active buttons`);
    console.log(`✅ Settings loaded for ${cachedSettings.bot_name || "bot"}`);
  } catch (err) {
    console.error("❌ Config load error:", err.message);
  }
};

// Get buttons by parent_id (null = top-level)
const getButtonsByParent = (parentId = null) => {
  return cachedButtons.filter((b) => (b.parent_id || null) === parentId);
};

// Build inline keyboard from buttons
const buildInlineKeyboard = (buttons) => {
  const rows = new Map();

  for (const button of buttons) {
    if (button.keyboard_type !== "inline") continue;
    const key = button.row_order;
    if (!rows.has(key)) rows.set(key, []);

    if (button.link_url) {
      rows.get(key).push({ text: button.label, url: button.link_url });
    } else {
      rows.get(key).push({ text: button.label, callback_data: button.callback_data || button.id });
    }
  }

  return [...rows.keys()]
    .sort((a, b) => a - b)
    .map((rowKey) => rows.get(rowKey));
};

// Build reply keyboard from buttons
const buildReplyKeyboard = (buttons) => {
  const replyButtons = buttons.filter((b) => b.keyboard_type === "reply");
  if (replyButtons.length === 0) return null;

  const rows = new Map();
  for (const button of replyButtons) {
    const key = button.row_order;
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push({ text: button.label });
  }

  return {
    keyboard: [...rows.keys()]
      .sort((a, b) => a - b)
      .map((rowKey) => rows.get(rowKey)),
    resize_keyboard: true,
    one_time_keyboard: false,
  };
};

const sendMediaMessage = async ({ chatId, text, mediaUrl, mediaType, replyMarkup }) => {
  const options = {
    parse_mode: "HTML",
    reply_markup: replyMarkup,
  };

  if (!mediaUrl) {
    await bot.sendMessage(chatId, text, options);
    return;
  }

  try {
    if (mediaType === "video") {
      await bot.sendVideo(chatId, mediaUrl, { ...options, caption: text });
      return;
    }

    if (mediaType === "animation") {
      await bot.sendAnimation(chatId, mediaUrl, { ...options, caption: text });
      return;
    }

    await bot.sendPhoto(chatId, mediaUrl, { ...options, caption: text });
  } catch (error) {
    console.error("⚠️ Failed to send media, falling back to text:", error.message);
    await bot.sendMessage(chatId, text, options);
  }
};

// Send welcome with both inline and reply keyboards
const sendWelcome = async (chatId) => {
  const topButtons = getButtonsByParent(null);
  const inlineKeyboard = buildInlineKeyboard(topButtons);
  const replyKeyboard = buildReplyKeyboard(topButtons);

  // Send reply keyboard first (if any) with a short message
  if (replyKeyboard) {
    await bot.sendMessage(chatId, "⌨️", {
      reply_markup: replyKeyboard,
    });
  }

  // Then send the welcome message with inline keyboard
  await sendMediaMessage({
    chatId,
    text: cachedSettings?.welcome_message || "Welcome!",
    mediaUrl: cachedSettings?.welcome_media_url || null,
    mediaType: cachedSettings?.welcome_media_type || "photo",
    replyMarkup: inlineKeyboard.length > 0 ? { inline_keyboard: inlineKeyboard } : undefined,
  });
};

bot.onText(/\/start/, async (msg) => {
  const chatId = msg.chat.id;
  await ensureUser(msg);
  await sendWelcome(chatId);
});

bot.onText(/\/reload/, async (msg) => {
  await loadConfig();
  await bot.sendMessage(msg.chat.id, "✅ Bot config reloaded from database");
});

// Handle inline button callbacks
bot.on("callback_query", async (query) => {
  const chatId = query.message?.chat.id;
  const callbackData = query.data;

  if (!chatId || !callbackData) return;

  // Handle "Back to Main"
  if (callbackData === "__back_main__") {
    await bot.answerCallbackQuery(query.id);
    await sendWelcome(chatId);
    return;
  }

  const button = cachedButtons.find((item) => item.callback_data === callbackData || item.id === callbackData);

  await bot.answerCallbackQuery(query.id);

  if (!button) {
    await bot.sendMessage(chatId, "Unknown button action.");
    return;
  }

  // Check if this button has sub-buttons
  const children = getButtonsByParent(button.id);

  if (children.length > 0) {
    // Show sub-menu
    const inlineKeyboard = buildInlineKeyboard(children);
    const replyKeyboard = buildReplyKeyboard(children);

    // Add a "⬅️ Back" button to inline keyboard
    inlineKeyboard.push([{ text: "⬅️ Back to Main", callback_data: "__back_main__" }]);

    if (replyKeyboard) {
      await bot.sendMessage(chatId, "⌨️", { reply_markup: replyKeyboard });
    }

    await sendMediaMessage({
      chatId,
      text: button.message_text || `${button.label}:`,
      mediaUrl: button.media_url,
      mediaType: button.media_type || "photo",
      replyMarkup: inlineKeyboard.length > 0 ? { inline_keyboard: inlineKeyboard } : undefined,
    });
    return;
  }

  // Leaf button — send its message
  await sendMediaMessage({
    chatId,
    text: button.message_text || `You clicked: ${button.label}`,
    mediaUrl: button.media_url,
    mediaType: button.media_type || "photo",
    replyMarkup: undefined,
  });
});

// Handle reply keyboard text messages (match button labels)
bot.on("message", async (msg) => {
  if (!msg.text || msg.text.startsWith("/")) return;
  const chatId = msg.chat.id;

  const button = cachedButtons.find(
    (b) => b.keyboard_type === "reply" && b.label === msg.text && b.is_active
  );

  if (!button) return;

  // Check sub-buttons
  const children = getButtonsByParent(button.id);

  if (children.length > 0) {
    const inlineKeyboard = buildInlineKeyboard(children);
    const replyKeyboard = buildReplyKeyboard(children);

    if (replyKeyboard) {
      await bot.sendMessage(chatId, "⌨️", { reply_markup: replyKeyboard });
    }

    await sendMediaMessage({
      chatId,
      text: button.message_text || `${button.label}:`,
      mediaUrl: button.media_url,
      mediaType: button.media_type || "photo",
      replyMarkup: inlineKeyboard.length > 0 ? { inline_keyboard: inlineKeyboard } : undefined,
    });
    return;
  }

  await sendMediaMessage({
    chatId,
    text: button.message_text || `You clicked: ${button.label}`,
    mediaUrl: button.media_url,
    mediaType: button.media_type || "photo",
    replyMarkup: undefined,
  });
});

bot.on("polling_error", (error) => {
  console.error("❌ Polling error:", error.message);
});

const shutdown = async () => {
  console.log("\n🛑 Shutting down bot...");
  await bot.stopPolling();
  await pool.end();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

(async () => {
  await loadConfig();
  console.log(`🤖 ${cachedSettings?.bot_name || "Bot"} is running with polling`);
})();
