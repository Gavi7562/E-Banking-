import { useState } from "react";
import { Landmark, ShieldCheck, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { clearSession, register } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function LoginRegister() {
  const [mode, setMode] = useState("login");
  const [loginRole, setLoginRole] = useState("CUSTOMER");
  const [form, setForm] = useState({ username: "", email: "", password: "", first_name: "", last_name: "", phone: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (mode === "register") await register(form);
      const user = await login(form.username, form.password);
      const expectedRole = mode === "register" ? "CUSTOMER" : loginRole;
      if (user.role !== expectedRole) {
        clearSession();
        throw new Error(`This account is a ${user.role.toLowerCase()} account. Please use the correct login option.`);
      }
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-panel">
        <div className="auth-brand"><Landmark size={30} /><span>E-Bank</span></div>
        <h1>{mode === "login" ? "Sign in" : "Open your account"}</h1>
        {mode === "login" && (
          <div className="role-choice" aria-label="Choose login type">
            <button type="button" className={loginRole === "CUSTOMER" ? "selected" : ""} onClick={() => setLoginRole("CUSTOMER")}>
              <UserRound size={19} />
              <span>Customer Login</span>
            </button>
            <button type="button" className={loginRole === "ADMIN" ? "selected" : ""} onClick={() => setLoginRole("ADMIN")}>
              <ShieldCheck size={19} />
              <span>Admin Login</span>
            </button>
          </div>
        )}
        <form onSubmit={submit}>
          <label>Username<input name="username" value={form.username} onChange={update} required /></label>
          {mode === "register" && (
            <>
              <label>Email<input name="email" type="email" value={form.email} onChange={update} required /></label>
              <div className="two-col">
                <label>First name<input name="first_name" value={form.first_name} onChange={update} /></label>
                <label>Last name<input name="last_name" value={form.last_name} onChange={update} /></label>
              </div>
              <label>Phone<input name="phone" value={form.phone} onChange={update} /></label>
            </>
          )}
          <label>Password<input name="password" type="password" minLength="8" value={form.password} onChange={update} required /></label>
          {error && <p className="error">{error}</p>}
          <button className="primary-button" disabled={loading}>
            {loading ? "Please wait..." : mode === "login" ? `${loginRole === "ADMIN" ? "Admin" : "Customer"} Login` : "Register Customer"}
          </button>
        </form>
        <button className="link-button" onClick={() => setMode(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "Create customer account" : "Already registered? Login"}
        </button>
      </section>
      <section className="auth-visual">
        <h2>Role-based banking operations</h2>
        <p>Customers get fast everyday banking. Admins get KYC, limits, monitoring, loans, complaints, audit logs, and analytics.</p>
      </section>
    </main>
  );
}
