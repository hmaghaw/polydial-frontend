import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, MailCheck, XCircle } from "lucide-react";
import { authApi } from "../api/endpoints";
import { useAuth } from "../auth/AuthProvider";
import { Button, Dialog, Loading } from "../ui/primitives";
import type { OAuthProvider } from "../api/types";
import { FormFields, validateFields, type FieldDef } from "../ui/FormDialog";
import { Logo } from "../layout/Logo";
import { env } from "../lib/env";

function AuthFrame({ title, subtitle, children, aside }: { title: string; subtitle?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(0,520px)]">
      <div className="relative hidden overflow-hidden bg-ink lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Logo portal={env.APP_NAME} />
        <div className="max-w-md">
          <p className="font-display text-4xl font-semibold leading-tight text-white">Every call answered, in the caller's language.</p>
          <p className="mt-4 text-white/60">Your AI receptionist takes orders, books tables and answers questions around the clock. This portal is where you tune what it says.</p>
        </div>
        <div className="flex items-end gap-1.5" aria-hidden>
          {Array.from({ length: 48 }, (_, i) => <span key={i} className="w-1.5 rounded-full bg-white/15" style={{ height: 8 + Math.abs(Math.sin(i * 0.55) * 46) + (i % 7) * 2 }} />)}
        </div>
        {aside}
      </div>
      <div className="flex items-center justify-center bg-paper px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo dark portal={env.APP_NAME} /></div>
          <h1 className="font-display text-2xl font-semibold text-ink">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

function useForm<V extends Record<string, any>>(fields: FieldDef<V>[], initial: V) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string>();
  const [pending, setPending] = useState(false);
  const run = async (fn: (v: V) => Promise<void>) => {
    const e = validateFields(fields, values); setErrors(e);
    if (Object.keys(e).length) return;
    setPending(true); setServerError(undefined);
    try { await fn(values); } catch (err) { setServerError(err instanceof Error ? err.message : "Something went wrong."); } finally { setPending(false); }
  };
  return { values, setValues, errors, serverError, pending, run };
}
const ServerError = ({ msg }: { msg?: string }) => msg ? <p role="alert" className="mb-4 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{msg}</p> : null;

const loginFields: FieldDef<{ email: string; password: string }>[] = [
  { name: "email", label: "Email", type: "email", required: true, placeholder: "you@business.com" },
  { name: "password", label: "Password", type: "password", required: true, placeholder: "Enter your password" },
];
type Signup = { first_name: string; last_name: string; email: string; business_name: string; phone: string; password: string; confirm: string };
const signupFields: FieldDef<Signup>[] = [
  { name: "first_name", label: "First name", required: true, half: true, placeholder: "John" },
  { name: "last_name", label: "Last name", required: true, half: true, placeholder: "Smith" },
  { name: "email", label: "Email", type: "email", required: true, placeholder: "admin@business.com" },
  { name: "business_name", label: "Business name", required: true },
  { name: "phone", label: "Admin phone", type: "tel", required: true, placeholder: "+1 (555) 123-4567" },
  { name: "password", label: "Password", type: "password", required: true, placeholder: "At least 8 characters", validate: (v) => (String(v).length < 8 ? "Use at least 8 characters." : undefined) },
  { name: "confirm", label: "Confirm password", type: "password", required: true, validate: (v, all) => (v !== all.password ? "Passwords don't match." : undefined) },
];

export function LoginPage({ allowSignup = true, home = "/" }: { allowSignup?: boolean; home?: string }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [params] = useSearchParams();
  const { signIn, status } = useAuth();
  const nav = useNavigate();
  const next = params.get("next") || home;
  const login = useForm(loginFields, { email: env.USE_MOCKS ? "admin@polydial.com" : "", password: env.USE_MOCKS ? "demo-password" : "" });
  const signup = useForm(signupFields, { first_name: "", last_name: "", email: "", business_name: "", phone: "", password: "", confirm: "" });
  const [forgot, setForgot] = useState(false);
  const [sentTo, setSentTo] = useState<string>();
  useEffect(() => { if (status === "authed") nav(next, { replace: true }); }, [status, next, nav]);

  if (mode === "up") return (
    <AuthFrame title="Create your account" subtitle="Start with a free trial. You'll pick a phone number after verifying your email.">
      <SocialButtons verb="Sign up" allowSignup next={next} />
      <form noValidate onSubmit={(e) => { e.preventDefault(); signup.run(async (v) => { await authApi.signup(v); setSentTo(v.email); }); }}>
        <ServerError msg={signup.serverError} />
        <FormFields fields={signupFields} values={signup.values} setValues={signup.setValues} errors={signup.errors} />
        <Button className="mt-6 w-full" loading={signup.pending} type="submit">Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-soft">Already have an account? <button className="font-medium text-signal hover:underline" onClick={() => setMode("in")}>Sign in</button></p>
      <VerificationSent email={sentTo} onClose={() => { setSentTo(undefined); setMode("in"); }} />
    </AuthFrame>
  );
  return (
    <AuthFrame title="Sign in" subtitle="Manage your AI receptionist, calls and menu.">
      <SocialButtons verb="Continue" allowSignup={allowSignup} next={next} />
      <form noValidate onSubmit={(e) => { e.preventDefault(); login.run(async (v) => signIn(await authApi.login(v.email, v.password))); }}>
        <ServerError msg={login.serverError} />
        <FormFields fields={loginFields} values={login.values} setValues={login.setValues} errors={login.errors} />
        <div className="mt-2 text-right"><button type="button" className="text-sm text-signal hover:underline" onClick={() => setForgot(true)}>Forgot password?</button></div>
        <Button className="mt-5 w-full" loading={login.pending} type="submit">Sign in</Button>
      </form>
      {env.USE_MOCKS && <p className="mt-4 rounded-md bg-live/10 px-3 py-2 text-xs text-[#8a5a0f]">Demo mode: any email with a password of 8+ characters signs you in.</p>}
      {allowSignup && <p className="mt-6 text-center text-sm text-ink-soft">New to PolyDial? <button className="font-medium text-signal hover:underline" onClick={() => setMode("up")}>Create an account</button></p>}
      <ForgotPasswordDialog open={forgot} onClose={() => setForgot(false)} />
    </AuthFrame>
  );
}

