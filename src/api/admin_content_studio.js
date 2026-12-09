// Content Studio API (design_handoff_content_studio).
//
// Note: The prefix is /content/admin/… on top of apiClient's /api base — NOT
// /admin/content/…, which the handoff spec and all five of its scaffolds use
// and which resolves to nothing. See content/urls.py + config/urls.py:42.
//
// One file per feature area, matching this app's existing api/ convention
// (admin_scholarship.js, admin_question_bank.js, …).
import api from "./apiClient";
import { assertDraftAccepted } from "../utils/draftSaveQueue";
import { buildBody } from "../utils/buildBody";

const BASE = "/content/admin";

/** ⌘K palette. Queries shorter than 2 characters come back empty by design. */
export const searchContent = async (q, { signal } = {}) => {
  const { data } = await api.get(`${BASE}/search/`, { params: { q }, signal });
  return data;
};

/** The home screen's "Needs you" card. Always returns all three groups. */
export const getInbox = async () => {
  const { data } = await api.get(`${BASE}/inbox/`);
  return data;
};

/** Scheduled items in a date range. Empty days come back too. */
export const getCalendar = async (from, to) => {
  const { data } = await api.get(`${BASE}/calendar/`, { params: { from, to } });
  return data;
};

/** History feed, already grouped into days by the server. */
export const getActivity = async (limit = 50) => {
  const { data } = await api.get(`${BASE}/activity/`, { params: { limit } });
  return data;
};

/** Undo. Records a new revision rather than deleting one. */
export const restoreRevision = async (id) => {
  const { data } = await api.post(`${BASE}/revisions/${id}/restore/`);
  return data;
};

/** This author's pending edits for a page, plus its section list. */
export const getPageDraft = async (key) => {
  const { data } = await api.get(`${BASE}/pages/${key}/draft/`);
  return data;
};

/** Autosave. `sections` is { sectionKey: { field: value } }. */
export const savePageDraft = async (key, sections) => {
  const { data } = await api.put(`${BASE}/pages/${key}/draft/`, { sections });
  return assertDraftAccepted(data);
};

export const discardPageDraft = async (key) => {
  const { data } = await api.delete(`${BASE}/pages/${key}/draft/`);
  return data;
};

/** The publish checks. `can_publish` is false when anything blocks. */
export const getPageChecklist = async (key) => {
  const { data } = await api.get(`${BASE}/pages/${key}/checklist/`);
  return data;
};

/** Real destinations for a button, so the editor never shows a URL box. */
export const getLinkTargets = async () => {
  const { data } = await api.get(`${BASE}/link-targets/`);
  return data;
};

/** Applies this author's drafts onto the live rows in one transaction.
 *  Rejects with 409 + `blocking[]` when a check refuses. */
export const publishPage = async (key) => {
  const { data } = await api.post(`${BASE}/pages/${key}/publish/`);
  return data;
};

/** The Pictures library. Each asset carries usage_count and used_in[].
 *
 * Returns `{results, count, page, page_size, has_more}` — `count` is the real
 * table total, not the length of this page. `signal` matters: without it a slow
 * response for "her" can land after a fast one for "hero" and repaint the grid
 * with results for a query the box no longer contains. */
export const getMedia = async (q, { page = 1, signal } = {}) => {
  const { data } = await api.get(`${BASE}/media/`, {
    params: { ...(q ? { q } : {}), ...(page > 1 ? { page } : {}) },
    signal,
  });
  return data;
};

/** Upload one picture. Multipart — the browser sets the boundary itself. */
export const uploadMedia = async (file, altText = "") => {
  const form = new FormData();
  form.append("file", file);
  if (altText) form.append("alt_text", altText);
  const { data } = await api.post(`${BASE}/media/`, form);
  return data;
};

/** Delete. Rejects with a 409 carrying used_in[] when the picture is in use. */
export const deleteMedia = async (id) => {
  const { data } = await api.delete(`${BASE}/media/${id}/`);
  return data;
};

