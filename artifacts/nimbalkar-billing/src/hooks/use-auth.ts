import { useState, useEffect } from "react";
import type { User } from "@workspace/api-client-react";
import { useLogin, useLogout } from "@workspace/api-client-react";

export function useAuth() {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("auth_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem("auth_token");
  });

  const loginMutation = useLogin();
  const logoutMutation = useLogout();

  const login = (token: string, user: User) => {
    localStorage.setItem("auth_token", token);
    localStorage.setItem("auth_user", JSON.stringify(user));
    setToken(token);
    setUser(user);
  };

  const logout = () => {
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_user");
        setToken(null);
        setUser(null);
      }
    });
  };

  return {
    user,
    token,
    login,
    logout,
    loginMutation,
    logoutMutation
  };
}
