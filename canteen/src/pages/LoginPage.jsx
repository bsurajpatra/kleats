import React, { useState } from 'react';

const LoginPage = ({ onLogin, error, loading }) => {
  const [CanteenId, setCanteenId] = useState('');
  const [Password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    onLogin({ CanteenId, Password });
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <div className="w-full max-w-sm">
        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <div className="mx-auto flex items-center justify-center mb-3">
            <img
              src="/KL-eats.png"
              alt="KL-Eats"
              className="h-28 w-auto object-contain"
            />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">KL Eats Portal</h1>
          <p className="text-sm text-gray-500 mt-1">Sign in to manage your canteen</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="canteen-id" className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">
                Canteen ID
              </label>
              <input
                id="canteen-id"
                name="CanteenId"
                type="text"
                required
                className="w-full px-4 py-2.5 text-sm text-gray-900 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 placeholder-gray-400 transition"
                placeholder="Enter your canteen ID"
                value={CanteenId}
                onChange={(e) => setCanteenId(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className="w-full px-4 py-2.5 text-sm text-gray-900 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 placeholder-gray-400 transition"
                placeholder="Enter your password"
                value={Password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && (
              <div className="px-4 py-3 text-sm text-red-700 bg-red-50 border border-red-100 rounded-xl">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed mt-2"
            >
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">KL University — Campus Canteen Management</p>
      </div>
    </div>
  );
};

export default LoginPage;
