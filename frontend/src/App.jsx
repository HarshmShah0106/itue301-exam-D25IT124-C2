import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import CommandPalette from "./components/CommandPalette";
import NavBar from "./components/NavBar";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import { ThemeLanguageProvider } from "./context/ThemeLanguageContext";
import BookAppointmentPage from "./pages/BookAppointmentPage";
import LoginPage from "./pages/LoginPage";
import MyAppointmentsPage from "./pages/MyAppointmentsPage";

// Route-based code splitting for heavy/role-restricted views
const DoctorPanel = lazy(() => import("./pages/DoctorPanel"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const AiAssistantDrawer = lazy(() =>
  import("./components/AiAssistantDrawer")
);

function RouteFallback({ label = "Loading…" }) {
  return (
    <main className="page-container container">
      <div className="suspense-fallback-card" role="status" aria-live="polite">
        <Loader2 size={28} className="spin suspense-spinner" />
        <p className="suspense-text">{label}</p>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <ThemeLanguageProvider>
      <AuthProvider>
        <SocketProvider>
          <BrowserRouter>
            <div className="app-shell">
              <NavBar />
              <CommandPalette />
              <Routes>
                <Route path="/" element={<LoginPage />} />
                <Route
                  path="/book"
                  element={
                    <ProtectedRoute>
                      <BookAppointmentPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/my-appointments"
                  element={
                    <ProtectedRoute>
                      <MyAppointmentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/doctor"
                  element={
                    <ProtectedRoute requiredRole="doctor">
                      <Suspense
                        fallback={
                          <RouteFallback label="Loading doctor tools…" />
                        }
                      >
                        <DoctorPanel />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requiredRole="admin">
                      <Suspense
                        fallback={
                          <RouteFallback label="Loading admin console…" />
                        }
                      >
                        <AdminPanel />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute>
                      <Suspense
                        fallback={<RouteFallback label="Loading settings…" />}
                      >
                        <SettingsPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>

              <Suspense fallback={null}>
                <AiAssistantDrawer />
              </Suspense>
            </div>
          </BrowserRouter>
        </SocketProvider>
      </AuthProvider>
    </ThemeLanguageProvider>
  );
}
