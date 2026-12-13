import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { apiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/pages/LoginPage";

export default function SignupPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || new URLSearchParams(location.search).get("from") || "/";
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) {
      setError("Passwords do not match");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setBusy(true);
    try {
      await register(form.name, form.email, form.password, form.confirm);
      toast.success("Account created — welcome to SoleStudio");
      navigate(from, { replace: true });
    } catch (err) {
      setError(apiError(err, "Could not create the account"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShellWrapper from={from}>
      <form onSubmit={submit} className="space-y-4" data-testid="signup-form">
        <div>
          <Label>Full name</Label>
          <Input required minLength={2} value={form.name} onChange={set("name")} placeholder="Your name" data-testid="signup-name" className="mt-1.5" />
        </div>
        <div>
          <Label>Email</Label>
          <Input type="email" required value={form.email} onChange={set("email")} placeholder="you@email.com" data-testid="signup-email" className="mt-1.5" />
        </div>
        <div>
          <Label>Password</Label>
          <p className="text-xs text-muted-foreground">At least 8 characters</p>
          <div className="mt-1.5"><PasswordInput value={form.password} onChange={set("password")} testid="signup-password" /></div>
        </div>
        <div>
          <Label>Confirm password</Label>
          <div className="mt-1.5"><PasswordInput value={form.confirm} onChange={set("confirm")} testid="signup-confirm" placeholder="Repeat password" /></div>
        </div>
        {error && <p className="rounded-sm bg-destructive/10 px-3 py-2 text-sm text-destructive" data-testid="signup-error">{error}</p>}
        <Button type="submit" disabled={busy} className="w-full rounded-full bg-ink py-5" data-testid="signup-submit">{busy ? "Creating account…" : "Create account"}</Button>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account? <Link to="/login" className="text-electric hover:underline" data-testid="signup-to-login">Log in</Link>
        </p>
      </form>
    </AuthShellWrapper>
  );
}

function AuthShellWrapper({ children }) {
  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-16 sm:px-6">
      <div className="rounded-lg border bg-card p-8 shadow-sm" data-testid="signup-card">
        <h1 className="font-display text-3xl font-bold" data-testid="signup-card-title">Join SoleStudio</h1>
        <p className="mt-2 text-sm text-muted-foreground">Virtual try-on, wishlists and order tracking — all in one account.</p>
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}
