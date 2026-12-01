import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearch } from "wouter";
import { useAdminSession } from "../queries/admin";
import { supabase, useSession } from "../lib/supabase";

export function GoogleSignIn({ admin = false }: { admin?: boolean }) {
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <>
      <button
        className="bp-primary"
        disabled={!supabase || pending}
        onClick={async () => {
          if (!supabase) return;
          setPending(true);
          setNotice("");
          try {
            const { error } = await supabase.auth.signInWithOAuth({
              provider: "google",
              options: { redirectTo: `${window.location.origin}${admin ? "/admin" : "/sign-in"}` },
            });
            if (error)
              setNotice(
                "Google sign-in is unavailable. Check the Supabase provider and allowed redirect URLs.",
              );
          } catch {
            setNotice("Could not connect to Google sign-in.");
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? "Connecting…" : "Continue with Google"}
      </button>
      {notice && <output className="bp-notice">{notice}</output>}
    </>
  );
}

type EmailMode = "sign-in" | "sign-up" | "reset" | "new-password";

const emailLabels: Record<EmailMode, string> = {
  "sign-in": "Sign in with email",
  "sign-up": "Create an account",
  reset: "Send reset link",
  "new-password": "Save new password",
};

function EmailForm({ mode, onRecoveryDone }: { mode: EmailMode; onRecoveryDone?: () => void }) {
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const newPassword = mode === "sign-up" || mode === "new-password";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || pending || submitted) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const redirectTo = `${window.location.origin}/sign-in`;
    setPending(true);
    setNotice("");
    try {
      if (mode === "sign-in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setNotice(
            error.code === "email_not_confirmed"
              ? "Confirm your email using the link in your inbox, then sign in."
              : "Could not sign in. Check your email and password and try again.",
          );
        }
      } else if (mode === "sign-up") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) throw error;
        if (!data.session) {
          element.reset();
          setSubmitted(true);
          setNotice("Check your inbox for a confirmation link. Open it in this browser.");
        }
      } else if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
        setSubmitted(true);
        setNotice("If an account exists for this email, open the reset link in this browser.");
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        onRecoveryDone?.();
      }
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      setNotice(
        code === "weak_password" || code === "same_password"
          ? "Choose a stronger password you haven't used for this account."
          : "Could not complete this request. Please try again in a moment.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} aria-label={emailLabels[mode]} className="bp-email-form">
      {mode !== "new-password" && (
        <label>
          Email address
          <input
            aria-label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            maxLength={254}
            required
          />
        </label>
      )}
      {mode !== "reset" && (
        <label>
          {mode === "new-password" ? "New password" : "Password"}
          <input
            aria-label={mode === "new-password" ? "New password" : "Password"}
            name="password"
            type="password"
            autoComplete={newPassword ? "new-password" : "current-password"}
            minLength={newPassword ? 8 : undefined}
            required
          />
          {newPassword && <small>Use at least 8 characters.</small>}
        </label>
      )}
      <button className="bp-primary" disabled={!supabase || pending || submitted}>
        {pending ? "Please wait…" : emailLabels[mode]}
      </button>
      {notice && <output className="bp-notice">{notice}</output>}
    </form>
  );
}

function checkoutReturn(search: string) {
  const target = new URLSearchParams(search).get("from");
  if (target === "" || (target && /^\?(?:item=[1-9]\d{0,9}|order=[a-f0-9-]{36})$/i.test(target)))
    return `/checkout${target}`;
  return null;
}

export function CustomerAuth() {
  const search = useSearch();
  const requested = checkoutReturn(search);
  const [checkoutLink, setCheckoutLink] = useState(requested);
  useEffect(() => {
    try {
      if (requested)
        window.sessionStorage.setItem("re-checkout-return", requested.slice("/checkout".length));
      else {
        const saved = window.sessionStorage.getItem("re-checkout-return");
        if (saved !== null) setCheckoutLink(checkoutReturn(`from=${encodeURIComponent(saved)}`));
      }
    } catch {
      /* Sign-in still works with storage disabled. */
    }
  }, [requested]);
  const session = useSession();
  const [mode, setMode] = useState<Exclude<EmailMode, "new-password">>("sign-in");
  const [recoveryUser, setRecoveryUser] = useState<string | null>(null);
  const [passwordChanged, setPasswordChanged] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, current) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryUser(current?.user.id ?? null);
      if (event === "SIGNED_OUT") {
        setRecoveryUser(null);
        setPasswordChanged(false);
        setMode("sign-in");
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabase) return <p>Account sign-in is unavailable right now.</p>;
  if (session === undefined) return <p>Checking your session…</p>;
  if (session && session.user.id === recoveryUser)
    return (
      <EmailForm
        mode="new-password"
        onRecoveryDone={() => {
          setRecoveryUser(null);
          setPasswordChanged(true);
        }}
      />
    );
  if (session)
    return (
      <>
        <p>{passwordChanged ? "Password updated. You’re signed in." : "You’re signed in."}</p>
        <p>
          <Link
            href={checkoutLink ?? "/checkout"}
            onClick={() => {
              try {
                window.sessionStorage.removeItem("re-checkout-return");
              } catch {
                /* optional storage */
              }
            }}
          >
            {checkoutLink && checkoutLink !== "/checkout"
              ? "Return to checkout"
              : "View your orders"}
          </Link>
        </p>
        <button className="bp-primary" onClick={() => void supabase?.auth.signOut()}>
          Sign out
        </button>
      </>
    );
  return (
    <section className="bp-auth-options" aria-label="Customer account">
      <GoogleSignIn />
      <div className="bp-auth-divider">Or use your email</div>
      <EmailForm key={mode} mode={mode} />
      <div className="bp-auth-actions">
        {mode === "sign-in" ? (
          <>
            <button type="button" onClick={() => setMode("sign-up")}>
              New here? Create an account
            </button>
            <button type="button" onClick={() => setMode("reset")}>
              Forgot password?
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setMode("sign-in")}>
            Back to sign in
          </button>
        )}
      </div>
    </section>
  );
}

export function AdminGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const role = useAdminSession(session?.user.id);
  if (session && role.isSuccess && !role.isError) return children;
  return (
    <main className="business-preview admin-interface">
      <header className="bp-header">
        <strong>RE ENTERTAINMENT / BUSINESS ADMIN</strong>
        <Link href="/">View customer store</Link>
      </header>
      <section className="bp-customer">
        <div className="bp-panel">
          <span className="bp-label">AUTHORIZED STORE STAFF</span>
          <h1>Admin sign-in</h1>
          {session === undefined || (session && role.isPending) ? (
            <p>Checking admin access…</p>
          ) : session ? (
            <>
              <p>{role.error?.message || "This account does not have access."}</p>
              <button className="bp-primary" onClick={() => void supabase?.auth.signOut()}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <p>Use the Google account assigned to the business by the store owner.</p>
              <GoogleSignIn admin />
            </>
          )}
        </div>
      </section>
    </main>
  );
}
