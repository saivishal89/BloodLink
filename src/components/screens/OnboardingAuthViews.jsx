import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Camera,
  CheckCircle2,
  Droplet,
  Eye,
  EyeOff,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useBloodLink } from '../../context/BloodLinkContext';
import { mapFirebaseAuthError } from '../../lib/firebase';
import { BLOOD_GROUPS } from '../../utils/compatibility';
import { compressAvatarToDataUrl } from '../../utils/imageCompress';

export function SplashView() {
  const { navigate } = useBloodLink();
  return (
    <div className="min-h-[78vh] rounded-3xl bg-[#172033] text-white flex flex-col items-center justify-center p-8 text-center">
      <img
        src="/icon.svg"
        alt="BloodLink logo"
        className="w-24 h-24 rounded-3xl bg-white p-1.5 mb-6 shadow-xl"
      />
      <h1 className="text-4xl font-black tracking-tight">BloodLink</h1>
      <p className="text-sm text-slate-300 mt-2">
        Every Drop Counts. Every Life Matters.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          onClick={() => navigate('landing')}
          className="px-6 py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold"
        >
          Explore Platform
        </button>
        <button
          onClick={() => navigate('home')}
          className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold border border-white/20"
        >
          Open Dashboard
        </button>
      </div>
    </div>
  );
}

