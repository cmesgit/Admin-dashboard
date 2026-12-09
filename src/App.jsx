import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./contexts/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
const AdminLayout = lazy(() => import("./components/AdminLayout"));
import Login from "./pages/Login";

// Every route below is its own chunk, not part of the initial bundle — this
// app is 38 admin pages behind a login wall, so nobody pays for Recordings'
// or Analytics' JS on first paint just to see Overview.
const Overview = lazy(() => import("./pages/Overview"));
const AdminTodo = lazy(() => import("./pages/AdminTodo"));
const Users = lazy(() => import("./pages/Users"));
const UserDetail = lazy(() => import("./pages/UserDetail"));
const Courses = lazy(() => import("./pages/Courses"));
const RolesPage = lazy(() => import("./pages/roles/RolesPage"));
const ContentPanel = lazy(() => import("./pages/content/ContentPanel"));
const BlogEditor = lazy(() => import("./pages/content/BlogEditor"));
const ContentStudioHome = lazy(() => import("./pages/content/ContentStudioHome"));
const Pictures = lazy(() => import("./pages/content/Pictures"));
const PageEditor = lazy(() => import("./pages/content/PageEditor"));
const QuestionsAndNotices = lazy(() => import("./pages/content/QuestionsAndNotices"));
const CourseCards = lazy(() => import("./pages/content/CourseCards"));
const Labels = lazy(() => import("./pages/content/Labels"));
const ExamReadiness = lazy(() => import("./pages/content/ExamReadiness"));
const LiveTicker = lazy(() => import("./pages/content/LiveTicker"));
const TickerItemEditor = lazy(() => import("./pages/content/TickerItemEditor"));
const NavMenu = lazy(() => import("./pages/content/NavMenu"));
const ContentHistory = lazy(() => import("./pages/content/ContentHistory"));
const Redirects = lazy(() => import("./pages/content/Redirects"));
const DemoVideos = lazy(() => import("./pages/content/DemoVideos"));
const Forms = lazy(() => import("./pages/content/Forms"));
const BlockLibrary = lazy(() => import("./pages/content/BlockLibrary"));
const ContentSchedule = lazy(() => import("./pages/content/ContentSchedule"));
const SkillCMSPanel = lazy(() => import("./pages/skillcms/SkillCMSPanel"));
const ScholarshipPanel = lazy(() => import("./pages/scholarship/ScholarshipPanel"));
const AcademyQuizzes = lazy(() => import("./pages/AcademyQuizzes"));
const AcademyContent = lazy(() => import("./pages/academy/AcademyContent"));
// A1 · admin question-bank review queue (Phase 7).
const QuestionReviewQueue = lazy(() => import("./pages/QuestionReviewQueue"));
// The STANDALONE bank (public Quiz Hub Phase 2) — a different collection from
// the queue above, and the only screen that can see imported questions.
const QuestionBank = lazy(() => import("./pages/QuestionBank"));
// The rails the public hub filters by — and the live/soon switch that decides
// whether a subject appears there at all.
const QuestionLabels = lazy(() => import("./pages/QuestionLabels"));
// The public hub's quizzes. A set stores CRITERIA, not questions.
const PracticeSets = lazy(() => import("./pages/PracticeSets"));
const CommunicationReports = lazy(() => import("./pages/CommunicationReports"));
const CommunicationBroadcast = lazy(() => import("./pages/CommunicationBroadcast"));
const CommunicationSupport = lazy(() => import("./pages/CommunicationSupport"));
const MessageSearch = lazy(() => import("./pages/MessageSearch"));
const Approvals = lazy(() => import("./pages/Approvals"));
const Payments = lazy(() => import("./pages/Payments"));
const EnrollmentRequests = lazy(() => import("./pages/EnrollmentRequests"));
const PaymentSettings = lazy(() => import("./pages/PaymentSettings"));
const PublicSiteSettings = lazy(() => import("./pages/PublicSiteSettings"));
const SkillCourses = lazy(() => import("./pages/SkillCourses"));
const AdSubscriptions = lazy(() => import("./pages/AdSubscriptions"));
const AgreementLetter = lazy(() => import("./pages/AgreementLetter"));
const SkillExperts = lazy(() => import("./pages/SkillExperts"));
const SkillSessionsAdmin = lazy(() => import("./pages/SkillSessionsAdmin"));
const SkillStrikes = lazy(() => import("./pages/SkillStrikes"));
const GroupSessionAttendance = lazy(() => import("./pages/GroupSessionAttendance"));
const EnrollmentManagement = lazy(() => import("./pages/EnrollmentManagement"));
const CounselorApprovals = lazy(() => import("./pages/CounselorApprovals"));
const CounselingSessions = lazy(() => import("./pages/CounselingSessions"));
const LiveStreams = lazy(() => import("./pages/LiveStreams"));
const LiveSessionRules = lazy(() => import("./pages/LiveSessionRules"));
const LivestreamMonitor = lazy(() => import("./pages/LivestreamMonitor"));
const Recordings = lazy(() => import("./pages/Recordings"));
const Teachers = lazy(() => import("./pages/Teachers"));
const Students = lazy(() => import("./pages/Students"));
const StudentDetail = lazy(() => import("./pages/StudentDetail"));
const TeacherActivity = lazy(() => import("./pages/TeacherActivity"));
const ResearchHub = lazy(() => import("./pages/ResearchHub"));
const VerificationAdmin = lazy(() => import("./pages/VerificationAdmin"));
const ModeratorActivity = lazy(() => import("./pages/ModeratorActivity"));
const Analytics = lazy(() => import("./pages/Analytics"));

