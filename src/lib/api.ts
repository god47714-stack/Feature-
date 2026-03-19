import { supabase } from "@/integrations/supabase/client";

export interface AuthUser {
  id: string;
  email: string;
  role: string;
}

export interface BotSettings {
  id: number;
  bot_name: string | null;
  bot_token: string | null;
  official_site_url: string | null;
  tutorial_links: Record<string, string> | null;
  welcome_message: string;
  welcome_media_type: string | null;
  welcome_media_url: string | null;
  updated_at: string;
}

export interface BotButton {
  id: string;
  label: string;
  callback_data: string;
  message_text: string | null;
  media_url: string | null;
  media_type: string | null;
  link_url: string | null;
  row_order: number;
  position_order: number;
  is_active: boolean;
  keyboard_type: string;
  parent_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface BotUser {
  id: string;
  telegram_id: number;
  coins: number;
  wheel_plays: number;
  box_plays: number;
  guess_plays: number;
  total_coins_earned: number;
  plays_remaining: number;
  referral_count: number;
  referred_by: number | null;
  username: string | null;
  first_name: string | null;
  language: string | null;
  last_played_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface RedemptionCode {
  id: string;
  code: string;
  coin_cost: number;
  is_claimed: boolean;
  claimed_by_telegram_id: number | null;
  claimed_at: string | null;
  created_at: string;
}

export interface ForceJoinChannel {
  id: string;
  button_name: string;
  channel_id: string;
  channel_link: string;
  is_active: boolean;
  position_order: number;
  created_at: string;
  updated_at: string;
}

export interface GameHistoryEntry {
  id: string;
  telegram_id: number;
  game_type: string;
  coins_won: number;
  created_at: string;
}

const throwOnError = <T>(result: { data: T | null; error: any }): T => {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
};

export const api = {
  settings: {
    get: async (): Promise<BotSettings> => {
      const result = await supabase
        .from("bot_settings")
        .select("*")
        .eq("id", 1)
        .single();
      return throwOnError(result) as BotSettings;
    },
    update: async (payload: Partial<BotSettings>): Promise<BotSettings> => {
      const result = await supabase
        .from("bot_settings")
        .update(payload)
        .eq("id", 1)
        .select()
        .single();
      return throwOnError(result) as BotSettings;
    },
  },

  buttons: {
    list: async (): Promise<BotButton[]> => {
      const result = await supabase
        .from("bot_buttons")
        .select("*")
        .order("row_order", { ascending: true })
        .order("position_order", { ascending: true });
      return throwOnError(result) as BotButton[];
    },
    create: async (payload: Omit<BotButton, "id" | "created_at" | "updated_at">): Promise<BotButton> => {
      const result = await supabase
        .from("bot_buttons")
        .insert(payload)
        .select()
        .single();
      return throwOnError(result) as BotButton;
    },
    update: async (id: string, payload: Partial<BotButton>): Promise<BotButton> => {
      const result = await supabase
        .from("bot_buttons")
        .update(payload)
        .eq("id", id)
        .select()
        .single();
      return throwOnError(result) as BotButton;
    },
    remove: async (id: string): Promise<void> => {
      throwOnError(await supabase.from("bot_buttons").delete().eq("id", id));
    },
  },

  users: {
    list: async (): Promise<BotUser[]> => {
      const result = await supabase
        .from("bot_users")
        .select("*")
        .order("created_at", { ascending: false });
      return throwOnError(result) as BotUser[];
    },
  },

  games: {
    listHistory: async (): Promise<GameHistoryEntry[]> => {
      const result = await supabase
        .from("game_history")
        .select("*")
        .order("created_at", { ascending: false });
      return throwOnError(result) as GameHistoryEntry[];
    },
  },

  redemption: {
    list: async (): Promise<RedemptionCode[]> => {
      const result = await supabase
        .from("redemption_codes")
        .select("*")
        .order("created_at", { ascending: false });
      return throwOnError(result) as RedemptionCode[];
    },
    bulkCreate: async (codes: string[], coinCost: number): Promise<{ message: string }> => {
      const rows = codes.map((code) => ({ code, coin_cost: coinCost }));
      throwOnError(await supabase.from("redemption_codes").insert(rows));
      return { message: `${codes.length} codes added` };
    },
    remove: async (id: string): Promise<void> => {
      throwOnError(await supabase.from("redemption_codes").delete().eq("id", id));
    },
  },

  forceJoin: {
    list: async (): Promise<ForceJoinChannel[]> => {
      const result = await supabase
        .from("force_join_channels")
        .select("*")
        .order("position_order", { ascending: true });
      return throwOnError(result) as ForceJoinChannel[];
    },
    create: async (payload: Omit<ForceJoinChannel, "id" | "created_at" | "updated_at">): Promise<ForceJoinChannel> => {
      const result = await supabase
        .from("force_join_channels")
        .insert(payload)
        .select()
        .single();
      return throwOnError(result) as ForceJoinChannel;
    },
    update: async (id: string, payload: Partial<ForceJoinChannel>): Promise<ForceJoinChannel> => {
      const result = await supabase
        .from("force_join_channels")
        .update(payload)
        .eq("id", id)
        .select()
        .single();
      return throwOnError(result) as ForceJoinChannel;
    },
    toggle: async (id: string, is_active: boolean): Promise<ForceJoinChannel> => {
      const result = await supabase
        .from("force_join_channels")
        .update({ is_active })
        .eq("id", id)
        .select()
        .single();
      return throwOnError(result) as ForceJoinChannel;
    },
    remove: async (id: string): Promise<void> => {
      throwOnError(await supabase.from("force_join_channels").delete().eq("id", id));
    },
  },
};
