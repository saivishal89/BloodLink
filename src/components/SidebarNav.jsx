import React from 'react';
import {
  Droplet,
  Radio,
  PlusCircle,
  Navigation,
  UserCheck,
  ShieldCheck,
  HeartHandshake,
  AlertTriangle,
  Building2,
  RotateCcw,
} from 'lucide-react';

export const ROLES = [
  { id: 'donor', label: 'Donor App', icon: HeartHandshake },
  { id: 'requester', label: 'Requester', icon: AlertTriangle },
  { id: 'hospital', label: 'Hospital / NSS', icon: Building2 },
  { id: 'admin', label: 'Admin Console', icon: ShieldCheck },
];

export const NAV_ITEMS = [
  { id: 'feed', label: 'Emergencies', icon: Radio },
  { id: 'create', label: 'Request Blood', icon: PlusCircle },
  { id: 'tracking', label: 'Live Track', icon: Navigation },
  { id: 'profile', label: 'Donor Profile', icon: UserCheck },
  { id: 'admin', label: 'Admin / Hosp', icon: ShieldCheck },
];

export default function SidebarNav({
  activeRole,
  onSelectRole,
  activeTab,
  onSelectTab,
  myProfile,
  onToggleAvailability,
  counts,
  dataMode,
  onResetDemo,
}) {
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 min-h-screen sticky top-0 h-screen justify-between p-4">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center gap-3 px-2 pt-1">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-rose-600 shadow-sm shadow-rose-600/25">
            <Droplet className="w-5 h-5 text-white fill-white" />
            <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-lg tracking-tight text-slate-900">
                Blood<span className="text-rose-600">Link</span>
              </span>
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                v2
              </span>
            </div>
            <p className="text-[11px] text-slate-500">Clinical Dispatch Network</p>
          </div>
        </div>

        {/* Navigation */}
        <div>
          <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            Workspace Views
          </p>
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const badgeCount = counts[item.id];
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-rose-50 text-rose-700 border border-rose-200/80 shadow-sm'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 ${
                        isActive ? 'text-rose-600' : 'text-slate-400'
                      }`}
                    />
                    {item.label}
                  </span>
                  {typeof badgeCount === 'number' && badgeCount > 0 && (
                    <span
                      className={`tabular-nums text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Persona Role Switcher */}
        <div>
          <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            Active Persona Role
          </p>
          <div className="space-y-1 bg-slate-50 p-1.5 rounded-2xl border border-slate-200">
            {ROLES.map((role) => {
              const Icon = role.icon;
              const isActive = activeRole === role.id;
              return (
                <button
                  key={role.id}
                  onClick={() => onSelectRole(role.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isActive ? 'text-rose-600' : 'text-slate-400'
                    }`}
                  />
                  {role.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Donor Status & Sync Mode */}
      <div className="space-y-3 pt-4 border-t border-slate-200">
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-rose-600 text-white font-extrabold text-xs flex items-center justify-center">
                {myProfile.bloodGroup}
              </span>
              <div>
                <div className="text-xs font-bold text-slate-900 truncate max-w-[110px]">
                  {myProfile.fullName}
                </div>
                <div className="text-[10px] text-slate-500">
                  Radius {myProfile.preferredRadiusKm} km
                </div>
              </div>
            </div>
            <button
              onClick={onToggleAvailability}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                myProfile.available
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {myProfile.available ? 'Active' : 'Paused'}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between px-1 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                dataMode === 'firebase' ? 'bg-emerald-500' : 'bg-sky-500'
              }`}
            />
            {dataMode === 'firebase' ? 'Firebase Live Sync' : 'Local Demo Mode'}
          </span>
          {onResetDemo && (
            <button
              onClick={onResetDemo}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 font-semibold"
              title="Reset local demo seed data"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
