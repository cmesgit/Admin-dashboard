// Shared fields for the dedicated ticker advertisement editor.
//
// This is the first screen anywhere in the CMS that can set an announcement's
// DISPLAY WINDOW. `starts_at`/`ends_at` have existed on the model all along and
// `utils/datetimeLocal.js` was written to convert them, but the notice modal on
// Questions & notices never sent either field — so until now an admin could not
// schedule a notice at all, and there was nothing on screen to say so.
import { useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import ImageUploadField from "../../components/ImageUploadField";
import { isoToLocalInput, localInputToIso, announcementStart } from "../../utils/datetimeLocal";
import { TICKER_SLOTS, unbuiltSlots } from "./tickerSlots";

// Mirrors content.models.TickerKind, and the two rules its clean() enforces.
const KINDS = [
  { id: "new_course", label: "New course", metric: false },
  { id: "enrolment", label: "Enrolment", metric: true },
  { id: "new_mentor", label: "New mentor", metric: false },
  { id: "practice", label: "Practice set", metric: true },
  // Derived from the end time on every read — never stored. See below.
  { id: "deadline", label: "Deadline", metric: false },
  { id: "milestone", label: "Milestone", metric: true },
  { id: "current_affairs", label: "Current affairs", metric: false },
  { id: "mentor_spotlight", label: "Mentor spotlight", metric: true },
];

const blank = {
  message: "", body: "", caption: "", kind: "", slots: [], level: "info",
  link_label: "", link_url: "", metric_value: "", metric_label: "",
  pinned: false, starts_at: "", ends_at: "", image_url: "",
};

/** Row -> form state. Kept out of the component so the initial state can be
 *  computed lazily, with no effect involved: the editor keys this form by item,
 *  so `initial` never changes while it is mounted, and syncing
 *  it in an effect would just be a cascading re-render. */
const fromRow = (row) => {
  if (!row) return blank;
  return {
    ...blank, ...row,
    slots: row.slots?.length ? row.slots : [],
    // Note: isoToLocalInput, never `toISOString().slice(0, 10)` — that converts to
    // UTC first, so any IST time before 05:30 shows the previous day.
    starts_at: isoToLocalInput(row.starts_at),
    ends_at: isoToLocalInput(row.ends_at),
  };
};

function AdPreview({ form, file, imageUrl, kindLabel }) {
  const imageRef = useRef(null);
  useEffect(() => {
    if (!file || !imageRef.current) return;
    const url = URL.createObjectURL(file);
    imageRef.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <section className="ticker-ad-preview" aria-label="Advertisement preview">
      <p className="cs-field__hint">Preview · The selected location controls the final size.</p>
      <div className="ticker-ad-preview__card">
        {(file || imageUrl) && <img ref={imageRef} src={file ? undefined : imageUrl} alt="Advertisement preview" />}
        <div>
          <span className="cs-chip cs-tone-info">
            {kindLabel || "Plain text"}{form.caption ? ` · ${form.caption}` : ""}
          </span>
          <strong>{form.message || "Your advertisement title"}</strong>
          {form.body && <p>{form.body}</p>}
          {form.link_url && <span className="cs-muted">{form.link_label || "Explore"} ↗ {form.link_url}</span>}
        </div>
      </div>
    </section>
  );
}

const TickerItemForm = ({ initial, busy, error, onCancel, onSubmit, onDirtyChange, submitRef }) => {
  const [savedForm] = useState(() => fromRow(initial));
  const [f, setF] = useState(savedForm);
  /* The picked File is kept OUT of form state: it cannot be JSON-encoded, and
     the request only becomes multipart when one exists (see buildBody). */
  const [file, setFile] = useState(null);
  const [imageRemoved, setImageRemoved] = useState(false);
  const [imageInputKey, setImageInputKey] = useState(0);
  const dirty = JSON.stringify(f) !== JSON.stringify(savedForm) || Boolean(file) || imageRemoved;
  useEffect(() => { onDirtyChange(dirty); }, [dirty, onDirtyChange]);

  const removePicture = () => {
    setFile(null);
    setImageRemoved(true);
    setImageInputKey((key) => key + 1);
    setF((p) => ({ ...p, image_url: "" }));
  };

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const kindDef = useMemo(() => KINDS.find((k) => k.id === f.kind), [f.kind]);
  const cardSlots = useMemo(
    () => f.slots.filter((s) => s !== "navbar"), [f.slots],
  );
  const isEdit = Boolean(initial?.id);
  const pending = useMemo(() => unbuiltSlots(f.slots), [f.slots]);

  /* A mentor spotlight reuses the queue's generic fields for a person —
     name/subject/photo/link — rather than needing its own table (README §5).
     The one real cost of that reuse is the labels: "What it says" over a
     field you type a person's name into is confusing. So the labels follow
     the kind. */
  const isMentor = f.kind === "mentor_spotlight";
  const L = isMentor
    ? { message: "Mentor’s name", messageHint: "Shown in bold on the card.",
        messagePlaceholder: "e.g. Esther Lalrinpuii",
        body: "Subject", bodyPlaceholder: "e.g. Chemistry",
        image: "Their photo" }
    : { message: "Advertisement title", messageHint: "",
        messagePlaceholder: "e.g. Class 10 Science · MBSE",
        body: "Second line (optional)", bodyPlaceholder: "e.g. Now enrolling",
        image: "Picture" };

  const toggleSlot = (id) => setF((p) => ({
    ...p,
    slots: p.slots.includes(id) ? p.slots.filter((s) => s !== id) : [...p.slots, id],
  }));

  const onKind = (id) => setF((p) => ({
    ...p, kind: id,
    // Clear a metric the server would reject anyway: it refuses one on a
    // deadline (derived) and on the glyph kinds (nothing renders it). Leaving
    // a stale value here would 400 on a field the admin can no longer see.
    metric_value: KINDS.find((k) => k.id === id)?.metric ? p.metric_value : "",
    metric_label: KINDS.find((k) => k.id === id)?.metric ? p.metric_label : "",

  }));

  // Mirrors Announcement.clean() so the admin is told before the round trip.
  const localProblem =
    !f.message.trim() ? "Enter an advertisement title."
      : cardSlots.length && !f.kind
        ? `Choose a card style — this advertisement appears in ${cardSlots.length} location${cardSlots.length === 1 ? "" : "s"} outside the top notice strip.`
        : f.ends_at && f.starts_at && new Date(f.ends_at) <= new Date(f.starts_at)
          ? "The end time must be after the start time."
          : "";

  const submit = (leaveForQueue = true) => {
    if (localProblem || busy) return false;
    return onSubmit({
      message: f.message.trim(),
      body: f.body.trim(),
      caption: f.caption.trim(),
      kind: f.kind,
      slots: f.slots,
      level: f.level,
      link_label: f.link_label.trim(),
      link_url: f.link_url.trim(),
      metric_value: f.metric_value.trim(),
      metric_label: f.metric_label.trim(),
      pinned: f.pinned,
      starts_at: announcementStart(f.starts_at, isEdit),
      ends_at: localInputToIso(f.ends_at),   // null clears it
      // Note: New items are forced to DRAFT. `StatusedContentModel.status`
      // defaults to PUBLISHED and `starts_at` to now, so without this one
      // Save would put a card on the homepage instantly, with no confirm
      // step anywhere. Editing never sends status — the row's own switch
      // owns that, and silently re-drafting a live item would be worse.
      ...(isEdit ? {} : { status: "draft" }),
      // `image_url` is sent as typed; the File (if any) rides alongside as
      // multipart and the server prefers it. Sending "" clears the URL.
      image_url: f.image_url.trim(),
      // Omitting image preserves the upload. Clear it explicitly, unless a
      // replacement File is about to be sent under the same field name.
      ...(imageRemoved && !file ? { image: null } : {}),
    }, file, leaveForQueue);
  };

  useImperativeHandle(submitRef, () => ({ save: submit }));

  return (
    <form
      className="cs-card ticker-item-form"
      aria-labelledby="ticker-details-title"
      onSubmit={(e) => { e.preventDefault(); if (!busy) submit(); }}
    >
      <fieldset className="ticker-item-form__fields" disabled={busy}>
        <h2 className="cs-card__title" id="ticker-details-title">Advertisement details</h2>
        <AdPreview form={f} file={file} imageUrl={(!imageRemoved && initial?.image) || f.image_url || ""} kindLabel={kindDef?.label} />
        <p className="cs-field__hint cs-field__hint--tight">
          {isEdit
            ? (initial.status === "published" ? "This advertisement is published. Saving updates it wherever its display dates allow it to appear." : "Saving keeps this advertisement’s current visibility.")
            : "Save as a draft, then return to Advertisements and turn on the advertisement’s switch when ready."}
        </p>

        <div className="cs-field">
          <label className="cs-field__label" htmlFor="t-message">{L.message}</label>
          <input
            id="t-message"
            maxLength={300}
            className="cs-input cs-input--block"
            value={f.message}
            autoFocus
            onChange={(e) => set("message", e.target.value)}
            placeholder={L.messagePlaceholder}
          />
        </div>

        <div className="cs-field">
          <span className="cs-field__label">Where to show this advertisement</span>
          <div className="cs-steps">
            {TICKER_SLOTS.map((s) => {
              const on = f.slots.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  /* Deliberately NOT disabled when unbuilt: queueing an item
                     ahead of its surface is a legitimate thing to do, and the
                     server accepts it. It is labelled, not blocked. */
                  title={s.built ? s.where : `${s.where} — not built yet`}
                  className={`cs-chip ${on ? "cs-tone-ok" : "cs-tone-muted"}`}
                  onClick={() => toggleSlot(s.id)}
                >
                  {s.label}{s.built ? "" : " · soon"}
                </button>
              );
            })}
          </div>
          <p className="cs-field__hint">
            {f.slots.length === 0
              ? "No locations selected. It will use the top notice strip only."
              : `Selected for ${f.slots.length} location${f.slots.length === 1 ? "" : "s"}. It appears there when published and within its display dates.`}
          </p>
          {pending.length > 0 && (
            <p className="cs-field__warn">
              {pending.length === 1 ? "This place isn’t" : "These places aren’t"}
              {" "}built yet, so nothing will appear there for now:{" "}
              {pending.map((id) =>
                TICKER_SLOTS.find((s) => s.id === id)?.label).join(", ")}.
              You can still save it — it will start showing the day that
              screen ships.
            </p>
          )}
        </div>

        <div className="cs-field">
          <label className="cs-field__label" htmlFor="t-kind">Card style</label>
          <select
            id="t-kind"
            className="cs-input cs-input--block"
            value={f.kind}
            onChange={(e) => onKind(e.target.value)}
          >
            <option value="">Plain text — top notice strip only</option>
            {KINDS.map((k) => (
              <option key={k.id} value={k.id}>{k.label}</option>
            ))}
          </select>
          {cardSlots.length > 0 && !f.kind && (
            <p className="cs-field__warn">
              Choose a card style for the locations selected above.
            </p>
          )}
        </div>

        {isMentor && (
          <p className="cs-field__hint">
            Add the teacher’s public profile link below so visitors can meet
            them. Login and signup show their photo, name and subject.
          </p>
        )}

        {f.kind && (
          <div className="cs-field">
            <label className="cs-field__label" htmlFor="t-caption">Caption (optional)</label>
            <input
              id="t-caption"
              maxLength={60}
              className="cs-input cs-input--block"
              value={f.caption}
              onChange={(e) => set("caption", e.target.value)}
              placeholder="e.g. Enrolling now"
            />
            <p className="cs-field__hint">
              A short line shown right next to the card style above — unlike
              the featured number below, every card style can carry one.
            </p>
          </div>
        )}

        {f.kind && (
          <div className="cs-field">
            <label className="cs-field__label" htmlFor="t-body">{L.body}</label>
            <input
              id="t-body"
              className="cs-input cs-input--block"
              value={f.body}
              onChange={(e) => set("body", e.target.value)}
              placeholder={L.bodyPlaceholder}
            />
            <p className="cs-field__hint">
              {isMentor
                ? "Shown under the name."
                : "This line appears on cards, but not in the top notice strip."}
            </p>
          </div>
        )}

        {kindDef?.metric && (
          <div className="cs-field">
            <label className="cs-field__label" htmlFor="t-metric">Featured number (optional)</label>
            <input
              id="t-metric"
              className="cs-input"
              value={f.metric_value}
              onChange={(e) => set("metric_value", e.target.value)}
              placeholder="2,400"
            />
            <input
              id="t-metric-label"
              className="cs-input"
              value={f.metric_label}
              onChange={(e) => set("metric_label", e.target.value)}
              placeholder="STUDENTS"
              aria-label="Label for the featured number"
            />
            <p className="cs-field__hint">
              Typed as text, so “2,400” keeps its comma.
            </p>
          </div>
        )}

        {f.kind === "deadline" && (
          <p className="cs-field__hint">
            The countdown is worked out from the end time below, every time
            someone loads the page — so it is never out of date.
          </p>
        )}

        <div className="cs-field">
          <span className="cs-field__label">{L.image}</span>
          <div className="cs-picker">
            <ImageUploadField
              key={imageInputKey}
              value={file}
              onChange={setFile}
              previewUrl={(!imageRemoved && initial?.image) || f.image_url || null}
              previewClassName="cs-thumb"
              disabled={busy}
            />
          </div>
          {(file || (!imageRemoved && initial?.image) || f.image_url) && (
            <button
              type="button"
              className="cs-btn-ghost"
              disabled={busy}
              onClick={removePicture}
            >
              Remove picture
            </button>
          )}
          {imageRemoved && !file && !f.image_url && (
            <p className="cs-field__hint">No picture will be shown after saving.</p>
          )}
          <input
            className="cs-input cs-input--block"
            value={f.image_url}
            onChange={(e) => {
              setFile(null);
              setImageRemoved(true);
              setImageInputKey((key) => key + 1);
              set("image_url", e.target.value);
            }}
            placeholder="…or paste an image link"
            aria-label="Image link"
          />
          {/* Names every surface, because the previous wording listed three
              and an editor could only find out about the rest by trying.
              It also claimed the band shows a picture "full width" when the
              band and footer share one card component, and omitted the auth
              screens entirely — which is how a signup picture came to be
              uploaded against a surface that dropped it. Keep this in step
              with the render branches if a surface changes. */}
          <p className="cs-field__hint">
            {isMentor
              ? "A head-and-shoulders photo works best — it is shown as a rounded square."
              : "Shown as a card image in the homepage circle, between homepage sections, in the footer and in login’s "
                + "left panel; as a thumbnail below login, on signup and courses; and on the student "
                + "dashboard. The top notice strip is text-only."}
          </p>
        </div>

        <div className="cs-field">
          <label className="cs-field__label" htmlFor="t-level">Highlight colour</label>
          <select
            id="t-level"
            className="cs-input cs-input--block"
            value={f.level}
            onChange={(e) => set("level", e.target.value)}
          >
            <option value="info">Ordinary — blue</option>
            <option value="success">Good news — green</option>
            <option value="warning">Needs attention — amber</option>
          </select>
        </div>

        <>
            <div className="cs-field">
              <label className="cs-field__label" htmlFor="t-label">Button text (optional)</label>
              <input
                id="t-label"
                className="cs-input cs-input--block"
                value={f.link_label}
                onChange={(e) => set("link_label", e.target.value)}
              />
            </div>

            <div className="cs-field">
              <label className="cs-field__label" htmlFor="t-url">Destination link (optional)</label>
              <input
                id="t-url"
                className="cs-input cs-input--block"
                value={f.link_url}
                onChange={(e) => set("link_url", e.target.value)}
                placeholder="/courses or https://example.com"
              />
              <p className="cs-field__hint">Enter a website path such as /courses, or a full link beginning with https://. Leave empty for an advertisement without a link.</p>
              {f.link_label && !f.link_url && (
                <p className="cs-field__warn">The button has words but nowhere to go.</p>
              )}
            </div>
        </>

        <div className="cs-field">
          <label className="cs-field__label" htmlFor="t-start">Show from</label>
          <input
            id="t-start"
            type="datetime-local"
            className="cs-input cs-input--block"
            value={f.starts_at}
            onChange={(e) => set("starts_at", e.target.value)}
          />
          <p className="cs-field__hint">
            Leave empty to start when published. Dates and times use your device’s time zone.
          </p>
        </div>

        <div className="cs-field">
          <label className="cs-field__label" htmlFor="t-end">Stop showing</label>
          <input
            id="t-end"
            type="datetime-local"
            className="cs-input cs-input--block"
            value={f.ends_at}
            onChange={(e) => set("ends_at", e.target.value)}
          />
          <p className="cs-field__hint">
            Leave empty to run until you switch it off.
          </p>
        </div>

        <div className="cs-field">
          <label className="cs-field__label" htmlFor="t-pin">
            <input
              id="t-pin"
              type="checkbox"
              checked={f.pinned}
              onChange={(e) => set("pinned", e.target.checked)}
            />{" "}
            Show this advertisement before unpinned advertisements
          </label>
        </div>

        {(localProblem || error) && (
          <p className="cs-error" role="alert">{error || localProblem}</p>
        )}

        <div className="cs-confirm__actions">
          <button type="button" className="cs-btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="submit"
            className="cs-btn-primary cs-btn-primary--sm"
            disabled={busy || Boolean(localProblem)}
          >
            {busy ? "Saving…" : (isEdit ? "Save" : "Save as draft")}
          </button>
        </div>
      </fieldset>
    </form>
  );
};

export default TickerItemForm;
