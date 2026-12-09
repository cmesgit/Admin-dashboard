// PLACEMENT: src/api/admin_counseling.js   (NEW FILE — admin app)
// Append these exports to api/admin.js, OR keep as a separate module and
// import from it in the two counselling pages — either works since both
// files share the same `api` client instance shape.

import api from "./apiClient";

/* ── Counselor applications (mirrors getApprovals/actOnApproval) ── */
export const getCounselorApplications = async (status = "pending") =>
  (await api.get("/counseling/admin/applications/", { params: { status } })).data;
  // → { results: [...], count, stats: {pending, approved} }

export const actOnCounselorApplication = async (id, action, note = "") =>
  (await api.post(`/counseling/admin/applications/${id}/action/`, { action, note })).data;
  // action: approve | reject | suspend | relist | reopen (rejected → pending, for re-review)

/* ── Appointments oversight ── */
export const getCounselingAppointments = async (params = {}) =>
  (await api.get("/counseling/admin/appointments/", { params })).data;
  // params: {status, search, counselor, page, page_size}
  // → { results, count, page, page_size, num_pages, stats: {upcoming, pending, completed, counselors} }

/* ── One appointment + admin actions (counselling Phase 6) ── */
export const getCounselingAppointment = async (id) =>
  (await api.get(`/counseling/admin/appointments/${id}/`)).data;
  // → appointment + `report` (the PUBLISHED report, or null) — never drafts or private notes

export const cancelCounselingAppointment = async (id, reason) =>
  (await api.post(`/counseling/admin/appointments/${id}/cancel/`, { reason })).data;
  // pending|confirmed only; student + counsellor are notified with the reason

export const reassignCounselingAppointment = async (id, counselor_id, reason = "") =>
  (await api.post(`/counseling/admin/appointments/${id}/reassign/`, { counselor_id, reason })).data;
  // same time, another approved counsellor who is free then (409 if busy)

/* ── Leads: admissions contact enquiries → a counsellor (decision D4) ── */
export const assignLeadToCounselor = async (contactId, counselor_id, note = "") =>
  (await api.post(`/counseling/admin/leads/${contactId}/assign/`, { counselor_id, note })).data;
