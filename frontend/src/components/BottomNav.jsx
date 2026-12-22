export default function BottomNav({ activeTab, onTabChange }) {
  const tabs = [
    { id: 'home', label: 'Home' },
    { id: 'report', label: 'Report' },
    { id: 'my-reports', label: 'My reports' },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 bg-[#F6F8F6] border-t border-[#D8E0DC] z-20">
      <div className="max-w-md mx-auto flex justify-around py-3.5 text-sm font-semibold">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                isActive ? 'text-[#0F6A52]' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