const Spinner = () => (
  <div role="status" style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
    <div style={{ textAlign: "center", color: "#555" }}>
      <div
        style={{
          width: 42,
          height: 42,
          margin: "0 auto 12px",
          border: "3px solid #e5e7eb",
          borderTop: "3px solid #4f6df5",
          borderRadius: "50%",
          animation: "spin 0.8s linear infinite",
        }}
      />
      Loading...
    </div>
  </div>
);

const AppLoader = ({ children }) => {
  const { loading, sessionError, bootstrap } = useAuth();

  if (loading) return <Spinner />;
  if (sessionError) return <main className="login-container"><section className="login-form" role="alert">
    <h2>Couldn’t connect</h2><p>{sessionError}</p>
    <button type="button" className="login-submit-btn" onClick={() => bootstrap()}>Try again</button>
  </section></main>;

  return children;
};

/** `/` is the Home area in both chromes, but it shows a different screen.
 *
 *  design_handoff_admin_counsellor Phase 2: with admin_v2_enabled on, Home is
 *  the "things waiting for you" queue. With it off it is Overview, unchanged.
 *
 *  Branching here rather than giving the queue its own path keeps ONE home —
 *  a second URL would mean the post-login landing page and the Home nav row
 *  disagreed about where home is. Overview is NOT retired: its stats tiles,
 *  payment-mode card and "Live now" panel have no counterpart on the queue
 *  screen yet.
 */
const HomeScreen = () => {
  const { user } = useAuth();
  return user?.feature_flags?.admin_v2_enabled ? <AdminTodo /> : <Overview />;
};

