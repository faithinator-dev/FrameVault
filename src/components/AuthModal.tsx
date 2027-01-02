import {AlertCircle, X} from 'lucide-react';
import {FormEvent, useState} from 'react';
import {logIn, RequestError, signUp} from '../api/client';
import {AuthUser} from '../types';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (token: string, user: AuthUser) => void;
}

export function AuthModal({open, onClose, onAuthenticated}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Enter a valid email address such as alex@studio.com.');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setErrorMsg('Password needs at least 8 characters.');
      return;
    }
    if (mode === 'login' && !password) {
      setErrorMsg('Enter your password to log in.');
      return;
    }

    setSubmitting(true);
    try {
      const result =
        mode === 'signup'
          ? await signUp({
              name: name.trim(),
              email: trimmedEmail,
              password,
            })
          : await logIn({email: trimmedEmail, password});
      onAuthenticated(result.token, result.user);
      setPassword('');
      onClose();
    } catch (err) {
      if (err instanceof RequestError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to connect to authentication service. Retry in a moment.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-zinc-200 rounded-xl shadow-modal-tinted p-6 space-y-6 animate-group-reveal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="auth-modal-title"
              className="text-xl font-bold text-zinc-900"
            >
              {mode === 'login' ? 'Sign in to FrameVault' : 'Create your account'}
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              Organize saved photos and video clips into private collections.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-2 rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors duration-150 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode toggle tabs */}
        <div
          role="tablist"
          className="grid grid-cols-2 p-1 bg-zinc-100 rounded-lg border border-zinc-200"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`py-2 text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => {
              setMode('signup');
              setErrorMsg(null);
            }}
            className={`py-2 text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'signup'
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Sign up
          </button>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {mode === 'signup' ? (
            <div className="space-y-1.5">
              <label
                htmlFor="auth-name"
                className="block text-sm font-medium text-zinc-900"
              >
                Display name
              </label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full h-11 px-3.5 text-base text-zinc-900 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:border-[#1D4ED8]"
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="auth-email"
              className="block text-sm font-medium text-zinc-900"
            >
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@studio.com"
              className="w-full h-11 px-3.5 text-base text-zinc-900 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:border-[#1D4ED8]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="auth-password"
              className="block text-sm font-medium text-zinc-900"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              autoComplete={
                mode === 'signup' ? 'new-password' : 'current-password'
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full h-11 px-3.5 text-base text-zinc-900 bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:border-[#1D4ED8]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 px-4 text-base font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors duration-150 shadow-accent-tinted whitespace-nowrap shrink-0 cursor-pointer"
          >
            {submitting
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>
      </div>
    </div>
  );
}
