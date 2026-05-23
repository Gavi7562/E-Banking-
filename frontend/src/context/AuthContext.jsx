import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch, clearSession, login as loginRequest } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("bank_user") || "null"));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("bank_access")));

  useEffect(() => {
    if (!localStorage.getItem("bank_access")) return;
    apiFetch("/auth/me/")
      .then((me) => {
        localStorage.setItem("bank_user", JSON.stringify(me));
        setUser(me);
      })
      .catch(() => {
        clearSession();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(username, password) {
    const nextUser = await loginRequest(username, password);
    setUser(nextUser);
    return nextUser;
  }

  function logout() {
    clearSession();
    setUser(null);
  }

  const value = useMemo(() => ({ user, loading, login, logout, setUser }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
