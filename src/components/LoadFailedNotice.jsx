import { AlertTriangle, RotateCw } from "lucide-react";
// Imported HERE, not by the page: every route is its own lazy chunk, so a
// stylesheet the component relies on must travel with the component or a hard
// refresh renders it unstyled (the .mod-toast trap).
import "../css/LoadFailedNotice.css";

/**
 * Says "the request failed" where a page would otherwise say "nothing here".
 *
 * The safe()-wrapped API helpers (api/admin.js, api/livestream.js, …) turn a
 * failed request into an empty fallback tagged with a non-enumerable
 * `__failed` flag. A page that ignores the flag renders an outage as an empty
 * list — a dead backend reads as "no payments", "no experts", "0 students".
 * Read the flag with `loadFailed(...)` and render this above (or instead of)
 * the empty state.
 *
 * `what` is the plain-language name of what didn't load ("payments").
 * `onRetry` is optional; without it the notice has no button.
 */
const LoadFailedNotice = ({ what = "this data", onRetry, className = "" }) => (
  <div className={`lfn ${className}`.trim()} role="alert">
    <AlertTriangle size={18} className="lfn-icon" aria-hidden="true" />
    <span className="lfn-text">
      Couldn&rsquo;t load {what} from the server. Anything empty or zero below is
      because the request failed, not because there is nothing there.
    </span>
    {onRetry && (
      <button type="button" className="lfn-retry" onClick={onRetry}>
        <RotateCw size={14} aria-hidden="true" /> Try again
      </button>
    )}
  </div>
);

/** True if any of the given safe() results came back as a failure fallback. */
export const loadFailed = (...results) => results.some((r) => Boolean(r?.__failed));

export default LoadFailedNotice;
