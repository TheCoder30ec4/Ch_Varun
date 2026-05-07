import { useState } from 'react';
import { User, Lock, Globe, Bell, Shield, Save, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { ADMIN_EMAIL } from '../../lib/auth';

const card: React.CSSProperties = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16 };
const inp: React.CSSProperties = { width: '100%', boxSizing: 'border-box', height: 42, padding: '0 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' };
const lbl: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.45)', marginBottom: 6, letterSpacing: '0.05em', textTransform: 'uppercase' };

type Toast = { message: string; key: number };

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      style={{
        width: 44, height: 24, borderRadius: 12, border: 'none', cursor: 'pointer',
        background: checked ? 'var(--color-accent)' : 'rgba(255,255,255,0.12)',
        position: 'relative', transition: 'background 0.2s', flexShrink: 0,
      }}
    >
      <span style={{
        position: 'absolute', top: 3, left: checked ? 23 : 3,
        width: 18, height: 18, borderRadius: '50%', background: checked ? '#000' : 'rgba(255,255,255,0.5)',
        transition: 'left 0.2s',
      }} />
    </button>
  );
}

function SettingRow({ label, description, children }: { label: string; description?: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '14px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 13, fontWeight: 500, color: '#fff', margin: 0 }}>{label}</p>
        {description && <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>{description}</p>}
      </div>
      {children}
    </div>
  );
}

function SectionHeader({ icon: Icon, title, description }: { icon: React.ElementType; title: string; description: string }) {
  return (
    <div style={{ padding: '18px 22px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', gap: 14 }}>
      <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(212,175,55,0.1)', border: '1px solid rgba(212,175,55,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon style={{ width: 17, height: 17, color: 'var(--color-accent)' }} />
      </div>
      <div>
        <p style={{ fontSize: 14, fontWeight: 600, color: '#fff', margin: 0 }}>{title}</p>
        <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '2px 0 0' }}>{description}</p>
      </div>
    </div>
  );
}

