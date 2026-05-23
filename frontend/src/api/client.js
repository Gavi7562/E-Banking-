function getLocalApiBase() {
  if (typeof window === "undefined") return "http://localhost:8000/api";

  const { hostname, protocol } = window.location;
  if (!hostname || protocol === "file:" || hostname === "0.0.0.0") {
    return "http://localhost:8000/api";
  }

  const loopbackHosts = ["localhost", "127.0.0.1", "::1", "[::1]"];
  if (loopbackHosts.includes(hostname)) return `http://${hostname}:8000/api`;

  return "http://localhost:8000/api";
}

const localApiBase = getLocalApiBase();
const API_BASE = import.meta.env.VITE_API_BASE_URL || localApiBase;

function getTokens() {
  return {
    access: localStorage.getItem("bank_access"),
    refresh: localStorage.getItem("bank_refresh"),
  };
}

function setAccess(token) {
  localStorage.setItem("bank_access", token);
}

export function clearSession() {
  localStorage.removeItem("bank_access");
  localStorage.removeItem("bank_refresh");
  localStorage.removeItem("bank_user");
}

async function refreshAccess() {
  const { refresh } = getTokens();
  if (!refresh) throw new Error("Missing refresh token");
  const response = await fetch(`${API_BASE}/auth/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  if (!response.ok) {
    clearSession();
    throw new Error("Session expired");
  }
  const data = await response.json();
  setAccess(data.access);
  if (data.refresh) localStorage.setItem("bank_refresh", data.refresh);
  return data.access;
}

export async function apiFetch(path, options = {}, retry = true) {
  const { auth = true, ...fetchOptions } = options;
  const { access } = getTokens();
  const headers = new Headers(fetchOptions.headers || {});
  if (!(fetchOptions.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (auth && access) headers.set("Authorization", `Bearer ${access}`);

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...fetchOptions, headers });
  } catch (error) {
    throw new Error(`Cannot reach the backend at ${API_BASE}. Make sure Django is running on port 8000.`);
  }
  if (auth && response.status === 401 && retry) {
    const newAccess = await refreshAccess();
    headers.set("Authorization", `Bearer ${newAccess}`);
    return apiFetch(path, { ...fetchOptions, headers, auth }, false);
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Request failed" }));
    throw new Error(error.detail || JSON.stringify(error));
  }
  if (response.status === 204) return null;
  return response.json();
}

export async function login(username, password) {
  const data = await apiFetch("/auth/login/", {
    method: "POST",
    body: JSON.stringify({ username, password }),
    auth: false,
  });
  localStorage.setItem("bank_access", data.access);
  localStorage.setItem("bank_refresh", data.refresh);
  localStorage.setItem("bank_user", JSON.stringify(data.user));
  return data.user;
}

export async function register(payload) {
  return apiFetch("/auth/register/", { method: "POST", body: JSON.stringify(payload), auth: false });
}
