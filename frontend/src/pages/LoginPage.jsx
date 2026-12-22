import { useState } from 'react';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  MapPin,
  ShieldCheck,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { apiFetch, setToken } from '../lib/api';

const DEMO_ACCOUNTS = [
  {
    label: 'Citizen',
    name: 'Raisha Afroz',
    email: 'citizen@nagarsetu.demo',
    password: '123',
    role: 'citizen',
  },
  {
    label: 'Rahim',
    name: 'Rahim Uddin',
    email: 'rahim@nagarsetu.demo',
    password: '123',
    role: 'citizen',
  },
  {
    label: 'Admin',
    name: 'City Admin',
    email: 'admin@gmail.com',
    password: '123',
    role: 'admin',
  },
  {
    label: 'Dept',
    name: 'Waste Team',
    email: 'waste@nagarsetu.demo',
    password: '123',
    role: 'department',
  },
];

export default function LoginPage({ onLoginSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('citizen@nagarsetu.demo');
  const [password, setPassword] = useState('123');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleQuickFill = (acc) => {
    setMode('login');
    setIdentifier(acc.email);
    setPassword(acc.password);
    setError('');
    setNotice(`Filled ${acc.label} demo credentials.`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanId = identifier.trim();
    if (!cleanId || !password.trim()) {
      setError('Please enter your email/phone and password.');
      return;
    }
    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }

    setLoading(true);
    const isEmail = cleanId.includes('@');

    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        mode === 'login'
          ? { email: cleanId, password }
          : {
              name: name.trim(),
              ...(isEmail ? { email: cleanId } : { phone: cleanId }),
              password,
            };

      const res = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const token = res.token || res.accessToken || res.data?.token;
      const userObj = res.user || res.data?.user || {
        name: mode === 'register' ? name.trim() : cleanId.split('@')[0],
        email: isEmail ? cleanId : '',
        phone: !isEmail ? cleanId : '',
        role: 'citizen',
      };

      if (token) setToken(token);
      localStorage.setItem('nagarsetu_user', JSON.stringify(userObj));
      onLoginSuccess(userObj, false);
    } catch (err) {
      // Backend reachable & rejected credentials
      if (err.status) {
        setError(err.message || 'Invalid credentials. Please try again.');
      } else {
        // Backend offline — allow demo mode preview seamlessly
        if (mode === 'login') {
          const matched = DEMO_ACCOUNTS.find(
            (a) => a.email.toLowerCase() === cleanId.toLowerCase()
          );
          if (matched && password === matched.password) {
            const demoUser = {
              name: matched.name,
              email: matched.email,
              role: matched.role,
              offlineDemo: true,
            };
            localStorage.setItem('nagarsetu_user', JSON.stringify(demoUser));
            onLoginSuccess(demoUser, true);
            return;
          }
          if (matched && password !== matched.password) {
            setError('Wrong password for demo account (hint: 123).');
            return;
          }
          const fallbackUser = {
            name: isEmail ? cleanId.split('@')[0] : 'Citizen',
            email: isEmail ? cleanId : '',
            role: 'citizen',
            offlineDemo: true,
          };
          localStorage.setItem('nagarsetu_user', JSON.stringify(fallbackUser));
          onLoginSuccess(fallbackUser, true);
        } else {
          const newUser = {
            name: name.trim(),
            email: isEmail ? cleanId : '',
            phone: !isEmail ? cleanId : '',
            role: 'citizen',
            offlineDemo: true,
          };
          localStorage.setItem('nagarsetu_user', JSON.stringify(newUser));
          onLoginSuccess(newUser, true);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = () => {
    const guestUser = {
      name: 'Guest',
      role: 'guest',
      isGuest: true,
    };
    localStorage.setItem('nagarsetu_user', JSON.stringify(guestUser));
    onLoginSuccess(guestUser, false);
  };

  return (
    <div className="min-h-screen bg-[#E7E1D5] p-4 sm:p-6 lg:p-8 flex items-center justify-center">
      <div className="w-full max-w-[1040px] bg-[#ECEAE2] rounded-[30px] shadow-[0_24px_60px_-15px_rgba(63,49,40,0.18)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 border border-[#DFDBD0]">
        {/* LEFT TAUPE BRAND PANEL */}
        <section className="lg:col-span-5 bg-[#A38D74] text-[#FAF5EE] p-7 sm:p-9 flex flex-col justify-between relative overflow-hidden">
          {/* Terracotta ribbon accent */}
          <svg
            viewBox="0 0 24 52"
            className="w-6 h-12 absolute top-0 right-8 pointer-events-none"
            aria-hidden="true"
          >
            <path d="M0 0h24v52l-12-10-12 10V0z" fill="#DE7563" opacity="0.92" />
          </svg>

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#FAF5EE] text-[#3F3128] flex items-center justify-center font-display font-extrabold text-lg shadow-sm">
                N
              </div>
              <div>
                <div className="font-display font-extrabold text-xl leading-none tracking-tight">
                  NagarSetu
                </div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#F0E8DC]/85 mt-1">
                  Citizen Portal
                </div>
              </div>
            </div>

            <h1 className="font-display text-2xl sm:text-[28px] font-extrabold leading-tight mt-8 text-[#FAF9F6]">
              Report local issues. Track every fix.
            </h1>
            <p className="text-xs sm:text-[13px] leading-relaxed text-[#F5EFE6]/90 mt-3 font-medium">
              A calm, transparent bridge connecting citizens with city
              authorities. No NID or KYC required—start reporting in seconds.
            </p>

            {/* Feature Pills */}
            <div className="mt-6 space-y-2.5">
              <div className="flex items-center gap-2.5 text-xs font-bold text-[#FAF9F6]">
                <span className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <MapPin className="w-3.5 h-3.5" />
                </span>
                Approximate public map pins protect privacy
              </div>
              <div className="flex items-center gap-2.5 text-xs font-bold text-[#FAF9F6]">
                <span className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                Live 6-step tracking with citizen confirmation
              </div>
              <div className="flex items-center gap-2.5 text-xs font-bold text-[#FAF9F6]">
                <span className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </span>
                No duplicates—support nearby open reports
              </div>
            </div>
          </div>

          {/* Warm Flat City Illustration */}
          <div className="relative z-10 mt-8 pt-4 flex items-end justify-between">
            <div className="text-[11px] font-semibold text-[#F5EFE6]/80">
              BrainForge · Team 7
              <div className="text-[10px] opacity-80">YSSE Innovation 1.0</div>
            </div>
            <svg
              viewBox="0 0 180 120"
              className="w-36 h-24 -mb-6 -mr-4 pointer-events-none opacity-95"
              aria-hidden="true"
            >
              <rect x="20" y="34" width="28" height="86" rx="6" fill="#C4B199" />
              <rect x="56" y="18" width="32" height="102" rx="6" fill="#ECEAE2" opacity="0.88" />
              <rect x="96" y="42" width="28" height="78" rx="6" fill="#8C755D" />
              <rect x="132" y="28" width="30" height="92" rx="6" fill="#DFD7C8" />
              <path
                d="M72 4c-8 0-13 6-13 13 0 9 13 24 13 24s13-15 13-24c0-7-5-13-13-13z"
                fill="#C94A38"
              />
              <circle cx="72" cy="17" r="4.5" fill="#FAF9F6" />
              <circle cx="110" cy="62" r="4" fill="#3F8A3E" />
              <circle cx="34" cy="58" r="3" fill="#FAF9F6" opacity="0.7" />
              <circle cx="34" cy="70" r="3" fill="#FAF9F6" opacity="0.7" />
              <circle cx="147" cy="48" r="3.5" fill="#85715C" opacity="0.55" />
            </svg>
          </div>
        </section>

        {/* RIGHT FORM PANEL */}
        <section className="lg:col-span-7 bg-[#FAF9F6] p-7 sm:p-10 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A7F72]">
              Welcome back
            </p>
            <h2 className="font-display text-2xl font-extrabold text-[#2E261F] mt-1">
              {mode === 'login' ? 'Sign in to your account' : 'Create citizen account'}
            </h2>

            {/* Mode Switcher */}
            <div className="mt-5 p-1 bg-[#ECEAE2] border border-[#DFDBD0] rounded-2xl grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className={`py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#FAF9F6] text-[#3F3128] shadow-xs'
                    : 'text-[#7A6F64] hover:text-[#3F3128]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setIdentifier('');
                  setPassword('');
                  setError('');
                  setNotice('');
                }}
                className={`py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#FAF9F6] text-[#3F3128] shadow-xs'
                    : 'text-[#7A6F64] hover:text-[#3F3128]'
                }`}
              >
                Register
              </button>
            </div>

            {/* Alerts */}
            {error && (
              <div className="mt-4 flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#FDF0ED] border border-[#EBC0B8] text-[#A83828] text-xs font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {notice && !error && (
              <div className="mt-4 px-3.5 py-2 rounded-xl bg-[#F2EFE8] border border-[#DFDBD0] text-[#5C4B3E] text-[11px] font-bold">
                {notice}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label className="block text-[11px] font-extrabold text-[#4A3B31] mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#8A7F72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Raisha Afroz"
                      className="w-full bg-[#ECEAE2]/75 border border-[#C8C0B2] rounded-xl pl-10 pr-4 py-2.5 text-sm font-semibold text-[#2E261F] placeholder:text-[#9A9083] focus:outline-none focus:border-[#85715C] focus:bg-white transition"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-extrabold text-[#4A3B31] mb-1.5">
                  Email or Phone
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8A7F72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="citizen@nagarsetu.demo or 017..."
                    className="w-full bg-[#ECEAE2]/75 border border-[#C8C0B2] rounded-xl pl-10 pr-4 py-2.5 text-sm font-semibold text-[#2E261F] placeholder:text-[#9A9083] focus:outline-none focus:border-[#85715C] focus:bg-white transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold text-[#4A3B31] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8A7F72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full bg-[#ECEAE2]/75 border border-[#C8C0B2] rounded-xl pl-10 pr-10 py-2.5 text-sm font-semibold text-[#2E261F] placeholder:text-[#9A9083] focus:outline-none focus:border-[#85715C] focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7F72] hover:text-[#3F3128] cursor-pointer"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-1 py-3 rounded-xl bg-[#4A3B31] hover:bg-[#362A22] disabled:opacity-60 text-[#FAF9F6] text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            {/* Quick Demo Logins */}
            {mode === 'login' && (
              <div className="mt-5 pt-4 border-t border-[#E6E1D6]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A7F72] mb-2">
                  Quick Demo Accounts (password: 123)
                </p>
                <div className="flex flex-wrap gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => handleQuickFill(acc)}
                      className="px-3 py-1.5 rounded-lg bg-[#F2EFE8] hover:bg-[#E5DFD2] border border-[#D8D1C2] text-[11px] font-bold text-[#3F3128] transition cursor-pointer"
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Guest Viewer Option */}
            <button
              type="button"
              onClick={handleGuest}
              className="w-full mt-4 py-2.5 rounded-xl bg-transparent border border-[#C8C0B2] hover:bg-[#F2EFE8] text-[#5C4B3E] text-xs font-extrabold transition cursor-pointer"
            >
              Continue as Guest (Public View)
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
