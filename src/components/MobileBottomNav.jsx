import React from 'react';
import { Navigation, PlusCircle, Radio, UserCheck } from 'lucide-react';

const MOBILE_NAV = [
  { id: 'feed', label: 'Donate', icon: Radio },
  { id: 'create', label: 'Need Blood', icon: PlusCircle },
  { id: 'tracking', label: 'Live Track', icon: Navigation },
  { id: 'profile', label: 'Profile', icon: UserCheck },
];

export default function MobileBottomNav({
  activeTab,
  onSelectTab,
  trackingCount,
  isMobileFrame,
}) {
  return (
    <nav
      className={`${
        isMobileFrame ? 'sticky bottom-0' : 'fixed bottom-0 inset-x-0 md:hidden'
      } z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5`}
    >
      <div className="max-w-md mx-auto grid grid-cols-4 gap-1">
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-all ${
                active
                  ? 'text-rose-600 bg-rose-50 font-bold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.id === 'tracking' && trackingCount > 0 && (
                <span className="absolute top-1 right-5 w-2 h-2 rounded-full bg-emerald-500" />
              )}
              <span className="text-[10px] mt-1 leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
