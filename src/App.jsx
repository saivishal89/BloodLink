import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Bell,
  BellRing,
  ChevronDown,
  Droplet,
  Home,
  LayoutGrid,
  LogOut,
  MapPin,
  PlusCircle,
  Radio,
  RefreshCw,
  Settings,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { BloodLinkProvider, useBloodLink } from './context/BloodLinkContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LegalModal } from './components/LegalModal';
import { PullToRefresh } from './components/PullToRefresh';
import { ToastNotification } from './components/ui/BloodLinkUi';
import { HomeView } from './components/screens/HomeView';
import {
  LandingView,
  LoginView,
  OtpView,
  ProfileSetupView,
  SignupView,
  SplashView,
} from './components/screens/OnboardingAuthViews';
import {
  AiLoadingView,
  AiReviewView,
  AiScannerUploadView,
} from './components/screens/AiScannerViews';
import {
  ActiveRequestsView,
  DonorAcceptanceView,
  DonorDashboardView,
  ManualRequestView,
  RequestDetailsView,
  RequestPreviewView,
  RequestPublishedView,
} from './components/screens/RequestAndDonorViews';
import {
  DonorLiveTrackingView,
  RequesterLiveTrackingView,
  StatusTimelineView,
} from './components/screens/LiveTrackingViews';
import { DonationVerificationView } from './components/screens/VerificationView';
import {
  CertificateDownloadView,
  CertificatePreviewView,
  HeroProfileView,
} from './components/screens/HeroViews';
import {
  AdminDashboardView,
  NotificationCenterView,
  SettingsView,
  UserProfileView,
} from './components/screens/SystemAdminViews';

const TOP_NAV_LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'active-requests', label: 'Requests' },
  { id: 'ai-scanner', label: 'AI Scanner' },
  { id: 'donor-tracking', label: 'Live Tracking' },
  { id: 'hero-profile', label: 'Hero & PDF' },
];