const App = () => {
  return (
    <AppLoader>
      <Suspense fallback={<Spinner />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<HomeScreen />} />
            <Route path="users" element={<Users />} />
            <Route path="users/:id" element={<UserDetail />} />
            <Route path="courses" element={<Courses />} />
            <Route path="quizzes" element={<AcademyQuizzes />} />
            <Route path="academy-content" element={<AcademyContent />} />
            <Route path="question-bank/review" element={<QuestionReviewQueue />} />
            <Route path="question-bank/bank" element={<QuestionBank />} />
            <Route path="question-bank/labels" element={<QuestionLabels />} />
            <Route path="question-bank/sets" element={<PracticeSets />} />
            <Route path="teachers" element={<Teachers />} />
            <Route path="students" element={<Students />} />
            <Route path="students/:id" element={<StudentDetail />} />
            <Route path="teacher-activity" element={<TeacherActivity />} />
            <Route path="research" element={<ResearchHub />} />
            <Route path="verification" element={<VerificationAdmin />} />
            <Route path="moderator-activity" element={<ModeratorActivity />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="live-streams" element={<LiveStreams />} />
            <Route path="live-session-rules" element={<LiveSessionRules />} />
            <Route path="live-streams/monitor" element={<LivestreamMonitor />} />
            <Route path="live-streams/monitor/:id" element={<LivestreamMonitor />} />
            <Route path="recordings" element={<Recordings />} />
            <Route path="roles" element={<RolesPage />} />
            <Route path="content" element={<ContentPanel />} />
            {/* Registered before "content" would be fine too (react-router v7
                matches by specificity, not declaration order) but keeping the
                more specific blog routes visually grouped next to the parent
                tab route they replace the modal for. */}
            {/* Content Studio landing screen (Phase 3). Sits alongside the
                eight-tab panel rather than replacing it, so every existing
                /content and /content?tab= URL keeps resolving. */}
            <Route path="content/home" element={<ContentStudioHome />} />
            <Route path="content/pictures" element={<Pictures />} />
            <Route path="content/pages/:key" element={<PageEditor />} />
            <Route path="content/questions" element={<QuestionsAndNotices />} />
            <Route path="content/cards" element={<CourseCards />} />
            <Route path="content/labels" element={<Labels />} />
            <Route path="content/exams" element={<ExamReadiness />} />
            <Route path="content/ticker" element={<LiveTicker />} />
            <Route path="content/ticker/new" element={<TickerItemEditor />} />
            <Route path="content/ticker/:id/edit" element={<TickerItemEditor />} />
            <Route path="content/menu" element={<NavMenu />} />
            <Route path="content/history" element={<ContentHistory />} />
            <Route path="content/redirects" element={<Redirects />} />
            <Route path="content/demo-videos" element={<DemoVideos />} />
            <Route path="content/forms" element={<Forms />} />
            <Route path="content/blocks" element={<BlockLibrary />} />
            <Route path="content/schedule" element={<ContentSchedule />} />
            <Route path="content/blogs/new" element={<BlogEditor />} />
            <Route path="content/blogs/:id" element={<BlogEditor />} />
            <Route path="communication/reports" element={<CommunicationReports />} />
            <Route path="communication/messages" element={<MessageSearch />} />
            <Route path="communication/broadcast" element={<CommunicationBroadcast />} />
            <Route path="communication/support" element={<CommunicationSupport />} />
            <Route path="approvals" element={<Approvals />} />
            <Route path="enrollment-requests" element={<EnrollmentRequests />} />
            <Route path="enrollments" element={<EnrollmentManagement />} />
            <Route path="payments" element={<Payments />} />
            <Route path="payment-settings" element={<PaymentSettings />} />
            <Route path="public-site" element={<PublicSiteSettings />} />
            <Route path="counselor-approvals" element={<CounselorApprovals />} />
            <Route path="counseling-sessions" element={<CounselingSessions />} />
            <Route path="skill-experts" element={<SkillExperts />} />
            <Route path="skill-sessions" element={<SkillSessionsAdmin />} />
            <Route path="skill-strikes" element={<SkillStrikes />} />
            <Route path="group-session-attendance" element={<GroupSessionAttendance />} />
            <Route path="skill-courses" element={<SkillCourses />} />
            <Route path="skill-cms" element={<SkillCMSPanel />} />
            <Route path="scholarship" element={<ScholarshipPanel />} />
            <Route path="ad-subscriptions" element={<AdSubscriptions />} />
            <Route path="agreement-letter" element={<AgreementLetter />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppLoader>
  );
};

export default App;
