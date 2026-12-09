// src/pages/SkillStrikes.jsx
//
// Skill Dev cancellation policy — the admin's view of every strike (teachers)
// and late-cancellation / missed-session mark (learners), and the one control
// the policy gives an admin: waive a penalty (emergency, mistaken report) or
// restore one.
//   GET  /skill/admin/strikes/?party=&show=&q=   → { rules, counts, people[], records[] }
//   POST /skill/admin/strikes/<session_id>/      → { action: waive | restore }
//
// Every figure comes from the backend's skills/cancellation.py helpers, so
// this screen says exactly what the teacher's and learner's own banners say.

import { useCallback, useEffect, useRef, useState } from "react";
import { Search, Undo2, ShieldOff } from "lucide-react";
import { getSkillStrikes, setSkillStrike } from "../api/admin";
import ConfirmModal from "../components/ConfirmModal";
import Toast from "../components/Toast";
import "../css/Moderator.css";   // .mod-badge / .mod-btn (lazy chunk: import it here;
                                 //  the toast brings its own css/Toast.css)
import "../css/NewScreens.css";  // .ns-chips / .ns-chip / .ns-search / .ns-muted
import "../css/SkillStrikes.css";

const PARTIES = [
  { key: "",        label: "Everyone" },
  { key: "expert",  label: "Teachers" },
  { key: "learner", label: "Learners" },
];
const SHOWS = [
  { key: "active", label: "Active (last 30 days)" },
  { key: "waived", label: "Waived" },
  { key: "all",    label: "All time" },
];

const fmt = (iso, withTime = true) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", withTime
    ? { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }
    : { day: "numeric", month: "short" });
};

function kindLabel(r) {
  if (r.party === "expert") return r.kind === "no_show" ? "Didn't start the class" : "Cancelled late";
  return r.kind === "no_show" ? "Didn't attend" : "Cancelled late";
}

/** What a person's active penalties have triggered right now. */
function Consequence({ p }) {
  if (p.hidden_until) {
    return <span className="mod-badge pal-red">Hidden from directory until {fmt(p.hidden_until, false)}</span>;
  }
  if (p.paused_until) {
    return <span className="mod-badge pal-red">Bookings paused until {fmt(p.paused_until, false)}</span>;
  }
  if (p.cancels_often) return <span className="mod-badge pal-yellow">Shows &ldquo;Cancels often&rdquo;</span>;
  return <span className="ns-muted">No effect yet</span>;
}

