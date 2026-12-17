import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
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

  const loadUser = useCallback(async () => {
    try {
      const payload = await apiRequest("/auth/me");
      setUser(extractUser(payload));
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = useCallback(async (credentials) => {
    await refreshCsrfToken();

    const payload = await apiRequest("/auth/login", {
      method: "POST",
      body: credentials
    });

    const currentUser = extractUser(payload);

    if (!currentUser) {
      throw new Error("Login response did not contain user information.");
    }

    setUser(currentUser);
    return currentUser;
  }, []);

  const register = useCallback(async (details) => {
    await refreshCsrfToken();

    return apiRequest("/auth/register", {
      method: "POST",
      body: details
    });
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } finally {
      resetCsrfToken();
      setUser(null);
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
