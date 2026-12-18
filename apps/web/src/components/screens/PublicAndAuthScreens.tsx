'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Camera,
  CheckCircle2,
  Droplet,
  Lock,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useBloodLink } from '@/context/BloodLinkContext';
import { BLOOD_GROUPS } from '@/lib/compatibility';
import { BloodGroup, UserRole } from '@/types/bloodlink';
import { Card, DemoModeBanner } from '@/components/ui/Primitives';

export function SplashScreen() {
  const { navigate } = useBloodLink();
  return (
    <div className="min-h-[82vh] flex flex-col items-center justify-center bg-[#172033] text-white rounded-3xl p-8 text-center">
      <div className="w-20 h-20 rounded-3xl bg-[#D92332] flex items-center justify-center shadow-lg mb-6">
        <Droplet className="w-10 h-10 text-white fill-white" />
      </div>
      <h1 className="text-3xl font-extrabold tracking-tight">BloodLink</h1>
      <p className="text-sm text-slate-300 mt-2 max-w-sm">
        Every Drop Counts. Every Life Matters.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          onClick={() => navigate('landing')}
          className="px-6 py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold transition-colors"
        >
          Continue to BloodLink
        </button>
        <button
          onClick={() => navigate('home')}
          className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold border border-white/20"
        >
          Enter Demo Dashboard
        </button>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { navigate, loginDemo } = useBloodLink();
  return (
    <div className="space-y-8">
      <DemoModeBanner
        title="Phase 1 UI/UX Prototype (Demo Mode)"
        description="Interactive workflows run on realistic local mock data until Supabase, Groq API, and Google Maps credentials are configured."
      />

      <section className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-10 shadow-sm">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FDF2F3] text-[#D92332] text-xs font-bold border border-red-200">
            <Droplet className="w-3.5 h-3.5 fill-[#D92332]" />
            Every Drop Counts. Every Life Matters.
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#172033] tracking-tight leading-tight">
            From emergency WhatsApp screenshot to verified life-saving donation.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            BloodLink coordinates blood requests, AI screenshot extraction with
            human review, medically validated donor matching, atomic multi-unit
            allocation, Zomato-style live donor tracking, hospital verification,
            and Digital Hero certificates.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => loginDemo('donor')}
              className="px-5 py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
            >
              Open Home Dashboard
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigate('ai-scanner')}
              className="px-5 py-3 rounded-xl bg-[#172033] hover:bg-[#25324D] text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <Camera className="w-4 h-4" />
              Try AI Request Scanner
            </button>
            <button
              onClick={() => navigate('login')}
              className="px-5 py-3 rounded-xl bg-[#F6F7F9] hover:bg-gray-200 text-[#172033] text-sm font-semibold border border-gray-200"
            >
              Login / Sign Up
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          {
            icon: Sparkles,
            title: 'AI Request Scanner',
            desc: 'Extracts patient, blood group, and hospital details from screenshots into an editable review form.',
          },
          {
            icon: ShieldCheck,
            title: 'Atomic Unit Slots',
            desc: 'Reserves exact units across multiple donors and re-broadcasts automatically if someone cancels.',
          },
          {
            icon: Navigation,
            title: 'Live Donor Tracking',
            desc: 'Consent-based Zomato-style donor and requester live progress with ETA and directions.',
          },
          {
            icon: Award,
            title: 'Verified Hero Certificates',
            desc: 'Digital PDF certificates issued strictly after requester or hospital confirmation.',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} className="p-5 space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#FDF2F3] text-[#D92332] flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-sm font-bold text-[#172033]">{item.title}</h2>
              <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
            </Card>
          );
        })}
      </section>
    </div>
  );
}

export function LoginScreen() {
  const { navigate, showToast } = useBloodLink();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);

  return (
    <div className="max-w-md mx-auto">
      <Card className="p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D92332] text-white flex items-center justify-center">
            <Droplet className="w-5 h-5 fill-white" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#172033]">
              Sign in to BloodLink
            </h1>
            <p className="text-xs text-slate-500">
              Sign in securely with your mobile number or email
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate('otp');
          }}
          className="space-y-4"
        >
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Mobile Number or Email
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D92332]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D92332]"
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => setForgotOpen((v) => !v)}
              className="text-[#D92332] font-semibold hover:underline"
            >
              Forgot password?
            </button>
            <button
              type="button"
              onClick={() => navigate('signup')}
              className="text-slate-600 font-semibold hover:text-[#172033]"
            >
              Create new account
            </button>
          </div>

          {forgotOpen && (
            <div className="p-3 rounded-xl bg-[#F6F7F9] border border-gray-200 text-xs text-slate-600 space-y-2">
              <p>
                If an account matches <strong>{identifier || 'this contact'}</strong>, a single-use
                password reset link will be sent.
              </p>
              <button
                type="button"
                onClick={() =>
                  showToast('Reset Request Logged', 'If registered, a reset link was dispatched.', 'info')
                }
                className="text-[#D92332] font-bold hover:underline"
              >
                Send Reset Link
              </button>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold"
          >
            Continue with OTP Verification
          </button>
        </form>
      </Card>
    </div>
  );
}

