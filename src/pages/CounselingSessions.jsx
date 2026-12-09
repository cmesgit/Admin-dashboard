// src/pages/CounselingSessions.jsx — counselling oversight (admin app)
//
// Phase 6 (work/COUNSELLING_FLOW_PLAN.md §4): every status incl. pending and
// rejected, real pagination (the list used to stop at 200 rows), the booking
// approval switch, and two interventions — cancel and reassign — each of
// which notifies the student and the counsellor(s) server-side.
//   GET  /counseling/admin/appointments/?status=&search=&page=&page_size=
//   GET  /counseling/admin/appointments/<id>/        (+ published report)
//   POST /counseling/admin/appointments/<id>/cancel/   {reason}
//   POST /counseling/admin/appointments/<id>/reassign/ {counselor_id, reason}
//   GET/PATCH /admin/settings/  counselling_booking_requires_approval
//
// ⚠ Never show a price or "free" here — owner, 2026-12-10 (COUNSELLOR_TRACK.md §1).

import { useEffect, useState } from "react";
import {
  cancelCounselingAppointment, getCounselingAppointment, getCounselingAppointments,
  getCounselorApplications, reassignCounselingAppointment,
} from "../api/admin_counseling";
import { getSettings, updateSettings } from "../api/admin";
import { errText } from "../utils/errText";
import "../css/Counselling.css";

const STATUS_OPTIONS = [
  ["", "All statuses"], ["pending", "Pending approval"], ["confirmed", "Confirmed"],
  ["rejected", "Declined by counsellor"], ["completed", "Completed"],
  ["cancelled", "Cancelled"], ["no_show", "No-show"],
];
const STATUS_LABEL = Object.fromEntries(STATUS_OPTIONS.filter(([v]) => v));
const ACTIVE = ["pending", "confirmed"];
const PAGE_SIZE = 50;

const fmtWhen = (iso) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit", hour12: true,
  });

const StatusPill = ({ status }) => (
  <span className={`cn__pill cn__pill--${status}`}>{STATUS_LABEL[status] || status}</span>
);

