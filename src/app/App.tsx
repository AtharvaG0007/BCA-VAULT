import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { AuthProvider, useAuth } from "@/app/components/auth/AuthContext";
import { LegalProvider, useLegal } from "./components/legal/LegalContext";
import { DisclaimerModal } from "./components/legal/DisclaimerModal";
import { ProtectedRoute } from "./components/guards/ProtectedRoute";
import { lazy, Suspense } from "react";
import { AdminAuthProvider } from "@/app/components/auth/AdminAuthContext";
import { AdminProtectedRoute } from "./components/guards/AdminProtectedRoute";
import { AdminPaymentEvidencePage } from "./components/pages/AdminPaymentEvidencePage";
import { StudentShellSkeleton } from "./components/student/StudentSkeletons";
import { AdminSystemDeletionNav } from "./components/admin/AdminSystemDeletionNav";
import { Toaster } from "./components/ui/sonner";
import { ErrorBoundary } from "./components/ErrorBoundary";

function safeLazy<T extends React.ComponentType<any>>(factory: () => Promise<{ default: T }>, retries = 2) {
  return lazy(async () => {
    let attempt = 0;
    while (true) {
      try {
        return await factory();
      } catch (err: any) {
        attempt++;
        const msg = String(err?.message || "");
        const isChunkError =
          msg.includes("Failed to fetch dynamically imported module") ||
          msg.includes("Importing a module script failed") ||
          msg.includes("error loading dynamically imported module") ||
          msg.includes("Expected a JavaScript-or-Wasm module script");

        if (isChunkError && attempt <= retries) {
          // Backoff before retrying the dynamic import
          await new Promise((resolve) => setTimeout(resolve, attempt * 600));
          continue;
        }

        if (isChunkError) {
          const key = "bca_lazy_chunk_reload";
          const last = sessionStorage.getItem(key);
          const now = Date.now();
          // Only reload as a last resort if retries failed and no recent reload occurred
          if (!last || now - parseInt(last, 10) > 30000) {
            sessionStorage.setItem(key, now.toString());
            window.location.reload();
          }
        }
        throw err;
      }
    }
  });
}

const AdminExamKitsPage = safeLazy(() => import("./components/pages/AdminExamKitsPage").then((m) => ({ default: m.AdminExamKitsPage })));
const LoginPage = safeLazy(() => import("./components/pages/LoginPage").then((m) => ({ default: m.LoginPage })));
const SuperAdminDashboard = safeLazy(() => import("./components/dashboards/SuperAdminDashboard").then((m) => ({ default: m.SuperAdminDashboard })));
const AdminUserDeletionPage = safeLazy(() => import("./components/pages/AdminUserDeletionPage").then((m) => ({ default: m.AdminUserDeletionPage })));
const AdminNoticeBoardPage = safeLazy(() => import("./components/pages/AdminNoticeBoardPage").then((m) => ({ default: m.AdminNoticeBoardPage })));
const TermsPage = safeLazy(() => import("./components/pages/TermsPage").then((m) => ({ default: m.TermsPage })));
const PrivacyPage = safeLazy(() => import("./components/pages/PrivacyPage").then((m) => ({ default: m.PrivacyPage })));
const LegalConsentPage = safeLazy(() => import("./components/pages/LegalConsentPage").then((m) => ({ default: m.LegalConsentPage })));
const AdminLoginPage = safeLazy(() => import("./components/pages/AdminLoginPage").then((m) => ({ default: m.AdminLoginPage })));

import {HomePage,Navbar,Footer,UpdatePassword} from "./learning/Public";
const StudentDashboard=safeLazy(()=>import("./learning/Workspace"));
const Quiz=safeLazy(()=>import("./components/quiz/QuizPage").then(m=>({default:m.QuizPage})));
const AcademicAdmin=safeLazy(()=>import("./learning/AcademicAdmin"));
function PageWrapper({ children }: { children: React.ReactNode }) {
  return <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.22, ease: "easeOut" }} className="w-full max-w-full min-w-0">{children}</motion.div>;
}

function RoleRedirect() {
  const { user, role, loading } = useAuth();
  const { hasAccepted } = useLegal();
  if (loading) return <StudentShellSkeleton />;
  if (!user) return <Navigate to="/auth/login" replace />;
  if (!hasAccepted) return <Navigate to="/legal-consent" replace />;
  if (role === "superadmin") return <Navigate to="/admin/dashboard" replace />;
  return <Navigate to="/app/dashboard" replace />;
}

const noNavRoutes = ["/auth/", "/admin", "/admin-root", "/admin-root-login", "/admin-login", "/app", "/legal-consent"];
const noDisclaimerRoutes = ["/terms-and-conditions", "/privacy-policy", "/legal-consent"];

