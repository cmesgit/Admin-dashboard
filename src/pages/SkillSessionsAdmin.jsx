// src/pages/SkillSessionsAdmin.jsx  (NEW)
//
// Platform-wide 1-on-1 session monitor — a friendly replacement for the raw
// Django-admin SkillSession list.
//   GET /skill/admin/sessions/?status=<status>  → { sessions:[...], counts:{...} }
//
// Read-only: every booking with learner, expert, status, schedule, and whether
// the class was started. Filter by status; status counts shown as chips.

import { useEffect, useState } from "react";
import { getSkillSessions } from "../api/admin";
import LoadFailedNotice, { loadFailed } from "../components/LoadFailedNotice";

const STATUSES = [
  { key: "",          label: "All" },
  { key: "requested", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

const STATUS_COLOR = {
  requested: "#b46a00",
  confirmed: "#0a808a",
  completed: "#16a34a",
  cancelled: "#dc2626",
};

const fmt = (iso) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
    });
  } catch { return iso; }
};

const fmtMins = (secs) => {
  const m = Math.round((secs || 0) / 60);
  return m > 0 ? `${m}m` : "<1m";
};

// Real LiveKit-webhook attendance, distinct from `duration_mins` above (which
// is only the SCHEDULED length) — "—" when no one's actually joined yet.
const AttendanceCell = ({ attendance }) => {
  if (!attendance || attendance.length === 0) return <span style={{ color: "#9ca3af" }}>—</span>;
  return (
    <span title={attendance.map((a) => `${a.name}: ${fmtMins(a.total_seconds)}`).join(", ")}>
      {attendance.map((a) => `${a.name}: ${fmtMins(a.total_seconds)}`).join(", ")}
    </span>
  );
};

const SkillSessionsAdmin = () => {
  const [data, setData]       = useState({ sessions: [], counts: {} });
  const [loading, setLoading] = useState(true);
  const [status, setStatus]   = useState("");

  const load = (st) => {
    setLoading(true);
    getSkillSessions(st ? { status: st } : undefined)
      .then(setData)
      .catch(() => setData({ sessions: [], counts: {} }))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(status); }, [status]);

  const { sessions, counts } = data;
  // getSkillSessions is safe()-wrapped: an outage returns { sessions: [],
  // counts: {} } tagged __failed (kept on `data` by setData), which used to
  // read as "All · 0 … Cancelled · 0" and "No sessions".
  const failed = loadFailed(data);

  return (
    <div className="dashboard-wrapper">
      <h1 className="dashboard-title">Sessions</h1>

      {failed && <LoadFailedNotice what="sessions" onRetry={() => load(status)} />}

      {/* Status count chips */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {STATUSES.map((s) => {
          const n = s.key ? (counts[s.key] || 0)
                          : Object.values(counts).reduce((a, b) => a + b, 0);
          const active = status === s.key;
          return (
            <button key={s.key || "all"} onClick={() => setStatus(s.key)}
              style={{
                padding: "7px 14px", borderRadius: 100, cursor: "pointer",
                border: active ? "2px solid #4f6df5" : "1px solid #d7dbe0",
                background: active ? "#4f6df515" : "#fff",
                fontWeight: 600, fontSize: 13,
              }}>
              {s.label} {!failed && <span style={{ color: "#6b7280" }}>· {n}</span>}
            </button>
          );
        })}
      </div>

      <div className="dashboard-card adm-table-card">
        {loading ? (
          <div className="dashboard-loading">Loading...</div>
        ) : sessions.length === 0 ? (
          <div className="dashboard-loading">
            {failed ? "Sessions didn’t load." : `No sessions${status ? ` with status “${status}”` : ""}.`}
          </div>
        ) : (
          <table className="adm-table adm-table--wide">
            <thead>
              <tr>
                <th>Learner</th><th>Expert</th><th>Status</th>
                <th>Scheduled</th><th>Started</th><th>Duration</th><th>Actual attendance</th><th>Booked</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td>{s.learner}</td>
                  <td>{s.expert}</td>
                  <td>
                    <span style={{
                      fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 100,
                      textTransform: "capitalize",
                      background: `${STATUS_COLOR[s.status] || "#9ca3af"}22`,
                      color: STATUS_COLOR[s.status] || "#6b7280",
                    }}>
                      {s.status === "requested" ? "pending" : s.status}
                    </span>
                  </td>
                  <td>{fmt(s.scheduled_for)}</td>
                  <td>{s.started_at ? fmt(s.started_at) : "—"}</td>
                  <td>{s.duration_mins} min</td>
                  <td><AttendanceCell attendance={s.attendance} /></td>
                  <td>{fmt(s.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default SkillSessionsAdmin;
