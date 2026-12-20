import { NOT_CONFIGURED, supabase } from "@/lib/supabase";
import type { AuthError, User as AuthUser } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type User = {
  id: string;
  email: string;
  name: string;
  role: "customer" | "admin";
};

type Credentials = { email: string; password: string };

type AuthResult = {
  error?: string;
  needsConfirmation?: boolean;
  isAdmin?: boolean;
};

type AuthContextValue = {
  user: User | null;
  isLoggedIn: boolean;
  isAdmin: boolean;
  isReady: boolean;
  login: (credentials: Credentials) => Promise<AuthResult>;
  register: (credentials: Credentials) => Promise<AuthResult>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function nameFromEmail(email: string) {
  const local = email.split("@")[0] ?? "";
  const cleaned = local.replace(/[._-]+/g, " ").trim();

  if (!cleaned) return "Foodie";

  return cleaned
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function authMessage(error: AuthError) {
  switch (error.code) {
    case "invalid_credentials":
      return "Имэйл эсвэл нууц үг буруу байна.";
    case "email_not_confirmed":
      return "Имэйлээ баталгаажуулаагүй байна. Ирсэн захидлаа шалгана уу.";
    case "user_already_exists":
    case "email_exists":
      return "Энэ имэйл бүртгэлтэй байна. Нэвтэрнэ үү.";
    case "weak_password":
      return "Нууц үг хэтэрхий энгийн байна.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Хэт олон оролдлого хийлээ. Түр хүлээгээд дахин оролдоно уу.";
    default:
      return "Алдаа гарлаа. Холболтоо шалгаад дахин оролдоно уу.";
  }
}

async function loadUser(authUser: AuthUser): Promise<User> {
  const email = authUser.email ?? "";
  const { data } = await supabase!
    .from("profiles")
    .select("role")
    .eq("id", authUser.id)
    .maybeSingle();

  return {
    id: authUser.id,
    email,
    name: nameFromEmail(email),
    // Уншиж чадаагүй бол admin эрх өгөхгүй.
    role: data?.role === "admin" ? "admin" : "customer",
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isReady, setIsReady] = useState(supabase === null);
  // Хожуу ирсэн хариу шинэ төлөвийг дарж бичихээс сэргийлнэ.
  const version = useRef(0);

  const applyUser = useCallback(async (authUser: AuthUser | null) => {
    const current = ++version.current;
    const next = authUser ? await loadUser(authUser) : null;

    if (current === version.current) setUser(next);
    return next;
  }, []);

  useEffect(() => {
    if (!supabase) return;

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") {
        // Callback дотроос Supabase-ийг шууд дуудвал түгжигдэж болзошгүй.
        setTimeout(() => {
          void applyUser(session?.user ?? null).finally(() => setIsReady(true));
        }, 0);
      }

      if (event === "SIGNED_OUT") void applyUser(null);
    });

    return () => data.subscription.unsubscribe();
  }, [applyUser]);

  const login = useCallback(
    async ({ email, password }: Credentials): Promise<AuthResult> => {
      if (!supabase) return { error: NOT_CONFIGURED };

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) return { error: authMessage(error) };

      const next = await applyUser(data.user);
      return { isAdmin: next?.role === "admin" };
    },
    [applyUser],
  );

  const register = useCallback(
    async ({ email, password }: Credentials): Promise<AuthResult> => {
      if (!supabase) return { error: NOT_CONFIGURED };

      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) return { error: authMessage(error) };

      if (!data.session) return { needsConfirmation: true };

      await applyUser(data.session.user);
      return {};
    },
    [applyUser],
  );

  const logout = useCallback(async () => {
    void applyUser(null);
    await supabase?.auth.signOut({ scope: "local" });
  }, [applyUser]);

  const value = useMemo(
    () => ({
      user,
      isLoggedIn: user !== null,
      isAdmin: user?.role === "admin",
      isReady,
      login,
      register,
      logout,
    }),
    [user, isReady, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
}
