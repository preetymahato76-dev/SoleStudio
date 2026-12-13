import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Eye, EyeOff, Mail, ArrowLeft } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import API, { apiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

function AuthShell({ title, sub, children, testid }) {
  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-16 sm:px-6">
      <div className="rounded-lg border bg-card p-8 shadow-sm" data-testid={testid}>
        <h1 className="font-display text-3xl font-bold" data-testid={`${testid}-title`}>{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{sub}</p>
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}

export function PasswordInput({ value, onChange, testid, placeholder = "Password" }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input type={show ? "text" : "password"} value={value} onChange={onChange} placeholder={placeholder} className="pr-10" data-testid={testid} required />
      <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} data-testid={`${testid}-toggle`}>
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || new URLSearchParams(location.search).get("from") || "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotMsg, setForgotMsg] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password, remember);
      toast.success("Welcome back to SoleStudio");
      navigate(from, { replace: true });
    } catch (err) {
      setError(apiError(err, "Invalid email or password"));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async (e) => {
    e.preventDefault();
    setForgotMsg("");
    try {
      const { data } = await API.post("/auth/forgot-password", { email: forgotEmail });
      setForgotMsg(data.message);
    } catch (err) {
      setForgotMsg(apiError(err));
    }
  };

  return (
    <AuthShell title="Welcome back" sub="Log in to sync your cart, wishlist and try-on history." testid="login-card">
      <form onSubmit={submit} className="space-y-4" data-testid="login-form">
        <div>
          <Label>Email</Label>
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" data-testid="login-email" className="mt-1.5" />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label>Password</Label>
            <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
              <DialogTrigger asChild>
                <button type="button" className="text-xs text-electric hover:underline" data-testid="forgot-password-link">Forgot password?</button>
              </DialogTrigger>
              <DialogContent data-testid="forgot-password-dialog">
                <DialogHeader><DialogTitle>Reset your password</DialogTitle></DialogHeader>
                <form onSubmit={forgot} className="space-y-4">
                  <Input type="email" required placeholder="Account email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} data-testid="forgot-email" />
                  <Button type="submit" className="w-full bg-electric hover:bg-blue-700" data-testid="forgot-submit">Send reset link</Button>
                  {forgotMsg && <p className="text-xs text-muted-foreground" data-testid="forgot-message">{forgotMsg}</p>}
                </form>
              </DialogContent>
            </Dialog>
          </div>
          <div className="mt-1.5"><PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} testid="login-password" /></div>
        </div>
        <label className="flex items-center gap-2 text-sm" data-testid="remember-me-label">
          <Checkbox checked={remember} onCheckedChange={(v) => setRemember(Boolean(v))} data-testid="remember-me" />
          Remember me for 30 days
        </label>
        {error && <p className="rounded-sm bg-destructive/10 px-3 py-2 text-sm text-destructive" data-testid="login-error">{error}</p>}
        <Button type="submit" disabled={busy} className="w-full rounded-full bg-ink py-5" data-testid="login-submit">{busy ? "Logging in…" : "Log in"}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to SoleStudio? <Link to="/signup" className="text-electric hover:underline" data-testid="login-to-signup">Create an account</Link>
      </p>
      {from !== "/" && (
        <p className="mt-4 flex items-center justify-center gap-1 text-xs text-muted-foreground">
          <ArrowLeft size={12} /> You'll be returned to your page after logging in
        </p>
      )}
    </AuthShell>
  );
}
