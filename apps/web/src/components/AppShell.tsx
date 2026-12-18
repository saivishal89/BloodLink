'use client';

import React from 'react';
import {
  Award,
  Bell,
  Camera,
  Droplet,
  Home,
  LayoutGrid,
  MapPin,
  Navigation,
  PlusCircle,
  Radio,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useBloodLink } from '@/context/BloodLinkContext';
import { ScreenId, UserRole } from '@/types/bloodlink';
import { ToastAlert } from '@/components/ui/Primitives';
import {
  LandingPage,
  LoginScreen,
  OtpVerificationScreen,
  ProfileSetupScreen,
  SignupScreen,
  SplashScreen,
} from '@/components/screens/PublicAndAuthScreens';
import { HomeDashboardScreen } from '@/components/screens/HomeDashboardScreen';
import {
  AiExtractionLoadingScreen,
  AiResultsReviewScreen,
  AiScannerUploadScreen,
} from '@/components/screens/AiScannerScreens';
import {
  ManualBloodRequestScreen,
  RequestPreviewScreen,
  RequestPublishedConfirmationScreen,
} from '@/components/screens/ManualRequestScreens';
import {
  ActiveBloodRequestsScreen,
  BloodRequestDetailsScreen,
  DonorAcceptanceScreen,
  DonorDashboardScreen,
} from '@/components/screens/RequestsAndDonorScreens';
import {
  DonationStatusTimelineScreen,
  DonorLiveTrackingScreen,
  RequesterLiveTrackingScreen,
} from '@/components/screens/TrackingScreens';
import { DonationVerificationScreen } from '@/components/screens/DonationVerificationScreen';
import { HeroProfileScreen } from '@/components/screens/HeroProfileScreen';
import { CertificatePreviewScreen } from '@/components/screens/CertificatePreviewScreen';
import { CertificateDownloadScreen } from '@/components/screens/CertificateDownloadScreen';
import {
  AdminDashboardScreen,
  NotificationCenterScreen,
  SettingsScreen,
  UserProfileScreen,
} from '@/components/screens/AccountAndAdminScreens';

