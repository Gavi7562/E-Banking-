import { useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { apiFetch } from "../api/client.js";
import DataTable from "../components/DataTable.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useApiResource } from "../components/useApiResource.js";

export default function AdminDashboard() {
  const analytics = useApiResource("/admin/analytics/");
  const kycs = useApiResource("/kyc/");
  const accounts = useApiResource("/accounts/");
  const transactions = useApiResource("/transactions/");
  const customers = useApiResource("/customers/");

  async function post(path, reload) {
    await apiFetch(path, { method: "POST", body: JSON.stringify({ action: "APPROVE", flagged_reason: "Manual admin flag" }) });
    reload();
  }

  const stats = analytics.data || {};
  const chartData = Array.from(stats.transactions_by_type || []);

  return (
    <section className="page-stack">
      <div className="metric-grid">
        <Metric label="Customers" value={stats.customers || 0} />
        <Metric label="Active Accounts" value={stats.active_accounts || 0} />
        <Metric label="Pending KYC" value={stats.pending_kyc || 0} />
        <Metric label="Open Support" value={stats.open_complaints || 0} />
      </div>
      <AdminCashOperations
        accounts={accounts.data}
        reload={() => {
          accounts.reload();
          transactions.reload();
          analytics.reload();
        }}
      />
      <div className="split">
        <Panel title="Transaction Mix">
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={chartData} dataKey="count" nameKey="transaction_type" outerRadius={82}>
                {chartData.map((_, index) => <Cell key={index} fill={["#d71920", "#242424", "#f7a8ad"][index % 3]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Pending KYC">
          <DataTable
            columns={[
              { key: "user", label: "Customer", render: (r) => r.user?.username },
              { key: "id_type", label: "ID Type" },
              { key: "id_number", label: "ID Number" },
              { key: "document", label: "Document", render: (r) => r.document ? <a href={r.document} target="_blank" rel="noreferrer">View</a> : "-" },
              { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
              { key: "action", label: "Action", render: (r) => <ReviewButtons id={r.id} base="/kyc" reload={() => { kycs.reload(); analytics.reload(); accounts.reload(); }} /> },
            ]}
            rows={kycs.data.filter((k) => k.status === "PENDING")}
          />
        </Panel>
      </div>
      <Panel title="Customer Accounts">
        <DataTable
          columns={[
            { key: "user", label: "Customer", render: (r) => r.user?.username },
            { key: "account_number", label: "Account" },
            { key: "balance", label: "Balance", render: (r) => `Rs. ${r.balance}` },
            { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
            { key: "actions", label: "Actions", render: (r) => <AccountActions row={r} reload={accounts.reload} /> },
          ]}
          rows={accounts.data}
        />
      </Panel>
      <Panel title="Recent Transactions">
        <DataTable
          columns={[
            { key: "reference", label: "Reference" },
            { key: "transaction_type", label: "Type" },
            { key: "amount", label: "Amount", render: (r) => `Rs. ${r.amount}` },
            { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
            { key: "flag", label: "Flag", render: (r) => <button className="small-button" onClick={() => post(`/transactions/${r.id}/flag/`, transactions.reload)}>Flag</button> },
          ]}
          rows={transactions.data}
        />
      </Panel>
      <Panel title="Customers">
        <DataTable columns={[{ key: "username", label: "Username" }, { key: "email", label: "Email" }, { key: "phone", label: "Phone" }, { key: "is_active", label: "Active", render: (r) => String(r.is_active) }]} rows={customers.data} />
      </Panel>
    </section>
  );
}

function Metric({ label, value }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong></div>;
}

function Panel({ title, children }) {
  return <section className="panel"><h2>{title}</h2>{children}</section>;
}

function AdminCashOperations({ accounts, reload }) {
  const [mode, setMode] = useState("deposit");
  const [form, setForm] = useState({ account_number: "", ifsc: "", amount: "", description: "" });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const account = accounts.find((item) => item.account_number === form.account_number);
  const amount = Number(form.amount || 0);
  const balance = Number(account?.balance || 0);
  const needsCredentials = mode === "transfer" || mode === "withdraw";

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!account) {
      setError("Enter a valid customer account number.");
      return;
    }
    if (needsCredentials && account.ifsc !== form.ifsc) {
      setError("Account number and IFSC do not match a customer account.");
      return;
    }
    if (mode === "withdraw" && amount > balance) {
      setError(`Insufficient balance. Available balance is Rs. ${account.balance}.`);
      return;
    }
    try {
      await apiFetch(`/accounts/admin-${mode}/`, { method: "POST", body: JSON.stringify(form) });
      setMessage(`${operationLabel(mode)} completed for ${account.user?.username}.`);
      setForm({ account_number: "", ifsc: "", amount: "", description: "" });
      reload();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="panel cash-operation-panel">
      <div className="support-table-heading">
        <h2>Customer Money Operation</h2>
        {account && <span>Balance: Rs. {account.balance}</span>}
      </div>
      <div className="tabs">
        {["deposit", "transfer", "withdraw"].map((item) => (
          <button key={item} type="button" className={mode === item ? "active" : ""} onClick={() => setMode(item)}>
            {item}
          </button>
        ))}
      </div>
      <form className="inline-form" onSubmit={submit}>
        <label>Account Number<input name="account_number" value={form.account_number} onChange={update} required /></label>
        {needsCredentials && <label>IFSC<input name="ifsc" value={form.ifsc} onChange={update} required /></label>}
        <label>Amount<input name="amount" type="number" min="1" step="0.01" value={form.amount} onChange={update} required /></label>
        <label>Description<input name="description" value={form.description} onChange={update} /></label>
        <button className="primary-button">{operationLabel(mode)} Money</button>
      </form>
      {account && (
        <p className="account-preview">
          Customer: {account.user?.username} | Account: {account.account_number} | IFSC: {account.ifsc} | Status: {account.status}
        </p>
      )}
      {message && <p className="success-text">{message}</p>}
      {error && <p className="error">{error}</p>}
    </section>
  );
}

function operationLabel(mode) {
  if (mode === "withdraw") return "Withdraw";
  return mode[0].toUpperCase() + mode.slice(1);
}

function ReviewButtons({ id, base, reload }) {
  async function review(action) {
    await apiFetch(`${base}/${id}/review/`, { method: "POST", body: JSON.stringify({ action, rejection_reason: action === "REJECT" ? "Rejected by admin" : "" }) });
    reload();
  }
  return <div className="row-actions"><button className="small-button" onClick={() => review("APPROVE")}>Approve</button><button className="small-button muted" onClick={() => review("REJECT")}>Reject</button></div>;
}

function AccountActions({ row, reload }) {
  async function action(path) {
    await apiFetch(`/accounts/${row.id}/${path}/`, { method: "POST", body: JSON.stringify({}) });
    reload();
  }
  return <div className="row-actions"><button className="small-button" onClick={() => action("activate")}>Activate</button><button className="small-button muted" onClick={() => action("deactivate")}>Deactivate</button></div>;
}
