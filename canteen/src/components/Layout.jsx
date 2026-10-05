import React, { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import { fetchCanteenProfile } from '../api/profile';

const HamburgerIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);

const Layout = ({ children, metrics, onLogout, navigateTo, currentPage }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [profile, setProfile] = useState(null);

  const loadProfile = async () => {
    try {
      const data = await fetchCanteenProfile();
      setProfile(data);
    } catch (err) {
      console.debug('Failed to load canteen profile in Layout:', err);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleNavigate = (page) => {
    navigateTo(page);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  return (
    <div className="flex h-screen bg-gray-50 font-sans">
      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 transform ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } md:relative md:translate-x-0 transition-transform duration-300 ease-in-out z-30`}
      >
        <Sidebar
          metrics={metrics}
          onLogout={onLogout}
          navigateTo={handleNavigate}
          currentPage={currentPage}
        />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white border-b border-gray-100 h-14 px-4 sm:px-6 flex items-center justify-between flex-shrink-0 z-10">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="md:hidden p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
              aria-label="Toggle navigation menu"
            >
              <HamburgerIcon />
            </button>
            <div>
              <h1 className="text-base font-bold text-gray-900 leading-tight">
                {profile?.CanteenName || 'Canteen Portal'}
              </h1>
              {profile?.Location && (
                <p className="text-xs text-gray-400 font-medium leading-tight">{profile.Location}</p>
              )}
            </div>
          </div>

          {/* Right side: Canteen Profile Badge & live status */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-100">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-bold text-emerald-700 hidden sm:inline">Portal Active</span>
            </div>

            <button
              onClick={() => handleNavigate('profile')}
              title="Canteen Settings & Profile"
              className="flex items-center gap-2 p-1 pl-2.5 pr-2 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200 transition-colors"
            >
              <span className="text-xs font-bold text-gray-700 hidden md:inline">
                {profile?.CanteenName || 'Profile'}
              </span>
              <div className="w-7 h-7 rounded-lg overflow-hidden bg-red-100 border border-red-200 flex-shrink-0">
                <img
                  src={profile?.poster || '/KL-eats.png'}
                  alt="Profile"
                  className="w-full h-full object-cover"
                  onError={(e) => { e.target.src = '/KL-eats.png'; }}
                />
              </div>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-6 lg:p-8">
          {typeof children === 'function' ? children({ profile, refreshProfile: loadProfile }) : children}
        </main>
      </div>

      {/* Mobile Overlay */}
      {isSidebarOpen && (
        <div
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-black/40 z-20 md:hidden"
        />
      )}
    </div>
  );
};

export default Layout;
