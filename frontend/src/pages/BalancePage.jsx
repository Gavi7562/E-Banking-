import { useApiResource } from "../components/useApiResource.js";

export default function BalancePage() {
  const accounts = useApiResource("/accounts/");
  const account = accounts.data[0] || {};

  return (
    <section className="page-stack">
      <section className="balance-panel">
        <div>
          <span>Current Balance</span>
          <strong>Rs. {account.balance || "0.00"}</strong>
          <p>{account.account_number || "Account pending"} - {account.ifsc || "IFSC pending"}</p>
        </div>
      </section>
      <div className="metric-grid">
        <Metric label="Daily Transfer Limit" value={`Rs. ${account.daily_transaction_limit || 0}`} />
        <Metric label="Account Active" value={account.is_active ? "Yes" : "No"} />
        <Metric label="IFSC" value={account.ifsc || "-"} />
      </div>
    </section>
  );
}

function Metric({ label, value }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong></div>;
}