const CounselingSessions = ({ embedded = false }) => {
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState({ upcoming: 0, pending: 0, completed: 0, counselors: 0 });
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [paging, setPaging] = useState({ count: 0, num_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [detailId, setDetailId] = useState(null);

  const load = async (p = page) => {
    setLoading(true); setErr("");
    try {
      const d = await getCounselingAppointments({
        status: status || undefined, search: search || undefined,
        page: p, page_size: PAGE_SIZE,
      });
      setRows(d.results || []);
      setStats(d.stats || {});
      setPaging({ count: d.count || 0, num_pages: d.num_pages || 1 });
      setPage(d.page || 1);
    } catch (e) { setErr(errText(e)); setRows([]); }
    finally { setLoading(false); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(1); }, [status]);

  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(""), 3000);
    return () => clearTimeout(t);
  }, [msg]);

  const onSearchKey = (e) => { if (e.key === "Enter") load(1); };

  return (
    <div className={embedded ? "" : "dashboard-wrapper"}>
      {!embedded && <h1 className="dashboard-title">Counselling Sessions</h1>}

      <div className="cn__stats">
        <StatCard label="Waiting for the counsellor" value={stats.pending} tone="warn" />
        <StatCard label="Upcoming" value={stats.upcoming} tone="primary" />
        <StatCard label="Completed" value={stats.completed} tone="success" />
        <StatCard label="Active counsellors" value={stats.counselors} />
      </div>

      <ApprovalFlag />

      <div className="cn__filters">
        <select className="cn__field" value={status} onChange={(e) => setStatus(e.target.value)}
          aria-label="Status">
          {STATUS_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
        <input
          className="cn__field cn__field--grow"
          placeholder="Search counsellor, student, or booker email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={onSearchKey}
        />
        <button className="cn__btn" onClick={() => load(1)}>Search</button>
      </div>

      {msg && <div className="cn__ok" role="status">{msg}</div>}
      {err && <div className="cn__err">{err}</div>}

      <div className={embedded ? "" : "dashboard-card adm-table-card"}>
        <div className="adm-count">
          {paging.count} session{paging.count !== 1 ? "s" : ""}
          {paging.num_pages > 1 ? ` · page ${page} of ${paging.num_pages}` : ""}
        </div>
        {loading ? (
          <div className="dashboard-loading">Loading...</div>
        ) : err ? (
          <div className="dashboard-loading">Couldn't load sessions — this is not an empty list.</div>
        ) : rows.length === 0 ? (
          <div className="dashboard-loading">No sessions match.</div>
        ) : (
          <table className="adm-table adm-table--wide">
            <thead>
              <tr>
                <th>When</th><th>Student</th><th>Counsellor</th>
                <th>Booked by</th><th>Status</th><th>Report</th><th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td>{fmtWhen(a.scheduled_at)}</td>
                  <td>{a.learner?.display_name}</td>
                  <td>{a.counselor?.display_name}</td>
                  <td>{a.booked_by_email}</td>
                  <td><StatusPill status={a.status} /></td>
                  <td>{a.has_report ? "Yes" : "—"}</td>
                  <td>
                    <button className="cn__btn" onClick={() => setDetailId(a.id)}>Details</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {paging.num_pages > 1 && (
          <div className="cn__pager">
            <button className="cn__btn" disabled={page <= 1 || loading}
              onClick={() => load(page - 1)}>Previous</button>
            <span>Page {page} of {paging.num_pages}</span>
            <button className="cn__btn" disabled={page >= paging.num_pages || loading}
              onClick={() => load(page + 1)}>Next</button>
          </div>
        )}
      </div>

      {detailId && (
        <SessionDetail
          id={detailId}
          onClose={() => setDetailId(null)}
          onChanged={(text) => { setDetailId(null); setMsg(text); load(page); }}
        />
      )}
    </div>
  );
};

/* The booking-approval switch. Saves ONE field — a full-object PATCH would
   re-send payment settings this screen never shows. */
function ApprovalFlag() {
  const [on, setOn] = useState(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    getSettings()
      .then((d) => alive && setOn(Boolean(d.counselling_booking_requires_approval)))
      .catch((e) => alive && setErr(errText(e)));
    return () => { alive = false; };
  }, []);

  const toggle = async (value) => {
    setSaving(true); setErr("");
    try {
      const d = await updateSettings({ counselling_booking_requires_approval: value });
      setOn(Boolean(d.counselling_booking_requires_approval));
    } catch (e) { setErr(errText(e)); }
    finally { setSaving(false); }
  };

  return (
    <div className="dashboard-card cn__flag">
      <input id="cn-approval" type="checkbox" checked={Boolean(on)}
        disabled={on === null || saving} onChange={(e) => toggle(e.target.checked)} />
      <label htmlFor="cn-approval">
        <span className="cn__flag-title">Counsellors approve each booking</span>
        <span className="cn__flag-help">
          On: a new booking is a request the counsellor accepts or declines
          (unanswered requests expire 2 hours before the start). Off: bookings
          are confirmed at once. Live immediately; existing bookings keep
          their status.
        </span>
        {err && <span className="cn__err">{err}</span>}
      </label>
    </div>
  );
}

function SessionDetail({ id, onClose, onChanged }) {
  const [d, setD] = useState(null);
  const [loadErr, setLoadErr] = useState("");
  const [mode, setMode] = useState(null);           // null | "cancel" | "reassign"
  const [reason, setReason] = useState("");
  const [target, setTarget] = useState("");
  const [counsellors, setCounsellors] = useState(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    getCounselingAppointment(id)
      .then((x) => alive && setD(x))
      .catch((e) => alive && setLoadErr(errText(e)));
    return () => { alive = false; };
  }, [id]);

  const openReassign = async () => {
    setMode("reassign"); setErr(""); setReason("");
    if (counsellors === null) {
      try {
        const r = await getCounselorApplications("approved");
        setCounsellors((r.results || []).filter((c) => c.id !== d.counselor?.id));
      } catch (e) { setErr(errText(e)); setCounsellors([]); }
    }
  };

  const submit = async () => {
    setSaving(true); setErr("");
    try {
      if (mode === "cancel") {
        await cancelCounselingAppointment(id, reason);
        onChanged("Session cancelled — the student and counsellor were notified.");
      } else {
        await reassignCounselingAppointment(id, Number(target), reason);
        onChanged("Session reassigned — the student and both counsellors were notified.");
      }
    } catch (e) { setErr(errText(e)); }
    finally { setSaving(false); }
  };

  const canAct = d && ACTIVE.includes(d.status);
  const canReassign = canAct && new Date(d.scheduled_at) > new Date();
  const report = d?.report;

  return (
    <div className="cn__scrim" onClick={onClose}>
      <div className="dashboard-card cn__modal" role="dialog" aria-modal="true"
        onClick={(e) => e.stopPropagation()}>
        {!d ? (
          <p>{loadErr || "Loading..."}</p>
        ) : (
          <>
            <h2>{d.learner?.display_name} × {d.counselor?.display_name}</h2>
            <p className="cn__modal-sub">{fmtWhen(d.scheduled_at)} · {d.duration_minutes} min</p>
            <Row label="Status" value={<StatusPill status={d.status} />} />
            <Row label="Booked by" value={d.booked_by_email} />
            {d.student_note && <Row label="Booking note" value={d.student_note} />}
            {d.cancel_reason && <Row label="Reason" value={d.cancel_reason} />}
            {d.cancelled_by_email && <Row label="Cancelled by" value={d.cancelled_by_email} />}
            <Row label="Assessment" value={d.has_assessment ? (d.assessment_submitted ? "Submitted" : "Draft") : "Not started"} />
            {d.review && <Row label="Rating" value={`${d.review.rating} / 5${d.review.comment ? ` — “${d.review.comment}”` : ""}`} />}

            <div className="cn__section">
              <h3>Report</h3>
              {report ? (
                <>
                  {report.published_at && <p className="cn__hint">Published {fmtWhen(report.published_at)}</p>}
                  {report.summary && (<><span className="cn__label">Summary</span><p className="cn__text">{report.summary}</p></>)}
                  {report.recommendations && (<><span className="cn__label">Recommendations</span><p className="cn__text">{report.recommendations}</p></>)}
                  {report.next_steps && (<><span className="cn__label">Next steps</span><p className="cn__text">{report.next_steps}</p></>)}
                  {report.attachment_url && (
                    <p className="cn__hint"><a href={report.attachment_url} target="_blank" rel="noreferrer">Attachment</a></p>
                  )}
                </>
              ) : (
                <p className="cn__hint">No published report. Drafts and the counsellor's private notes are not shown here.</p>
              )}
            </div>

            {mode && (
              <div className="cn__section">
                <h3>{mode === "cancel" ? "Cancel this session" : "Move to another counsellor"}</h3>
                {mode === "reassign" && (
                  <>
                    <span className="cn__label">Counsellor</span>
                    {counsellors === null ? <p className="cn__hint">Loading counsellors...</p> : (
                      <select className="cn__field cn__field--block" value={target}
                        onChange={(e) => setTarget(e.target.value)}>
                        <option value="">Pick a counsellor…</option>
                        {counsellors.map((c) => (
                          <option key={c.id} value={c.id}>{c.display_name} — {c.email}</option>
                        ))}
                      </select>
                    )}
                    <p className="cn__hint">
                      Same time ({fmtWhen(d.scheduled_at)}). They must be free then — inside
                      their hours, not on a day off, no other session.
                      {d.status === "pending" ? " It stays a request for them to accept." : ""}
                    </p>
                  </>
                )}
                <span className="cn__label">
                  Reason {mode === "cancel" ? "(required — the student and counsellor see it)" : "(optional — shown to everyone told)"}
                </span>
                <textarea className="cn__field cn__field--block" rows={3} value={reason}
                  onChange={(e) => setReason(e.target.value)} />
                {err && <div className="cn__err">{err}</div>}
                <div className="cn__footer">
                  <button
                    className={`cn__btn ${mode === "cancel" ? "cn__btn--danger" : "cn__btn--primary"}`}
                    disabled={saving || (mode === "cancel" ? !reason.trim() : !target)}
                    onClick={submit}>
                    {saving ? "Saving..." : mode === "cancel" ? "Cancel session and notify" : "Reassign and notify"}
                  </button>
                  <button className="cn__btn" onClick={() => { setMode(null); setErr(""); }}>Back</button>
                </div>
              </div>
            )}

            {!mode && (
              <div className="cn__footer">
                {canReassign && <button className="cn__btn" onClick={openReassign}>Reassign</button>}
                {canAct && (
                  <button className="cn__btn" onClick={() => { setMode("cancel"); setReason(""); setErr(""); }}>
                    Cancel session
                  </button>
                )}
                <button className="cn__btn" onClick={onClose}>Close</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const Row = ({ label, value }) => (
  <div className="cn__row"><b>{label}</b><span>{value}</span></div>
);

const StatCard = ({ label, value, tone }) => (
  <div className="dashboard-card cn__stat">
    <div className={`cn__stat-value${tone ? ` cn__stat-value--${tone}` : ""}`}>{value ?? 0}</div>
    <div className="cn__stat-label">{label}</div>
  </div>
);

export default CounselingSessions;