export default function AppShell() {
  const {
    screen,
    navigate,
    currentUser,
    switchRole,
    notifications,
    toast,
    dismissToast,
  } = useBloodLink();

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const isAuthView = ['splash', 'landing', 'login', 'signup', 'otp'].includes(screen);

  const renderScreen = () => {
    switch (screen) {
      case 'splash':
        return <SplashScreen />;
      case 'landing':
        return <LandingPage />;
      case 'login':
        return <LoginScreen />;
      case 'signup':
        return <SignupScreen />;
      case 'otp':
        return <OtpVerificationScreen />;
      case 'profile-setup':
        return <ProfileSetupScreen />;
      case 'home':
        return <HomeDashboardScreen />;
      case 'ai-scanner':
        return <AiScannerUploadScreen />;
      case 'ai-loading':
        return <AiExtractionLoadingScreen />;
      case 'ai-review':
        return <AiResultsReviewScreen />;
      case 'manual-request':
        return <ManualBloodRequestScreen />;
      case 'request-preview':
        return <RequestPreviewScreen />;
      case 'request-published':
        return <RequestPublishedConfirmationScreen />;
      case 'active-requests':
        return <ActiveBloodRequestsScreen />;
      case 'request-details':
        return <BloodRequestDetailsScreen />;
      case 'donor-acceptance':
        return <DonorAcceptanceScreen />;
      case 'donor-dashboard':
        return <DonorDashboardScreen />;
      case 'donor-tracking':
        return <DonorLiveTrackingScreen />;
      case 'requester-tracking':
        return <RequesterLiveTrackingScreen />;
      case 'status-timeline':
        return <DonationStatusTimelineScreen />;
      case 'donation-verification':
        return <DonationVerificationScreen />;
      case 'hero-profile':
        return <HeroProfileScreen />;
      case 'certificate-preview':
        return <CertificatePreviewScreen />;
      case 'certificate-download':
        return <CertificateDownloadScreen />;
      case 'notifications':
        return <NotificationCenterScreen />;
      case 'user-profile':
        return <UserProfileScreen />;
      case 'settings':
        return <SettingsScreen />;
      case 'admin-dashboard':
        return currentUser.activeRole === 'admin' ? (
          <AdminDashboardScreen />
        ) : (
          <div className="max-w-md mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-4">
            <ShieldCheck className="w-10 h-10 text-[#D92332] mx-auto" />
            <h1 className="text-xl font-extrabold text-[#172033]">
              Administrator Access Only
            </h1>
            <p className="text-xs text-slate-600">
              Only verified BloodLink Administrators can open the Admin
              Dashboard.
            </p>
            <button
              onClick={() => navigate('home')}
              className="px-4 py-2 rounded-xl bg-[#172033] text-white text-xs font-bold"
            >
              Back to Home
            </button>
          </div>
        );
      default:
        return <HomeDashboardScreen />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#172033] flex flex-col">
      <ToastAlert toast={toast} onClose={dismissToast} />

      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => navigate(isAuthView ? 'login' : 'home')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-[#D92332] text-white flex items-center justify-center">
              <Droplet className="w-4 h-4 fill-white" />
            </div>
            <div>
              <span className="font-extrabold text-base tracking-tight text-[#172033] block leading-none">
                Blood<span className="text-[#D92332]">Link</span>
              </span>
              <span className="text-[11px] text-slate-500 hidden sm:block">
                Every Drop Counts. Every Life Matters.
              </span>
            </div>
          </button>

          {!isAuthView ? (
            <>
              {/* Desktop Quick Role Switcher (Donor & Requester for regular users) */}
              <div className="hidden lg:flex items-center gap-1 bg-[#F6F7F9] p-1 rounded-xl border border-gray-200">
                {(
                  [
                    { id: 'donor', label: 'Blood Donor' },
                    { id: 'requester', label: 'Blood Requester' },
                  ] as { id: UserRole; label: string }[]
                ).map((r) => (
                  <button
                    key={r.id}
                    onClick={() => switchRole(r.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      currentUser.activeRole === r.id
                        ? 'bg-[#172033] text-white'
                        : 'text-slate-600 hover:text-[#172033]'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F6F7F9] border border-gray-200 text-xs font-semibold text-slate-700">
                  <MapPin className="w-3.5 h-3.5 text-[#D92332]" />
                  {currentUser.city}
                </span>

                <button
                  onClick={() => navigate('notifications')}
                  className="relative p-2 rounded-xl bg-[#F6F7F9] hover:bg-gray-200 border border-gray-200"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4 text-[#172033]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#D92332] text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => navigate('user-profile')}
                  className="w-9 h-9 rounded-xl bg-[#172033] text-white text-xs font-extrabold flex items-center justify-center"
                  title="Open Profile"
                >
                  {currentUser.avatarInitials}
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              {screen !== 'login' && (
                <button
                  onClick={() => navigate('login')}
                  className="px-3.5 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-bold text-[#172033]"
                >
                  Sign In
                </button>
              )}
              {screen !== 'signup' && (
                <button
                  onClick={() => navigate('signup')}
                  className="px-3.5 py-1.5 rounded-xl bg-[#D92332] text-white text-xs font-bold"
                >
                  Create Account
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 max-w-7xl w-full mx-auto flex gap-6 px-4 sm:px-6 py-6 pb-24 md:pb-10">
        {!isAuthView && (
          <aside className="hidden md:flex flex-col w-56 shrink-0 space-y-1.5">
            {[
              { id: 'home', label: 'Home Dashboard', icon: Home },
              { id: 'ai-scanner', label: 'AI Request Scanner', icon: Camera },
              { id: 'manual-request', label: 'Request Blood', icon: PlusCircle },
              { id: 'active-requests', label: 'Active Requests', icon: Radio },
              { id: 'donor-dashboard', label: 'Donor Dashboard', icon: Droplet },
              { id: 'donor-tracking', label: 'Donor Tracking', icon: Navigation },
              { id: 'requester-tracking', label: 'Requester Tracking', icon: MapPin },
              { id: 'donation-verification', label: 'Verify Donation', icon: ShieldCheck },
              { id: 'hero-profile', label: 'Hero & Certificates', icon: Award },
              { id: 'notifications', label: 'Notifications', icon: Bell },
              ...(currentUser.activeRole === 'admin'
                ? [{ id: 'admin-dashboard', label: 'Admin Dashboard', icon: LayoutGrid }]
                : []),
              { id: 'settings', label: 'Settings & Privacy', icon: User },
            ].map((item) => {
              const Icon = item.icon;
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id as ScreenId)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors text-left ${
                    active
                      ? 'bg-[#D92332] text-white shadow-sm'
                      : 'bg-white text-slate-700 hover:bg-gray-100 border border-gray-200'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </aside>
        )}

        <main className="flex-1 min-w-0">{renderScreen()}</main>
      </div>

      {/* Mobile Bottom Navigation (Home, Requests, Create, Donations, Profile) */}
      {!isAuthView && (
        <nav className="fixed bottom-0 inset-x-0 md:hidden z-30 bg-white border-t border-gray-200 px-2 py-1.5">
          <div className="grid grid-cols-5 gap-1">
            {[
              { id: 'home', label: 'Home', icon: Home },
              { id: 'active-requests', label: 'Requests', icon: Radio },
              { id: 'ai-scanner', label: 'Create', icon: PlusCircle },
              { id: 'donor-dashboard', label: 'Donations', icon: Award },
              { id: 'user-profile', label: 'Profile', icon: User },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = screen === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => navigate(tab.id as ScreenId)}
                  className={`flex flex-col items-center justify-center py-1.5 rounded-xl ${
                    active ? 'text-[#D92332] bg-[#FDF2F3] font-bold' : 'text-slate-500'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[10px] mt-0.5">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