export function LandingView() {
  const { navigate } = useBloodLink();
  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-[#172033] text-white p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-5">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-bold text-red-200 border border-white/15">
            <Droplet className="w-3.5 h-3.5 text-[#D92332] fill-[#D92332]" />
            Every Drop Counts. Every Life Matters.
          </span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            From WhatsApp slip to verified blood donation.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
            BloodLink coordinates AI screenshot scanning with human review,
            medically validated donor matching, multi-unit slot reservations,
            Zomato-style live donor tracking, and verified Digital Hero
            certificates.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={() => navigate('home')}
              className="px-5 py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold inline-flex items-center gap-2"
            >
              Launch Home Dashboard <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigate('ai-scanner')}
              className="px-5 py-3 rounded-xl bg-white text-[#172033] text-sm font-bold inline-flex items-center gap-2"
            >
              <Camera className="w-4 h-4 text-[#D92332]" />
              Try AI Scanner
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-2 gap-3">
          {[
            { icon: Sparkles, label: 'AI Request Scanner', sub: 'Editable JSON review' },
            { icon: ShieldCheck, label: 'Atomic Unit Slots', sub: 'Zero double-booking' },
            { icon: Navigation, label: 'Live Donor Tracking', sub: 'Consent-gated GPS' },
            { icon: Award, label: 'Hero Certificates', sub: 'Verified PDF download' },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.label} className="p-4 rounded-2xl bg-white/10 border border-white/10">
                <Icon className="w-5 h-5 text-[#D92332] mb-2" />
                <p className="text-xs font-bold">{f.label}</p>
                <p className="text-[11px] text-slate-300 mt-0.5">{f.sub}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function LoginView() {
  const {
    navigate,
    isFirebaseConfigured,
    signInWithFirebase,
    signInGoogleWithFirebase,
    resetPasswordWithFirebase,
  } = useBloodLink();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSentMsg, setResetSentMsg] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [authError, setAuthError] = useState('');
  const [authMethod, setAuthMethod] = useState(null);

  const isNativeCapacitor =
    typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
  const hasNativeGooglePlugin =
    isNativeCapacitor &&
    Boolean(window.Capacitor?.Plugins?.GoogleSignIn || window.Capacitor?.Plugins?.GoogleAuth);
  const isBrowserHttpsOrLocal =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');

  const isGoogleHostAllowed = isNativeCapacitor ? hasNativeGooglePlugin : isBrowserHttpsOrLocal;

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    const now = Date.now();
    if (lockedUntil > now) {
      const secs = Math.ceil((lockedUntil - now) / 1000);
      setAuthError(`Too many attempts. Try again in ${secs}s.`);
      return;
    }

    if (!email.trim() || password.length < 8) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      if (nextAttempts >= 5) {
        setLockedUntil(now + 60_000);
        setAuthError('Too many failed attempts. Sign-in locked for 60 seconds.');
        return;
      }
      setAuthError('Invalid email or password.');
      return;
    }

    setAuthMethod('email');
    try {
      await signInWithFirebase(email, password);
      setFailedAttempts(0);
    } catch (err) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      if (nextAttempts >= 5) {
        setLockedUntil(Date.now() + 60_000);
        setAuthError('Too many failed attempts. Sign-in locked for 60 seconds.');
      } else {
        setAuthError(mapFirebaseAuthError(err));
      }
    } finally {
      setAuthMethod(null);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    if (!isGoogleHostAllowed) {
      setAuthError(
        isNativeCapacitor
          ? 'Google Sign-In is disabled inside this APK WebView. Sign in with Email & Password above, or open bloodlink-pxrh.vercel.app in Chrome.'
          : 'Google Sign-In requires an HTTPS or localhost web domain. Use Email & Password above (or open the live Vercel URL).'
      );
      return;
    }
    setAuthMethod('google');
    try {
      await signInGoogleWithFirebase();
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setAuthMethod(null);
    }
  };

  const handleForgotPassword = async () => {
    const targetEmail = (resetEmail || email).trim();
    if (!targetEmail) {
      setAuthError('Enter your registered email address to receive a password reset link.');
      return;
    }
    setAuthError('');
    setResetSentMsg('');
    try {
      await resetPasswordWithFirebase(targetEmail);
      setResetSentMsg(
        `Reset email requested for ${targetEmail}. Check Inbox and Spam (sender: noreply@bloodlink-307c3.firebaseapp.com). Note: Accounts created only with Google Sign-In do not have a password.`
      );
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    }
  };

  return (
    <div className="max-w-md mx-auto border border-gray-200 rounded-3xl bg-white p-6 sm:p-8 space-y-6 shadow-sm">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172033]">Sign in to BloodLink</h1>
        <p className="text-sm text-slate-500 mt-1.5">
          Sign in securely to your BloodLink account.
        </p>
      </div>

      {!isFirebaseConfigured && import.meta.env?.DEV && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          Dev notice: Firebase config is missing in local environment.
        </div>
      )}
      {!isFirebaseConfigured && !import.meta.env?.DEV && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
          Sign-in service is temporarily unavailable. Please try again shortly.
        </div>
      )}

      {authError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm font-semibold text-[#D92332]"
        >
          {authError}
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label className="text-sm font-semibold text-slate-700 block mb-1.5">
            Email Address
          </label>
          <input
            type="email"
            required
            maxLength={160}
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-4 py-3 text-[15px] focus:outline-none focus:border-[#D92332]"
          />
        </div>
        <div>
          <label className="text-sm font-semibold text-slate-700 block mb-1.5">
            Password (min 8 chars)
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              maxLength={128}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] pl-4 pr-12 py-3 text-[15px] focus:outline-none focus:border-[#D92332]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-[#172033]"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
        </div>
        <div className="flex justify-between items-center text-sm pt-1">
          <button
            type="button"
            onClick={() => {
              setForgotOpen((v) => !v);
              setResetEmail((prev) => prev || email);
              setResetSentMsg('');
            }}
            className="text-[#D92332] font-semibold hover:underline"
          >
            Forgot password?
          </button>
          <button
            type="button"
            onClick={() => navigate('signup')}
            className="font-semibold text-slate-700 hover:text-[#172033]"
          >
            Create account
          </button>
        </div>
        {forgotOpen && (
          <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 space-y-3 text-sm text-slate-600">
            <p className="text-xs sm:text-sm font-medium text-[#172033]">
              Enter your Email/Password account address to send a reset link:
            </p>
            <div className="flex gap-2">
              <input
                type="email"
                placeholder="your@email.com"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="flex-1 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={handleForgotPassword}
                className="px-4 py-2.5 rounded-xl bg-[#D92332] text-white text-xs sm:text-sm font-bold shrink-0"
              >
                Send Link
              </button>
            </div>
            {resetSentMsg && (
              <p className="text-xs font-semibold text-emerald-700 leading-relaxed">
                {resetSentMsg}
              </p>
            )}
          </div>
        )}
        <button
          type="submit"
          disabled={authMethod !== null}
          className="w-full py-3.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] disabled:opacity-50 text-white text-sm sm:text-base font-bold shadow-sm"
        >
          {authMethod === 'email' ? 'Signing In...' : 'Sign In'}
        </button>
      </form>

      <div className="pt-4 border-t border-gray-200 space-y-2.5">
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={authMethod !== null}
          className="w-full py-3 rounded-xl border border-gray-200 bg-[#F6F7F9] hover:bg-gray-200 disabled:opacity-50 text-sm font-bold text-[#172033]"
        >
          {authMethod === 'google' ? 'Connecting Google...' : 'Continue with Google'}
        </button>
        <p className="text-xs text-center text-slate-500 leading-relaxed">
          {isGoogleHostAllowed
            ? 'You can sign in with Email & Password or Google.'
            : 'On mobile LAN/tunnel links, use Email & Password above (Google Sign-In requires an authorized web domain).'}
        </p>
      </div>
    </div>
  );
}

export function SignupView() {
  const { navigate, isFirebaseConfigured, signUpWithFirebase } = useBloodLink();
  const photoInputRef = useRef(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [signupError, setSignupError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const passwordRules = [
    { label: 'At least 8 characters', ok: password.length >= 8 },
    { label: '1 uppercase letter (A-Z)', ok: /[A-Z]/.test(password) },
    { label: '1 lowercase letter (a-z)', ok: /[a-z]/.test(password) },
    { label: '1 number (0-9)', ok: /[0-9]/.test(password) },
    { label: '1 special character (!@#$%^&*...)', ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const isStrongPassword = passwordRules.every((r) => r.ok);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handlePhotoChange = async (file) => {
    if (!file) return;
    setSignupError('');
    setPhotoLoading(true);
    try {
      const compressed = await compressAvatarToDataUrl(file, 180, 0.72);
      setPhotoUrl(compressed);
    } catch (err) {
      setSignupError(err instanceof Error ? err.message : 'Unable to process profile photo.');
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    if (!acceptedTerms) return;
    setSignupError('');
    if (!photoUrl) {
      setSignupError('Profile photo is mandatory. Please upload your photo to continue.');
      return;
    }
    if (!isStrongPassword) {
      setSignupError(
        'Password must be strong: 8+ characters, uppercase, lowercase, number, and a special character.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setSignupError('Passwords do not match. Please enter the same password in both fields.');
      return;
    }
    setSubmitting(true);
    try {
      await signUpWithFirebase({
        email,
        password,
        fullName,
        mobileNumber: mobile,
        photoUrl,
      });
    } catch (err) {
      setSignupError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto border border-gray-200 rounded-3xl bg-white p-5 sm:p-8 space-y-5 shadow-sm">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172033]">Create Account</h1>
        <p className="text-sm text-slate-500 mt-1.5">
          One account works as both Blood Requester and Blood Donor.
        </p>
      </div>

      {!isFirebaseConfigured && import.meta.env?.DEV && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          Dev notice: Firebase config is missing in local environment.
        </div>
      )}
      {!isFirebaseConfigured && !import.meta.env?.DEV && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
          Registration service is temporarily unavailable. Please try again shortly.
        </div>
      )}

      {signupError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm font-semibold text-[#D92332]"
        >
          {signupError}
        </div>
      )}

      <form onSubmit={handleSignup} className="space-y-4">
        {/* Mandatory Profile Photo Picker */}
        <div className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-[#F6F7F9] border border-dashed border-gray-300">
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className={`relative w-20 h-20 rounded-full overflow-hidden border-2 flex items-center justify-center bg-white shadow-sm ${
              photoUrl ? 'border-emerald-500' : 'border-[#D92332]'
            }`}
            aria-label="Upload profile photo"
          >
            {photoUrl ? (
              <img src={photoUrl} alt="Profile preview" className="w-full h-full object-cover" />
            ) : (
              <User className="w-9 h-9 text-slate-400" />
            )}
            <span className="absolute bottom-0 inset-x-0 bg-[#172033]/80 text-white text-[9px] font-bold py-0.5 flex items-center justify-center gap-0.5">
              <Camera className="w-2.5 h-2.5" />
              {photoUrl ? 'Change' : 'Add'}
            </span>
          </button>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handlePhotoChange(e.target.files?.[0])}
          />
          <p className="text-xs font-bold text-[#172033]">
            Profile Photo <span className="text-[#D92332]">* (Mandatory)</span>
          </p>
          <p className="text-[11px] text-slate-500 text-center">
            {photoLoading ? 'Compressing photo...' : photoUrl ? 'Photo uploaded ✓' : 'Tap above to choose a clear photo'}
          </p>
        </div>

        <input
          type="text"
          required
          maxLength={120}
          placeholder="Full Name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-4 py-3 text-[15px]"
        />
        <input
          type="text"
          required
          maxLength={24}
          placeholder="Mobile Number"
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-4 py-3 text-[15px]"
        />
        <input
          type="email"
          required
          maxLength={160}
          placeholder="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-4 py-3 text-[15px]"
        />

        {/* Password Field 1 */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 block">
            Create Strong Password *
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              maxLength={128}
              placeholder="e.g., Blood@2026"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] pl-4 pr-12 py-3 text-[15px] focus:outline-none focus:border-[#D92332]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-[#172033]"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {password.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1 px-1">
              {passwordRules.map((rule) => (
                <p
                  key={rule.label}
                  className={`text-[11px] font-semibold flex items-center gap-1 ${
                    rule.ok ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                >
                  <span>{rule.ok ? '✓' : '○'}</span>
                  {rule.label}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Password Field 2 (Confirm) */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 block">
            Confirm Password *
          </label>
          <div className="relative">
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              required
              minLength={8}
              maxLength={128}
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={`w-full rounded-xl border bg-[#F6F7F9] pl-4 pr-12 py-3 text-[15px] focus:outline-none ${
                confirmPassword.length === 0
                  ? 'border-gray-200 focus:border-[#D92332]'
                  : passwordsMatch
                    ? 'border-emerald-500'
                    : 'border-[#D92332]'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((v) => !v)}
              aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-[#172033]"
            >
              {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {confirmPassword.length > 0 && !passwordsMatch && (
            <p className="text-[11px] font-semibold text-[#D92332]">
              Passwords do not match.
            </p>
          )}
          {passwordsMatch && (
            <p className="text-[11px] font-semibold text-emerald-700">
              ✓ Passwords match
            </p>
          )}
        </div>

        <label className="flex items-start gap-2.5 text-sm text-slate-600 cursor-pointer pt-1">
          <input
            type="checkbox"
            required
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-1 w-4 h-4 accent-[#D92332]"
          />
          <span>
            I agree to the BloodLink Terms of Service, clinical screening disclaimer, and DPDP
            Privacy Policy.
          </span>
        </label>
        <button
          type="submit"
          disabled={!acceptedTerms || submitting || photoLoading}
          className="w-full py-3.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] disabled:opacity-50 text-white text-sm sm:text-base font-bold shadow-sm"
        >
          {submitting ? 'Creating Account...' : 'Create Account'}
        </button>
        <p className="text-center text-sm text-slate-500">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => navigate('login')}
            className="text-[#D92332] font-bold hover:underline"
          >
            Sign In
          </button>
        </p>
      </form>
    </div>
  );
}

function generateLocalOtp() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function OtpView() {
  const { currentUser, navigate, showToast } = useBloodLink();
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [expectedOtp, setExpectedOtp] = useState(() => generateLocalOtp());
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [attemptsLeft, setAttemptsLeft] = useState(5);
  const [otpError, setOtpError] = useState('');

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const handleVerify = () => {
    setOtpError('');
    if (attemptsLeft <= 0) {
      setOtpError('Maximum OTP attempts exceeded. Request a new code.');
      return;
    }
    if (secondsLeft <= 0) {
      setOtpError('OTP expired. Tap Resend Code to generate a fresh code.');
      return;
    }
    const entered = otp.join('');
    if (entered.length !== 6 || entered !== expectedOtp) {
      const next = attemptsLeft - 1;
      setAttemptsLeft(next);
      setOtpError(`Invalid verification code. ${next} attempt(s) remaining.`);
      return;
    }
    showToast('OTP Verified', 'Proceeding to profile setup.', 'success');
    navigate('profile-setup');
  };

  const handleResend = () => {
    setExpectedOtp(generateLocalOtp());
    setOtp(['', '', '', '', '', '']);
    setSecondsLeft(120);
    setAttemptsLeft(5);
    setOtpError('');
    showToast('New OTP Issued', 'Previous OTP invalidated; timer reset to 120s.', 'info');
  };

  return (
    <div className="max-w-md mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-5">
      <div className="w-12 h-12 rounded-2xl bg-[#FDF2F3] text-[#D92332] flex items-center justify-center mx-auto">
        <Phone className="w-6 h-6" />
      </div>
      <div>
        <h1 className="text-xl font-extrabold text-[#172033]">Verify Mobile OTP</h1>
        <p className="text-xs text-slate-500 mt-1">
          Enter the 6-digit code for <strong>{currentUser.mobileNumber}</strong> ·{' '}
          <span className={secondsLeft <= 20 ? 'text-[#D92332] font-bold' : ''}>
            Expires in {secondsLeft}s
          </span>
        </p>
      </div>

      {otpError && (
        <p role="alert" className="text-xs font-semibold text-[#D92332]">
          {otpError}
        </p>
      )}

      <div className="grid grid-cols-6 gap-2 max-w-xs mx-auto">
        {otp.map((d, i) => (
          <input
            key={i}
            type="text"
            inputMode="numeric"
            maxLength={1}
            aria-label={`OTP digit ${i + 1}`}
            value={d}
            onChange={(e) => {
              const digit = e.target.value.replace(/\D/g, '').slice(-1);
              const next = [...otp];
              next[i] = digit;
              setOtp(next);
            }}
            className="h-12 text-center text-lg font-extrabold rounded-xl border border-gray-200 bg-[#F6F7F9]"
          />
        ))}
      </div>
      <div className="space-y-2">
        <button
          type="button"
          onClick={handleVerify}
          disabled={secondsLeft <= 0 || attemptsLeft <= 0}
          className="w-full py-3 rounded-xl bg-[#D92332] disabled:opacity-50 text-white text-sm font-bold"
        >
          Verify &amp; Continue
        </button>
        <button
          type="button"
          onClick={handleResend}
          disabled={secondsLeft > 90}
          className="text-xs font-bold text-slate-600 disabled:opacity-40 hover:underline"
        >
          {secondsLeft > 90 ? `Resend available in ${secondsLeft - 90}s` : 'Resend OTP Code'}
        </button>
      </div>
    </div>
  );
}

export function ProfileSetupView() {
  const {
    currentUser,
    donors,
    updateCurrentUser,
    toggleMyDonorAvailability,
    detectUserLocation,
    enablePhoneAlerts,
    notificationPermission,
    navigate,
    showToast,
  } = useBloodLink();
  const myDonor = donors.find((d) => d.userId === currentUser.id);
  const isAvailable = myDonor ? myDonor.available : true;
  const setupPhotoRef = useRef(null);
  const [setupError, setSetupError] = useState('');

  const handleSetupPhoto = async (file) => {
    if (!file) return;
    setSetupError('');
    try {
      const compressed = await compressAvatarToDataUrl(file, 180, 0.72);
      await updateCurrentUser({ photoUrl: compressed });
      showToast('Photo Updated', 'Your profile picture has been saved.', 'success');
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : 'Unable to upload photo.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto border border-gray-200 rounded-3xl bg-white p-5 sm:p-7 space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-[#172033]">Complete Your Profile</h1>
        <p className="text-xs text-slate-500 mt-1">
          Upload your profile photo and set your blood group, phone number, and city.
        </p>
      </div>

      {setupError && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-[#D92332]">
          {setupError}
        </div>
      )}

      <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200">
        <button
          type="button"
          onClick={() => setupPhotoRef.current?.click()}
          className={`relative w-16 h-16 rounded-full overflow-hidden border-2 flex items-center justify-center bg-white shrink-0 ${
            currentUser.photoUrl ? 'border-emerald-500' : 'border-[#D92332]'
          }`}
        >
          {currentUser.photoUrl ? (
            <img src={currentUser.photoUrl} alt={currentUser.fullName} className="w-full h-full object-cover" />
          ) : (
            <User className="w-7 h-7 text-slate-400" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-[#172033]">
            Profile Photo <span className="text-[#D92332]">*</span>
          </p>
          <p className="text-xs text-slate-500">Mandatory for donor &amp; requester verification.</p>
        </div>
        <button
          type="button"
          onClick={() => setupPhotoRef.current?.click()}
          className="px-3.5 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold shrink-0"
        >
          {currentUser.photoUrl ? 'Change' : 'Upload'}
        </button>
        <input
          ref={setupPhotoRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleSetupPhoto(e.target.files?.[0])}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <input
          type="text"
          maxLength={120}
          value={currentUser.fullName}
          onChange={(e) => updateCurrentUser({ fullName: e.target.value })}
          placeholder="Full Name"
          className="rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
        />
        <select
          value={currentUser.bloodGroup}
          onChange={(e) => updateCurrentUser({ bloodGroup: e.target.value })}
          className="rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm font-bold"
        >
          {BLOOD_GROUPS.map((bg) => (
            <option key={bg} value={bg}>
              {bg}
            </option>
          ))}
        </select>
        <input
          type="text"
          maxLength={24}
          value={currentUser.mobileNumber}
          onChange={(e) => updateCurrentUser({ mobileNumber: e.target.value })}
          placeholder="Mobile Number"
          className="rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
        />
        <input
          type="text"
          maxLength={80}
          value={currentUser.city === 'Set Location' ? '' : currentUser.city}
          onChange={(e) => updateCurrentUser({ city: e.target.value || 'Set Location' })}
          placeholder="City (e.g., Hyderabad)"
          className="rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200">
        <button
          type="button"
          onClick={detectUserLocation}
          className="px-3.5 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <MapPin className="w-3.5 h-3.5 text-[#D92332]" />
          {currentUser.locationPermissionGranted ? 'GPS Permitted' : 'Grant Location Permission'}
        </button>
        {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
          <button
            type="button"
            onClick={enablePhoneAlerts}
            className="px-3.5 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold text-[#D92332]"
          >
            Enable Emergency Alerts
          </button>
        )}
        <button
          type="button"
          onClick={toggleMyDonorAvailability}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
            isAvailable ? 'bg-emerald-600 text-white' : 'bg-white border border-gray-200'
          }`}
        >
          Donor Availability: {isAvailable ? 'Available' : 'Paused'}
        </button>
      </div>

      <button
        type="button"
        onClick={async () => {
          if (!currentUser.photoUrl) {
            setSetupError('Please upload your mandatory profile photo before continuing.');
            return;
          }
          await updateCurrentUser({ profileCompleted: true });
          showToast('Profile Saved', 'Welcome to BloodLink.', 'success');
          navigate('home');
        }}
        className="w-full py-3 rounded-xl bg-[#D92332] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
      >
        <CheckCircle2 className="w-4 h-4" />
        Save &amp; Continue
      </button>
    </div>
  );
}
