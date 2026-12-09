import { useState } from "react";
import { ShieldCheck, Lock, Mail, AlertCircle, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
    const { login } = useAuth();
    const [email, setEmail] = useState("employee@company.com");
    const [password, setPassword] = useState("employee123");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSubmitting(true);
        try {
            await login(email.trim(), password);
        } catch (err) {
            setError(err.message || "Invalid credentials. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    const fillDemoAccount = (demoEmail, demoPass) => {
        setEmail(demoEmail);
        setPassword(demoPass);
        setError("");
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 px-4">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 px-8 py-6 text-white">
                    <div className="flex items-center gap-2.5 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Verifiable Enterprise RAG</span>
                    </div>
                    <h1 className="text-xl font-bold tracking-tight">
                        Enterprise Knowledge Intelligence Agent
                    </h1>
                    <p className="text-slate-400 text-sm mt-1">
                        Sign in to query company SOPs with page-level citations.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="p-8 space-y-5">
                    {error && (
                        <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                            Corporate Email
                        </label>
                        <div className="relative">
                            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="name@company.com"
                                className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1.5">
                            Password
                        </label>
                        <div className="relative">
                            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                            <input
                                type="password"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-medium text-sm rounded-lg transition shadow-sm"
                    >
                        {submitting ? "Authenticating..." : "Sign In"}
                    </button>

                    <div className="pt-4 border-t border-slate-100">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mb-2.5">
                            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                            <span>Quick Demo Roles</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                            <button
                                type="button"
                                onClick={() => fillDemoAccount("employee@company.com", "employee123")}
                                className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition text-left"
                            >
                                <div className="font-semibold text-slate-900">Employee</div>
                                <div className="text-slate-500 truncate">employee@company.com</div>
                            </button>
                            <button
                                type="button"
                                onClick={() => fillDemoAccount("admin@company.com", "admin123")}
                                className="px-3 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg border border-indigo-200 transition text-left"
                            >
                                <div className="font-semibold text-indigo-950">Admin</div>
                                <div className="text-indigo-600 truncate">admin@company.com</div>
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
}