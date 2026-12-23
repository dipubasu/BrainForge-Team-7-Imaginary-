import {
  LayoutDashboard,
  ClipboardList,
  BarChart3,
  LogOut,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'complaints', label: 'Complaints', icon: ClipboardList },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

export default function AuthoritySidebar({
  activeSection,
  onSectionChange,
  user,
  onLogout,
}) {
  const displayName = user?.name || user?.username || 'City Admin';

  return (
    <>
      <aside className="hidden md:flex md:flex-col md:w-[132px] md:sticky md:top-0 md:h-screen shrink-0 bg-[#A38D74] text-[#FAF5EE] py-7 select-none">
        <div className="flex flex-col items-center mb-8 px-2">
          <div className="w-12 h-12 rounded-full bg-[#EFE9DD] border-2 border-[#FAF5EE]/70 flex items-center justify-center text-[#3F3128] font-display font-bold text-lg shadow-sm">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <span className="mt-2.5 text-xs font-bold tracking-wide truncate max-w-[112px]">
            {displayName}
          </span>
          <span className="mt-1 text-[9px] uppercase tracking-[0.18em] text-[#F5EFE6]/70">
            Authority
          </span>
        </div>

        <nav className="flex flex-col gap-2" aria-label="Authority navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSectionChange(id)}
                className={`relative flex flex-col items-center justify-center py-3.5 transition cursor-pointer ${
                  isActive
                    ? 'ml-3 bg-[#ECEAE2] text-[#3F3128] rounded-l-[24px]'
                    : 'mx-2 text-[#F5EFE6]/90 hover:text-white rounded-2xl hover:bg-white/10'
                }`}
              >
                {isActive && (
                  <span className="absolute -top-1 left-0 h-1 w-1 rounded-full bg-[#C94A38]" />
                )}
                <Icon className="w-[18px] h-[18px]" strokeWidth={2.1} />
                <span className="text-[11px] font-bold mt-1.5 leading-none">{label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onLogout}
          className="mt-auto mx-2 pt-3 pb-2.5 flex flex-col items-center justify-center rounded-2xl text-[#F5EFE6]/90 hover:text-white hover:bg-white/10 transition cursor-pointer"
        >
          <LogOut className="w-[17px] h-[17px]" strokeWidth={2.1} />
          <span className="text-[10px] font-bold mt-1.5 leading-none">Logout</span>
        </button>
      </aside>

      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-[#A38D74] text-[#FAF5EE] z-30 border-t border-[#8E7962] px-2 py-2">
        <div className="flex justify-around items-center">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSectionChange(id)}
                className={`relative flex flex-col items-center px-4 py-1.5 rounded-xl transition cursor-pointer ${
                  isActive ? 'bg-[#ECEAE2] text-[#3F3128]' : 'text-[#FAF5EE]/90'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={2.1} />
                <span className="text-[10px] font-bold mt-1 leading-none">{label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onLogout}
            className="flex flex-col items-center px-4 py-1.5 rounded-xl text-[#FAF5EE]/90"
          >
            <LogOut className="w-4 h-4" strokeWidth={2.1} />
            <span className="text-[10px] font-bold mt-1 leading-none">Logout</span>
          </button>
        </div>
      </nav>
    </>
  );
}
