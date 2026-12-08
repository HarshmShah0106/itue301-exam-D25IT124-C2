import { createContext, useContext, useState } from "react";
import { apiPost } from "../services/api";

const AUTH_STORAGE_KEY = "medislot_auth";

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

  function persistSession(authToken, safeUser) {
    setUser(safeUser);
    setToken(authToken);
    try {
      localStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({ user: safeUser, token: authToken })
      );
    } catch {
      // Ignore storage errors
    }
  }

  async function login(email, password) {
    try {
      const result = await apiPost("/auth/login", {
        email: email.trim(),
        password,
      });

      if (result?.data?.mfaRequired) {
        return {
          success: true,
          mfaRequired: true,
          mfaChallengeToken: result.data.mfaChallengeToken,
        };
      }

      const authToken = result?.data?.token;
      const safeUser = result?.data?.user;

      if (!authToken || !safeUser) {
        return {
          success: false,
          error: "Unexpected authentication response from server.",
        };
      }

      persistSession(authToken, safeUser);
      return { success: true, user: safeUser };
    } catch (err) {
      return {
        success: false,
        error: err?.message || "Invalid email or password.",
      };
    }
  }

  async function verifyMfa(mfaChallengeToken, code) {
    try {
      const result = await apiPost("/auth/mfa/verify-login", {
        mfaChallengeToken,
        code: String(code).trim(),
      });
      const authToken = result?.data?.token;
      const safeUser = result?.data?.user;
      if (!authToken || !safeUser) {
        return { success: false, error: "MFA verification failed." };
      }
      persistSession(authToken, safeUser);
      return { success: true, user: safeUser };
    } catch (err) {
      return {
        success: false,
        error: err?.message || "Invalid MFA or recovery code.",
      };
    }
  }

  function logout() {
    setUser(null);
    setToken(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem("medislot_mock_auth");
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <AuthContext.Provider value={{ user, token, role, login, verifyMfa, logout }}>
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