/** Reorder homepage sections.
 *
 * Note: `sections` must be the COMPLETE ordered list of section keys — the server
 * rejects a partial list with a 400, deliberately, so a stale tab can never
 * silently drop a section off the homepage.
 */
export const reorderSections = async (sections) => {
  const { data } = await api.post("/content/admin/home-section-order/reorder/", {
    sections,
  });
  return data;
};

/** Blog tags AND course categories on one screen. Reads across two apps. */
export const getLabels = async (q, { signal } = {}) => {
  const { data } = await api.get(`${BASE}/labels/`, {
    params: q ? { q } : {}, signal,
  });
  return data;
};

/** Repoints every relation in a transaction, then deletes the source.
 *  400s on merging into itself, or across differing CourseCategory groups. */
export const mergeLabels = async (kind, fromId, intoId) => {
  const { data } = await api.post(`${BASE}/labels/merge/`, {
    kind, from_id: fromId, into_id: intoId,
  });
  return data;
};

export const renameLabel = async (kind, id, name) => {
  const { data } = await api.patch(`${BASE}/labels/${kind}/${id}/`, { name });
  return data;
};

/** 409s with used_by when the label is still in use. */
export const deleteLabel = async (kind, id) => {
  const { data } = await api.delete(`${BASE}/labels/${kind}/${id}/`);
  return data;
};

/** How far each competitive exam has actually got. Every number is a real
 *  count — if it says zero subjects, there are zero subjects. */
export const getExamReadiness = async () => {
  const { data } = await api.get(`${BASE}/exams/readiness/`);
  return data;
};

/** Everything the New exam form needs, resolved server-side: the competitive
 *  categories (with whether each already carries a course), the status list
 *  with its plain-language consequences, and the card icon keys. All three are
 *  backend facts, so none of them is hardcoded on this side. */
export const getExamOptions = async () => {
  const { data } = await api.get(`${BASE}/exams/options/`);
  return data;
};

/** Create a competitive exam end to end — category, course, detail page and
 *  optionally the homepage card — in one transaction. Everything or nothing:
 *  a half-built exam is indistinguishable on screen from a finished one that
 *  simply isn't listed. */
export const createExam = async (payload) => {
  const { data } = await api.post(`${BASE}/exams/`, payload);
  return data;
};

/** Create a label of either kind. 409s on a case-variant tag, because
 *  ContentTag.slug is unique and slugified from the name. */
export const createLabel = async (kind, name, group) => {
  const { data } = await api.post(`${BASE}/labels/`, {
    kind, name, ...(group ? { group } : {}),
  });
  return data;
};

/* ── Showcase categories: the homepage Featured grid's filter tabs ──────────
 *
 * These were hardcoded in three repos at once until Phase 2a. `card_count` is
 * served per row so the UI can warn before a delete: `ShowcaseCourse.categories`
 * is a JSON list of slugs with no FK, so removing a tab cannot cascade — it
 * orphans the slug in every tagged card and those cards then fail validation on
 * their next save. The endpoint refuses that; switching `is_active` off is the
 * non-destructive way to hide a tab.
 *
 * Not paginated (pagination_class = None), so this returns a plain array. */
export const getShowcaseCategories = async () => {
  const { data } = await api.get(`${BASE}/showcase-categories/`);
  return Array.isArray(data) ? data : data?.results || [];
};

export const createShowcaseCategory = async (payload) => {
  const { data } = await api.post(`${BASE}/showcase-categories/`, payload);
  return data;
};

export const updateShowcaseCategory = async (id, payload) => {
  const { data } = await api.patch(`${BASE}/showcase-categories/${id}/`, payload);
  return data;
};

/** Rejects with 400 + card_count when cards still carry the slug. */
export const deleteShowcaseCategory = async (id) => {
  const { data } = await api.delete(`${BASE}/showcase-categories/${id}/`);
  return data;
};

/** Reorder the Featured grid. `ids` must be EVERY card id in the desired
 *  order — the endpoint 400s on a partial list, deliberately, so a stale tab
 *  cannot silently reshuffle the homepage. */
