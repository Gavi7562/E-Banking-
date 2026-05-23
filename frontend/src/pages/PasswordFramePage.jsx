import { useState } from "react";
import { apiFetch } from "../api/client.js";

export default function PasswordFramePage() {
  const [form, setForm] = useState({ old_password: "", new_password: "", confirm_password: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    if (form.new_password !== form.confirm_password) {
      setError("New password and confirmation do not match.");
      return;
    }
    try {
      await apiFetch("/auth/change-password/", {
        method: "POST",
        body: JSON.stringify({
          old_password: form.old_password,
          new_password: form.new_password,
        }),
      });
      setForm({ old_password: "", new_password: "", confirm_password: "" });
      setMessage("Password updated successfully.");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="password-frame-page">
      <form className="frame-form" onSubmit={submit}>
        <label>Current Password<input name="old_password" type="password" value={form.old_password} onChange={update} required /></label>
        <label>New Password<input name="new_password" type="password" minLength="8" value={form.new_password} onChange={update} required /></label>
        <label>Confirm Password<input name="confirm_password" type="password" minLength="8" value={form.confirm_password} onChange={update} required /></label>
        {message && <p className="success-text">{message}</p>}
        {error && <p className="error">{error}</p>}
        <button className="primary-button">Save Password</button>
      </form>
    </main>
  );
}
