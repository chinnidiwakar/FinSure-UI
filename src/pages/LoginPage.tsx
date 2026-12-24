import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ShieldCheck, Loader2, Server, Eye, EyeOff } from "lucide-react";
import { finosApi, ApiError, getServerUrl, setServerUrl, normalizeServerUrl } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { BrandMark } from "@/components/ds/BrandMark";

export function LoginPage() {
  const { refetchAuth } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<"login" | "signup">(
    location.pathname === "/signup" ? "signup" : "login"
  );

  useEffect(() => {
    setMode(location.pathname === "/signup" ? "signup" : "login");
  }, [location.pathname]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const sessionExpired = new URLSearchParams(location.search).get("reason") === "session_expired";
  const [serverUrl, setServerUrlInput] = useState(() => getServerUrl());
  const [showServer, setShowServer] = useState(() => Boolean(getServerUrl()));
  const [mfaChallenge, setMfaChallenge] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mfaChallenge) {
      setLoading(true);
      try {
        await finosApi.verifyMfaLogin(mfaChallenge, mfaCode.trim());
        await refetchAuth();
        const from = new URLSearchParams(location.search).get("from");
        navigate(from && from.startsWith("/") && !from.startsWith("//") ? from : "/");
      } catch (err) {
        setError(err instanceof ApiError ? err.detail : "Invalid verification code");
      } finally {
        setLoading(false);
      }
      return;
    }
    const normalized = normalizeServerUrl(serverUrl);
    if (normalized === null) {
      setError("Enter a valid http:// or https:// FinOS server URL");
      return;
    }
    const previousUrl = getServerUrl();
    setServerUrl(normalized);
    setLoading(true);
    try {
      if (mode === "signup") {
        await finosApi.signup({
          name: name.trim(),
          email: email.trim(),
          password,
          invite_code: inviteCode.trim(),
        });
      } else {
        const res = await finosApi.login(email, password);
        if ("mfa_required" in res && res.mfa_required) {
          setMfaChallenge(res.challenge_token);
          setMfaCode("");
          setLoading(false);
          return;
        }
      }
      await refetchAuth();
      const from = new URLSearchParams(location.search).get("from");
      navigate(from && from.startsWith("/") && !from.startsWith("//") ? from : "/");
    } catch (err) {
      setServerUrl(previousUrl);
      // Don't echo backend detail verbatim on the login form: it can reveal
      // whether an email exists or why a password failed. Signup errors stay
      // specific (invite code, password rules) since they aid the user there.
      const apiDetail = err instanceof ApiError ? err.detail : null;
      if (mode === "login") {
        const rateLimited = err instanceof ApiError && err.status === 429;
        const disabled =
          err instanceof ApiError &&
          (err.status === 403 || /disabled/i.test(apiDetail ?? ""));
        setError(
          disabled
            ? (apiDetail ?? "This account has been disabled.")
            : rateLimited
              ? (apiDetail ?? "Too many attempts")
              : "Incorrect email or password"
        );
      } else {
        setError(apiDetail ?? "Unable to create account");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-[360px] flex flex-col gap-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <BrandMark size={56} />
          <div className="space-y-1">
            <h1 className="text-figure font-semibold tracking-[-0.02em] text-primary">
              {mode === "signup" ? "Create your FinSure account" : "Welcome to FinSure"}
            </h1>
            <p className="text-bodySm text-secondary">
              {mode === "signup"
                ? "Enter your invite code to join this FinOS server"
                : "Sign in to see your complete financial picture"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {sessionExpired && !error && (
            <div className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-caption text-warning">
              Your session expired. Please sign in again.
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-destructive/25 bg-destructive/[0.07] px-3 py-2 text-caption text-destructive">
              {error}
            </div>
          )}

          {mfaChallenge ? (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="text-mini font-medium text-secondary">
                  Authenticator or recovery code
                </span>
                <input
                  type="text"
                  required
                  autoFocus
                  inputMode="text"
                  autoComplete="one-time-code"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="123456 or XXXX-XXXX"
                  className="w-full rounded-lg border border-border-secondary bg-container px-3 py-2.5 text-sm font-mono tracking-[0.18em] text-center text-primary shadow-xs placeholder:text-subdued placeholder:tracking-normal focus:outline-none focus:ring-4 focus:ring-[color:var(--color-focus-halo)]"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setMfaChallenge(null);
                  setMfaCode("");
                  setError(null);
                }}
                className="text-xs text-secondary hover:text-primary underline self-center"
              >
                Use a different account
              </button>
            </>
          ) : (
            <>
          {mode === "signup" && (
            <label className="flex flex-col gap-1.5">
              <span className="text-mini font-medium text-secondary">Name</span>
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-lg border border-border-secondary bg-container px-3 py-2.5 text-sm text-primary shadow-xs placeholder:text-subdued focus:outline-none focus:ring-4 focus:ring-[color:var(--color-focus-halo)]"
              />
            </label>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="text-mini font-medium text-secondary">Email</span>
            <input
              type="email"
              required
              autoFocus={mode === "login"}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-border-secondary bg-container px-3 py-2.5 text-sm text-primary shadow-xs placeholder:text-subdued transition-[box-shadow,border-color] duration-300 focus:outline-none focus:border-border-secondary focus:shadow-none focus:ring-4 focus:ring-[color:var(--color-focus-halo)]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-mini font-medium text-secondary">Password</span>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={mode === "signup" ? 12 : undefined}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "signup" ? "At least 12 characters" : "••••••••••••"}
                className="w-full rounded-lg border border-border-secondary bg-container pl-3 pr-10 py-2.5 text-sm text-primary shadow-xs placeholder:text-subdued transition-[box-shadow,border-color] duration-300 focus:outline-none focus:border-border-secondary focus:shadow-none focus:ring-4 focus:ring-[color:var(--color-focus-halo)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-secondary hover:text-primary p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          {mode === "signup" && (
            <label className="flex flex-col gap-1.5">
              <span className="text-mini font-medium text-secondary">Invite code</span>
              <input
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="Server invite code"
                className="w-full rounded-lg border border-border-secondary bg-container px-3 py-2.5 text-sm text-primary shadow-xs placeholder:text-subdued focus:outline-none focus:ring-4 focus:ring-[color:var(--color-focus-halo)]"
              />
            </label>
          )}

          <div className="rounded-lg border border-border-subdued bg-container/60 px-3 py-2 space-y-2">
            <div className="flex items-center justify-between gap-2 text-mini">
              <span className="inline-flex items-center gap-1.5 text-secondary truncate">
                <Server className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {serverUrl.trim() ? serverUrl.trim() : "Server: Default (/api/v1)"}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setShowServer((v) => !v)}
                className="text-info hover:underline shrink-0 font-medium"
              >
                {showServer ? "Hide" : "Configure"}
              </button>
            </div>
            {showServer && (
              <div className="space-y-1">
                <input
                  type="url"
                  value={serverUrl}
                  onChange={(e) => setServerUrlInput(e.target.value)}
                  placeholder="https://your-finos-server.example.com (blank = default)"
                  className="w-full rounded-md border border-border-secondary bg-container px-2.5 py-1.5 text-xs text-primary placeholder:text-subdued focus:outline-none focus:ring-2 focus:ring-[color:var(--color-focus-halo)]"
                />
                <p className="text-[11px] text-subdued">
                  Leave blank to use the built-in proxy, or point to any FinOS server.
                </p>
              </div>
            )}
          </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 inline-flex items-center justify-center gap-2 rounded-lg bg-accent text-inverse py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[color:var(--color-focus-ring)]"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading
              ? mfaChallenge
                ? "Verifying…"
                : mode === "signup"
                  ? "Creating account…"
                  : "Signing in…"
              : mfaChallenge
                ? "Verify & Sign in"
                : mode === "signup"
                  ? "Create account"
                  : "Sign in"}
          </button>
        </form>

        <div className="text-center text-xs text-secondary">
          {mode === "login" ? (
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className="hover:text-primary underline"
            >
              Have an invite code? Create an account
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className="hover:text-primary underline"
            >
              Already have an account? Sign in
            </button>
          )}
        </div>

        <div className="flex items-center justify-center gap-1.5 text-mini text-subdued">
          <ShieldCheck className="w-3.5 h-3.5" />
          Encrypted connection · your data never leaves your account
        </div>
      </div>
    </div>
  );
}