const SkillStrikes = () => {
  const [party, setParty] = useState("");
  const [show, setShow] = useState("active");
  const [q, setQ] = useState("");
  const [data, setData] = useState(null);
  const [confirm, setConfirm] = useState(null);   // record awaiting a waive
  const [busy, setBusy] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const say = (message, tone = "success") => {
    clearTimeout(toastTimer.current);
    setToast({ message, tone });
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const load = useCallback(() => {
    const params = { show };
    if (party) params.party = party;
    if (q.trim()) params.q = q.trim();
    getSkillStrikes(params).then(setData);
  }, [party, show, q]);

  // Debounced so typing in the search box doesn't fire a request per key.
  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const act = async (r, action) => {
    setBusy(r.session_id);
    try {
      const res = await setSkillStrike(r.session_id, action);
      const st = res.standing;
      const who = r.person.name;
      say(action === "waive"
        ? `Waived. ${who} now has ${st.active} active.`
        : `Restored. ${who} now has ${st.active} active.`);
      load();
    } catch (e) {
      say(e?.response?.data?.detail || "Couldn't save that — please try again.", "error");
    } finally {
      setBusy(null);
      setConfirm(null);
    }
  };

  if (data === null) return <div className="dashboard-loading">Loading…</div>;

  const { rules, counts, people, records } = data;

  return (
    <div className="dashboard-wrapper">
      <h1 className="dashboard-title">Strikes &amp; late cancellations</h1>

      {data.__failed && (
        <div className="sst-failed">Couldn't load strikes from the server. What's below may be incomplete.</div>
      )}

      {rules && (
        <p className="sst-rules">
          Counted over the last {rules.window_days} days. A teacher with {rules.teacher_warn_at} strikes shows
          &ldquo;Cancels often&rdquo;; at {rules.teacher_hide_at} they're hidden from the directory for{" "}
          {rules.teacher_hide_days} days. A learner with {rules.learner_pause_at} marks can't book for{" "}
          {rules.learner_pause_days} days. Waive a penalty for a genuine emergency or a mistaken report — it can
          be restored.
        </p>
      )}

      <div className="sst-stats">
        <div className="dashboard-card sst-stat"><b>{counts.teachers ?? 0}</b><span>teachers with strikes</span></div>
        <div className="dashboard-card sst-stat"><b>{counts.hidden ?? 0}</b><span>hidden from directory now</span></div>
        <div className="dashboard-card sst-stat"><b>{counts.learners ?? 0}</b><span>learners with marks</span></div>
        <div className="dashboard-card sst-stat"><b>{counts.paused ?? 0}</b><span>learners paused now</span></div>
        <div className="dashboard-card sst-stat"><b>{counts.waived_30d ?? 0}</b><span>waived in 30 days</span></div>
      </div>

      <div className="sst-controls">
        <div className="ns-chips">
          {PARTIES.map((p) => (
            <button key={p.key || "all"} type="button"
                    className={`ns-chip${party === p.key ? " active" : ""}`}
                    aria-pressed={party === p.key}
                    onClick={() => setParty(p.key)}>{p.label}</button>
          ))}
        </div>
        <div className="ns-search">
          <Search size={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email"
                 aria-label="Search name or email" />
        </div>
      </div>

      <h2 className="sst-h2">People with active penalties</h2>
      <div className="dashboard-card adm-table-card">
        {people.length === 0 ? (
          <div className="sst-empty">
            {q ? "Nobody matches that search." : "Nobody has an active strike or mark."}
          </div>
        ) : (
          <table className="adm-table adm-table--wide">
            <thead>
              <tr><th>Who</th><th>Role</th><th>Active</th><th>Effect now</th><th>Latest</th></tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={`${p.party}-${p.key}`}>
                  <td>
                    <div className="payments-user">{p.name}</div>
                    <div className="payments-email">{p.email}</div>
                  </td>
                  <td>{p.party === "expert" ? "Teacher" : "Learner"}</td>
                  <td>
                    <b>{p.active}</b>
                    <span className="ns-muted"> of {p.party === "expert" ? rules?.teacher_hide_at : rules?.learner_pause_at}</span>
                  </td>
                  <td><Consequence p={p} /></td>
                  <td>{fmt(p.last_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="sst-recordsHead">
        <h2 className="sst-h2">Records</h2>
        <div className="ns-chips">
          {SHOWS.map((s) => (
            <button key={s.key} type="button"
                    className={`ns-chip sm${show === s.key ? " active" : ""}`}
                    aria-pressed={show === s.key}
                    onClick={() => setShow(s.key)}>{s.label}</button>
          ))}
        </div>
      </div>
      <div className="dashboard-card adm-table-card">
        {records.length === 0 ? (
          <div className="sst-empty">No records here.</div>
        ) : (
          <table className="adm-table adm-table--wide">
            <thead>
              <tr><th>When</th><th>Against</th><th>What happened</th><th>Session</th><th /></tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.session_id} className={r.waived ? "sst-waived" : undefined}>
                  <td>{fmt(r.at)}</td>
                  <td>
                    <div className="payments-user">{r.person.name}</div>
                    <div className="payments-email">{r.party === "expert" ? "Teacher" : "Learner"}</div>
                  </td>
                  <td>
                    {kindLabel(r)}
                    {r.waived && <span className="mod-badge pal-gray sst-inline">Waived</span>}
                    {r.cancel_reason && <div className="sst-reason">&ldquo;{r.cancel_reason}&rdquo;</div>}
                    {r.refund_due && (
                      <div className="sst-reason">{r.refund_received_at ? "Refund received" : "Refund owed to learner"}</div>
                    )}
                  </td>
                  <td>
                    <div>with {r.other}</div>
                    <div className="payments-email">{fmt(r.scheduled_for)}</div>
                  </td>
                  <td className="sst-action">
                    {r.waived ? (
                      <button type="button" className="mod-btn ghost" disabled={busy === r.session_id}
                              onClick={() => act(r, "restore")}>
                        <Undo2 size={14} /> Restore
                      </button>
                    ) : (
                      <button type="button" className="mod-btn warn" disabled={busy === r.session_id}
                              onClick={() => setConfirm(r)}>
                        <ShieldOff size={14} /> Waive
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {confirm && (
        <ConfirmModal
          title="Waive this penalty?"
          message={`${kindLabel(confirm)} by ${confirm.person.name} (${fmt(confirm.at)}) will stop counting.`}
          extra={<p className="sst-confirmExtra">{confirm.party === "expert"
            ? "If that brings them under the limits, “Cancels often” or the directory hide lifts at once. You can restore it later."
            : "If that brings them under the limit, their booking pause lifts at once. You can restore it later."}</p>}
          onConfirm={() => act(confirm, "waive")}
          onCancel={() => setConfirm(null)}
        />
      )}

      <Toast message={toast?.message} tone={toast?.tone} />
    </div>
  );
};

export default SkillStrikes;
