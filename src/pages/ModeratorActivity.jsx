// Moderator Activity — oversight of moderators. KPIs + per-moderator rows +
// action-type breakdown + queue cards. Data: /forum/admin/moderation-overview/
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getModerationOverview } from "../api/admin";
import { getChatModerationOverview } from "../api/admin_communication";
import LoadFailedNotice, { loadFailed } from "../components/LoadFailedNotice";
import "../css/NewScreens.css";

const RANGES = [
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
];

const SCOPES = [
  { key: "forum", label: "Forum", load: getModerationOverview },
  { key: "chat", label: "Chat", load: getChatModerationOverview },
];

// Forum breaks its chart down by moderator action verb (ModerationAction.action,
// e.g. "suspend"); Chat breaks it down by report status instead (Report.status,
// e.g. "ACTION_TAKEN") — this screen renders both through the same bars, so one
// map covers both shapes. Falls back to a de-underscored, capitalized version
// of the raw code for anything not listed, so a future backend addition never
// surfaces a literal snake_case/SCREAMING_CASE string.
const ACTION_LABEL = {
  dismiss: "Dismissed", delete: "Deleted", warn: "Warned", ban: "Banned",
  unban: "Unbanned", restore: "Restored", suspend: "Suspended",
  lock: "Locked", unlock: "Unlocked",
  OPEN: "Open", REVIEWED: "Reviewed", ACTION_TAKEN: "Action taken", DISMISSED: "Dismissed",
};
const actionLabel = (type) =>
  ACTION_LABEL[type] || (type || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

const ModeratorActivity = () => {
  const [data, setData] = useState({ kpis: [], moderators: [], breakdown: [], queues: [] });
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState("7d");
  const [scope, setScope] = useState("forum");
  // Forum's loader is safe()-wrapped (outage = empty fallback tagged
  // __failed); Chat's throws. Either way the empty shape used to render as
  // "No moderator actions in this period." — a false all-quiet.
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    const load = SCOPES.find((s) => s.key === scope).load;
    load(range)
      .then((d) => { setFailed(loadFailed(d)); setData(d); })
      .catch(() => { setFailed(true); setData({ kpis: [], moderators: [], breakdown: [], queues: [] }); })
      .finally(() => setLoading(false));
  }, [range, scope, reloadKey]);

  const maxBreak = Math.max(1, ...data.breakdown.map((b) => b.count));

  return (
    <div className="dashboard-wrapper">
      <div className="ns-head-row">
        <h1 className="dashboard-title" style={{ marginBottom: 0 }}>Moderator Activity</h1>
        <div className="ls-chips">
          {SCOPES.map((s) => (
            <button key={s.key} className={`ls-chip${scope === s.key ? " active" : ""}`} onClick={() => setScope(s.key)}>{s.label}</button>
          ))}
          <span style={{ width: 8 }} />
          {RANGES.map((r) => (
            <button key={r.key} className={`ls-chip${range === r.key ? " active" : ""}`} onClick={() => setRange(r.key)}>{r.label}</button>
          ))}
        </div>
      </div>

      {failed && (
        <LoadFailedNotice
          what={`${scope} moderation activity`}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      )}

      <div className="ns-kpi-row">
        {(data.kpis || []).map((k) => (
          <div key={k.key} className="ns-kpi">
            <div className="ns-kpi-val">{k.value}</div>
            <div className="ns-kpi-label">{k.label}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="dashboard-loading">Loading…</div>
      ) : failed ? null : (
        <>
          {/* Queues — amber when they have items */}
          <div className="ns-queue-row">
            {(data.queues || []).map((qc) => (
              <Link key={qc.key} to={qc.href || "#"} className={`ns-queue-card${qc.count > 0 ? " has-items" : ""}`}>
                <span className="ns-queue-label">{qc.label}</span>
                <span className="ns-queue-count">{qc.count}</span>
              </Link>
            ))}
          </div>

          <div className="ns-two-col">
            <div className="dashboard-card" style={{ textAlign: "left" }}>
              <h3 style={{ marginTop: 0 }}>Per moderator</h3>
              {data.moderators.length === 0 ? (
                <p className="ns-muted">No moderator actions in this period.</p>
              ) : (
                data.moderators.map((m) => (
                  <div key={m.email} className="ns-assign-row">
                    <span>{m.name}</span>
                    <span className="ns-muted">{m.week} actions</span>
                  </div>
                ))
              )}
            </div>

            <div className="dashboard-card" style={{ textAlign: "left" }}>
              <h3 style={{ marginTop: 0 }}>Action types</h3>
              {data.breakdown.length === 0 ? (
                <p className="ns-muted">No actions recorded.</p>
              ) : (
                data.breakdown.map((b) => (
                  <div key={b.type} className="ns-bar-row">
                    <span className="ns-bar-label">{actionLabel(b.type)}</span>
                    <div className="ns-bar-track">
                      <div className="ns-bar-fill" style={{ width: `${(b.count / maxBreak) * 100}%` }} />
                    </div>
                    <span className="ns-bar-val">{b.count}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ModeratorActivity;
