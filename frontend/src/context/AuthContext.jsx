import { createContext, useContext, useState } from "react";
import { MOCK_USERS } from "../data/mockData";

const AUTH_STORAGE_KEY = "medislot_mock_auth";

const AuthContext = createContext(null);

function loadStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return { user: null, token: null };
    const parsed = JSON.parse(raw);
    if (parsed?.user && parsed?.token) {
      return { user: parsed.user, token: parsed.token };
    }
  } catch {
    // Fallback to logged-out state if stored JSON is invalid
  }
  return { user: null, token: null };
}

export function AuthProvider({ children }) {
  const initialAuth = loadStoredAuth();
  const [user, setUser] = useState(initialAuth.user);
  const [token, setToken] = useState(initialAuth.token);

  const role = user?.role ?? null;

  // Temporary mock login for Task 1 (real JWT auth will be added in later tasks)
  function login(email, password) {
    const normalizedEmail = email.trim().toLowerCase();
    const matchedUser = MOCK_USERS.find(
      (account) =>
        account.email.toLowerCase() === normalizedEmail &&
        account.password === password
    );

    if (!matchedUser) {
      return {
        success: false,
        error: "Invalid email or password. Please check the demo credentials.",
      };
    }

    const safeUser = {
      id: matchedUser.id,
      name: matchedUser.name,
      email: matchedUser.email,
      role: matchedUser.role,
      specialization: matchedUser.specialization || null,
    };
    const mockToken = `mock-token-${matchedUser.role}-${Date.now()}`;

    setUser(safeUser);
    setToken(mockToken);

    try {
      localStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({ user: safeUser, token: mockToken })
      );
    } catch {
      // Ignore storage errors
    }

    return { success: true, user: safeUser };
  }

  function logout() {
    setUser(null);
    setToken(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <AuthContext.Provider value={{ user, token, role, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
