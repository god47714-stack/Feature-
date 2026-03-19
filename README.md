# WinBhai – Telegram Bot Admin Panel

Admin panel for managing a Telegram bot. Database powered by **Lovable Cloud**.

## Architecture

| Component | Tech | Hosting |
|-----------|------|---------|
| **Admin Panel** | React + Vite + Tailwind | VPS (static files via Nginx) |
| **Database** | Lovable Cloud (Supabase) | Managed — no self-hosting |
| **Telegram Bot** | Node.js + node-telegram-bot-api | VPS (PM2) |

> **No backend server needed!** Frontend talks directly to Lovable Cloud. Bot also connects to Lovable Cloud.

---

## Features

- ✅ **Inline Keyboard** buttons (appear below bot messages)
- ✅ **Reply Keyboard** buttons (replace user's keyboard)
- ✅ **Sub-menus** — any button can have child buttons (nested menus)
- ✅ **Media support** — photo, video, GIF per button
- ✅ **Link buttons** — open URLs in browser
- ✅ **Force Join** — require channel membership
- ✅ **Redemption Codes** — manage reward codes
- ✅ **Bot Users** — view all users and coin balances

---

## Setup Steps

### Step 1: Create Admin User

1. Open your Lovable project → Cloud → Backend → Authentication → Users
2. Click **Add User** → enter email + password → check **Auto Confirm** → Create

### Step 2: Deploy Admin Panel to VPS

```bash
# Clone and build
git clone https://github.com/YOUR_USER/YOUR_REPO.git
cd YOUR_REPO
npm install
npm run build
```

Nginx config (`/etc/nginx/sites-available/admin.win91bot.online`):
```nginx
server {
    listen 80;
    server_name admin.win91bot.online;
    root /var/www/winbhai/dist;
    index index.html;
    location / { try_files $uri $uri/ /index.html; }
}
```

```bash
# Copy built files
sudo cp -r dist/* /var/www/winbhai/dist/

# Enable site & SSL
sudo ln -s /etc/nginx/sites-available/admin.win91bot.online /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d admin.win91bot.online
```

### Step 3: Run Bot on VPS

```bash
cd bot
npm install
cp .env.example .env
nano .env   # fill BOT_TOKEN and SUPABASE_SERVICE_ROLE_KEY
```

Test first:
```bash
node bot.js
```

Then run with PM2:
```bash
pm2 start bot.js --name winbhai-bot
pm2 save && pm2 startup
```

### Bot `.env` values

| Variable | Where to get it |
|----------|----------------|
| `BOT_TOKEN` | From @BotFather on Telegram |
| `SUPABASE_URL` | Already filled in `.env.example` |
| `SUPABASE_SERVICE_ROLE_KEY` | Lovable → Cloud → Backend → API settings |

---

## What Changed (Latest)

### Admin Panel
- ✅ Button Manager now has **Keyboard Type** selector (Inline / Reply)
- ✅ Button Manager now has **Parent Menu** selector for sub-menus
- ✅ Sub-menu buttons shown indented with visual hierarchy
- ✅ Uses Lovable Cloud directly — no Express backend needed

### Bot (`bot/bot.js`)
- ✅ Supports both **inline keyboards** and **reply keyboards**
- ✅ Supports **sub-menus** — buttons with children show a nested menu
- ✅ **"⬅️ Back to Main"** button in sub-menus
- ✅ Reply keyboard buttons match by label text
- ✅ Uses `@supabase/supabase-js` instead of `pg`

### Removed
- ❌ `backend/` Express server — not needed
- ❌ PostgreSQL self-hosting — Lovable Cloud handles it
- ❌ `pg` npm package from bot

---

## Files to Deploy

### On VPS for Admin Panel:
Only the `dist/` folder after `npm run build`. No backend needed.

### On VPS for Bot:
```
bot/
├── bot.js          ← main bot file
├── package.json    ← dependencies
├── .env            ← secrets (create from .env.example)
```

---

## Update After Changes

```bash
cd /var/www/winbhai && git pull
npm install && npm run build
sudo cp -r dist/* /var/www/winbhai/dist/

cd bot && npm install && pm2 restart winbhai-bot
```

---

## Button Manager Guide

### Keyboard Types
- **Inline Keyboard**: Buttons appear below the bot's message. Can have links, callbacks, sub-menus.
- **Reply Keyboard**: Buttons replace the user's phone keyboard. User taps to send text.

### Sub-menus
1. Create a parent button (e.g. "📚 Tutorials")
2. Create child buttons and set **Parent Menu** to "📚 Tutorials"
3. When user clicks parent → child buttons are shown
4. A "⬅️ Back to Main" button is auto-added

### Row & Position
- **Row**: Which horizontal row (0, 1, 2...)
- **Position in Row**: Order within that row (0 = leftmost)
- Telegram allows max 8 buttons per row (inline) or 12 per row (reply)
