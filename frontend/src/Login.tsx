/**
 * Login Component
 * ---------------
 * The primary security gateway for the ShieldGuard platform.
 * Handles both user authentication (login) and identity creation (registration).
 * Uses JWT-based authentication via the '/auth' backend router.
 */

import React, { useEffect } from 'react';
import { 
  Shield, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  AlertCircle,
  CheckCircle2,
  Sun,
  Moon,
  User,
  Key
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from './lib/theme';
import api from './lib/api';

interface LoginProps {
  onLogin: (user: any) => void;
  initialMode?: 'login' | 'register';
}

export default function Login({ onLogin, initialMode = 'login' }: LoginProps) {
  const [showPassword, setShowPassword] = React.useState(false);
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const { theme, toggleTheme } = useTheme();

  const [isRegistering, setIsRegistering] = React.useState(initialMode === 'register');
  const [fullName, setFullName] = React.useState('');
  const location = useLocation();
  const navigate = useNavigate();

  // [Dynamic Mode Switching]
  // Updates the component state based on the current URL (e.g., /login vs /register).
  useEffect(() => {
    setIsRegistering(location.pathname === '/register');
    setError(null);
  }, [location.pathname]);


  /**
   * Orchestrates the authentication sequence.
   * 1. Validates inputs locally.
   * 2. Dispatches request to the backend auth service.
   * 3. Stores the returned JWT and User profile in local storage.
   * 4. Triggers the global login state via 'onLogin'.
   */
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    
    try {
      if (isRegistering) {
        // [Registration Sequence]
        const response = await api.post('/auth/register', { email, password, full_name: fullName });
        localStorage.setItem('token', response.data.access_token);
        localStorage.setItem('user', JSON.stringify(response.data.user));
        onLogin(response.data.user);
      } else {
        // [Authentication Sequence]
        const response = await api.post('/auth/login', { email, password });
        localStorage.setItem('token', response.data.access_token);
        localStorage.setItem('user', JSON.stringify(response.data.user));
        onLogin(response.data.user);
      }
      navigate('/');
    } catch (err: any) {
      console.error('Auth error:', err);
      // Maps backend error messages to the UI.
      setError(err.response?.data?.detail || 'An error occurred during authentication');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-surface flex items-center justify-center p-6 overflow-hidden">
      {/* [Visual Decoration: Theme Toggle] */}
      <div className="absolute top-6 right-6 z-[110]">
        <button 
          onClick={toggleTheme}
          className="p-3 bg-surface-container-lowest border border-outline-variant/10 text-on-surface-variant hover:text-primary rounded-full shadow-lg transition-all"
        >
          {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
        </button>
      </div>

      {/* [Visual Decoration: Ambient Glows] */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-tertiary/5 rounded-full blur-[120px]" />

      <main className="relative z-10 w-full max-w-5xl">
        <div className="bg-surface-container-lowest rounded-[40px] shadow-2xl overflow-hidden flex flex-col md:flex-row min-h-[700px] border border-outline-variant/5">
          
          {/* 
            [Left Column: Brand Visualization] 
            Displays the 'ShieldGuard' mission statement and security credentials.
          */}
          <div className="hidden md:flex md:w-[45%] relative bg-on-surface p-16 flex-col justify-between overflow-hidden">
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-16">
                <Shield className="w-8 h-8 text-primary fill-primary/10" />
                <span className="text-white font-extrabold text-2xl tracking-tight">ShieldGuard</span>
              </div>
              <h2 className="text-white text-5xl font-bold leading-tight tracking-tighter mb-6">
                Unified <span className="text-primary">Intelligence</span> Command.
              </h2>
              <p className="text-on-surface-variant text-lg leading-relaxed opacity-80">
                The world's first AI-native security orchestration platform for distributed networks.
              </p>
            </div>
            
            <div className="relative z-10 space-y-4">
              <div className="flex items-center gap-4 bg-white/5 backdrop-blur-md p-5 rounded-3xl border border-white/10">
                <div className="h-10 w-10 rounded-2xl bg-primary flex items-center justify-center">
                  <Key className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-white font-bold text-sm">Military Grade</p>
                  <p className="text-white/40 text-[10px] technical-data">AES-512 ENCRYPTION</p>
                </div>
              </div>
            </div>

            {/* Background Grid Visualization */}
            <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '24px 24px' }} />
          </div>

          {/* 
            [Right Column: Interactive Auth Form] 
            Switches between 'Login' and 'Registration' modes dynamically.
          */}
          <div className="w-full md:w-[55%] p-8 md:p-20 flex flex-col justify-center bg-white">
            <div className="max-w-md mx-auto w-full">
              <div className="mb-12">
                <h1 className="text-4xl font-extrabold tracking-tight text-on-surface">
                  {isRegistering ? 'Create Intelligence ID' : 'Command Auth'}
                </h1>
                <p className="text-on-surface-variant mt-3 text-lg">
                  {isRegistering 
                    ? 'Join the global network of security analysts.' 
                    : 'Enter your credentials to access the terminal.'}
                </p>
              </div>

              {/* [Error Feedback: Denial Component] */}
              {error && (
                <div className="mb-8 flex items-start gap-3 p-4 bg-error-container rounded-2xl border border-error/10">
                  <AlertCircle className="w-5 h-5 text-error shrink-0" />
                  <div className="flex flex-col">
                    <span className="text-on-error-container font-bold text-sm">Access Denied</span>
                    <span className="text-on-error-container text-xs mt-0.5 opacity-80">{error}</span>
                  </div>
                </div>
              )}

              {/* [Core Auth Form] */}
              <form className="space-y-6" onSubmit={handleAuth}>
                {isRegistering && (
                  <div className="space-y-2">
                    <label className="technical-data text-[10px] text-outline font-bold block uppercase tracking-wider ml-1">Full Name</label>
                    <div className="relative group">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-outline group-focus-within:text-primary transition-colors" />
                      <input 
                        className="w-full pl-12 pr-4 py-4 bg-surface-container-low rounded-2xl border-none focus:ring-2 focus:ring-primary focus:bg-white transition-all text-sm font-medium" 
                        placeholder="Security Analyst Name" 
                        type="text"
                        required={isRegistering}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="technical-data text-[10px] text-outline font-bold block uppercase tracking-wider ml-1">Terminal ID (Email)</label>
                  <div className="relative group">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-outline group-focus-within:text-primary transition-colors" />
                    <input 
                      className="w-full pl-12 pr-4 py-4 bg-surface-container-low rounded-2xl border-none focus:ring-2 focus:ring-primary focus:bg-white transition-all text-sm font-medium" 
                      placeholder="analyst@shieldguard.io" 
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center ml-1">
                    <label className="technical-data text-[10px] text-outline font-bold block uppercase tracking-wider">Access Key</label>
                  </div>
                  <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-outline group-focus-within:text-primary transition-colors" />
                    <input 
                      className="w-full pl-12 pr-12 py-4 bg-surface-container-low rounded-2xl border-none focus:ring-2 focus:ring-primary focus:bg-white transition-all text-sm font-medium" 
                      placeholder="••••••••••••" 
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button 
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <button 
                  className="w-full bg-primary text-white py-5 px-6 rounded-2xl font-bold text-lg shadow-xl shadow-primary/20 hover:bg-primary-container active:scale-[0.98] transition-all flex items-center justify-center gap-3 group disabled:opacity-50" 
                  type="submit"
                  disabled={isLoading}
                >
                  <span>{isLoading ? 'Processing...' : (isRegistering ? 'Initialize Identity' : 'Authorize Access')}</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </button>
              </form>


              {/* [Navigation: Toggle Login/Register] */}
              <div className="mt-12 pt-8 border-t border-outline-variant/10">
                <div className="flex items-center justify-center gap-2">
                  <span className="text-on-surface-variant text-sm">
                    {isRegistering ? 'Identity already exists?' : 'New analyst?'}
                  </span>
                  <Link 
                    to={isRegistering ? '/login' : '/register'}
                    className="text-primary font-bold text-sm hover:underline"
                  >
                    {isRegistering ? 'Log In' : 'Create Intelligence ID'}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