export const reorderShowcaseCards = async (ids) => {
  const { data } = await api.post(`${BASE}/showcase/reorder/`, { cards: ids });
  return data;
};

/* ── Live ticker (design_handoff_live_ticker Phase 2) ─────────────────
 *
 * The ticker queue is `content.Announcement` — it was already ~70% of a
 * ticker item and already rendered the navbar strip, so the feature extended
 * it rather than adding a second table.
 *
 * Note: Deliberately NOT reusing `getContentAnnouncements` from api/admin.js.
 * That one goes through `safe()`, which turns a failed request into `[]` and
 * sets `__failed` — so a backend outage renders as "the queue is empty",
 * which is exactly how a dead backend once got read as missing content. These
 * throw, and the screen shows the reason.
 */

/** The whole queue, newest slots included. Throws on failure. */
export const getTickerItems = async (params = {}, { signal } = {}) => {
  const { search = "", ...filters } = params;
  const items = new Map();
  let page = 1;
  let more = true;
  while (more) {
    const { data } = await api.get(`${BASE}/announcements/`, {
      params: { ...filters, page }, signal,
    });
    const rows = Array.isArray(data) ? data : data?.results || [];
    for (const row of rows) items.set(row.id, row);
    more = !Array.isArray(data) && Boolean(data?.next);
    page += 1;
  }
  const terms = search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return [...items.values()].filter((row) => {
    const text = [row.message, row.body, row.kind, row.link_label, row.link_url].join(" ").toLocaleLowerCase();
    return terms.every((term) => text.includes(term));
  });
};

export const getTickerItem = async (id, { signal } = {}) => {
  const { data } = await api.get(`${BASE}/announcements/${id}/`, { signal });
  return data;
};

/* `file` is an optional picked image. buildBody turns the payload into
 * FormData only when one is present — arrays like `slots` are JSON-encoded
 * per field, which is what the content admin endpoints expect alongside a
 * multipart file. Without a file it stays plain JSON, so nothing changes for
 * the common case. */
export const createTickerItem = async (payload, file) => {
  const { data: body, isMultipart } = buildBody(payload, file, "image");
  const { data } = await api.post(`${BASE}/announcements/`, body,
    isMultipart ? { headers: { "Content-Type": "multipart/form-data" } } : undefined);
  return data;
};

export const updateTickerItem = async (id, payload, file) => {
  const { data: body, isMultipart } = buildBody(payload, file, "image");
  const { data } = await api.patch(`${BASE}/announcements/${id}/`, body,
    isMultipart ? { headers: { "Content-Type": "multipart/form-data" } } : undefined);
  return data;
};

export const deleteTickerItem = async (id) => {
  const { data } = await api.delete(`${BASE}/announcements/${id}/`);
  return data;
};

/* ── Navbar mega-menu curation ────────────────────────────────────────
 * Replace, per column: a column with no active rows keeps the menu the
 * catalogue derives today. `getNavMenu` returns both, so the screen can
 * show what visitors see now next to what you've curated.
 */

export const getNavMenu = async ({ signal } = {}) => {
  const { data } = await api.get(`${BASE}/nav-menu/`, { signal });
  return data;
};

export const createNavMenuLink = async (payload) => {
  const { data } = await api.post(`${BASE}/nav-menu/`, payload);
  return data;
};

export const updateNavMenuLink = async (id, payload) => {
  const { data } = await api.patch(`${BASE}/nav-menu/${id}/`, payload);
  return data;
};

export const deleteNavMenuLink = async (id) => {
  await api.delete(`${BASE}/nav-menu/${id}/`);
};

/* The server refuses a partial list — send every id in the column. */
export const reorderNavMenu = async (group, ids) => {
  const { data } = await api.post(`${BASE}/nav-menu/reorder/`, { group, ids });
  return data;
};

/* Copy the derived menu into editable rows. A no-op for visitors. */
export const adoptNavMenu = async (group) => {
  const { data } = await api.post(`${BASE}/nav-menu/adopt/`, { group });
  return data;
};
