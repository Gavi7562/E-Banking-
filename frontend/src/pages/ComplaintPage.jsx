import { useState } from "react";
import { AlertTriangle, FileX2, MessageSquare, X } from "lucide-react";
import { apiFetch } from "../api/client.js";
import DataTable from "../components/DataTable.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useApiResource } from "../components/useApiResource.js";

export default function ComplaintPage() {
  const { user } = useAuth();
  const complaints = useApiResource("/complaints/");
  const accounts = useApiResource("/accounts/");
  const [closeReason, setCloseReason] = useState("");
  const [closeMessage, setCloseMessage] = useState("");
  const [closeError, setCloseError] = useState("");
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const [showComplaintDialog, setShowComplaintDialog] = useState(false);
  const [complaintSubject, setComplaintSubject] = useState("");
  const [complaintDescription, setComplaintDescription] = useState("");
  const [complaintMessage, setComplaintMessage] = useState("");
  const [complaintError, setComplaintError] = useState("");

  async function requestClosure(event) {
    event.preventDefault();
    setCloseMessage("");
    setCloseError("");
    try {
      await apiFetch("/accounts/close_request/", {
        method: "POST",
        body: JSON.stringify({ reason: closeReason }),
      });
      setCloseReason("");
      setCloseMessage("Account closure request submitted.");
      setShowCloseDialog(false);
      accounts.reload();
      complaints.reload();
    } catch (err) {
      setCloseError(err.message);
    }
  }

  async function updateStatus(id, status) {
    await apiFetch(`/complaints/${id}/status/`, { method: "POST", body: JSON.stringify({ status, resolution_notes: status === "RESOLVED" ? "Resolved by support team" : "" }) });
    complaints.reload();
  }

  async function submitComplaint(event) {
    event.preventDefault();
    setComplaintMessage("");
    setComplaintError("");
    try {
      await apiFetch("/complaints/", {
        method: "POST",
        body: JSON.stringify({ subject: complaintSubject, description: complaintDescription }),
      });
      setComplaintSubject("");
      setComplaintDescription("");
      setComplaintMessage("Complaint submitted successfully.");
      setShowComplaintDialog(false);
      complaints.reload();
    } catch (err) {
      setComplaintError(err.message);
    }
  }

  return (
    <section className="page-stack">
      {user.role !== "ADMIN" && (
        <section className="support-option-panel">
          <button className="support-option-card" onClick={() => setShowComplaintDialog(true)}>
            <span><MessageSquare size={22} /></span>
            <div>
              <h2>File a Complaint</h2>
            </div>
          </button>
          <button className="support-option-card" onClick={() => setShowCloseDialog(true)}>
            <span><FileX2 size={22} /></span>
            <div>
              <h2>Account Closure</h2>
            </div>
          </button>
          {closeMessage && <p className="success-text">{closeMessage}</p>}
          {complaintMessage && <p className="success-text">{complaintMessage}</p>}
        </section>
      )}
      <section className="panel support-table-panel">
        <div className="support-table-heading">
          <h2>{user.role === "ADMIN" ? "Customer Complaints" : "My Requests"}</h2>
          <span>{complaints.data.length} total</span>
        </div>
        <DataTable columns={[
          { key: "user", label: "Customer", render: (r) => r.user?.username || user.username },
          { key: "subject", label: "Subject" },
          { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
          { key: "created_at", label: "Created", render: (r) => new Date(r.created_at).toLocaleDateString() },
          { key: "actions", label: "Actions", render: (r) => user.role === "ADMIN" ? <div className="row-actions"><button className="small-button" onClick={() => updateStatus(r.id, "IN_PROGRESS")}>Progress</button><button className="small-button muted" onClick={() => updateStatus(r.id, "RESOLVED")}>Resolve</button></div> : null },
        ]} rows={complaints.data} />
      </section>
      {showCloseDialog && (
        <div className="modal-backdrop" role="presentation">
          <section className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="close-account-title">
            <div className="modal-heading">
              <span><AlertTriangle size={20} /></span>
              <div>
                <h2 id="close-account-title">Close Account Request</h2>
              </div>
              <button className="icon-button" onClick={() => setShowCloseDialog(false)} aria-label="Close dialog"><X size={18} /></button>
            </div>
            <form className="support-form" onSubmit={requestClosure}>
              <label>Reason<textarea value={closeReason} onChange={(e) => setCloseReason(e.target.value)} required autoFocus /></label>
              {closeError && <p className="error">{closeError}</p>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowCloseDialog(false)}>Cancel</button>
                <button className="primary-button">Submit Request</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {showComplaintDialog && (
        <div className="modal-backdrop" role="presentation">
          <section className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="file-complaint-title">
            <div className="modal-heading">
              <span><MessageSquare size={20} /></span>
              <div>
                <h2 id="file-complaint-title">File a Complaint</h2>
              </div>
              <button className="icon-button" onClick={() => setShowComplaintDialog(false)} aria-label="Close dialog"><X size={18} /></button>
            </div>
            <form className="support-form" onSubmit={submitComplaint}>
              <label>Subject<input type="text" value={complaintSubject} onChange={(e) => setComplaintSubject(e.target.value)} required autoFocus /></label>
              <label>Description<textarea value={complaintDescription} onChange={(e) => setComplaintDescription(e.target.value)} required /></label>
              {complaintError && <p className="error">{complaintError}</p>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowComplaintDialog(false)}>Cancel</button>
                <button className="primary-button">Submit Complaint</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
