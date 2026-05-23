import { useState } from "react";
import { apiFetch } from "../api/client.js";
import DataTable from "../components/DataTable.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useApiResource } from "../components/useApiResource.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function TransactionsPage() {
  const { user } = useAuth();
  const txs = useApiResource("/transactions/");
  const [type, setType] = useState("deposit");
  const [form, setForm] = useState({ amount: "", description: "", account_number: "", ifsc: "" });
  const [accountSearch, setAccountSearch] = useState("");
  const [activeAccountSearch, setActiveAccountSearch] = useState("");
  const [error, setError] = useState("");
  const isAdmin = user?.role === "ADMIN";
  const normalizedAccountSearch = activeAccountSearch.trim().toLowerCase();
  const filteredTransactions = normalizedAccountSearch
    ? txs.data.filter((tx) => [
        tx.from_account_number,
        tx.to_account_number,
      ].some((value) => String(value || "").toLowerCase() === normalizedAccountSearch))
    : txs.data;

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      await apiFetch(`/transactions/${type}/`, { method: "POST", body: JSON.stringify(form) });
      setForm({ amount: "", description: "", account_number: "", ifsc: "" });
      txs.reload();
    } catch (err) {
      setError(err.message);
    }
  }

  function checkCustomerTransactions(event) {
    event.preventDefault();
    setActiveAccountSearch(accountSearch);
  }

  return (
    <section className="page-stack">
      {!isAdmin && <section className="panel">
        <h2>Move Money</h2>
        <div className="tabs">
          {["deposit", "transfer"].map((item) => <button key={item} className={type === item ? "active" : ""} onClick={() => setType(item)}>{item}</button>)}
        </div>
        <form className="inline-form" onSubmit={submit}>
          <label>Amount<input name="amount" type="number" min="1" value={form.amount} onChange={update} required /></label>
          {type === "transfer" && (
            <>
              <label>Account Number<input name="account_number" value={form.account_number} onChange={update} required /></label>
              <label>IFSC<input name="ifsc" value={form.ifsc} onChange={update} required /></label>
            </>
          )}
          <label>Description<input name="description" value={form.description} onChange={update} /></label>
          <button className="primary-button">Submit</button>
        </form>
        {error && <p className="error">{error}</p>}
      </section>}
      {isAdmin && (
        <section className="panel">
          <h2>Find Customer Transactions</h2>
          <form className="inline-form" onSubmit={checkCustomerTransactions}>
            <label>Customer Account Number<input value={accountSearch} onChange={(event) => setAccountSearch(event.target.value)} placeholder="Enter account number" required /></label>
            <button className="primary-button">Check Transactions</button>
            {activeAccountSearch && <button type="button" className="secondary-button" onClick={() => { setAccountSearch(""); setActiveAccountSearch(""); }}>Show All</button>}
          </form>
        </section>
      )}
      <section className="panel">
        <h2>{activeAccountSearch ? `Transactions for ${activeAccountSearch}` : "Transaction History"}</h2>
        <DataTable columns={[
          { key: "reference", label: "Reference" },
          { key: "transaction_type", label: "Type" },
          ...(isAdmin ? [
            { key: "from_customer", label: "From Customer", render: (r) => r.from_customer || "-" },
            { key: "to_customer", label: "To Customer", render: (r) => r.to_customer || "-" },
          ] : []),
          { key: "from_account_number", label: "From" },
          { key: "to_account_number", label: "To" },
          { key: "amount", label: "Amount", render: (r) => `Rs. ${r.amount}` },
          { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
        ]} rows={filteredTransactions} />
      </section>
    </section>
  );
}
