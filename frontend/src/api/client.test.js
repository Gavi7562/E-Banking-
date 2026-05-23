import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apiFetch, clearSession, login } from "./client.js";

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  clearSession();
  vi.unstubAllGlobals();
});

it("does not send a stale access token when logging in", async () => {
  localStorage.setItem("bank_access", "expired-token");
  localStorage.setItem("bank_refresh", "expired-refresh");
  fetch.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        access: "new-access",
        refresh: "new-refresh",
        user: { id: 1, username: "maya", role: "CUSTOMER" },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    )
  );

  await login("maya", "CustomerPass123!");

  expect(fetch.mock.calls[0][0]).toBe("http://localhost:8000/api/auth/login/");
  const requestOptions = fetch.mock.calls[0][1];
  expect(requestOptions.headers.has("Authorization")).toBe(false);
  expect(localStorage.getItem("bank_access")).toBe("new-access");
});

it("explains when the backend cannot be reached", async () => {
  fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));

  await expect(login("maya", "CustomerPass123!")).rejects.toThrow(
    "Cannot reach the backend at http://localhost:8000/api. Make sure Django is running on port 8000."
  );
});

it("refreshes an authenticated request and retries with the new access token", async () => {
  localStorage.setItem("bank_access", "expired-token");
  localStorage.setItem("bank_refresh", "refresh-token");
  fetch
    .mockResolvedValueOnce(new Response(JSON.stringify({ detail: "Token invalid" }), { status: 401, headers: { "Content-Type": "application/json" } }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ access: "fresh-token" }), { status: 200, headers: { "Content-Type": "application/json" } }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ username: "maya" }), { status: 200, headers: { "Content-Type": "application/json" } }));

  const data = await apiFetch("/auth/me/");

  expect(data).toEqual({ username: "maya" });
  expect(fetch.mock.calls[2][1].headers.get("Authorization")).toBe("Bearer fresh-token");
});
