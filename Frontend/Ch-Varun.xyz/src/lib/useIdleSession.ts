// Admin session lifecycle: 15-minute idle timeout + silent refresh while active.
//
// - Any user activity (mouse/keyboard/scroll/touch) marks the session "active".
// - A periodic tick checks two things:
//     1. Idle too long (>= IDLE_LIMIT with no activity) → end session, redirect.
//     2. Access token near expiry AND user was recently active → silently refresh.
// - If a refresh fails (refresh cookie expired / absolute cap reached) → redirect.
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { refreshSession, logout, msUntilExpiry, isAuthenticated } from './auth';

const IDLE_LIMIT_MS = 15 * 60 * 1000;   // 15 min of inactivity ends the session
const REFRESH_LEAD_MS = 3 * 60 * 1000;  // refresh when <3 min of access token remains
const TICK_MS = 30 * 1000;              // how often we evaluate the session

const ACTIVITY_EVENTS = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'] as const;

export function useIdleSession() {
  const navigate = useNavigate();
  const lastActivity = useRef(0);
  const refreshing = useRef(false);

  useEffect(() => {
    lastActivity.current = Date.now();
    const markActive = () => { lastActivity.current = Date.now(); };
    ACTIVITY_EVENTS.forEach(e => window.addEventListener(e, markActive, { passive: true }));

    const endSession = async () => {
      await logout();
      navigate('/admin/login', { replace: true });
    };

    const tick = async () => {
      // Already logged out elsewhere (e.g. another tab) → bounce to login.
      if (!isAuthenticated()) { navigate('/admin/login', { replace: true }); return; }

      const idleFor = Date.now() - lastActivity.current;
      if (idleFor >= IDLE_LIMIT_MS) {
        await endSession();
        return;
      }

      // Active recently and the access token is about to expire → refresh it.
      if (msUntilExpiry() <= REFRESH_LEAD_MS && !refreshing.current) {
        refreshing.current = true;
        try {
          await refreshSession();
        } catch {
          await endSession();
        } finally {
          refreshing.current = false;
        }
      }
    };

    const interval = window.setInterval(tick, TICK_MS);
    // Re-check immediately when the tab regains focus (timers throttle in background).
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      ACTIVITY_EVENTS.forEach(e => window.removeEventListener(e, markActive));
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(interval);
    };
  }, [navigate]);
}
