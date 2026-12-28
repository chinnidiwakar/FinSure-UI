import { ApiError } from "@/api/client";

export const SESSION_NOT_SAVED_MESSAGE =
  "Signed in, but the session cookie could not be saved. If you are using a Server URL on a different origin, serve FinSureUI same-origin or use the Vite/FINOS_API_URL proxy.";

export function loginErrorMessage(err: unknown, mode: "login" | "signup"): string {
  if (err instanceof ApiError) {
    const detail = err.detail;
    if (mode === "signup") {
      return detail || "Unable to create account";
    }
    if (err.status === 401) {
      return "Incorrect email or password";
    }
    if (err.status === 403 || /disabled/i.test(detail ?? "")) {
      return detail || "This account has been disabled.";
    }
    if (err.status === 429) {
      return detail || "Too many attempts";
    }
    if (err.status === 404) {
      return "FinOS server not found at this Server URL. Check that the URL points to your FinOS API host.";
    }
    if (err.status >= 500) {
      return `FinOS server error (${err.status}). Try again in a moment.`;
    }
    return detail || "Sign in failed";
  }
  if (err instanceof TypeError) {
    return "Could not reach the FinOS server. Check the Server URL — or for local dev set VITE_FINOS_TARGET and leave the Server field blank.";
  }
  return mode === "login"
    ? "Could not sign in. Check the Server URL and try again."
    : "Unable to create account";
}
