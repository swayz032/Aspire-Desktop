import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import { allowDevSupabaseBypass } from '@/lib/supabaseRuntime';
import type { Session } from '@supabase/supabase-js';

const DEV_BYPASS_AUTH = allowDevSupabaseBypass();

const DEV_FAKE_SESSION = {
  access_token: 'dev-bypass-token',
  refresh_token: 'dev-bypass-refresh',
  expires_in: 999999,
  token_type: 'bearer',
  user: {
    id: 'dev-user-00000000-0000-0000-0000-000000000000',
    email: 'dev@aspire.local',
    role: 'authenticated',
    aud: 'authenticated',
    app_metadata: {},
    user_metadata: { suite_id: 'dev-suite-00000000-0000-0000-0000-000000000000' },
    created_at: new Date().toISOString(),
  },
} as unknown as Session;

interface SupabaseContextType {
  session: Session | null;
  isLoading: boolean;
  suiteId: string | null;
  signOut: () => Promise<void>;
}

const SupabaseContext = createContext<SupabaseContextType | undefined>(undefined);

export function SupabaseProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(DEV_BYPASS_AUTH ? DEV_FAKE_SESSION : null);
  // The auth subscription is mounted once. Read the latest session through a ref,
  // rather than the null session captured by its initial-render closure.
  const currentSessionRef = useRef<Session | null>(session);
  currentSessionRef.current = session;
  const [isLoading, setIsLoading] = useState(DEV_BYPASS_AUTH ? false : true);
  // Prevent rapid session oscillation — if session was valid within the last 2s,
  // don't set it to null (wait for a stable SIGNED_OUT event instead).
  const lastValidSessionRef = useRef<number>(0);
  // When true, stableSetSession skips refresh-attempt logic — the user explicitly signed out.
  const deliberateSignOutRef = useRef(false);
  const stableSetSession = (s: Session | null) => {
    if (s) {
      currentSessionRef.current = s;
      deliberateSignOutRef.current = false;
      lastValidSessionRef.current = Date.now();
      setSession(s);
    } else {
      // Deliberate sign-out — accept null immediately, no refresh attempt.
      if (deliberateSignOutRef.current) {
        currentSessionRef.current = null;
        setSession(null);
        deliberateSignOutRef.current = false;
        return;
      }
      // Pass D 2026-05-13: do NOT drop session on transient nulls if the
      // current access_token is still valid (founder feedback "keeps
      // signing me out — timer not working"). Anti-oscillation grace
      // widened: keep the previous session until the refresh token genuinely
      // fails AND the access_token is past expiry. Otherwise pin to current.
      const currentToken = currentSessionRef.current?.access_token;
      const currentExpiresAt = currentSessionRef.current?.expires_at;
      const tokenNotExpired =
        typeof currentExpiresAt === 'number' && currentExpiresAt * 1000 > Date.now();
      if (currentToken && tokenNotExpired) {
        // Current token is still good — ignore the null event entirely.
        // Auto-refresh + the 60s interval will mint a new one before expiry.
        return;
      }
      const timeSinceValid = Date.now() - lastValidSessionRef.current;
      if (timeSinceValid < 10_000 && lastValidSessionRef.current > 0) {
        // Recently valid — attempt one refresh before accepting null.
        supabase.auth.refreshSession().then(({ data }) => {
          if (data.session) {
            lastValidSessionRef.current = Date.now();
            setSession(data.session);
          } else {
            // Truly expired — accept null.
            setSession(null);
          }
        }).catch(() => {
          // Network failure — keep prior session in state, do NOT signout.
          // Next auto-refresh tick or visibility-change will recover.
        });
        return;
      }
      setSession(null);
    }
  };

  useEffect(() => {
    if (DEV_BYPASS_AUTH) return;

    let authChangeReceived = false;
    let initialSessionFetched = false;

    // Subscribe to auth changes FIRST
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, s) => {
      // Founder lock 2026-05-13: SIGNED_OUT events fire on tab-background,
      // network blips, and other transient situations even when the token
      // is still valid. Ignore SIGNED_OUT unless the user deliberately
      // signed out (deliberateSignOutRef set by our own signOut()). All
      // other events (INITIAL_SESSION, SIGNED_IN, TOKEN_REFRESHED,
      // USER_UPDATED, PASSWORD_RECOVERY) pass through normally.
      if (event === 'SIGNED_OUT' && !deliberateSignOutRef.current) {
        // Don't drop the session — let stableSetSession's token-validity
        // check decide. If the token is still good, we ignore the event.
      }
      stableSetSession(s);
      authChangeReceived = true;
      if (initialSessionFetched) setIsLoading(false);
    });

    // Then restore from storage
    supabase.auth.getSession()
      .then(({ data: { session: s } }) => {
        if (s) stableSetSession(s);
        initialSessionFetched = true;
        // Only stop loading once we've had at least one auth change event OR getSession finished
        if (authChangeReceived || s) setIsLoading(false);
        // Fallback for no-session case: wait 500ms for listener to settle
        setTimeout(() => setIsLoading(false), 500);
      })
      .catch(() => {
        setIsLoading(false); // Never hang on error
      });

    return () => subscription.unsubscribe();
  }, []);

  // Visibility-change token refresh — handles backgrounded tab where token expired
  useEffect(() => {
    if (DEV_BYPASS_AUTH || Platform.OS !== 'web') return;
    const handleVisibility = async () => {
      if (document.visibilityState === 'visible') {
        const { data } = await supabase.auth.getSession();
        if (!data.session && session) {
          const { data: refreshed } = await supabase.auth.refreshSession();
          if (!refreshed.session) {
            stableSetSession(null);
          }
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [session]);

  // Proactive interval-based token refresh.
  // Founder lock 2026-05-13: tightened to 30s interval + 10-minute refresh-
  // ahead window + retry loop. The previous 60s/5-min combo left a window
  // where the token could expire between checks if a refresh attempt
  // failed once (network blip, Supabase cold start). The new policy:
  //   - Check every 30s
  //   - Refresh if token expires within 10 minutes
  //   - On refresh failure, retry up to 3 times with 2s backoff
  //   - Log every refresh decision so we can see why the founder gets kicked
  useEffect(() => {
    if (DEV_BYPASS_AUTH || Platform.OS !== 'web') return;

    const REFRESH_INTERVAL_MS = 30_000;
    const REFRESH_AHEAD_MS = 10 * 60 * 1000;

    const tryRefreshWithRetry = async (attempts = 3): Promise<boolean> => {
      for (let i = 0; i < attempts; i++) {
        try {
          const { data: refreshed, error } = await supabase.auth.refreshSession();
          if (refreshed.session) {
            lastValidSessionRef.current = Date.now();
            setSession(refreshed.session);
            return true;
          }
          if (error) {
            console.warn(`[Auth] refresh attempt ${i + 1}/${attempts} failed:`, error.message);
          }
        } catch (e) {
          console.warn(`[Auth] refresh attempt ${i + 1}/${attempts} threw:`, e);
        }
        if (i < attempts - 1) {
          await new Promise(r => setTimeout(r, 2000));
        }
      }
      return false;
    };

    const intervalId = setInterval(async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const s = data.session;
        if (!s) return;
        const expiresAt = (s as any).expires_at as number | undefined;
        if (typeof expiresAt !== 'number') return;
        const msUntilExpiry = expiresAt * 1000 - Date.now();
        if (msUntilExpiry < REFRESH_AHEAD_MS) {
          const ok = await tryRefreshWithRetry();
          if (!ok && msUntilExpiry < 60_000) {
            // Token is about to expire in <60s AND all retries failed.
            // Surface the issue but don't drop the session — visibility
            // listener will retry on next foreground.
            console.error('[Auth] token <60s to expiry and refresh failed across 3 attempts');
          }
        }
      } catch (e) {
        console.warn('[Auth] interval tick error:', e);
      }
    }, REFRESH_INTERVAL_MS);

    return () => clearInterval(intervalId);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const suiteId = session?.user?.user_metadata?.suite_id ?? null;

  const signOut = async () => {
    if (DEV_BYPASS_AUTH) return;
    // Mark deliberate sign-out BEFORE calling supabase.auth.signOut() —
    // prevents stableSetSession from re-establishing the session via refreshSession().
    deliberateSignOutRef.current = true;
    currentSessionRef.current = null;
    lastValidSessionRef.current = 0;
    try {
      // Founder lock 2026-05-13: use 'local' scope to revoke ONLY this
      // browser's session, not every session this user has across all
      // devices. The default 'global' scope was the root cause of the
      // "session timer kicks me out and I can't get back in" bug —
      // every idle-timeout fire wiped auth.sessions + auth.refresh_tokens
      // for the user globally, so even fresh sign-ins on other tabs/
      // devices were retroactively poisoned.
      await supabase.auth.signOut({ scope: 'local' });
    } catch (e) {
      console.error('[Auth] Sign out API error:', e);
    }
    setSession(null);
    // Clear all Aspire-related storage
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('aspire.bootstrap.identity');
      window.localStorage.removeItem('aspire-desktop-auth');
      const keys = Object.keys(window.localStorage);
      keys.forEach(k => {
        if (k.startsWith('sb-') || k.startsWith('supabase.')) {
          window.localStorage.removeItem(k);
        }
      });
    }
  };

  return (
    <SupabaseContext.Provider value={{ session, isLoading, suiteId, signOut }}>
      {children}
    </SupabaseContext.Provider>
  );
}

export function useSupabase(): SupabaseContextType {
  const context = useContext(SupabaseContext);
  if (context === undefined) {
    throw new Error('useSupabase must be used within a SupabaseProvider');
  }
  return context;
}
