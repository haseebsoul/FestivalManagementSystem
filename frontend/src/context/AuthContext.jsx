import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef
} from "react";

import {
  apiRequest,
  refreshCsrfToken,
  resetCsrfToken
} from "../services/api";

const AuthContext = createContext(null);

function extractUser(payload) {
  return (
    payload?.user ||
    payload?.data?.user ||
    payload?.data ||
    payload?.userData ||
    null
  );
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const authRevisionRef = useRef(0);

  const loadUser = useCallback(async () => {
    const revision = ++authRevisionRef.current;
    try {
      const payload = await apiRequest("/auth/me");
      if (revision === authRevisionRef.current) setUser(extractUser(payload));
    } catch {
      if (revision === authRevisionRef.current) setUser(null);
    } finally {
      if (revision === authRevisionRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = useCallback(async (credentials) => {
    const revision = ++authRevisionRef.current;
    try {
      await refreshCsrfToken();

      const payload = await apiRequest("/auth/login", {
        method: "POST",
        body: credentials
      });

      const currentUser = extractUser(payload);
      if (!currentUser) {
        throw new Error("Login response did not contain user information.");
      }

      if (revision === authRevisionRef.current) setUser(currentUser);
      return currentUser;
    } finally {
      if (revision === authRevisionRef.current) setLoading(false);
    }
  }, []);

  const register = useCallback(async (details) => {
    await refreshCsrfToken();

    return apiRequest("/auth/register", {
      method: "POST",
      body: details
    });
  }, []);

  const logout = useCallback(async () => {
    const revision = ++authRevisionRef.current;
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } finally {
      resetCsrfToken();
      if (revision === authRevisionRef.current) {
        setUser(null);
        setLoading(false);
      }
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      refreshUser: loadUser
    }),
    [user, loading, login, register, logout, loadUser]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