function AppLayout() {
  const location = useLocation();
  const { hasAccepted } = useLegal();
  const hideNav = /^\/(notes|pyq|semester)/.test(location.pathname) || noNavRoutes.some((p) => location.pathname.startsWith(p));
  const isAdminRoute = location.pathname.startsWith("/admin") || location.pathname.startsWith("/admin-root");
  const showDisclaimer = !hasAccepted && !noDisclaimerRoutes.some((p) => location.pathname.startsWith(p));

  return (
    <div className="min-h-screen flex flex-col w-full max-w-full overflow-x-hidden">
      {showDisclaimer && <DisclaimerModal />}
      {!hideNav && <Navbar />}
      <div className="flex-1 w-full min-w-0">
        {isAdminRoute && <AdminSystemDeletionNav />}

        <Suspense fallback={<StudentShellSkeleton />}>
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<PageWrapper><HomePage /></PageWrapper>} />
              <Route path="/auth/update-password" element={<UpdatePassword/>}/>
              <Route path="/auth/login" element={<PageWrapper><LoginPage /></PageWrapper>} />
              <Route path="/auth/signup" element={<PageWrapper><LoginPage initialMode="signup" /></PageWrapper>} />
              <Route path="/auth/register" element={<PageWrapper><LoginPage initialMode="signup" /></PageWrapper>} />
              <Route path="/admin-root-login" element={<AdminLoginPage />} />
              <Route path="/admin-root/login" element={<Navigate to="/admin-root-login" replace />} />
              <Route path="/admin-login" element={<Navigate to="/admin-root-login" replace />} />
              <Route path="/admin/login" element={<Navigate to="/admin-root-login" replace />} />
              <Route path="/dashboard" element={<RoleRedirect />} />
              <Route path="/dashboard/*" element={<RoleRedirect />} />
              <Route path="/admin/academic" element={<AdminProtectedRoute allowedRoles={["superadmin"]}><AcademicAdmin/></AdminProtectedRoute>} />
              {["/notes","/semester/:sem","/pyq","/pyq/analysis"].map(path=><Route key={path} path={path} element={<ProtectedRoute allowedRoles={["member"]}><StudentDashboard/></ProtectedRoute>}/>)}
              <Route path="/admin" element={<AdminProtectedRoute allowedRoles={["superadmin"]}><SuperAdminDashboard /></AdminProtectedRoute>} />
              <Route path="/admin/dashboard" element={<AdminProtectedRoute allowedRoles={["superadmin"]}><SuperAdminDashboard /></AdminProtectedRoute>} />
              <Route path="/admin/exam-kits" element={<AdminProtectedRoute allowedRoles={["superadmin"]}><AdminExamKitsPage /></AdminProtectedRoute>} />
              <Route path="/admin/payment-evidence" element={<AdminProtectedRoute allowedRoles={["superadmin"]}><AdminPaymentEvidencePage /></AdminProtectedRoute>} />
              <Route path="/admin/delete-users" element={<AdminProtectedRoute allowedRoles={["superadmin"]}><AdminUserDeletionPage /></AdminProtectedRoute>} />
              <Route path="/admin/notices" element={<AdminProtectedRoute allowedRoles={["superadmin"]}><AdminNoticeBoardPage /></AdminProtectedRoute>} />
              <Route path="/admin/:subpage" element={<AdminProtectedRoute allowedRoles={["superadmin"]}><SuperAdminDashboard /></AdminProtectedRoute>} />
              <Route path="/admin-root" element={<AdminProtectedRoute allowedRoles={["superadmin"]}><SuperAdminDashboard /></AdminProtectedRoute>} />
              <Route path="/admin-root/dashboard" element={<AdminProtectedRoute allowedRoles={["superadmin"]}><SuperAdminDashboard /></AdminProtectedRoute>} />
              <Route path="/admin-root/:subpage" element={<AdminProtectedRoute allowedRoles={["superadmin"]}><SuperAdminDashboard /></AdminProtectedRoute>} />
              <Route path="/superadmin" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="/superadmin/*" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="/app/quiz/:competitionId?" element={<ProtectedRoute allowedRoles={["member"]}><Quiz/></ProtectedRoute>} />
              <Route path="/app/dashboard" element={<ProtectedRoute allowedRoles={["member"]}><StudentDashboard /></ProtectedRoute>} />
              <Route path="/app/*" element={<ProtectedRoute allowedRoles={["member"]}><StudentDashboard /></ProtectedRoute>} />
              <Route path="/student" element={<Navigate to="/app/dashboard" replace />} />
              <Route path="/student/*" element={<Navigate to="/app/dashboard" replace />} />
              <Route path="/terms-and-conditions" element={<TermsPage />} />
              <Route path="/privacy-policy" element={<PrivacyPage />} />
              <Route path="/legal-consent" element={<LegalConsentPage />} />
              <Route path="*" element={<div className="min-h-screen bg-gray-50 flex items-center justify-center"><div className="text-center"><p className="text-8xl font-black text-gray-100 mb-4" style={{ fontFamily: "var(--font-mono)" }}>404</p><h1 className="text-2xl font-bold text-gray-900 mb-2" style={{ fontFamily: "var(--font-display)" }}>Page not found</h1><a href="/" className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1E40AF] text-white rounded-xl text-sm font-semibold hover:bg-[#1E3A8A] transition-colors mt-4">Go back home</a></div></div>} />
            </Routes>
          </AnimatePresence>
        </Suspense>
      </div>
      {!hideNav && <Footer />}
      <Toaster />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AdminAuthProvider>
            <LegalProvider>
              <AppLayout />
            </LegalProvider>
          </AdminAuthProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
