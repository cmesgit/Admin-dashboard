// src/pages/CounselorApprovals.jsx — counsellor application queue (admin app)
//
//   GET  /counseling/admin/applications/?status=
//   POST /counseling/admin/applications/<id>/action/  {action, note}
//     action: approve | reject | suspend | relist | reopen
//
// Approve grants the COUNSELOR role server-side (_grant_counselor_role) —
// that is why approval must always go through this action, never through
// editing `status` in Django admin.
//
// Phase 6 (work/COUNSELLING_FLOW_PLAN.md §4):
//   * the reviewer sees the full application, certifications included;
//   * a REJECTED application is not approved in one click — "Reopen for
//     review" moves it back to Pending, where it is approved or rejected
//     with its details in front of the reviewer. The backend refuses
//     approve-from-rejected, so this is not just a UI rule.

import { useEffect, useState } from "react";
import { actOnCounselorApplication, getCounselorApplications } from "../api/admin_counseling";
import { errText } from "../utils/errText";
import "../css/Counselling.css";

const TABS = [
  ["pending", "Pending"], ["approved", "Approved"],
  ["rejected", "Rejected"], ["suspended", "Suspended"],
];

const STATUS_LABEL = Object.fromEntries(TABS);

const ACTIONS_FOR = {
  pending:   [["approve", "Approve"], ["reject", "Reject"]],
  approved:  [["suspend", "Suspend"]],
  rejected:  [["reopen", "Reopen for review"]],
  suspended: [["relist", "Relist"]],
};

const ACTION_TITLE = {
  approve: "Approve", reject: "Reject", suspend: "Suspend",
  relist: "Relist", reopen: "Reopen for review",
};

const DONE = {
  approve: "Approved — the Counsellor role was granted and they were notified.",
  reject: "Application rejected.",
  suspend: "Counsellor suspended.",
  relist: "Counsellor relisted.",
  reopen: "Moved back to Pending for review.",
};

