import React, { Suspense, lazy } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from "react-router-dom";
import RpgPortfolio from "./RpgPortfolio";

// The portfolio at "/" ships without Firebase Auth, the admin pages or the
// Outfit web font. Everything else loads them on demand.
const page = (load) =>
  lazy(() => {
    // Not awaited: a blocked font request must not take the page down.
    import("./legacy-fonts.css").catch(() => {});
    return load();
  });

// Themed like the portfolio, so it needs neither the legacy fonts nor Auth.
const BlogPage = lazy(() => import("./pages/BlogPage"));
const BlogPostPage = lazy(() => import("./pages/BlogPostPage"));
const GamingPage = lazy(() => import("./pages/GamingPage"));
const CreditCardsPage = lazy(() => import("./pages/CreditCardsPage"));

const AuthProvider = page(() =>
  import("./contexts/AuthContext").then((m) => ({ default: m.AuthProvider }))
);
const Login = page(() => import("./pages/Login/Login"));
const TopicPage = page(() => import("./pages/Public/TopicPage/TopicPage"));
const AdminLayout = page(() => import("./pages/Admin/AdminLayout"));
const MorePage = page(() => import("./pages/Admin/MorePage"));
const BucketList = page(() => import("./pages/Admin/BucketList/BucketList"));
const BlogAdmin = page(() => import("./pages/Admin/Blog/BlogAdmin"));
const SiteSettings = page(() => import("./pages/Admin/Settings/SiteSettings"));
const PublicPageBuilder = page(() => import("./pages/Admin/PublicPages/PublicPageBuilder"));
const CreditCardTracker = page(() => import("./pages/Admin/CreditCards/CreditCardTracker"));
const GrowthTracker = page(() => import("./pages/Admin/Growth/GrowthTracker"));
const Stocks = page(() => import("./pages/Admin/Stocks/Stocks"));
const GamingTracker = page(() => import("./pages/Admin/Gaming/GamingTracker"));
const Resume = page(() => import("./pages/Admin/Resume/Resume"));
const ExpenseTracker = page(() => import("./pages/ExpenseTracker/ExpenseTracker"));
const ProtectedRoute = page(() => import("./components/ProtectedRoute/ProtectedRoute"));

const WithAuth = () => (
  <AuthProvider>
    <Outlet />
  </AuthProvider>
);

function App() {
  return (
    <Router>
      <Suspense fallback={null}>
        <Routes>
          {/* Public Portfolio Route */}
          <Route path="/" element={<RpgPortfolio />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:postId" element={<BlogPostPage />} />
          <Route path="/gaming" element={<GamingPage />} />
          <Route path="/credit-cards" element={<CreditCardsPage />} />
          <Route path="/bucket-list" element={<Navigate to="/blog" replace />} />

          <Route element={<WithAuth />}>
          {/* Admin Login Route */}
          <Route path="/login" element={<Login />} />

          {/* Admin only. Its API runs inside `npm run dev` (server/expense). */}
          <Route
            path="/expense-tracker"
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<ExpenseTracker />} />
          </Route>

          {/* Public Topic Routes */}
          <Route path="/travel" element={<TopicPage slug="travel" />} />
          <Route path="/career" element={<TopicPage slug="career" />} />
          <Route path="/:slug" element={<TopicPage />} />

          {/* Protected Admin Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/admin/growth" replace />} />
            <Route path="bucket-list" element={<BucketList />} />
            <Route path="blog" element={<BlogAdmin />} />
            <Route path="gaming" element={<GamingTracker />} />
            <Route path="growth" element={<GrowthTracker />} />
            <Route path="stocks" element={<Stocks />} />
            <Route path="career" element={<Navigate to="/admin/growth" replace />} />
            <Route path="credit-cards" element={<CreditCardTracker />} />
            <Route path="resume" element={<Resume />} />
            <Route path="public-pages" element={<PublicPageBuilder />} />
            <Route path="settings" element={<SiteSettings />} />
            <Route path="more" element={<MorePage />} />
          </Route>
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
