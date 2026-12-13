import { AuthProvider, useAuth } from "./context/AuthContext";
import LoginPage from "./components/LoginPage";
import WorkspaceDashboard from "./components/WorkspaceDashboard";

function WorkspaceShell() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F6FA] text-slate-600 text-sm font-medium">
        Restoring authenticated session...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return <WorkspaceDashboard />;
}

export default function App() {
  return (
    <AuthProvider>
      <WorkspaceShell />
    </AuthProvider>
  );
}
