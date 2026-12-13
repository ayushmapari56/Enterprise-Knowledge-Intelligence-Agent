import { useState } from "react";
import { AlertCircle, Eye, EyeOff, ShieldCheck, User, Shield } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
    const { login } = useAuth();
    const [email, setEmail] = useState("employee@company.com");
    const [password, setPassword] = useState("employee123");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [hint, setHint] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setHint("");
        setSubmitting(true);
        try {
            await login(email.trim(), password);
        } catch (err) {
            setError(err.message || "Invalid credentials. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    const fillDemoAccount = (demoEmail, demoPass, roleLabel) => {
        setEmail(demoEmail);
        setPassword(demoPass);
        setError("");
        setHint(`Loaded ${roleLabel} demo credentials. Click Login to continue.`);
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#EEF0F4] p-4 sm:p-6 lg:p-10">
            <div className="w-full max-w-[960px] bg-white rounded-[28px] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.12)] border border-white p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
                {/* LEFT PANEL: Warm Orange Gradient Hero Card */}
                <div className="md:col-span-6 relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#FF8433] via-[#FF6F1E] to-[#FF9B52] text-white p-8 sm:p-10 flex flex-col justify-between min-h-[420px] md:min-h-[540px]">
                    {/* Subtle decorative background glow */}
                    <div className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-white/10 blur-2xl" />
                    <div className="pointer-events-none absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-amber-300/20 blur-2xl" />

                    <div className="relative z-10">
                        <h1 className="text-3xl sm:text-[36px] font-bold leading-[1.15] tracking-tight">
                            Simplify
                            <br />
                            knowledge with
                            <br />
                            our{" "}
                            <span className="relative inline-block">
                                AI agent.
                                <svg
                                    viewBox="0 0 180 14"
                                    fill="none"
                                    className="w-full h-3 -mt-0.5 text-white/90"
                                    preserveAspectRatio="none"
                                >
                                    <path
                                        d="M2 10.5C45 3.5 115 2.5 178 8.5"
                                        stroke="currentColor"
                                        strokeWidth="3.5"
                                        strokeLinecap="round"
                                    />
                                </svg>
                            </span>
                        </h1>

                        <p className="mt-5 text-sm sm:text-[15px] text-white/90 leading-relaxed max-w-[300px]">
                            Query your enterprise SOPs and architecture docs with verified, page-level citations.
                        </p>
                    </div>

                    {/* Clean Vector Illustration at Bottom */}
                    <div className="relative z-10 mt-8 flex items-end justify-center">
                        <div className="w-full max-w-[310px] rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 p-4 shadow-lg">
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-300" />
                                    <span className="text-xs font-semibold tracking-wide text-white/95">
                                        RAG Triad Verified
                                    </span>
                                </div>
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/20">
                                    98% Trust
                                </span>
                            </div>
                            <div className="space-y-2">
                                <div className="h-2.5 w-4/5 rounded-full bg-white/40" />
                                <div className="h-2.5 w-3/5 rounded-full bg-white/25" />
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-white/20 flex items-center justify-between text-[11px] text-white/90">
                                <span>incident_response_sop.md</span>
                                <span className="font-semibold">Page 3</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* RIGHT PANEL: Clean Login Form */}
                <div className="md:col-span-6 flex flex-col justify-center px-4 sm:px-8 py-6">
                    {/* Brand Logo */}
                    <div className="flex items-center justify-center gap-2.5 mb-7">
                        <div className="w-9 h-9 rounded-full bg-[#FF7324] text-white flex items-center justify-center shadow-sm">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <span className="text-lg font-bold text-slate-900 tracking-tight">
                            Knowledge<span className="text-[#FF7324]">AI</span>
                        </span>
                    </div>

                    <div className="text-center mb-6">
                        <h2 className="text-[26px] font-bold text-slate-900 tracking-tight">
                            Welcome Back
                        </h2>
                        <p className="text-xs text-slate-400 mt-1">
                            Please login to your account
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}

                        {hint && !error && (
                            <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-orange-800 text-xs text-center">
                                {hint}
                            </div>
                        )}

                        <div>
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="Email address"
                                aria-label="Email address"
                                className="w-full px-4 py-3.5 text-sm text-slate-800 placeholder:text-slate-400 bg-[#F4F5F7] rounded-xl border border-transparent focus:bg-white focus:border-[#FF7324] focus:outline-none focus:ring-2 focus:ring-orange-100 transition"
                            />
                        </div>

                        <div className="relative">
                            <input
                                type={showPassword ? "text" : "password"}
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Password"
                                aria-label="Password"
                                className="w-full pl-4 pr-11 py-3.5 text-sm text-slate-800 placeholder:text-slate-400 bg-[#F4F5F7] rounded-xl border border-transparent focus:bg-white focus:border-[#FF7324] focus:outline-none focus:ring-2 focus:ring-orange-100 transition"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                            >
                                {showPassword ? (
                                    <EyeOff className="w-4 h-4" />
                                ) : (
                                    <Eye className="w-4 h-4" />
                                )}
                            </button>
                        </div>

                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={() =>
                                    setHint("Use the Employee or Admin demo buttons below to sign in.")
                                }
                                className="text-xs text-slate-400 hover:text-slate-600 transition"
                            >
                                Forgot password?
                            </button>
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full py-3.5 px-4 bg-[#FF7324] hover:bg-[#EE6417] disabled:bg-orange-300 text-white font-semibold text-sm rounded-xl transition shadow-[0_8px_20px_-6px_rgba(255,115,36,0.55)]"
                        >
                            {submitting ? "Signing in..." : "Login"}
                        </button>
                    </form>

                    {/* Divider */}
                    <div className="flex items-center gap-3 my-6">
                        <div className="flex-1 h-px bg-slate-200" />
                        <span className="text-xs text-slate-400">Or Quick Demo Login</span>
                        <div className="flex-1 h-px bg-slate-200" />
                    </div>

                    {/* Two-button demo role selector matching reference layout */}
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() =>
                                fillDemoAccount("employee@company.com", "employee123", "Employee")
                            }
                            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
                        >
                            <User className="w-4 h-4 text-slate-500" />
                            <span>Employee</span>
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                fillDemoAccount("admin@company.com", "admin123", "Admin")
                            }
                            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-orange-50/60 text-xs font-semibold text-slate-700 transition"
                        >
                            <Shield className="w-4 h-4 text-[#FF7324]" />
                            <span>Admin</span>
                        </button>
                    </div>

                    <p className="text-center text-xs text-slate-400 mt-6">
                        Enterprise Knowledge Intelligence Agent &bull;{" "}
                        <span className="text-[#FF7324] font-medium">RBAC Protected</span>
                    </p>
                </div>
            </div>
        </div>
    );
}
