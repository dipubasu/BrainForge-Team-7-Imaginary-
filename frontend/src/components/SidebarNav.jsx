import {
  Home,
  PlusCircle,
  FileText,
  MapPin,
  Bell,
  Settings,
  LogOut,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Dashboard', icon: Home },
  { id: 'report', label: 'Report', icon: PlusCircle },
  { id: 'my-reports', label: 'My Reports', icon: FileText },
  { id: 'map', label: 'City Map', icon: MapPin },
  { id: 'notifications', label: 'Alerts', icon: Bell, dot: true },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function SidebarNav({
  activeTab,
  onTabChange,
  unreadCount = 2,
  user,
  onLogout,
  avatarUrl = '',
  displayName: profileDisplayName = '',
  onOpenProfile = null,
  isProfileActive = false,
}) {
  const displayName = profileDisplayName || user?.name || 'Raisha';
  const shortName = displayName.split(' ')[0];
  const initial = shortName.charAt(0).toUpperCase();

  return (
    <>
      {/* Desktop Left Taupe Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-[116px] md:sticky md:top-0 md:h-screen shrink-0 bg-[#A38D74] text-[#FAF5EE] py-7 select-none">
        {/* User Avatar */}
        <div className="flex flex-col items-center mb-8 px-2">
          <div className="cursor-pointer transition-transform hover:scale-105 overflow-hidden w-12 h-12 rounded-full bg-[#EFE9DD] border-2 border-[#FAF5EE]/70 flex items-center justify-center text-[#3F3128] font-display font-bold text-lg shadow-sm" data-ns-morph-source="avatar" onClick={() => onOpenProfile?.()} role="button" tabIndex={0} aria-label="Open profile" onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpenProfile?.(); } }}>
            {avatarUrl ? (<img src={avatarUrl} alt={displayName || user?.name || 'Profile'} className="w-full h-full object-cover rounded-full" />) : (initial)}
          </div>
          <span className="cursor-pointer hover:opacity-85 mt-2.5 text-xs font-bold tracking-wide text-[#FAF5EE] truncate max-w-[96px]" data-ns-morph-source="name" onClick={() => onOpenProfile?.()}>
            {shortName}
          </span>
        </div>

        {/* Vertical Nav Items */}
        <nav className="flex flex-col gap-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon, dot }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`relative flex flex-col items-center justify-center py-3.5 transition cursor-pointer ${
                  isActive
                    ? 'ml-3 bg-[#ECEAE2] text-[#3F3128] rounded-l-[24px]'
                    : 'mx-2 text-[#F5EFE6]/90 hover:text-white rounded-2xl hover:bg-white/10'
                }`}
              >
                {isActive && (
                  <>
                    <svg
                      viewBox="0 0 16 16"
                      className="w-4 h-4 absolute -top-4 right-0 pointer-events-none"
                      fill="#ECEAE2"
                      aria-hidden="true"
                    >
                      <path d="M16 0v16H0a16 16 0 0 0 16-16z" />
                    </svg>
                    <svg
                      viewBox="0 0 16 16"
                      className="w-4 h-4 absolute -bottom-4 right-0 pointer-events-none"
                      fill="#ECEAE2"
                      aria-hidden="true"
                    >
                      <path d="M16 16V0H0a16 16 0 0 1 16 16z" />
                    </svg>
                  </>
                )}

                <span className="relative">
                  <Icon className="w-[18px] h-[18px]" strokeWidth={2.1} />
                  {dot && unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-[#C94A38] ring-2 ring-[#A38D74]" />
                  )}
                </span>
                <span className="text-[11px] font-bold mt-1.5 leading-none">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Logout at Bottom */}
        <button
          type="button"
          onClick={onLogout}
          className="mt-auto mx-2 pt-3 pb-2.5 flex flex-col items-center justify-center rounded-2xl text-[#F5EFE6]/90 hover:text-white hover:bg-white/10 transition cursor-pointer"
        >
          <LogOut className="w-[17px] h-[17px]" strokeWidth={2.1} />
          <span className="text-[10px] font-bold mt-1.5 leading-none">
            Logout
          </span>
        </button>
      </aside>

      {/* Mobile Bottom Taupe Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-[#A38D74] text-[#FAF5EE] z-30 border-t border-[#8E7962] px-2 py-2">
        <div className="flex justify-around items-center">
          {NAV_ITEMS.slice(0, 5).map(({ id, label, icon: Icon, dot }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`relative flex flex-col items-center px-3 py-1.5 rounded-xl transition cursor-pointer ${
                  isActive
                    ? 'bg-[#ECEAE2] text-[#3F3128]'
                    : 'text-[#FAF5EE]/90'
                }`}
              >
                <span className="relative">
                  <Icon className="w-4 h-4" strokeWidth={2.1} />
                  {dot && unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#C94A38]" />
                  )}
                </span>
                <span className="text-[10px] font-bold mt-1 leading-none">
                  {label === 'Dashboard' ? 'Home' : label === 'My Reports' ? 'Mine' : label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
