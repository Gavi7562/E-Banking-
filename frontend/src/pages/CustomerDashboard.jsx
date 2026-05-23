import { WalletCards } from "lucide-react";
import { Link } from "react-router-dom";
import { useApiResource } from "../components/useApiResource.js";

export default function CustomerDashboard() {
  const loans = useApiResource("/loans/");
  const complaints = useApiResource("/complaints/");

  return (
    <section className="page-stack">
      <section className="panel dashboard-action-panel">
        <div>
          <h2>Check Balance</h2>
          <p>View your current account balance.</p>
        </div>
        <Link className="primary-button action-link" to="/balance">
          <WalletCards size={18} /> Check Balance
        </Link>
      </section>
      <div className="metric-grid">
        <Metric label="Loans" value={loans.data.length} />
        <Metric label="Complaints" value={complaints.data.length} />
      </div>
    </section>
  );
}

function Metric({ label, value }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong></div>;
}
