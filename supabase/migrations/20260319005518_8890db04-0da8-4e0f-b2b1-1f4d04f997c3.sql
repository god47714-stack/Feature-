
ALTER TABLE public.bot_buttons 
  ADD COLUMN IF NOT EXISTS keyboard_type text NOT NULL DEFAULT 'inline',
  ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES public.bot_buttons(id) ON DELETE SET NULL DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_bot_buttons_parent_id ON public.bot_buttons(parent_id);
