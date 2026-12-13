import { createContext, useCallback, useContext, useEffect, useState } from "react";
import API from "@/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = checking, false = logged out

  useEffect(() => {
    let alive = true;
    API.get("/auth/me")
      .then(({ data }) => alive && setUser(data.user))
      .catch(() => {
        API.post("/auth/refresh")
          .then(() => API.get("/auth/me"))
          .then(({ data }) => alive && setUser(data.user))
          .catch(() => alive && setUser(false));
      });
    return () => {
      alive = false;
    };
  }, []);

  const login = useCallback(async (email, password, remember) => {
    const { data } = await API.post("/auth/login", { email, password, remember });
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (name, email, password, confirmPassword) => {
    const { data } = await API.post("/auth/register", {
      name,
      email,
      password,
      confirm_password: confirmPassword,
    });
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await API.post("/auth/logout");
    } finally {
      setUser(false);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
