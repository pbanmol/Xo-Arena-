import React from 'react';
import { TabScreen } from '../types/game';
import { sound } from '../services/sound';
import { Gamepad2, Swords, Trophy, User } from 'lucide-react';

interface BottomNavProps {
  activeTab: TabScreen;
  onTabChange: (tab: TabScreen) => void;
  onlinePlayerCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onTabChange,
  onlinePlayerCount
}) => {
  const tabs: {
    id: TabScreen;
    label: string;
    Icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
    badge?: number;
  }[] = [
    { id: 'home', label: 'Play', Icon: Gamepad2 },
    { id: 'online', label: 'Battle', Icon: Swords, badge: onlinePlayerCount },
    { id: 'ranks', label: 'Ranks', Icon: Trophy },
    { id: 'profile', label: 'Profile', Icon: User }
  ];

  const isTabSelected = (id: TabScreen) => {
    if (id === 'home' && (activeTab === 'home' || activeTab === 'arena')) return true;
    if (id === 'profile' && (activeTab === 'profile' || activeTab === 'history')) return true;
    return activeTab === id;
  };

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 border-t-2 px-3 pt-2"
      style={{
        backgroundColor: 'var(--nav-bg)',
        borderColor: 'var(--nav-border)',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))'
      }}
    >
      <div className="max-w-lg mx-auto grid grid-cols-4 gap-2">
        {tabs.map(({ id, label, Icon, badge }) => {
          const isActive = isTabSelected(id);
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                sound.playClick();
                onTabChange(id);
              }}
              className={`h-13 rounded-2xl flex flex-col items-center justify-center relative cursor-pointer transition-all duration-150 ${
                isActive ? 'btn-3d text-white -translate-y-0.5' : 'hover:opacity-100 opacity-75'
              }`}
              style={
                isActive
                  ? { backgroundColor: 'var(--accent-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              <div className="relative flex items-center justify-center">
                <Icon size={21} strokeWidth={2.5} />
                {badge && badge > 0 ? (
                  <span
                    className={`absolute -top-1.5 -right-3.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold font-mono flex items-center justify-center shadow-sm ${
                      isActive ? 'bg-white text-emerald-600' : 'bg-emerald-500 text-white'
                    }`}
                  >
                    {badge > 99 ? '99+' : badge}
                  </span>
                ) : null}
              </div>
              <span className="font-display font-semibold text-[11px] mt-0.5 leading-none tracking-wide">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
