'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabaseClient';

export interface AuthUser {
  id: string;
  email: string;
  user_metadata?: {
    full_name?: string;
    avatar_url?: string;
  };
}

interface AuthContextType {
  user: AuthUser | null;
  session: any;
  loading: boolean;
  signInWithGoogle: () => Promise<{ error?: any }>;
  signInWithEmail: (email: string, password?: string) => Promise<{ error?: any; message?: string }>;
  signUpWithEmail: (email: string, password: string, name?: string) => Promise<{ error?: any; message?: string }>;
  signInAsDemoUser: () => void;
  signOut: () => Promise<void>;
}

const DEMO_STORAGE_KEY = 'aether_demo_session';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Sync state from Supabase or localStorage fallback
  const syncAuthState = useCallback(async () => {
    try {
      // 1. Check Supabase auth
      const { data } = await supabase.auth.getSession();
      if (data?.session?.user) {
        setSession(data.session);
        setUser({
          id: data.session.user.id,
          email: data.session.user.email || '',
          user_metadata: data.session.user.user_metadata,
        });
        setLoading(false);
        return;
      }

      // 2. Fall back to demo session if active
      if (typeof window !== 'undefined') {
        const storedDemo = localStorage.getItem(DEMO_STORAGE_KEY);
        if (storedDemo) {
          try {
            const parsed = JSON.parse(storedDemo);
            if (parsed?.user) {
              setSession(parsed);
              setUser(parsed.user);
              setLoading(false);
              return;
            }
          } catch {
            localStorage.removeItem(DEMO_STORAGE_KEY);
          }
        }
      }

      // 3. Otherwise unauthenticated
      setSession(null);
      setUser(null);
    } catch (err) {
      console.error('Error syncing auth state:', err);
      setSession(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncAuthState();

    // Listen to Supabase auth events
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      if (newSession?.user) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem(DEMO_STORAGE_KEY);
        }
        setSession(newSession);
        setUser({
          id: newSession.user.id,
          email: newSession.user.email || '',
          user_metadata: newSession.user.user_metadata,
        });
      } else {
        // If Supabase has no session, check if demo session still exists
        const storedDemo = typeof window !== 'undefined' ? localStorage.getItem(DEMO_STORAGE_KEY) : null;
        if (storedDemo) {
          try {
            const parsed = JSON.parse(storedDemo);
            setSession(parsed);
            setUser(parsed.user);
          } catch {
            setSession(null);
            setUser(null);
          }
        } else {
          setSession(null);
          setUser(null);
        }
      }
      setLoading(false);
    });

    // Custom window listener for instant multi-component reactivity
    const handleCustomAuthChange = () => {
      syncAuthState();
    };

    window.addEventListener('aether-auth-change', handleCustomAuthChange);
    window.addEventListener('storage', handleCustomAuthChange);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener('aether-auth-change', handleCustomAuthChange);
      window.removeEventListener('storage', handleCustomAuthChange);
    };
  }, [syncAuthState]);

  // Google OAuth sign in
  const signInWithGoogle = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/` : undefined,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });
      if (error) throw error;
      return {};
    } catch (error: any) {
      console.error('Google Sign-In failed:', error.message || error);
      return { error: error.message || 'Google Sign-In failed. Please try again.' };
    }
  };

  // Email Sign In (Supports Password or Magic Link OTP fallback)
  const signInWithEmail = async (email: string, password?: string) => {
    try {
      if (password && password.trim().length > 0) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: password.trim(),
        });
        if (error) throw error;
        if (data.session) {
          setSession(data.session);
          setUser({
            id: data.session.user.id,
            email: data.session.user.email || '',
            user_metadata: data.session.user.user_metadata,
          });
          if (typeof window !== 'undefined') {
            localStorage.removeItem(DEMO_STORAGE_KEY);
            window.dispatchEvent(new Event('aether-auth-change'));
          }
          return {};
        }
      }

      // If no password provided or fallback to Magic Link
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}/` : undefined,
        },
      });
      if (error) throw error;
      return { message: 'Magic sign-in link dispatched to your email inbox!' };
    } catch (error: any) {
      console.error('Email Sign-In failed:', error.message || error);
      return { error: error.message || 'Invalid credentials or sign-in failure.' };
    }
  };

  // Sign up with Email & Password
  const signUpWithEmail = async (email: string, password: string, name?: string) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: password.trim(),
        options: {
          data: {
            full_name: name?.trim() || email.split('@')[0],
          },
        },
      });
      if (error) throw error;
      if (data.session) {
        setSession(data.session);
        setUser({
          id: data.session.user.id,
          email: data.session.user.email || '',
          user_metadata: data.session.user.user_metadata,
        });
        if (typeof window !== 'undefined') {
          localStorage.removeItem(DEMO_STORAGE_KEY);
          window.dispatchEvent(new Event('aether-auth-change'));
        }
      }
      return { message: data.session ? 'Account created successfully!' : 'Check your email to confirm registration.' };
    } catch (error: any) {
      console.error('Sign-Up failed:', error.message || error);
      return { error: error.message || 'Failed to create account.' };
    }
  };

  // Fast 1-click Demo Account Access
  const signInAsDemoUser = () => {
    const demoSession = {
      user: {
        id: 'demo-user-aether-001',
        email: 'demo.presenter@aethercarbon.earth',
        user_metadata: {
          full_name: 'Aether Presenter (Demo)',
          avatar_url: '',
        },
      },
      expires_at: Math.floor(Date.now() / 1000) + 86400 * 7,
    };

    if (typeof window !== 'undefined') {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoSession));
      window.dispatchEvent(new Event('aether-auth-change'));
    }

    setSession(demoSession);
    setUser(demoSession.user);
    setLoading(false);
  };

  // Sign Out cleanly everywhere
  const signOut = async () => {
    try {
      await supabase.auth.signOut().catch(() => {});
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(DEMO_STORAGE_KEY);
        window.dispatchEvent(new Event('aether-auth-change'));
      }
      setSession(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        signInAsDemoUser,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
