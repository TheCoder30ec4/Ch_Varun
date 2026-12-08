import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { logout } from '../lib/auth';
import NoIndex from '../components/seo/NoIndex';
import { useIdleSession } from '../lib/useIdleSession';
import { LayoutDashboard, Briefcase, FileText, Settings, LogOut, Code, UserCircle, ChevronRight, User, Quote, Plug } from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Separator } from '../components/ui/separator';
import { Button } from '../components/ui/button';

const SIDEBAR_W = 240;

const NAV_ITEMS = [
  { label: 'Dashboard', path: '/admin', icon: LayoutDashboard, badge: null },
  { label: 'Works', path: '/admin/works', icon: Briefcase, badge: '3' },
  { label: 'Experience', path: '/admin/experience', icon: Code, badge: null },
  { label: 'Blogs', path: '/admin/blogs', icon: FileText, badge: '1 draft' },
  { label: 'Testimonials', path: '/admin/testimonials', icon: Quote, badge: null },
  { label: 'About', path: '/admin/about', icon: User, badge: null },
  { label: 'MCP & API keys', path: '/admin/mcp', icon: Plug, badge: null },
  { label: 'Settings', path: '/admin/settings', icon: Settings, badge: null },
];

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const currentPage = NAV_ITEMS.find(n => n.path === location.pathname)?.label ?? 'Admin';

  // 15-min idle timeout + silent refresh while active.
  useIdleSession();

  const handleSignOut = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <>
      <NoIndex title="Admin | Ch Varun" />
      {/* Static, calm background — keeps focus on the data, not motion */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 0, background: '#0a0a0b' }} />

      {/* Root shell */}
      <div style={{ position: 'relative', zIndex: 10, display: 'flex', minHeight: '100vh', width: '100%', color: '#fff' }}>

        {/* ── Sidebar ── */}
        <aside style={{
          position: 'fixed', top: 0, left: 0, bottom: 0,
          width: SIDEBAR_W,
          display: 'flex', flexDirection: 'column',
          background: '#0d0d0f',
          borderRight: '1px solid rgba(255,255,255,0.07)',
          zIndex: 20,
        }}>
          {/* Brand */}
          <div style={{ padding: '20px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
            <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none' }}>
              <div style={{
                width: 32, height: 32, background: 'var(--color-accent)',
                borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, color: '#000', fontSize: 14,
                boxShadow: '0 4px 12px rgba(212,175,55,0.25)',
              }}>V</div>
              <div>
                <p style={{ fontWeight: 600, fontSize: 14, color: '#fff', margin: 0 }}>Ch Varun</p>
                <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', margin: 0 }}>Admin Portal</p>
              </div>
            </Link>
          </div>

          {/* Nav */}
          <nav style={{ flex: 1, padding: 12, overflowY: 'auto' }}>
            <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.2)', padding: '8px 12px 6px' }}>Menu</p>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              return (
                <Link key={item.path} to={item.path} style={{ textDecoration: 'none' }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '9px 12px', borderRadius: 10, marginBottom: 2,
                    fontSize: 14, fontWeight: active ? 600 : 400,
                    color: active ? 'var(--color-accent)' : 'rgba(255,255,255,0.5)',
                    background: active ? 'rgba(212,175,55,0.08)' : 'transparent',
                    border: active ? '1px solid rgba(212,175,55,0.15)' : '1px solid transparent',
                    transition: 'all 0.15s',
                    cursor: 'pointer',
                  }}>
                    <Icon style={{ width: 16, height: 16, flexShrink: 0 }} />
                    <span style={{ flex: 1 }}>{item.label}</span>
                    {item.badge && (
                      <Badge variant={active ? 'accent' : 'default'} className="text-[10px] px-1.5 py-0">
                        {item.badge}
                      </Badge>
                    )}
                    {active && <ChevronRight style={{ width: 12, height: 12, opacity: 0.4 }} />}
                  </div>
                </Link>
              );
            })}
          </nav>

          <Separator />

          {/* User footer */}
          <div style={{ padding: 12 }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '10px 12px', borderRadius: 10, marginBottom: 8,
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.06)',
            }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%',
                background: 'rgba(212,175,55,0.15)',
                border: '1px solid rgba(212,175,55,0.3)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <UserCircle style={{ width: 18, height: 18, color: 'var(--color-accent)' }} />
              </div>
              <div style={{ minWidth: 0 }}>
                <p style={{ fontSize: 13, fontWeight: 500, color: '#fff', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Varun C.</p>
                <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>admin@ch-varun.xyz</p>
              </div>
            </div>
            <Button
              variant="ghost"
              onClick={handleSignOut}
              className="w-full justify-start gap-3 px-3 py-2.5 text-red-400/70 hover:text-red-400 hover:bg-red-500/10 rounded-xl text-sm h-auto"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </Button>
          </div>
        </aside>

        {/* ── Main ── */}
        <div style={{ marginLeft: SIDEBAR_W, flex: 1, minHeight: '100vh', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          {/* Topbar */}
          <header style={{
            position: 'sticky', top: 0, zIndex: 10,
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '14px 32px',
            borderBottom: '1px solid rgba(255,255,255,0.07)',
            background: '#0a0a0b',
          }}>
            <Link to="/admin" style={{ fontSize: 13, color: 'rgba(255,255,255,0.3)', textDecoration: 'none' }}
              onMouseEnter={e => (e.currentTarget.style.color = '#fff')}
              onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.3)')}>
              Admin
            </Link>
            {location.pathname !== '/admin' && (
              <>
                <ChevronRight style={{ width: 14, height: 14, color: 'rgba(255,255,255,0.2)' }} />
                <span style={{ fontSize: 13, color: '#fff' }}>{currentPage}</span>
              </>
            )}
          </header>

          {/* Page content */}
          <main style={{ flex: 1, padding: '32px', width: '100%', boxSizing: 'border-box' }}>
            <Outlet />
          </main>
        </div>
      </div>
    </>
  );
}