export default function Settings() {
  const [toast, setToast] = useState<Toast | null>(null);

  // Profile state
  const [displayName, setDisplayName] = useState('Varun C.');
  const [tagline, setTagline] = useState('AI Engineer & Full Stack Developer');
  const [location, setLocation] = useState('India');

  // Password state
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [pwError, setPwError] = useState('');

  // Site config state
  const [siteTitle, setSiteTitle] = useState('Ch Varun — Portfolio');
  const [siteDescription, setSiteDescription] = useState('AI Engineer, Full Stack Developer, and creative problem-solver based in India.');
  const [openToWork, setOpenToWork] = useState(true);
  const [showBlogCount, setShowBlogCount] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  // Notification state
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [contactAlerts, setContactAlerts] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(false);

  // Security state
  const [twoFactor, setTwoFactor] = useState(false);
  const [sessionTimeout, setSessionTimeout] = useState('browser');

  const showToast = (message: string) => {
    const key = Date.now();
    setToast({ message, key });
    setTimeout(() => setToast(null), 3000);
  };

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    showToast('Profile settings saved');
  };

  const savePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (newPw.length < 8) { setPwError('New password must be at least 8 characters.'); return; }
    if (newPw !== confirmPw) { setPwError('Passwords do not match.'); return; }
    setCurrentPw(''); setNewPw(''); setConfirmPw('');
    showToast('Password updated successfully');
  };

  const saveSite = (e: React.FormEvent) => {
    e.preventDefault();
    showToast('Site configuration saved');
  };

  const saveNotifications = () => showToast('Notification preferences saved');
  const saveSecurity = () => showToast('Security settings saved');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 760 }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: 26, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>Settings</h1>
        <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '6px 0 0' }}>Manage your profile, site config, and preferences.</p>
      </div>

      {/* Toast */}
      {toast && (
        <div key={toast.key} style={{
          position: 'fixed', bottom: 28, right: 28, zIndex: 100,
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '12px 18px', borderRadius: 12,
          background: 'rgba(10,10,10,0.95)', border: '1px solid rgba(212,175,55,0.3)',
          color: '#fff', fontSize: 13, fontWeight: 500,
          boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          animation: 'slideIn 0.2s ease',
        }}>
          <CheckCircle2 style={{ width: 16, height: 16, color: 'var(--color-accent)', flexShrink: 0 }} />
          {toast.message}
        </div>
      )}

      {/* Profile */}
      <div style={card}>
        <SectionHeader icon={User} title="Profile" description="Update your public-facing information." />
        <form onSubmit={saveProfile} style={{ padding: '18px 22px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
            <div>
              <label style={lbl}>Display Name</label>
              <input value={displayName} onChange={e => setDisplayName(e.target.value)} style={inp} />
            </div>
            <div>
              <label style={lbl}>Location</label>
              <input value={location} onChange={e => setLocation(e.target.value)} placeholder="City, Country" style={inp} />
            </div>
          </div>
          <div style={{ marginBottom: 14 }}>
            <label style={lbl}>Tagline</label>
            <input value={tagline} onChange={e => setTagline(e.target.value)} placeholder="Your short bio or title" style={inp} />
          </div>
          <div style={{ marginBottom: 18 }}>
            <label style={lbl}>Email Address</label>
            <input value={ADMIN_EMAIL} disabled style={{ ...inp, color: 'rgba(255,255,255,0.3)', cursor: 'not-allowed' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              <Save style={{ width: 13, height: 13 }} /> Save Profile
            </button>
          </div>
        </form>
      </div>

      {/* Password */}
      <div style={card}>
        <SectionHeader icon={Lock} title="Password" description="Change your admin account password." />
        <form onSubmit={savePassword} style={{ padding: '18px 22px' }}>
          <div style={{ marginBottom: 14 }}>
            <label style={lbl}>Current Password</label>
            <div style={{ position: 'relative' }}>
              <input type={showCurrent ? 'text' : 'password'} value={currentPw} onChange={e => setCurrentPw(e.target.value)} required placeholder="••••••••" style={{ ...inp, paddingRight: 42 }} />
              <button type="button" onClick={() => setShowCurrent(!showCurrent)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.3)', padding: 0, display: 'flex' }}>
                {showCurrent ? <EyeOff style={{ width: 14, height: 14 }} /> : <Eye style={{ width: 14, height: 14 }} />}
              </button>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
            <div>
              <label style={lbl}>New Password</label>
              <div style={{ position: 'relative' }}>
                <input type={showNew ? 'text' : 'password'} value={newPw} onChange={e => setNewPw(e.target.value)} required placeholder="Min. 8 characters" style={{ ...inp, paddingRight: 42 }} />
                <button type="button" onClick={() => setShowNew(!showNew)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.3)', padding: 0, display: 'flex' }}>
                  {showNew ? <EyeOff style={{ width: 14, height: 14 }} /> : <Eye style={{ width: 14, height: 14 }} />}
                </button>
              </div>
            </div>
            <div>
              <label style={lbl}>Confirm Password</label>
              <input type="password" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} required placeholder="Re-enter new password" style={inp} />
            </div>
          </div>
          {pwError && (
            <div style={{ padding: '9px 14px', marginBottom: 14, borderRadius: 10, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: 12 }}>
              {pwError}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              <Save style={{ width: 13, height: 13 }} /> Update Password
            </button>
          </div>
        </form>
      </div>

      {/* Site Config */}
      <div style={card}>
        <SectionHeader icon={Globe} title="Site Configuration" description="Control how your portfolio looks and behaves." />
        <form onSubmit={saveSite} style={{ padding: '18px 22px' }}>
          <div style={{ marginBottom: 14 }}>
            <label style={lbl}>Site Title</label>
            <input value={siteTitle} onChange={e => setSiteTitle(e.target.value)} style={inp} />
          </div>
          <div style={{ marginBottom: 18 }}>
            <label style={lbl}>Meta Description</label>
            <textarea value={siteDescription} onChange={e => setSiteDescription(e.target.value)} rows={3} style={{ ...inp, height: 'auto', padding: '10px 14px', resize: 'none', fontSize: 13 }} />
          </div>
          <div style={{ paddingTop: 4 }}>
            <SettingRow label="Open to Work" description="Show 'Open to Work' badge on your portfolio">
              <Toggle checked={openToWork} onChange={setOpenToWork} />
            </SettingRow>
            <SettingRow label="Show Blog Post Count" description="Display total post count on the blogs page">
              <Toggle checked={showBlogCount} onChange={setShowBlogCount} />
            </SettingRow>
            <SettingRow label="Maintenance Mode" description="Take your site offline temporarily">
              <Toggle checked={maintenanceMode} onChange={setMaintenanceMode} />
            </SettingRow>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
            <button type="submit" style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              <Save style={{ width: 13, height: 13 }} /> Save Configuration
            </button>
          </div>
        </form>
      </div>

      {/* Notifications */}
      <div style={card}>
        <SectionHeader icon={Bell} title="Notifications" description="Choose what you get notified about." />
        <div style={{ padding: '6px 22px 18px' }}>
          <SettingRow label="Email Notifications" description="Receive email updates for important events">
            <Toggle checked={emailNotifs} onChange={setEmailNotifs} />
          </SettingRow>
          <SettingRow label="Contact Form Alerts" description="Get notified when someone submits the contact form">
            <Toggle checked={contactAlerts} onChange={setContactAlerts} />
          </SettingRow>
          <SettingRow label="Weekly Digest" description="Summary of portfolio visits and activity each week">
            <Toggle checked={weeklyDigest} onChange={setWeeklyDigest} />
          </SettingRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
            <button type="button" onClick={saveNotifications} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              <Save style={{ width: 13, height: 13 }} /> Save Preferences
            </button>
          </div>
        </div>
      </div>

      {/* Security */}
      <div style={card}>
        <SectionHeader icon={Shield} title="Security" description="Manage access and session settings." />
        <div style={{ padding: '6px 22px 18px' }}>
          <SettingRow label="Two-Factor Authentication" description="Add an extra layer of security (coming soon)">
            <Toggle checked={twoFactor} onChange={setTwoFactor} />
          </SettingRow>
          <SettingRow label="Session Timeout" description="Automatically sign out after inactivity">
            <select
              value={sessionTimeout}
              onChange={e => setSessionTimeout(e.target.value)}
              style={{ height: 36, padding: '0 12px', borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontSize: 13, outline: 'none', cursor: 'pointer' }}
            >
              <option value="browser" style={{ background: '#111' }}>On browser close</option>
              <option value="30" style={{ background: '#111' }}>30 minutes</option>
              <option value="60" style={{ background: '#111' }}>1 hour</option>
              <option value="never" style={{ background: '#111' }}>Never</option>
            </select>
          </SettingRow>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
            <button type="button" onClick={saveSecurity} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              <Save style={{ width: 13, height: 13 }} /> Save Security
            </button>
          </div>
        </div>
      </div>

      <style>{`@keyframes slideIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </div>
  );
}