export function SignupScreen() {
  const { navigate, updateCurrentUser } = useBloodLink();
  const [fullName, setFullName] = useState('Arjun Reddy');
  const [mobile, setMobile] = useState('+91 98490 45120');
  const [email, setEmail] = useState('arjun.reddy@bloodlink.demo');
  const [role, setRole] = useState<UserRole>('donor');

  return (
    <div className="max-w-md mx-auto">
      <Card className="p-6 sm:p-8 space-y-5">
        <div>
          <h1 className="text-xl font-extrabold text-[#172033]">
            Create BloodLink Account
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            One account can act as both Blood Requester and Blood Donor.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateCurrentUser({
              fullName,
              mobileNumber: mobile,
              email,
              activeRole: role,
              canActAsBoth: true,
            });
            navigate('otp');
          }}
          className="space-y-4"
        >
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Mobile Number
            </label>
            <input
              type="text"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">
              Primary Experience
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'donor', label: 'Blood Donor' },
                  { id: 'requester', label: 'Blood Requester' },
                ] as { id: UserRole; label: string }[]
              ).map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => setRole(opt.id)}
                  className={`py-2.5 rounded-xl text-xs font-bold border ${
                    role === opt.id
                      ? 'bg-[#172033] text-white border-[#172033]'
                      : 'bg-[#F6F7F9] text-slate-700 border-gray-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold"
          >
            Send Mobile OTP
          </button>
        </form>

        <p className="text-xs text-center text-slate-500">
          Already registered?{' '}
          <button
            type="button"
            onClick={() => navigate('login')}
            className="text-[#D92332] font-bold hover:underline"
          >
            Login here
          </button>
        </p>
      </Card>
    </div>
  );
}

export function OtpVerificationScreen() {
  const { currentUser, navigate, showToast } = useBloodLink();
  const [otp, setOtp] = useState(['4', '8', '2', '9', '1', '0']);

  return (
    <div className="max-w-md mx-auto">
      <Card className="p-6 sm:p-8 space-y-5 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[#FDF2F3] text-[#D92332] flex items-center justify-center mx-auto">
          <Phone className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-[#172033]">
            Verify Mobile OTP
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Enter the verification code sent to{' '}
            <strong className="text-[#172033]">{currentUser.mobileNumber}</strong>
          </p>
        </div>

        <div className="grid grid-cols-6 gap-2 max-w-xs mx-auto">
          {otp.map((digit, idx) => (
            <input
              key={idx}
              type="text"
              maxLength={1}
              value={digit}
              onChange={(e) => {
                const next = [...otp];
                next[idx] = e.target.value;
                setOtp(next);
              }}
              className="h-12 text-center text-lg font-extrabold rounded-xl border border-gray-200 bg-[#F6F7F9] focus:outline-none focus:border-[#D92332]"
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            showToast('OTP Verified', 'Proceeding to profile setup.', 'success');
            navigate('profile-setup');
          }}
          className="w-full py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold"
        >
          Verify &amp; Continue
        </button>
      </Card>
    </div>
  );
}

export function ProfileSetupScreen() {
  const {
    currentUser,
    donors,
    updateCurrentUser,
    toggleMyDonorAvailability,
    detectUserLocation,
    navigate,
    showToast,
  } = useBloodLink();

  const myDonor = donors.find((d) => d.userId === currentUser.id);

  return (
    <div className="max-w-2xl mx-auto">
      <Card className="p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-gray-200">
          <div className="w-12 h-12 rounded-2xl bg-[#172033] text-white flex items-center justify-center font-extrabold">
            {currentUser.avatarInitials}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#172033]">
              Complete Your Profile
            </h1>
            <p className="text-xs text-slate-500">
              Set your blood group, service area, and consent preferences.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={currentUser.fullName}
              onChange={(e) => updateCurrentUser({ fullName: e.target.value })}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Blood Group
            </label>
            <select
              value={currentUser.bloodGroup}
              onChange={(e) =>
                updateCurrentUser({ bloodGroup: e.target.value as BloodGroup })
              }
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm font-bold"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              City
            </label>
            <input
              type="text"
              value={currentUser.city}
              onChange={(e) => updateCurrentUser({ city: e.target.value })}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Preferred Service Area
            </label>
            <input
              type="text"
              value={currentUser.preferredServiceArea}
              onChange={(e) =>
                updateCurrentUser({ preferredServiceArea: e.target.value })
              }
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Emergency Contact (Optional)
            </label>
            <input
              type="text"
              value={currentUser.emergencyContact || ''}
              onChange={(e) =>
                updateCurrentUser({ emergencyContact: e.target.value })
              }
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={detectUserLocation}
              className="w-full py-2.5 px-3.5 rounded-xl border border-gray-200 bg-[#F6F7F9] hover:bg-gray-200 text-xs font-bold text-[#172033] inline-flex items-center justify-center gap-2"
            >
              <MapPin className="w-4 h-4 text-[#D92332]" />
              {currentUser.locationPermissionGranted
                ? 'Browser GPS Permitted'
                : 'Grant Location Permission'}
            </button>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#172033]">
              Available as Voluntary Donor
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Medical eligibility is always confirmed by qualified healthcare
              professionals prior to donation.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleMyDonorAvailability}
            className={`px-4 py-2 rounded-xl text-xs font-bold border ${
              myDonor?.available
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-white text-slate-600 border-gray-200'
            }`}
          >
            {myDonor?.available ? 'Available' : 'Paused'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            showToast('Profile Saved', 'Welcome to BloodLink.', 'success');
            navigate('home');
          }}
          className="w-full py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" />
          Save &amp; Go to Home Dashboard
        </button>
      </Card>
    </div>
  );
}
