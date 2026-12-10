/*
 * The admin console's frame: sidebar navigation, header and page outlet.
 *
 * It also loads the badge counts shown in the sidebar (review queues,
 * enrolment requests, support tickets and so on) from the admin APIs
 * imported below, so every page gets them without loading them itself.
 */
import { lazy, Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import {
  LayoutDashboard,
  Users,
  BadgeCheck,
  BookOpen,
  ShieldCheck,
  UserCheck,
  CreditCard,
  FileCheck,
  ClipboardList,
  Settings,
  GraduationCap,
  School,
  BookCheck,
  ListChecks,
  Megaphone,
  FileText,
  Newspaper,
  Users2,
  CalendarClock,
  CalendarCheck2,
  LogOut,
  Flag,
  Send,
  LifeBuoy,
  UserRound,
  Activity,
  Radio,
  Video,
  BarChart3,
  Gavel,
  Search,
  Plus,
  ImageIcon,
  Award,
  Menu,
  X,
  HelpCircle,
  History,
  Layout,
  Tag,
  Paperclip,
  Globe,
  ShieldAlert,
} from "lucide-react";
import { getEnrollmentRequests } from "../api/admin";
import { getAdminQueue } from "../api/admin_queue";
import CommandPalette from "./CommandPalette";
import "../css/ContentStudioChrome.css";
import { getAdminSupportTickets } from "../api/admin_communication";
import { getReviewQueue } from "../api/admin_question_bank";
import { getScholarshipStats } from "../api/admin_scholarship";
const NewCourseWizard = lazy(() => import("./NewCourseWizard"));
// Lazy so an admin WITHOUT admin_v2_enabled downloads neither the shell nor
// AdminV2.css. The flag-off path has to stay exactly as it was, and that
// includes what ships over the wire during the rollout.
const AdminV2Shell = lazy(() => import("./AdminV2Shell"));
import "../css/AdminLayout.css";

// 7-group nav mirroring the LMS Admin Console handoff. `isNew` renders the
// blue "NEW" tag; `badgeKey` binds a live count pill (resolved below).
// Forum moderation lives in the public frontend; the admin app governs it via
// Roles & Permissions + Moderator Activity oversight.
const navGroups = [
  {
    header: null,
    items: [{ to: "/", icon: LayoutDashboard, label: "Overview", end: true }],
  },
  {
    header: "People",
    items: [
      { to: "/users", icon: Users, label: "Users" },
      { to: "/approvals", icon: UserCheck, label: "Teacher Approvals" },
      { to: "/roles", icon: ShieldCheck, label: "Roles & Permissions" },
      { to: "/research", icon: BookOpen, label: "Research Hub", isNew: true },
      // Explore community verification. Always listed: the screen itself
      // explains the two reasons it may be unreachable (feature off, or not
      // a superuser/ADMIN), which is more useful than a nav entry that is
      // silently absent. Both cases 404 at the API, so the screen cannot
      // tell them apart and says so.
      { to: "/verification", icon: BadgeCheck, label: "Verification", isNew: true },
      { to: "/moderator-activity", icon: Gavel, label: "Moderator Activity", isNew: true },
    ],
  },
  {
    header: "Academy",
    items: [
      { to: "/courses", icon: BookOpen, label: "Courses" },
      { to: "/teachers", icon: UserRound, label: "Teachers", isNew: true },
      { to: "/students", icon: School, label: "Students", isNew: true },
      { to: "/teacher-activity", icon: Activity, label: "Teacher Activity", isNew: true },
      { to: "/live-streams", icon: Radio, label: "Live Streams", isNew: true },
      { to: "/live-session-rules", icon: Settings, label: "Live Session Rules", isNew: true },
      { to: "/recordings", icon: Video, label: "Recordings", isNew: true },
      { to: "/group-session-attendance", icon: Users, label: "Group Session Attendance", isNew: true },
      { to: "/enrollment-requests", icon: FileCheck, label: "Enrollments", badgeKey: "enroll" },
      { to: "/enrollments", icon: ClipboardList, label: "Enrollment Mgmt" },
      { to: "/quizzes", icon: ListChecks, label: "Academy Quizzes" },
      // Directly under Academy Quizzes: both are "what students are given",
      // and this one is the only place an admin can ADD any of it.
      { to: "/academy-content", icon: Paperclip, label: "Content & Materials", isNew: true },
      { to: "/analytics", icon: BarChart3, label: "Analytics", isNew: true },
    ],
  },
  {
    header: "Question Bank",
    items: [
      { to: "/question-bank/review", icon: ListChecks, label: "Question Review", badgeKey: "questionBank", isNew: true },
    ],
  },
  {
    header: "Skill Dev",
    items: [
      { to: "/skill-experts", icon: Users2, label: "Skill Experts" },
      { to: "/skill-sessions", icon: CalendarClock, label: "Sessions" },
      { to: "/skill-strikes", icon: ShieldAlert, label: "Strikes", isNew: true },
      { to: "/skill-courses", icon: BookCheck, label: "Skill Courses" },
      { to: "/skill-cms", icon: ImageIcon, label: "Skill CMS" },
    ],
  },
  {
    header: "Instant Scholarship",
    items: [{ to: "/scholarship", icon: Award, label: "Instant Scholarship", badgeKey: "scholarship" }],
  },
  {
    header: "Counselling",
    items: [
      { to: "/counselor-approvals", icon: GraduationCap, label: "Counsellor Approvals" },
      { to: "/counseling-sessions", icon: CalendarCheck2, label: "Counselling Sessions" },
    ],
  },
  {
    header: "Payments",
    items: [
      { to: "/payments", icon: CreditCard, label: "Payments" },
      { to: "/payment-settings", icon: Settings, label: "Payment Settings" },
      { to: "/public-site", icon: Globe, label: "Public Site" },
      { to: "/ad-subscriptions", icon: Megaphone, label: "Ad Subscriptions" },
    ],
  },
  {
    header: "Content & Comms",
    items: [
      { to: "/content", icon: Newspaper, label: "Content (CMS)" },
      { to: "/communication/reports", icon: Flag, label: "Chat Reports" },
      { to: "/communication/messages", icon: Search, label: "Message Search" },
      { to: "/communication/support", icon: LifeBuoy, label: "Support Tickets", badgeKey: "support" },
      { to: "/communication/broadcast", icon: Send, label: "Broadcast" },
      { to: "/agreement-letter", icon: FileText, label: "Agreement Letter" },
    ],
  },
];

// design_handoff_content_studio Phase 2 — the CMS nav, grouped by the job
// someone is doing rather than by which table the rows live in. Replaces the
// single "Content (CMS)" entry above, and ONLY when
// GlobalSettings.content_studio_enabled is on; with the flag off the eight-tab
// panel at /content is what renders, exactly as today.
//
// Note: Every destination below is deliberately an existing route for now. Later
// phases replace the screens behind them one at a time; keeping the old URLs
// alive is what lets that happen without breaking bookmarks mid-rebuild.
// Note: `soon: true` used to mark a destination whose screen was not built yet:
// dimmed, tagged "Soon", and NOT navigating. Pointing such a row at
// /content?tab=<something ContentPanel doesn't know> would have silently
// fallen back to Blog Posts — the nav would look complete while entries
// quietly went to the wrong screen. Every entry is now a real screen and no
// row carries the flag; the mechanism stays because the next unbuilt screen
// will want it.
const studioNavGroups = [
  {
    header: "Content",
    items: [
      { to: "/content/home", icon: LayoutDashboard, label: "Home", end: true },
    ],
  },
  {
    header: "Write",
    items: [
      { to: "/content?tab=blogs", icon: FileText, label: "Posts & articles" },
      { to: "/content/questions?tab=affairs", icon: Newspaper, label: "Current affairs" },
      { to: "/content/questions", icon: HelpCircle, label: "Questions & notices" },
    ],
  },
  {
    header: "The website",
    items: [
      { to: "/content/pages/home", icon: Layout, label: "Site pages" },
      { to: "/content/cards", icon: LayoutDashboard, label: "Course cards" },
      { to: "/content/exams", icon: GraduationCap, label: "Exams" },
      { to: "/content/ticker", icon: Megaphone, label: "Advertisements" },
      { to: "/content/menu", icon: Menu, label: "Courses menu" },
    ],
  },
  {
    header: "Reusable",
    items: [
      { to: "/content/labels", icon: Tag, label: "Labels" },
      { to: "/content/pictures", icon: ImageIcon, label: "Pictures" },
    ],
  },
  {
    header: "Keeping track",
    items: [
      { to: "/content/history", icon: History, label: "History" },
      { to: "/content/schedule", icon: CalendarClock, label: "Schedule" },
    ],
  },
];

// ContentPanel's default tab when ?tab= is absent or unrecognised.
const DEFAULT_CONTENT_TAB = "blogs";

/** Is this Studio nav entry the one currently open?
 *
 * NavLink's own `isActive` compares pathname only and matches by prefix, so
 * every "/content?tab=…" entry lights up together — and all of them stay lit on
 * /content/blogs/:id. Studio entries are distinguished purely by their query
 * string, so the comparison has to include it.
 */
const isStudioLinkActive = (to, location) => {
  const [path, query] = to.split("?");
  if (path === "/content/ticker" && location.pathname.startsWith(`${path}/`)) return true;
  if (location.pathname !== path) return false;
  const want = new URLSearchParams(query || "").get("tab") || DEFAULT_CONTENT_TAB;
  const have = new URLSearchParams(location.search).get("tab") || DEFAULT_CONTENT_TAB;
  if (want === have) return true;

  // Two entries share /content/questions: "Current affairs" owns ?tab=affairs,
  // "Questions & notices" owns the rest of that screen's pills. Without this,
  // switching to the Notices pill left NO nav row lit, because the row's own
  // `to` has no ?tab= and so wants the default.
  if (path === "/content/questions") {
    const affairs = want === "affairs";
    return affairs ? have === "affairs" : have !== "affairs";
  }
  return false;
};

/** Swap the single Content entry for the four Studio groups when the flag is on,
 *  and add the standalone bank to Question Bank when the Quiz Hub flag is on.
 *
 *  The bank entry is flag-gated rather than always-on because its endpoints
 *  answer 503 while public_quiz_hub_enabled is off — a nav row that always
 *  leads to "switched off" is just a dead link. */
const buildNav = (studioOn, quizHubOn) => {
  const withBank = !quizHubOn ? navGroups : navGroups.map((group) => (
    group.header !== "Question Bank" ? group : {
      ...group,
      items: [
        ...group.items,
        { to: "/question-bank/bank", icon: BookCheck, label: "Question Bank", isNew: true },
        { to: "/question-bank/labels", icon: Tag, label: "Question Labels", isNew: true },
        { to: "/question-bank/sets", icon: ClipboardList, label: "Practice Sets", isNew: true },
      ],
    }
  ));
  if (!studioOn) return withBank;
  return withBank.flatMap((group) => {
    if (group.header !== "Content & Comms") return [group];
    return [
      ...studioNavGroups,
      {
        header: "Comms",
        items: group.items.filter((i) => i.to !== "/content"),
      },
    ];
  });
};

const len = (r) => (Array.isArray(r) ? r.length : r?.results?.length ?? r?.count ?? 0);

const AdminLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [badges, setBadges] = useState({ enroll: 0, support: 0, scholarship: 0, questionBank: 0 });
  // Below the tablet breakpoint (see AdminLayout.css) the sidebar becomes a
  // slide-in overlay instead of a permanent 238px column — this just tracks
  // whether it's open. Irrelevant above that breakpoint (CSS keeps the
  // sidebar always visible there regardless of this state).
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // design_handoff_content_studio Phase 2. /accounts/me/ already carries
  // feature_flags, so nothing needs adding to AuthContext — which matters,
  // because that file is generated from shared/src and editing it here would
  // be reverted by the next sync.
  const studioOn = !!user?.feature_flags?.content_studio_enabled;
  // Note: Like content_studio_enabled, this is frozen at login — AuthContext
  // restores `user` from localStorage and never refetches /accounts/me/. An
  // admin who flips the flag sees no new nav row until they sign out and in.
  const quizHubOn = !!user?.feature_flags?.public_quiz_hub_enabled;
  // design_handoff_admin_counsellor Phase 1 — the ten-area chrome. Frozen at
  // login for the same reason as the two flags above. Navigation only: every
  // route stays reachable at its current path whichever way this is set.
  const adminV2On = !!user?.feature_flags?.admin_v2_enabled;
  const groups = buildNav(studioOn, quizHubOn);

  // Close the mobile overlay on every navigation, so picking a nav link
  // doesn't leave the sidebar covering the page it just opened.
  useEffect(() => { setSidebarOpen(false); }, [location.pathname]);

  // ⌘K / Ctrl-K opens the palette from anywhere in the console.
  //
  // It used to be bound only while content_studio_enabled was on, because the
  // palette could only search the CMS — a shortcut that swallowed the
  // browser's own ⌘K to offer nothing would have been worse than no shortcut.
  // Phase 5 pointed it at the console-wide search (people + courses + the CMS
  // half when that flag allows), so it now has something to find for every
  // admin and the gate is gone.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Live nav count pills: pending enrollment requests + open support tickets
  // + scholarship items needing attention (flagged sessions + pending
  // verifications). Guarded so a missing/optional endpoint never blanks
  // the sidebar.
  // design_handoff_admin_counsellor Phase 2. With v2 on, one aggregate call
  // replaces the four below — and corrects them: the old `enroll` badge passed
  // no status so it counted approved and rejected rows, then measured only the
  // first page of 50. `support` could never exceed 200 because that list view
  // hard-slices. The server now does .count() on an explicit filter per kind.
  // Keyed by BOTH area id and item kind, so an area tab and a row inside it
  // can each carry their own number.
  useEffect(() => {
    if (!adminV2On) return undefined;
    const ac = new AbortController();
    getAdminQueue({ signal: ac.signal })
      .then((q) => {
        const next = { todo: q.total };
        for (const g of q.groups || []) {
          next[g.kind] = g.count;
          next[g.area] = (next[g.area] || 0) + g.count;
        }
        setBadges(next);
      })
      .catch(() => { /* a dead queue must not blank the nav */ });
    return () => ac.abort();
  }, [adminV2On]);

  useEffect(() => {
    if (adminV2On) return undefined;
    let alive = true;
    Promise.allSettled([
      getEnrollmentRequests(),
      getAdminSupportTickets("open"),
      getScholarshipStats(),
      getReviewQueue({ state: "suggested" }),
    ]).then(([enr, sup, sch, qbk]) => {
      if (!alive) return;
      const schVal = sch.status === "fulfilled" ? sch.value : null;
      const qbkVal = qbk.status === "fulfilled" ? qbk.value : null;
      setBadges({
        enroll: enr.status === "fulfilled" ? len(enr.value) : 0,
        support: sup.status === "fulfilled" ? len(sup.value) : 0,
        scholarship: schVal ? (schVal.flagged_for_review_open || 0) + (schVal.pending_verifications || 0) : 0,
        // What is actually waiting on an admin — not the whole bank.
        questionBank: qbkVal ? (qbkVal.counts?.suggested || 0) : 0,
      });
    });
    return () => {
      alive = false;
    };
  }, [adminV2On]);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const avatarInitials = (user?.email || "AD").slice(0, 2).toUpperCase();

  // The "New course" wizard is Academy-only and contextual — see the long
  // comment on the v1 header button below. Computed once so both chromes
  // apply the identical rule rather than drifting apart.
  const showNewCourse = location.pathname === "/"
    || (location.pathname.startsWith("/courses")
        && new URLSearchParams(location.search).get("tab") !== "skill");

  // design_handoff_admin_counsellor Phase 1. The v2 chrome replaces the
  // sidebar and header wholesale, so it returns early — but it reuses this
  // component's badge fetch, palette state and course wizard rather than
  // duplicating them.
  if (adminV2On) {
    return (
      <>
        <Suspense fallback={null}>
          <AdminV2Shell
            user={user}
            location={location}
            badges={badges}
            flags={{ studioOn, quizHubOn }}
            onLogout={handleLogout}
            onOpenPalette={() => setPaletteOpen(true)}
            onNewCourse={showNewCourse ? () => setWizardOpen(true) : null}
          />
        </Suspense>
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
        {wizardOpen && (
          <Suspense fallback={<p role="status">Opening course form…</p>}>
            <NewCourseWizard
              onClose={() => setWizardOpen(false)}
              onCreated={(course) => {
                setWizardOpen(false);
                if (course?.id) navigate("/courses");
              }}
            />
          </Suspense>
        )}
      </>
    );
  }

  return (
    <div className="admin-layout">
      {sidebarOpen && (
        <div className="admin-sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
      )}
      <aside className={`admin-sidebar${sidebarOpen ? " mobile-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="sidebar-logo">S</div>
          <div className="sidebar-brand-text">
            <h2>ShikshaCom</h2>
            <span>Admin Console</span>
          </div>
          <button
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* No longer gated on content_studio_enabled: the palette searches
            people and courses now, not just the CMS, so every admin has
            something to find. */}
        <button
          type="button"
          className="cs-search-trigger"
          onClick={() => setPaletteOpen(true)}
        >
          <Search size={14} aria-hidden="true" />
          <span className="cs-search-trigger__label">Search everything</span>
          <span className="cs-search-trigger__key">⌘K</span>
        </button>

        <nav className="sidebar-nav">
          {groups.map((group, gi) => (
            <div key={group.header || `g${gi}`}>
              {group.header && <div className="sidebar-group-header">{group.header}</div>}
              {group.items.map(({ to, icon: Icon, label, end, isNew, badgeKey, soon }) => {
                const badge = badgeKey ? badges[badgeKey] : 0;
                if (soon) {
                  return (
                    <span key={to} className="sidebar-link cs-link-soon" aria-disabled="true">
                      <Icon size={17} />
                      <span className="sidebar-link-label">{label}</span>
                      <span className="cs-soon-tag">Soon</span>
                    </span>
                  );
                }
                // Studio entries live at one pathname and differ only by
                // ?tab=, so they need the query-aware comparison above.
                const isStudioEntry = studioOn && to.startsWith("/content");
                return (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    className={({ isActive }) => {
                      const on = isStudioEntry
                        ? isStudioLinkActive(to, location)
                        : isActive;
                      return `sidebar-link${on ? " active" : ""}`;
                    }}
                  >
                    <Icon size={17} />
                    <span className="sidebar-link-label">{label}</span>
                    {isNew && <span className="sidebar-new-tag">NEW</span>}
                    {badge > 0 && <span className="sidebar-badge">{badge}</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span>{user?.email}</span>
          </div>
          <button className="sidebar-logout" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      <div className="admin-main">
        <header className="admin-header">
          {/* CSS-only visible below the tablet breakpoint — see .admin-menu-toggle
              in AdminLayout.css. */}
          <button
            className="admin-menu-toggle"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <div className="admin-header-spacer" />
          {/* Only relevant on the pages courses actually live on — showing a
              course-creation shortcut on e.g. Roles or Analytics read as a
              stray, unexplained button.

              Also hidden on the Courses page's Skill Dev tab. This wizard is
              Academy-only: it asks board-linked vs competitive and always
              writes an Academy course. Skill Dev courses are submitted by
              teachers and only reviewed here (/skill/admin/courses/<id>/review/),
              so there is no admin create path at all — leaving the button up
              made it look like a Skill Dev flow that inexplicably wanted a
              board. The tab is read from the URL, which is why Courses.jsx
              keeps it in a search param. */}
          {showNewCourse && (
            <button className="admin-new-btn" onClick={() => setWizardOpen(true)}>
              <Plus size={16} />
              New course
            </button>
          )}
          <div className="admin-avatar" title={user?.email}>
            {avatarInitials}
          </div>
        </header>

        <main className="admin-content page-fade" key={location.pathname}>
          <Outlet />
        </main>
      </div>

      {wizardOpen && (
        <Suspense fallback={<p role="status">Opening course form…</p>}>
        <NewCourseWizard
          onClose={() => setWizardOpen(false)}
          onCreated={(course) => {
            setWizardOpen(false);
            if (course?.id) navigate("/courses");
          }}
        />
        </Suspense>
      )}
    </div>
  );
};

export default AdminLayout;
