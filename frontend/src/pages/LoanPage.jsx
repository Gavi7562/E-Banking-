import { useState } from "react";
import { apiFetch } from "../api/client.js";
import DataTable from "../components/DataTable.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useApiResource } from "../components/useApiResource.js";

export default function LoanPage() {
  const { user } = useAuth();
  const loans = useApiResource("/loans/");
  const [form, setForm] = useState({ amount: "", tenure_months: "", purpose: "", annual_income: "" });

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    await apiFetch("/loans/", { method: "POST", body: JSON.stringify(form) });
    setForm({ amount: "", tenure_months: "", purpose: "", annual_income: "" });
    loans.reload();
  }

  async function review(id, action) {
    await apiFetch(`/loans/${id}/review/`, { method: "POST", body: JSON.stringify({ action, rejection_reason: action === "REJECT" ? "Risk policy rejection" : "" }) });
    loans.reload();
  }

  return (
    <section className="page-stack">
      {user.role !== "ADMIN" && (
        <section className="panel">
          <h2>Apply For Loan</h2>
          <form className="inline-form" onSubmit={submit}>
            <label>Amount<input name="amount" type="number" min="1000" value={form.amount} onChange={update} required /></label>
            <label>Tenure<input name="tenure_months" type="number" min="1" value={form.tenure_months} onChange={update} required /></label>
            <label>Annual Income<input name="annual_income" type="number" value={form.annual_income} onChange={update} required /></label>
            <label>Purpose<input name="purpose" value={form.purpose} onChange={update} required /></label>
            <button className="primary-button">Apply</button>
          </form>
        </section>
      )}
      <section className="panel">
        <h2>{user.role === "ADMIN" ? "Loan Applications" : "My Loans"}</h2>
        <DataTable columns={[
          { key: "user", label: "Customer", render: (r) => r.user?.username || user.username },
          { key: "amount", label: "Amount", render: (r) => `Rs. ${r.amount}` },
          { key: "tenure_months", label: "Tenure" },
          { key: "purpose", label: "Purpose" },
          { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
          { key: "actions", label: "Actions", render: (r) => user.role === "ADMIN" ? <div className="row-actions"><button className="small-button" onClick={() => review(r.id, "APPROVE")}>Approve</button><button className="small-button muted" onClick={() => review(r.id, "REJECT")}>Reject</button></div> : null },
        ]} rows={loans.data} />
      </section>
    </section>
  );
}