const CounselorApprovals = ({ embedded = false }) => {
  const [tab, setTab] = useState("pending");
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState({ pending: 0, approved: 0 });
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(null);   // {row, action|null}
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  const load = async (status) => {
    setLoading(true);
    try {
      const d = await getCounselorApplications(status);
      setRows(d.results || []);
      setStats(d.stats || { pending: 0, approved: 0 });
      setErr("");
    } catch (e) { setErr(errText(e)); setRows([]); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(tab); }, [tab]);

  const open = (row, action = null) => { setActive({ row, action }); setNote(""); setErr(""); setMsg(""); };

  const submit = async () => {
    setSaving(true); setErr(""); setMsg("");
    try {
      await actOnCounselorApplication(active.row.id, active.action, note);
      setMsg(DONE[active.action]);
      setActive(null);
      await load(tab);
    } catch (e) {
      setErr(errText(e));
    } finally { setSaving(false); }
  };

  const r = active?.row;

  return (
    <div className={embedded ? "" : "dashboard-wrapper"}>
      {!embedded && <h1 className="dashboard-title">Counsellor Approvals</h1>}

      <div className="cn__stats">
        <StatCard label="Pending review" value={stats.pending} tone="warn" />
        <StatCard label="Approved" value={stats.approved} tone="success" />
        <StatCard label="Rejected" value={stats.rejected} />
      </div>

      <div className="cn__tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k}
            className={`cn__tab${tab === k ? " cn__tab--on" : ""}`} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>

      {msg && <div className="cn__ok" role="status">{msg}</div>}
      {err && !active && <div className="cn__err">{err}</div>}

      <div className={embedded ? "" : "dashboard-card adm-table-card"}>
        <div className="adm-count">{rows.length} application{rows.length !== 1 ? "s" : ""}</div>
        {loading ? (
          <div className="dashboard-loading">Loading...</div>
        ) : err && !active ? (
          <div className="dashboard-loading">Couldn't load applications — this is not an empty list.</div>
        ) : rows.length === 0 ? (
          <div className="dashboard-loading">No {tab} applications.</div>
        ) : (
          <table className="adm-table adm-table--wide">
            <thead>
              <tr>
                <th>Counsellor</th><th>Email</th><th>Specializations</th>
                <th>Experience</th><th>Status</th><th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.display_name}</td>
                  <td>{row.email}</td>
                  <td>{(row.specializations || []).map((s) => s.name).join(", ") || "—"}</td>
                  <td>{row.years_experience || "—"}</td>
                  <td><span className={`cn__pill cn__pill--${row.status}`}>{STATUS_LABEL[row.status] || row.status}</span></td>
                  <td>
                    <div className="cn__actions">
                      <button className="cn__btn" onClick={() => open(row)}>View</button>
                      {(ACTIONS_FOR[row.status] || []).map(([action, label]) => (
                        <button key={action} className="cn__btn" onClick={() => open(row, action)}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Application + action modal — the full application is always shown,
          so nobody approves or rejects without reading it. */}
      {active && (
        <div className="cn__scrim" onClick={() => setActive(null)}>
          <div className="dashboard-card cn__modal" role="dialog" aria-modal="true"
            onClick={(e) => e.stopPropagation()}>
            <h2>{active.action ? `${ACTION_TITLE[active.action]} — ` : ""}{r.display_name}</h2>
            <p className="cn__modal-sub">{r.email} · <span className={`cn__pill cn__pill--${r.status}`}>{STATUS_LABEL[r.status] || r.status}</span></p>

            <Field label="Specializations" value={(r.specializations || []).map((s) => s.name).join(", ")} />
            <Field label="Experience" value={r.years_experience} />
            <Field label="Languages" value={r.languages} />
            <Field label="Qualifications" value={r.qualifications} />
            <Field label="Certifications" value={r.certifications}
              empty="None given — ask for proof of training before approving." />
            <Field label="Bio" value={r.bio} />
            <Field label="Approach" value={r.approach} />
            {r.review_note && <Field label="Last review note" value={r.review_note} />}

            {active.action && (
              <div className="cn__section">
                <span className="cn__label">
                  Note {active.action === "reject" ? "(shown to the applicant)" : "(internal, optional)"}
                </span>
                <textarea className="cn__field cn__field--block" value={note}
                  onChange={(e) => setNote(e.target.value)} rows={3} />

                {active.action === "approve" && (
                  <p className="cn__hint cn__hint--success">
                    Approving grants the Counsellor role, lists them in the directory,
                    and notifies them by bell and email.
                  </p>
                )}
                {active.action === "reopen" && (
                  <p className="cn__hint">
                    Moves the application back to Pending and tells the applicant it
                    is being reviewed again. It grants nothing — approve or reject it
                    from the Pending tab afterwards.
                  </p>
                )}
                {active.action === "suspend" && (
                  <p className="cn__hint cn__hint--danger">
                    Suspending hides them from the directory and blocks their
                    counsellor console immediately. Their upcoming pending and
                    confirmed sessions are cancelled and each family is notified.
                  </p>
                )}
              </div>
            )}

            {err && <div className="cn__err">{err}</div>}

            <div className="cn__footer">
              {active.action ? (
                <button
                  className={`cn__btn ${["reject", "suspend"].includes(active.action) ? "cn__btn--danger" : "cn__btn--primary"}`}
                  onClick={submit} disabled={saving}>
                  {saving ? "Submitting..." : `Confirm: ${ACTION_TITLE[active.action].toLowerCase()}`}
                </button>
              ) : (
                (ACTIONS_FOR[r.status] || []).map(([action, label]) => (
                  <button key={action} className="cn__btn"
                    onClick={() => { setActive({ row: r, action }); setErr(""); }}>
                    {label}
                  </button>
                ))
              )}
              <button className="cn__btn" onClick={() => setActive(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const Field = ({ label, value, empty = "—" }) => (
  <>
    <span className="cn__label">{label}</span>
    <p className="cn__text">{value || empty}</p>
  </>
);

const StatCard = ({ label, value, tone }) => (
  <div className="dashboard-card cn__stat">
    <div className={`cn__stat-value${tone ? ` cn__stat-value--${tone}` : ""}`}>{value ?? 0}</div>
    <div className="cn__stat-label">{label}</div>
  </div>
);

export default CounselorApprovals;