const OAUTH_KEY = "pd_oauth";
const ProviderIcon = ({ id }: { id: string }) => {
  if (id === "google") return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.3 5.7c4.3-3.9 7-9.8 7-17.1z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s.9 7.4 2.7 10.7l7.8-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.8 2.3-8.6 2.3-6.2 0-11.5-4.2-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>);
  if (id === "linkedin") return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path fill="#0A66C2" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
    </svg>);
  if (id === "microsoft") return (
    <svg viewBox="0 0 23 23" className="h-4 w-4" aria-hidden>
      <path fill="#F35325" d="M1 1h10v10H1z" /><path fill="#81BC06" d="M12 1h10v10H12z" />
      <path fill="#05A6F0" d="M1 12h10v10H1z" /><path fill="#FFBA08" d="M12 12h10v10H12z" />
    </svg>);
  return null;
};

/** "Continue with Google / LinkedIn" buttons. Shows only the providers the API has keys for. */
function SocialButtons({ verb, allowSignup, next }: { verb: string; allowSignup: boolean; next: string }) {
  const [providers, setProviders] = useState<OAuthProvider[]>([]);
  const [busy, setBusy] = useState<string>();
  const [err, setErr] = useState<string>();
  useEffect(() => { authApi.oauthProviders().then((r) => setProviders(r.providers)).catch(() => setProviders([])); }, []);
  if (!providers.length) return null;
  const go = async (id: string) => {
    setBusy(id); setErr(undefined);
    try {
      const redirect = `${window.location.origin}/auth/${id}/callback`;
      const { authorization_url, state } = await authApi.oauthStart(id, redirect, allowSignup);
      sessionStorage.setItem(OAUTH_KEY, JSON.stringify({ state, next }));
      window.location.assign(authorization_url);
    } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't start sign-in."); setBusy(undefined); }
  };
  return (
    <div className="mb-6">
      <ServerError msg={err} />
      <div className="space-y-2">
        {providers.map((p) => (
          <Button key={p.id} type="button" variant="secondary" className="w-full" loading={busy === p.id} disabled={!!busy}
            icon={<ProviderIcon id={p.id} />} onClick={() => go(p.id)}>{verb} with {p.label}</Button>
        ))}
      </div>
      <div className="mt-6 flex items-center gap-3 text-xs uppercase tracking-wide text-ink-mute">
        <span className="h-px flex-1 bg-line" />or use email<span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}

function VerificationSent({ email, onClose }: { email?: string; onClose: () => void }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  return (
    <Dialog open={!!email} onClose={onClose} title="Check your inbox" size="sm"
      footer={<><Button variant="secondary" loading={state === "sending"} onClick={async () => { setState("sending"); await authApi.resendVerification(email!); setState("sent"); }}>{state === "sent" ? "Sent again" : "Resend email"}</Button><Button onClick={onClose}>Go to sign in</Button></>}>
      <div className="flex gap-3 text-sm text-ink-soft"><MailCheck className="h-6 w-6 shrink-0 text-signal" />We sent a verification link to <b className="text-ink">{email}</b>. Open it to activate your account.</div>
    </Dialog>
  );
}

function ForgotPasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const fields: FieldDef<{ email: string }>[] = [{ name: "email", label: "Email address", type: "email", required: true, placeholder: "Enter your email" }];
  const f = useForm(fields, { email: "" });
  const [done, setDone] = useState<string>();
  useEffect(() => { if (open) setDone(undefined); }, [open]);
  return (
    <Dialog open={open} onClose={onClose} title="Reset password" size="sm"
      footer={done ? <Button onClick={onClose}>Done</Button> : <><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={f.pending} onClick={() => f.run(async (v) => setDone((await authApi.forgotPassword(v.email)).message))}>Send reset link</Button></>}>
      {done ? <p className="text-sm text-ink-soft">{done}</p> : <><ServerError msg={f.serverError} /><FormFields fields={fields} values={f.values} setValues={f.setValues} errors={f.errors} /></>}
    </Dialog>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  type V = { password: string; confirm: string };
  const fields: FieldDef<V>[] = [
    { name: "password", label: "New password", type: "password", required: true, validate: (v) => (String(v).length < 8 ? "Use at least 8 characters." : undefined) },
    { name: "confirm", label: "Confirm password", type: "password", required: true, validate: (v, a) => (v !== a.password ? "Passwords don't match." : undefined) },
  ];
  const f = useForm(fields, { password: "", confirm: "" });
  const [done, setDone] = useState(false);
  return (
    <AuthFrame title={done ? "Password updated" : "Choose a new password"}>
      {!token ? <p className="text-sm text-ink-soft">This reset link is missing its token. Request a new one from the sign-in page.</p>
        : done ? <p className="text-sm text-ink-soft">You can sign in with your new password now.</p>
        : <form noValidate onSubmit={(e) => { e.preventDefault(); f.run(async (v) => { await authApi.resetPassword(token, v.password); setDone(true); }); }}>
            <ServerError msg={f.serverError} />
            <FormFields fields={fields} values={f.values} setValues={f.setValues} errors={f.errors} />
            <Button className="mt-6 w-full" loading={f.pending} type="submit">Reset password</Button>
          </form>}
      <Link to="/login" className="mt-6 block text-center text-sm text-signal hover:underline">Back to sign in</Link>
    </AuthFrame>
  );
}

function StatusPage({ run, okTitle, okBody, failTitle }: { run: () => Promise<unknown>; okTitle: string; okBody: string; failTitle: string }) {
  const [state, setState] = useState<"busy" | "ok" | "fail">("busy");
  const [msg, setMsg] = useState("");
  useEffect(() => { run().then(() => setState("ok")).catch((e) => { setMsg(e.message); setState("fail"); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <AuthFrame title={state === "busy" ? "One moment…" : state === "ok" ? okTitle : failTitle}>
      {state === "busy" ? <Loading /> : (
        <div className="flex gap-3 text-sm text-ink-soft">
          {state === "ok" ? <CheckCircle2 className="h-6 w-6 shrink-0 text-signal" /> : <XCircle className="h-6 w-6 shrink-0 text-danger" />}
          <p>{state === "ok" ? okBody : msg}</p>
        </div>
      )}
      {state !== "busy" && <Link to="/login" className="mt-8 inline-block"><Button variant={state === "ok" ? "primary" : "secondary"}>Go to sign in</Button></Link>}
    </AuthFrame>
  );
}

export function VerifyEmailPage() {
  const [p] = useSearchParams();
  return <StatusPage run={() => authApi.verifyEmail(p.get("token") ?? "")} okTitle="Email verified" okBody="Your account is active. Sign in to continue setup." failTitle="We couldn't verify your email" />;
}

export function AuthCallbackPage({ home = "/" }: { home?: string }) {
  const { provider = "" } = useParams();
  const [p] = useSearchParams();
  const { signIn } = useAuth();
  const nav = useNavigate();
  const once = useRef<Promise<void>>();
  const label = provider ? provider[0].toUpperCase() + provider.slice(1) : "that account";
  const run = () => (once.current ??= (async () => {
    // The provider sends the user back here with ?code&state (or ?error if they said no).
    let saved: { state?: string; next?: string } = {};
    try { saved = JSON.parse(sessionStorage.getItem(OAUTH_KEY) ?? "{}"); } catch { /* ignore */ }
    if (p.get("error")) throw new Error("Sign-in was cancelled.");
    const state = p.get("state") ?? "";
    if (!state || state !== saved.state) throw new Error("This sign-in attempt expired or didn't start here. Please try again.");
    sessionStorage.removeItem(OAUTH_KEY);
    signIn(await authApi.oauthCallback(provider, p.get("code") ?? "", state));
    nav(saved.next || home, { replace: true });
  })());
  return <StatusPage run={run} okTitle="Signed in" okBody="Redirecting…" failTitle={`Couldn't sign in with ${label}`} />;
}

export function CloverLoginPage({ home = "/" }: { home?: string }) {
  const [p] = useSearchParams();
  const { signIn } = useAuth();
  const nav = useNavigate();
  return <StatusPage run={async () => { signIn(await authApi.cloverLogin(p.get("token") ?? p.get("code") ?? "")); nav(home, { replace: true }); }}
    okTitle="Connected to Clover" okBody="Redirecting to your menu…" failTitle="Clover sign-in failed" />;
}

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="font-display text-6xl font-semibold text-ink/15">404</p>
      <p className="mt-2 font-display text-xl font-semibold text-ink">This page doesn't exist</p>
      <p className="mt-1 text-sm text-ink-soft">Check the address, or head back to the start.</p>
      <Link to="/" className="mt-6"><Button>Go to start</Button></Link>
    </div>
  );
}
