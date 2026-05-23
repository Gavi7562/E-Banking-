import { useEffect, useState } from "react";
import { apiFetch } from "../api/client.js";
import StatusBadge from "../components/StatusBadge.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useApiResource } from "../components/useApiResource.js";

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const accounts = useApiResource("/accounts/");
  const kycs = useApiResource("/kyc/");
  const [profile, setProfile] = useState(user);
  const [kyc, setKyc] = useState({ id_type: "", id_number: "", document: null });
  const [kycMessage, setKycMessage] = useState("");
  const [kycError, setKycError] = useState("");
  const [showPasswordFrame, setShowPasswordFrame] = useState(false);
  const account = accounts.data[0] || {};
  const customerName = [profile.first_name, profile.last_name].filter(Boolean).join(" ") || profile.username || "-";
  const record = kycs.data[0];

  useEffect(() => {
    if (!record) return;
    setKyc({ id_type: record.id_type || "", id_number: record.id_number || "", document: null });
  }, [record?.id, record?.id_type, record?.id_number]);

  async function saveProfile(event) {
    event.preventDefault();
    const updated = await apiFetch("/auth/me/", { method: "PUT", body: JSON.stringify(profile) });
    localStorage.setItem("bank_user", JSON.stringify(updated));
    setUser(updated);
  }

  async function uploadKyc(event) {
    event.preventDefault();
    setKycMessage("");
    setKycError("");
    const body = new FormData();
    body.append("id_type", kyc.id_type);
    body.append("id_number", kyc.id_number);
    if (kyc.document) body.append("document", kyc.document);
    try {
      if (record) {
        await apiFetch(`/kyc/${record.id}/`, { method: "PUT", body });
      } else {
        await apiFetch("/kyc/", { method: "POST", body });
      }
      setKycMessage("KYC details submitted for admin verification.");
      kycs.reload();
    } catch (error) {
      setKycError(error.message);
    }
  }

  return (
    <section className="page-stack">
      {user.role !== "ADMIN" && (
        <section className="panel">
          <h2>Customer Account Details</h2>
          <div className="detail-grid">
            <Detail label="Customer Name" value={customerName} />
            <Detail label="Account Number" value={account.account_number || "Pending"} />
            <Detail label="IFSC Code" value={account.ifsc || "Pending"} />
            <Detail label="Account Type" value="Savings Account" />
            <Detail label="Address" value={profile.address || "-"} />
            <Detail label="Account Status" value={account.status || "Pending"} />
          </div>
        </section>
      )}
      <section className="panel">
        <h2>Profile</h2>
        <form className="inline-form" onSubmit={saveProfile}>
          <label>First Name<input value={profile.first_name || ""} onChange={(e) => setProfile({ ...profile, first_name: e.target.value })} /></label>
          <label>Last Name<input value={profile.last_name || ""} onChange={(e) => setProfile({ ...profile, last_name: e.target.value })} /></label>
          <label>Phone<input value={profile.phone || ""} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></label>
          <label>Address<input value={profile.address || ""} onChange={(e) => setProfile({ ...profile, address: e.target.value })} /></label>
          <button className="primary-button">Save</button>
        </form>
      </section>
      <section className="panel">
        <h2>KYC Documents <StatusBadge value={record?.status || "NOT_SUBMITTED"} /></h2>
        {record?.rejection_reason && <p className="error">Rejected: {record.rejection_reason}</p>}
        {user.role !== "ADMIN" && (
          <form className="inline-form" onSubmit={uploadKyc}>
            <label>ID Type<input value={kyc.id_type} onChange={(e) => setKyc({ ...kyc, id_type: e.target.value })} required /></label>
            <label>ID Number<input value={kyc.id_number} onChange={(e) => setKyc({ ...kyc, id_number: e.target.value })} required /></label>
            <label>Document<input type="file" onChange={(e) => setKyc({ ...kyc, document: e.target.files[0] })} /></label>
            <button className="primary-button">Submit for Verification</button>
          </form>
        )}
        {kycMessage && <p className="success-text">{kycMessage}</p>}
        {kycError && <p className="error">{kycError}</p>}
      </section>
      <section className="panel">
        <div className="password-panel-header">
          <h2>Password</h2>
          <button className="primary-button" onClick={() => setShowPasswordFrame((value) => !value)}>
            {showPasswordFrame ? "Hide Update Password" : "Update Password"}
          </button>
        </div>
        {showPasswordFrame && (
          <iframe
            className="embedded-password-frame"
            src="/password-update-frame"
            title="Update password"
          />
        )}
      </section>
    </section>
  );
}

function Detail({ label, value }) {
  return (
    <div className="detail-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
