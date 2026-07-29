import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const u = await login(email, password);
      toast.success(`Welcome back, ${u.name.split(" ")[0]}`);
      navigate(u.role === "admin" ? "/admin" : "/");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Login failed");
    } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Welcome back." subtitle="Sign in to your autopilot account.">
      <form onSubmit={submit} className="space-y-5" data-testid="login-form">
        <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-none h-11" data-testid="login-email" /></Field>
        <Field label="Password"><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-none h-11" data-testid="login-password" /></Field>
        <Button type="submit" disabled={busy} className="w-full rounded-none h-12 bg-brand-charcoal hover:bg-brand-terracotta uppercase tracking-[0.18em] text-[12px] transition-colors duration-300" data-testid="login-submit">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-brand-charcoal/70">
        New here? <Link to="/register" className="link-underline text-brand-terracotta" data-testid="login-register-link">Create an account</Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await register(email, name, password);
      toast.success("Account created");
      navigate("/");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Registration failed");
    } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Create your account." subtitle="Then let autopilot handle the rest.">
      <form onSubmit={submit} className="space-y-5" data-testid="register-form">
        <Field label="Full name"><Input required value={name} onChange={(e) => setName(e.target.value)} className="rounded-none h-11" data-testid="register-name" /></Field>
        <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-none h-11" data-testid="register-email" /></Field>
        <Field label="Password"><Input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-none h-11" data-testid="register-password" /></Field>
        <Button type="submit" disabled={busy} className="w-full rounded-none h-12 bg-brand-charcoal hover:bg-brand-terracotta uppercase tracking-[0.18em] text-[12px] transition-colors duration-300" data-testid="register-submit">
          {busy ? "Creating…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-brand-charcoal/70">
        Already registered? <Link to="/login" className="link-underline text-brand-terracotta" data-testid="register-login-link">Sign in</Link>
      </p>
    </AuthShell>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <Label className="eyebrow text-[10px]">{label}</Label>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="min-h-[calc(100vh-5rem)] grid grid-cols-1 lg:grid-cols-2">
      <div className="hidden lg:block relative overflow-hidden">
        <img src="https://images.pexels.com/photos/13201411/pexels-photo-13201411.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940" alt="Cabo villa" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-black/30" />
      </div>
      <div className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md">
          <div className="eyebrow text-brand-terracotta">BnB Arbooking</div>
          <h1 className="font-display text-4xl md:text-5xl mt-3">{title}</h1>
          <p className="mt-3 text-brand-charcoal/70">{subtitle}</p>
          <div className="mt-10">{children}</div>
        </div>
      </div>
    </div>
  );
}
