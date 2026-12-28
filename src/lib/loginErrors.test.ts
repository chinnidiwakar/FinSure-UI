import { describe, expect, it } from "vitest";
import { ApiError } from "@/api/client";
import { loginErrorMessage } from "./loginErrors";

describe("loginErrorMessage", () => {
  it("maps credential and rate-limit failures", () => {
    expect(loginErrorMessage(new ApiError(401, "Invalid email or password"), "login")).toBe(
      "Incorrect email or password",
    );
    expect(loginErrorMessage(new ApiError(403, "account_disabled"), "login")).toBe(
      "account_disabled",
    );
    expect(loginErrorMessage(new ApiError(429, "Too many attempts"), "login")).toBe(
      "Too many attempts",
    );
  });

  it("reports unreachable server / wrong URL instead of bad password", () => {
    expect(loginErrorMessage(new TypeError("Failed to fetch"), "login")).toContain(
      "Could not reach the FinOS server",
    );
    expect(loginErrorMessage(new ApiError(404, "Not Found"), "login")).toContain(
      "FinOS server not found",
    );
    expect(loginErrorMessage(new ApiError(502, "Bad gateway"), "login")).toContain(
      "FinOS server error (502)",
    );
  });

  it("keeps signup detail messages specific", () => {
    expect(loginErrorMessage(new ApiError(400, "Password must be at least 12 characters"), "signup")).toBe(
      "Password must be at least 12 characters",
    );
  });
});
