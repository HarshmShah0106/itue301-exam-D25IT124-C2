import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Reusable route guard for authenticated and role-restricted pages
export default function ProtectedRoute({ children, requiredRole }) {
  const { user, token, role } = useAuth();

  if (!user || !token) {
    return <Navigate to="/" replace />;
  }

  if (requiredRole && role !== requiredRole) {
    return <Navigate to="/my-appointments" replace />;
  }

  return children;
}
