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

          {/* Right side: small live status dot */}
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-xs text-gray-400 font-medium hidden sm:block">Live</span>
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
