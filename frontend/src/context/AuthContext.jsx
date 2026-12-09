import { createContext, useContext, useEffect, useState } from "react";
import { apiRequest } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const restoreSession = async () => {
            const token = localStorage.getItem("ekia_token");
            if (!token) {
                setLoading(false);
                return;
            }
            try {
                const profile = await apiRequest("/api/v1/auth/me");
                setUser(profile);
            } catch {
                localStorage.removeItem("ekia_token");
                setUser(null);
            } finally {
                setLoading(false);
            }
        };

        restoreSession();

        const handleUnauthorized = () => setUser(null);
        window.addEventListener("ekia:unauthorized", handleUnauthorized);
        return () => window.removeEventListener("ekia:unauthorized", handleUnauthorized);
    }, []);

    const login = async (email, password) => {
        const authData = await apiRequest("/api/v1/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password }),
        });
        localStorage.setItem("ekia_token", authData.access_token);
        const profile = await apiRequest("/api/v1/auth/me");
        setUser(profile);
        return profile;
    };

    const logout = () => {
        localStorage.removeItem("ekia_token");
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error("useAuth must be used inside an AuthProvider");
    }
    return ctx;
}