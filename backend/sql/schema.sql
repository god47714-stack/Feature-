CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bot_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  bot_name TEXT DEFAULT 'My Bot',
  bot_token TEXT,
  official_site_url TEXT DEFAULT 'https://win91.com',
  tutorial_links JSONB DEFAULT '{"colour_prediction":"","aviator":"","chicken_road":"","mines":"","k3":"","5d":"","slot_games":"","casino_games":"","card_games":"","crash_game":""}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  welcome_message TEXT NOT NULL DEFAULT 'Welcome! Choose an option below:',
  welcome_media_type TEXT DEFAULT 'photo',
  welcome_media_url TEXT
);

INSERT INTO bot_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS bot_buttons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  row_order INTEGER NOT NULL DEFAULT 0,
  position_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  label TEXT NOT NULL,
  callback_data TEXT NOT NULL DEFAULT '',
  message_text TEXT,
  media_url TEXT,
  media_type TEXT DEFAULT 'photo',
  link_url TEXT
);

CREATE TABLE IF NOT EXISTS bot_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id BIGINT UNIQUE NOT NULL,
  coins INTEGER NOT NULL DEFAULT 0,
  last_played_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  plays_remaining INTEGER NOT NULL DEFAULT 3,
  referral_count INTEGER NOT NULL DEFAULT 0,
  referred_by BIGINT,
  username TEXT,
  first_name TEXT,
  language TEXT DEFAULT 'en',
  wheel_plays INTEGER NOT NULL DEFAULT 1,
  box_plays INTEGER NOT NULL DEFAULT 1,
  guess_plays INTEGER NOT NULL DEFAULT 1,
  total_coins_earned INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS game_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id BIGINT NOT NULL,
  coins_won INTEGER NOT NULL DEFAULT 0,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  game_type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS redemption_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  coin_cost INTEGER NOT NULL DEFAULT 1000,
  is_claimed BOOLEAN NOT NULL DEFAULT false,
  claimed_by_telegram_id BIGINT,
  claimed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS force_join_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  is_active BOOLEAN NOT NULL DEFAULT true,
  position_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  channel_id TEXT NOT NULL,
  channel_link TEXT NOT NULL,
  button_name TEXT NOT NULL
);

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_admins_updated_at ON admins;
CREATE TRIGGER trigger_update_admins_updated_at
BEFORE UPDATE ON admins
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_update_bot_settings_updated_at ON bot_settings;
CREATE TRIGGER trigger_update_bot_settings_updated_at
BEFORE UPDATE ON bot_settings
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_update_bot_buttons_updated_at ON bot_buttons;
CREATE TRIGGER trigger_update_bot_buttons_updated_at
BEFORE UPDATE ON bot_buttons
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_update_bot_users_updated_at ON bot_users;
CREATE TRIGGER trigger_update_bot_users_updated_at
BEFORE UPDATE ON bot_users
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_update_force_join_channels_updated_at ON force_join_channels;
CREATE TRIGGER trigger_update_force_join_channels_updated_at
BEFORE UPDATE ON force_join_channels
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
