import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Bot, Grid3X3, Settings, LogOut, Gift, Users, Shield } from "lucide-react";
import { Link } from "react-router-dom";

const Dashboard = () => {
  const { signOut } = useAuth();

  const { data: buttons = [] } = useQuery({
    queryKey: ["bot-buttons"],
    queryFn: api.buttons.list,
  });

  const { data: settings } = useQuery({
    queryKey: ["bot-settings"],
    queryFn: api.settings.get,
  });

  const { data: users = [] } = useQuery({
    queryKey: ["bot-users-count"],
    queryFn: api.users.list,
  });

  const { data: codes = [] } = useQuery({
    queryKey: ["redemption-codes-count"],
    queryFn: api.redemption.list,
  });

  const activeButtons = buttons.filter((button) => button.is_active).length;
  const totalButtons = buttons.length;
  const totalUsers = users.length;
  const unclaimedCodes = codes.filter((code) => !code.is_claimed).length;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/50 backdrop-blur-lg sticky top-0 z-50">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Bot className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">{settings?.bot_name || "Bot Admin"}</h1>
              <p className="text-xs text-muted-foreground">Telegram Bot Manager</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={signOut} className="gap-2 text-muted-foreground">
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4 pt-8 space-y-8">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="glass-card p-5">
            <p className="text-2xl font-bold text-foreground">{totalButtons}</p>
            <p className="text-xs text-muted-foreground">Buttons ({activeButtons} active)</p>
          </div>
          <div className="glass-card p-5">
            <p className="text-2xl font-bold text-foreground">{totalUsers}</p>
            <p className="text-xs text-muted-foreground">Bot Users</p>
          </div>
          <div className="glass-card p-5">
            <p className="text-2xl font-bold text-foreground">{unclaimedCodes}</p>
            <p className="text-xs text-muted-foreground">Codes Available</p>
          </div>
          <div className="glass-card p-5">
            <p className="text-2xl font-bold text-foreground truncate">{settings?.welcome_message ? "✅" : "❌"}</p>
            <p className="text-xs text-muted-foreground">Welcome Msg</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Link to="/buttons" className="glass-card p-6 hover:border-primary/30 transition-colors group">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                <Grid3X3 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground">Manage Buttons</h3>
                <p className="text-sm text-muted-foreground">Inline keyboard buttons</p>
              </div>
            </div>
          </Link>
          <Link to="/settings" className="glass-card p-6 hover:border-accent/30 transition-colors group">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10">
                <Settings className="h-6 w-6 text-accent" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground">Bot Settings</h3>
                <p className="text-sm text-muted-foreground">Welcome message & config</p>
              </div>
            </div>
          </Link>
          <Link to="/codes" className="glass-card p-6 hover:border-primary/30 transition-colors group">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                <Gift className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground">Redemption Codes</h3>
                <p className="text-sm text-muted-foreground">Manage ₹100 VIN91 reward codes</p>
              </div>
            </div>
          </Link>
          <Link to="/users" className="glass-card p-6 hover:border-accent/30 transition-colors group">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10">
                <Users className="h-6 w-6 text-accent" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground">Bot Users</h3>
                <p className="text-sm text-muted-foreground">View users & coin balances</p>
              </div>
            </div>
          </Link>
          <Link to="/force-join" className="glass-card p-6 hover:border-primary/30 transition-colors group">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                <Shield className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground">Force Join</h3>
                <p className="text-sm text-muted-foreground">Require channel membership</p>
              </div>
            </div>
          </Link>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
