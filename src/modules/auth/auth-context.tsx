"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useLocale } from "next-intl";
import type { AppLocale } from "@/i18n/routing";

export type AuthUser = {
  id: string;
  email: string;
  username: string;
  displayName: string;
  profileVisibility?: "private" | "friends" | "public";
  mainProfileMediaId?: string | null;
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  login: (input: { email: string; password: string }) => Promise<void>;
  signup: (input: {
    email: string;
    username: string;
    displayName: string;
    password: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (input: {
    displayName: string;
    profileVisibility: "private" | "friends" | "public";
  }) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function parseJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function getErrorMessage(payload: unknown, fallback: string): string {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof (payload as { error?: unknown }).error === "string"
  ) {
    return (payload as { error: string }).error;
  }
  return fallback;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const locale = useLocale() as AppLocale;
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const localeHeader = useMemo(() => ({ "x-locale": locale }), [locale]);

  const refreshUser = useCallback(async () => {
    const response = await fetch("/api/auth/me", { method: "GET", headers: localeHeader });
    if (!response.ok) {
      setUser(null);
      return;
    }

    const payload = (await response.json()) as { user: AuthUser };
    setUser(payload.user);
  }, [localeHeader]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshUser()
        .catch(() => {
          setUser(null);
        })
        .finally(() => {
          setLoading(false);
        });
    }, 0);

    return () => {
      clearTimeout(timer);
    };
  }, [refreshUser]);

  const login = useCallback(async (input: { email: string; password: string }) => {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", ...localeHeader },
      body: JSON.stringify(input),
    });
    const payload = (await parseJson(response)) as { user?: AuthUser } | null;
    if (!response.ok || !payload?.user) {
      throw new Error(getErrorMessage(payload, "Login failed."));
    }
    setUser(payload.user);
  }, [localeHeader]);

  const signup = useCallback(
    async (input: {
      email: string;
      username: string;
      displayName: string;
      password: string;
    }) => {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json", ...localeHeader },
        body: JSON.stringify(input),
      });
      const payload = (await parseJson(response)) as { user?: AuthUser } | null;
      if (!response.ok || !payload?.user) {
        throw new Error(getErrorMessage(payload, "Signup failed."));
      }
      setUser(payload.user);
    },
    [localeHeader],
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST", headers: localeHeader });
    setUser(null);
  }, [localeHeader]);

  const updateProfile = useCallback(
    async (input: {
      displayName: string;
      profileVisibility: "private" | "friends" | "public";
    }) => {
      const response = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "content-type": "application/json", ...localeHeader },
        body: JSON.stringify(input),
      });
      const payload = (await parseJson(response)) as { user?: AuthUser } | null;
      if (!response.ok || !payload?.user) {
        throw new Error(getErrorMessage(payload, "Profile update failed."));
      }
      setUser(payload.user);
    },
    [localeHeader],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      refreshUser,
      login,
      signup,
      logout,
      updateProfile,
    }),
    [user, loading, refreshUser, login, signup, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}
