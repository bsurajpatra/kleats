import React from 'react';

// --- Icons for Sidebar ---
const DashboardIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>;
const OrdersIconSidebar = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 9h.01" /></svg>;
const MenuIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" /></svg>;
const ClockIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const ProfileIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>;
const LogoutIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>;

const Sidebar = ({ onLogout, navigateTo, currentPage }) => {
  const linkClasses = "flex items-center w-full px-3 py-2.5 text-gray-500 hover:bg-red-50 hover:text-red-700 rounded-xl text-left transition-colors font-medium text-sm gap-3";
  const activeLinkClasses = "flex items-center w-full px-3 py-2.5 text-red-700 bg-red-50 rounded-xl font-semibold text-left border border-red-100 shadow-sm text-sm gap-3";

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: <DashboardIcon /> },
    { id: 'orders', label: 'All Orders', icon: <OrdersIconSidebar /> },
    { id: 'menu', label: 'Menu Items', icon: <MenuIcon /> },
    { id: 'timings', label: 'Operating Hours', icon: <ClockIcon /> },
    { id: 'profile', label: 'Canteen Profile', icon: <ProfileIcon /> },
  ];

  return (
    <aside className="w-64 bg-white shadow-lg flex flex-col h-full border-r border-gray-100">
      {/* Brand Header */}
      <div className="flex items-center h-16 px-5 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <img
            src="/KL-eats.png"
            alt="KL Eats"
            className="h-9 w-auto object-contain flex-shrink-0"
          />
          <div>
            <h1 className="text-sm font-bold text-gray-900 leading-tight">KL Eats Portal</h1>
            <p className="text-[11px] text-gray-400 font-medium">Canteen Management</p>
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(item => (
          <button
            key={item.id}
            onClick={() => navigateTo(item.id)}
            className={currentPage === item.id ? activeLinkClasses : linkClasses}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Footer: Logout */}
      <div className="px-4 py-4 border-t border-gray-100">
        <button
          onClick={onLogout}
          className="flex items-center w-full px-3 py-2.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-xl text-xs font-semibold transition-colors gap-2.5 border border-transparent hover:border-red-100"
        >
          <LogoutIcon />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
