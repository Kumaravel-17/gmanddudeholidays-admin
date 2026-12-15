'use client';

import { useActionState, useEffect, useState } from 'react';
import { Bus, Lock, UserPlus } from 'lucide-react';
import { loginAction, registerAction } from '../lib/auth';

// Signs in (or registers) through the backend's /api/auth. The server action stores the JWT
// in an httpOnly cookie; this component only learns whether it worked.
export default function Login({ onLogin }: { onLogin: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [loginState, loginFormAction, loginPending] = useActionState(loginAction, null);
  const [registerState, registerFormAction, registerPending] = useActionState(registerAction, null);

  const isLogin = mode === 'login';
  const state = isLogin ? loginState : registerState;
  const pending = loginPending || registerPending;

  useEffect(() => {
    if (loginState?.ok || registerState?.ok) onLogin();
  }, [loginState, registerState]);

  return (
    <div className="login-page">
      <form className="login-card animate-slide-up" action={isLogin ? loginFormAction : registerFormAction}>
        <span className="brand-mark brand-mark-lg">
          <Bus size={28} />
        </span>
        <h1>GM &amp; Dude Holidays</h1>
        <p className="muted">{isLogin ? 'Sign in to the admin portal' : 'Create an admin account'}</p>

        {state?.error && <div className="alert alert-error">{state.error}</div>}

        {!isLogin && (
          <label className="field">
            <span className="field-label">Name</span>
            <input className="input" name="name" required value={name} onChange={(e) => setName(e.target.value)} />
          </label>
        )}
        <label className="field">
          <span className="field-label">Email</span>
          <input className="input" type="email" name="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <input
            className="input"
            type="password"
            name="password"
            required
            minLength={isLogin ? undefined : 8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        <button className="btn btn-primary btn-block btn-lg" disabled={pending}>
          {isLogin ? <Lock size={16} /> : <UserPlus size={16} />}
          {pending ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'}
        </button>

        <button type="button" className="btn btn-block" onClick={() => setMode(isLogin ? 'register' : 'login')}>
          {isLogin ? 'No account? Register' : 'Already have an account? Sign in'}
        </button>
      </form>
    </div>
  );
}