function BloodLinkShell() {
  const {
    screen,
    navigate,
    currentUser,
    switchRole,
    detectUserLocation,
    notifications,
    markNotificationRead,
    toast,
    dismissToast,
    firebaseUser,
    authLoading,
    isFirebaseConfigured,
    isRefreshing,
    refreshAllData,
    signOutUser,
  } = useBloodLink();

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    const closeOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const latestUnreadAlert = notifications.find((n) => !n.isRead);
  const isAuthView =
    ['splash', 'landing', 'login', 'signup', 'otp'].includes(screen) ||
    (isFirebaseConfigured && !firebaseUser);
  const isStandaloneApp =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator?.standalone === true ||
      Boolean(window.Capacitor));

  if (authLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/icon.svg"
            alt="BloodLink logo"
            className="w-16 h-16 rounded-2xl shadow-md animate-pulse bg-white p-1 border border-gray-100"
          />
          <p className="text-sm font-bold text-slate-600">Loading BloodLink...</p>
        </div>
      </div>
    );
  }

  const renderScreen = () => {
    switch (screen) {
      case 'splash':
        return <SplashView />;
      case 'landing':
        return <LandingView />;
      case 'login':
        return <LoginView />;
      case 'signup':
        return <SignupView />;
      case 'otp':
        return <OtpView />;
      case 'profile-setup':
        return <ProfileSetupView />;
      case 'home':
        return <HomeView />;
      case 'ai-scanner':
        return <AiScannerUploadView />;
      case 'ai-loading':
        return <AiLoadingView />;
      case 'ai-review':
        return <AiReviewView />;
      case 'manual-request':
        return <ManualRequestView />;
      case 'request-preview':
        return <RequestPreviewView />;
      case 'request-published':
        return <RequestPublishedView />;
      case 'active-requests':
        return <ActiveRequestsView />;
      case 'request-details':
        return <RequestDetailsView />;
      case 'donor-acceptance':
        return <DonorAcceptanceView />;
      case 'donor-dashboard':
        return <DonorDashboardView />;
      case 'donor-tracking':
        return <DonorLiveTrackingView />;
      case 'requester-tracking':
        return <RequesterLiveTrackingView />;
      case 'status-timeline':
        return <StatusTimelineView />;
      case 'donation-verification':
        return <DonationVerificationView />;
      case 'hero-profile':
        return <HeroProfileView />;
      case 'certificate-preview':
        return <CertificatePreviewView />;
      case 'certificate-download':
        return <CertificateDownloadView />;
      case 'notifications':
        return <NotificationCenterView />;
      case 'user-profile':
        return <UserProfileView />;
      case 'settings':
        return <SettingsView />;
      case 'admin-dashboard':
        return currentUser.activeRole === 'admin' ? (
          <AdminDashboardView />
        ) : (
          <div className="max-w-md mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-4">
            <ShieldCheck className="w-10 h-10 text-[#D92332] mx-auto" />
            <h1 className="text-xl font-extrabold text-[#172033]">
              Administrator Access Only
            </h1>
            <p className="text-xs text-slate-600">
              This portal is restricted to verified BloodLink Administrators.
              Sign in with an Admin account from the Login screen if you are
              an authorized administrator.
            </p>
            <div className="flex justify-center gap-2">
              <button
                onClick={() => navigate('home')}
                className="px-4 py-2 rounded-xl bg-[#172033] text-white text-xs font-bold"
              >
                Back to Home
              </button>
              <button
                onClick={() => navigate('login')}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold"
              >
                Admin Login
              </button>
            </div>
          </div>
        );
      default:
        return <HomeView />;
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#172033] flex flex-col">
      <ToastNotification toast={toast} onClose={dismissToast} />

      {/* Top Editorial Navigation Bar */}
      <header
        className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-gray-200 shadow-[0_1px_12px_rgba(23,32,51,0.04)]"
        style={{
          paddingTop: isStandaloneApp
            ? 'max(2.35rem, env(safe-area-inset-top, 38px))'
            : 'env(safe-area-inset-top, 0px)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[68px] py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-6 sm:gap-8">
            <button
              onClick={() => navigate(isAuthView ? 'login' : 'home')}
              className="flex items-center gap-2.5 text-left"
            >
              <img
                src="/icon.svg"
                alt="BloodLink"
                className="w-10 h-10 rounded-xl object-contain bg-white border border-gray-200 shadow-sm shrink-0"
              />
              <div>
                <span className="font-black text-xl tracking-tight text-[#172033] leading-none block">
                  Blood<span className="text-[#D92332]">Link</span>
                </span>
                <span className="text-[11px] text-slate-500 hidden sm:block mt-0.5">
                  Every Drop Counts. Every Life Matters.
                </span>
              </div>
            </button>

            {!isAuthView && (
              <nav className="hidden md:flex items-center gap-1.5">
                {TOP_NAV_LINKS.map((link) => {
                  const active = screen === link.id;
                  return (
                    <button
                      key={link.id}
                      onClick={() => navigate(link.id)}
                      className={`px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
                        active
                          ? 'text-[#D92332] bg-[#FDF2F3]'
                          : 'text-slate-600 hover:text-[#172033] hover:bg-[#F6F7F9]'
                      }`}
                    >
                      {link.label}
                    </button>
                  );
                })}
              </nav>
            )}
          </div>

          {!isAuthView ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={detectUserLocation}
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F6F7F9] border border-gray-200 text-xs font-semibold text-slate-700 hover:bg-gray-200"
                title="Update browser location"
              >
                <MapPin className="w-3.5 h-3.5 text-[#D92332]" />
                {currentUser.city}
              </button>

              <button
                type="button"
                onClick={() => refreshAllData()}
                disabled={isRefreshing}
                className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-[#F6F7F9] disabled:opacity-60"
                aria-label="Refresh live data"
                title="Refresh requests, donors & notifications"
              >
                <RefreshCw
                  className={`w-4 h-4 text-[#172033] ${isRefreshing ? 'animate-spin text-[#D92332]' : ''}`}
                />
              </button>

              <button
                type="button"
                onClick={() => navigate('notifications')}
                className="relative p-2 rounded-xl border border-gray-200 bg-white hover:bg-[#F6F7F9]"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 text-[#172033]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#D92332] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Avatar & Role Popover */}
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((o) => !o)}
                  className="flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-xl bg-[#172033] text-white text-xs font-bold"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#D92332] flex items-center justify-center text-[11px] font-extrabold overflow-hidden shrink-0">
                    {currentUser.photoUrl ? (
                      <img
                        src={currentUser.photoUrl}
                        alt={currentUser.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      currentUser.avatarInitials
                    )}
                  </span>
                  <span className="hidden sm:inline capitalize">{currentUser.activeRole}</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-white border border-gray-200 rounded-2xl shadow-xl p-2 z-50 space-y-1">
                    <div className="px-3 py-2 border-b border-gray-100">
                      <p className="text-xs font-extrabold text-[#172033]">
                        {currentUser.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Blood Group: {currentUser.bloodGroup}
                      </p>
                    </div>

                    <p className="px-3 pt-1 text-[10px] font-bold uppercase text-slate-400">
                      Switch Mode
                    </p>
                    <div className="grid grid-cols-2 gap-1 px-2 pb-1">
                      {['donor', 'requester'].map((role) => (
                        <button
                          key={role}
                          onClick={() => {
                            switchRole(role);
                            setAccountMenuOpen(false);
                          }}
                          className={`py-1.5 rounded-lg text-[11px] font-bold capitalize ${currentUser.activeRole === role
                            ? 'bg-[#D92332] text-white'
                            : 'bg-[#F6F7F9] text-slate-700'
                            }`}
                        >
                          {role}
                        </button>
                      ))}
                    </div>

                    {currentUser.activeRole === 'donor' && (
                      <button
                        onClick={() => {
                          navigate('donor-dashboard');
                          setAccountMenuOpen(false);
                        }}
                        className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold hover:bg-[#F6F7F9] flex items-center gap-2"
                      >
                        <Droplet className="w-3.5 h-3.5 text-[#D92332]" />
                        Donor Dashboard
                      </button>
                    )}

                    {currentUser.activeRole === 'requester' && (
                      <>
                        <button
                          onClick={() => {
                            navigate('requester-tracking');
                            setAccountMenuOpen(false);
                          }}
                          className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold hover:bg-[#F6F7F9] flex items-center gap-2"
                        >
                          <Radio className="w-3.5 h-3.5 text-[#D92332]" />
                          Requester Tracking
                        </button>
                        <button
                          onClick={() => {
                            navigate('donation-verification');
                            setAccountMenuOpen(false);
                          }}
                          className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold hover:bg-[#F6F7F9] flex items-center gap-2"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          Verify Donation
                        </button>
                      </>
                    )}

                    {currentUser.activeRole === 'admin' && (
                      <>
                        <button
                          onClick={() => {
                            navigate('admin-dashboard');
                            setAccountMenuOpen(false);
                          }}
                          className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold hover:bg-[#F6F7F9] flex items-center gap-2"
                        >
                          <LayoutGrid className="w-3.5 h-3.5 text-[#172033]" />
                          Admin Dashboard
                        </button>
                        <button
                          onClick={() => {
                            navigate('donation-verification');
                            setAccountMenuOpen(false);
                          }}
                          className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold hover:bg-[#F6F7F9] flex items-center gap-2"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          Verify Donation
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => {
                        navigate('hero-profile');
                        setAccountMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold hover:bg-[#F6F7F9] flex items-center gap-2"
                    >
                      <Award className="w-3.5 h-3.5 text-[#D92332]" />
                      Hero &amp; Certificates
                    </button>
                    <button
                      onClick={() => {
                        navigate('user-profile');
                        setAccountMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold hover:bg-[#F6F7F9] flex items-center gap-2"
                    >
                      <User className="w-3.5 h-3.5 text-slate-600" />
                      User Profile
                    </button>
                    <button
                      onClick={() => {
                        navigate('settings');
                        setAccountMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold hover:bg-[#F6F7F9] flex items-center gap-2"
                    >
                      <Settings className="w-3.5 h-3.5 text-slate-600" />
                      Settings &amp; Privacy
                    </button>
                    <button
                      onClick={() => {
                        setAccountMenuOpen(false);
                        signOutUser();
                      }}
                      className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-[#D92332] hover:bg-[#FDF2F3] flex items-center gap-2 border-t border-gray-100 mt-1 pt-2.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              {screen !== 'login' && (
                <button
                  type="button"
                  onClick={() => navigate('login')}
                  className="px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-[#F6F7F9] text-xs sm:text-sm font-bold text-[#172033]"
                >
                  Sign In
                </button>
              )}
              {screen !== 'signup' && (
                <button
                  type="button"
                  onClick={() => navigate('signup')}
                  className="px-4 py-2 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs sm:text-sm font-bold shadow-sm"
                >
                  Create Account
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Clean White Canvas Main Area with Pull-To-Refresh & Smooth Transition */}
      <PullToRefresh
        onRefresh={refreshAllData}
        refreshing={isRefreshing}
        disabled={isAuthView}
      >
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-28 md:pb-12 space-y-5">
          {!isAuthView && latestUnreadAlert && (
            <div
              role="status"
              className="rounded-2xl bg-[#172033] text-white px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-lg animate-screen-in"
            >
              <div className="flex items-start gap-3 flex-1 min-w-[200px]">
                <span className="w-9 h-9 rounded-xl bg-[#D92332] flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4 text-white" />
                </span>
                <div className="text-sm">
                  <p className="font-extrabold leading-snug">{latestUnreadAlert.title}</p>
                  <p className="text-xs sm:text-sm text-slate-300 mt-0.5 leading-snug">
                    {latestUnreadAlert.message}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {latestUnreadAlert.requestId && (
                  <button
                    type="button"
                    onClick={() => {
                      markNotificationRead(latestUnreadAlert.id);
                      navigate('request-details', { requestId: latestUnreadAlert.requestId });
                    }}
                    className="px-4 py-2 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs sm:text-sm font-bold"
                  >
                    View Request
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => markNotificationRead(latestUnreadAlert.id)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200"
                  aria-label="Dismiss notification alert"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div key={screen} className="animate-screen-in">
            {renderScreen()}
          </div>
        </main>
      </PullToRefresh>

      <footer className="hidden md:block border-t border-gray-200 bg-[#F6F7F9]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>BloodLink - Every Drop Counts. Every Life Matters.</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="hover:text-[#172033] font-semibold"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="hover:text-[#172033] font-semibold"
            >
              Privacy Policy (DPDP 2023)
            </button>
          </div>
        </div>
      </footer>

      <LegalModal activeDoc={legalDoc} onClose={() => setLegalDoc(null)} />

      {/* Mobile Bottom Navigation (Home, Requests, Create, Donations, Profile) */}
      {!isAuthView && (
        <nav
          className="fixed bottom-0 inset-x-0 md:hidden z-30 bg-white/95 backdrop-blur-md border-t border-gray-200 px-2 pt-2 shadow-[0_-2px_12px_rgba(23,32,51,0.05)]"
          style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))' }}
        >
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
                  onClick={() => navigate(tab.id)}
                  className={`flex flex-col items-center justify-center py-2 rounded-xl ${
                    active ? 'text-[#D92332] bg-[#FDF2F3] font-bold' : 'text-slate-500 font-medium'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[11px] mt-1">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BloodLinkProvider>
        <BloodLinkShell />
      </BloodLinkProvider>
    </ErrorBoundary>
  );
}
