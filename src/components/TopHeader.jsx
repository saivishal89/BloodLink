import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Building2,
  ChevronDown,
  Droplet,
  LocateFixed,
  Menu,
  Monitor,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';

export const SIMPLE_TABS = [
  { id: 'feed', label: 'Donate' },
  { id: 'create', label: 'Need Blood' },
  { id: 'tracking', label: 'Live Track' },
];

export default function TopHeader({
  activeRole,
  onSelectRole,
  activeTab,
  onSelectTab,
  viewportMode,
  onToggleViewport,
  onTriggerFcmDemo,
  myProfile,
  locatingUser,
  onDetectLocation,
  trackingCount,
  pendingCount,
  onResetDemo,
  isMobileFrame,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const isStaffMode = activeRole === 'hospital' || activeRole === 'admin';

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 py-3">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onSelectTab('feed')}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="w-9 h-9 rounded-xl bg-rose-600 flex items-center justify-center shadow-sm">
            <Droplet className="w-4 h-4 text-white fill-white" />
          </div>
          <div>
            <span className="font-extrabold text-base tracking-tight text-slate-900 block leading-none">
              Blood<span className="text-rose-600">Link</span>
            </span>
            <span className="text-[11px] text-slate-500 hidden sm:block mt-0.5">
              Every Drop Connects
            </span>
          </div>
        </button>

        {/* 3 Core Tabs (Desktop) */}
        {!isMobileFrame && (
          <nav className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-2xl border border-slate-200">
            {SIMPLE_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onSelectTab(tab.id)}
                  className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                    active
                      ? 'bg-white text-rose-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                  {tab.id === 'tracking' && trackingCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px]">
                      {trackingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Right Controls: Location + Clean More Menu */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDetectLocation}
            disabled={locatingUser}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-700 border border-slate-200 text-xs font-semibold transition-all max-w-[165px]"
            title="Update your GPS location"
          >
            {locatingUser ? (
              <RefreshCw className="w-3.5 h-3.5 text-rose-600 animate-spin shrink-0" />
            ) : (
              <LocateFixed
                className={`w-3.5 h-3.5 shrink-0 ${
                  myProfile?.locationSource === 'gps'
                    ? 'text-emerald-600'
                    : 'text-rose-600'
                }`}
              />
            )}
            <span className="truncate">
              {locatingUser
                ? 'Locating...'
                : myProfile?.locationLabel || 'Location'}
            </span>
          </button>

          {/* More / Mode Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                activeTab === 'profile' || activeTab === 'admin' || isStaffMode
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
              aria-label="Open menu"
            >
              <Menu className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Menu</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
              {pendingCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-500" />
              )}
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 z-50 space-y-1">
                <button
                  onClick={() => {
                    onSelectRole('donor');
                    onSelectTab('profile');
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <UserCheck className="w-4 h-4 text-rose-600" />
                  My Profile &amp; Settings
                </button>

                <button
                  onClick={() => {
                    onSelectRole(isStaffMode ? 'donor' : 'hospital');
                    onSelectTab(isStaffMode ? 'feed' : 'admin');
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2.5">
                    {isStaffMode ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Building2 className="w-4 h-4 text-slate-500" />
                    )}
                    {isStaffMode ? 'Back to Normal App' : 'Hospital / Admin View'}
                  </span>
                  {!isStaffMode && pendingCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                      {pendingCount}
                    </span>
                  )}
                </button>

                <div className="border-t border-slate-100 my-1" />

                <button
                  onClick={() => {
                    onTriggerFcmDemo();
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Bell className="w-4 h-4 text-amber-600" />
                  Test Emergency Alert
                </button>

                <button
                  onClick={() => {
                    onToggleViewport();
                    setMenuOpen(false);
                  }}
                  className="hidden lg:flex w-full items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {viewportMode === 'mobile' ? (
                    <>
                      <Monitor className="w-4 h-4 text-emerald-600" />
                      Switch to Full View
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-4 h-4 text-rose-600" />
                      Preview Mobile View
                    </>
                  )}
                </button>

                {onResetDemo && (
                  <button
                    onClick={() => {
                      onResetDemo();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-50 hover:text-rose-600"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reset Demo Data
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
