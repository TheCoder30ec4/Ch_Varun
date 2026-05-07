import { Suspense, lazy } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Briefcase, FileText, Settings, LogOut, Code, UserCircle } from 'lucide-react';

const LiquidGradient = lazy(() => import('../components/ui/flow-gradient-hero-section'));

const NAV_ITEMS = [
  { label: 'Dashboard', path: '/admin', icon: LayoutDashboard },
  { label: 'Manage Works', path: '/admin/works', icon: Briefcase },
  { label: 'Experience', path: '/admin/experience', icon: Code },
  { label: 'Blogs', path: '/admin/blogs', icon: FileText },
  { label: 'Settings', path: '/admin/settings', icon: Settings },
];

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    // UI mock logout
    navigate('/admin/login');
  };

  return (
    <>
      <Suspense fallback={null}><LiquidGradient asBackground /></Suspense>
      <div className="app-content-over-gradient min-h-screen text-white flex">
        {/* Sidebar */}
      <aside className="w-64 border-r border-white/10 bg-black/50 backdrop-blur-md flex flex-col fixed h-full z-20">
        <div className="p-6">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[var(--color-accent)] rounded-lg flex items-center justify-center font-bold text-black">
              V
            </div>
            <span className="font-bold text-lg tracking-tight">Admin Portal</span>
          </Link>
        </div>

        <nav className="flex-1 px-4 space-y-1 mt-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                  isActive
                    ? 'bg-[var(--color-accent)]/10 text-[var(--color-accent)] font-medium'
                    : 'text-white/60 hover:bg-white/[0.03] hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 px-3 py-3 rounded-lg bg-white/[0.02] border border-white/5 mb-2">
             <UserCircle className="w-8 h-8 text-white/50" />
             <div>
                <p className="text-sm font-medium">Varun C.</p>
                <p className="text-xs text-white/40">admin@ch-varun.xyz</p>
             </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 ml-64 min-h-screen">
        <div className="p-8 max-w-6xl mx-auto">
          <Outlet />
        </div>
      </main>
      </div>
    </>
  );
}
