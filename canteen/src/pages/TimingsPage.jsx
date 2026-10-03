import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { fetchCanteenProfile, updateCanteenHours } from '../api/profile';
import { isOpenNow, formatTime12, formatOperatingHours, toInputTime24 } from '../utils/timeUtils';

const PRESETS = [
  { label: '08:00 AM - 10:00 PM', from: '08:00', to: '22:00', desc: 'Standard Campus Day' },
  { label: '07:30 AM - 10:30 PM', from: '07:30', to: '22:30', desc: 'Main Canteen & Early Breakfast' },
  { label: '08:30 AM - 09:30 PM', from: '08:30', to: '21:30', desc: 'Cafeteria & Snacks' },
  { label: '10:00 AM - 10:00 PM', from: '10:00', to: '22:00', desc: 'Fast Food & Beverages' },
  { label: '09:00 AM - 09:30 PM', from: '09:00', to: '21:30', desc: 'Lunch & Dinner Restaurant' },
];

const ClockIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const CheckIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
  </svg>
);

const TimingsPage = ({ onLogout, navigateTo, currentPage }) => {
  const [profile, setProfile] = useState(null);
  const [fromTime, setFromTime] = useState('08:00');
  const [toTime, setToTime] = useState('22:00');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchCanteenProfile();
      setProfile(data);
      if (data.fromTime) setFromTime(toInputTime24(data.fromTime));
      if (data.ToTime) setToTime(toInputTime24(data.ToTime));
    } catch (err) {
      console.error('Failed to load profile:', err);
      setError('Unable to load canteen timings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApplyPreset = (preset) => {
    setFromTime(preset.from);
    setToTime(preset.to);
    setError('');
    setSuccessMsg('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccessMsg('');

    try {
      const updated = await updateCanteenHours({
        fromTime: fromTime.trim(),
        ToTime: toTime.trim(),
      });
      setProfile(updated);
      setSuccessMsg('Operating hours updated successfully and synced with the student app!');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to update operating hours.');
    } finally {
      setSaving(false);
    }
  };

  const currentOpen = isOpenNow(fromTime, toTime);
  const openBadge = currentOpen === true ? 'Open Now' : currentOpen === false ? 'Closed' : 'Timing N/A';

  return (
    <Layout
      metrics={{ todaySales: 0, todayOrders: 0, monthlySales: 0 }}
      onLogout={onLogout}
      navigateTo={navigateTo}
      currentPage={currentPage}
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-gray-100">
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-red-50 text-red-600">
                <ClockIcon />
              </span>
              <span>Operating Hours & Schedule</span>
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              Configure daily opening and closing hours. Updates reflect automatically on student app menus & landing page.
            </p>
          </div>

          {/* Quick status pill in header */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                currentOpen === true
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-gray-100 text-gray-600 border border-gray-200'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  currentOpen === true ? 'bg-red-600 animate-pulse' : 'bg-gray-400'
                }`}
              />
              {openBadge}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="h-56 flex items-center justify-center bg-white rounded-2xl border border-gray-100 shadow-sm">
            <div className="text-center space-y-2">
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-red-600 border-t-transparent mx-auto" />
              <p className="text-xs text-gray-500">Loading operating schedule...</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            {/* Status & Overview Bar - Red & White Theme */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center text-red-600 flex-shrink-0">
                  <ClockIcon />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-900">
                      {formatOperatingHours(fromTime, toTime)}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        currentOpen === true
                          ? 'bg-red-50 text-red-600 border border-red-200'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {openBadge}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {profile?.CanteenName || 'KL Eats Canteen'} {profile?.Location ? `• ${profile.Location}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 self-end md:self-auto bg-gray-50 px-4 py-2 rounded-xl border border-gray-100 text-right">
                <span className="text-[11px] text-gray-400 font-semibold uppercase tracking-wider">Current Time</span>
                <span className="text-base font-black text-gray-900">
                  {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>

            {/* Reorganized Main Grid: Increased Width, Decreased Height */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column (7 cols): Input Pickers & Actions */}
              <div className="lg:col-span-7 bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                  <h2 className="text-sm font-bold text-gray-900">Custom Timing Window</h2>
                  <span className="text-xs text-gray-400 font-medium">24-hour format</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* From Time */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide">
                      Opening Time (From)
                    </label>
                    <input
                      type="time"
                      value={fromTime}
                      onChange={(e) => setFromTime(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 font-bold focus:bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none text-base shadow-sm transition"
                    />
                    <p className="text-[11px] text-gray-500 font-medium">
                      Student View: <span className="text-red-600 font-bold">{formatTime12(fromTime)}</span>
                    </p>
                  </div>

                  {/* To Time */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide">
                      Closing Time (To)
                    </label>
                    <input
                      type="time"
                      value={toTime}
                      onChange={(e) => setToTime(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 font-bold focus:bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none text-base shadow-sm transition"
                    />
                    <p className="text-[11px] text-gray-500 font-medium">
                      Student View: <span className="text-red-600 font-bold">{formatTime12(toTime)}</span>
                    </p>
                  </div>
                </div>

                {/* Alerts */}
                {error && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                    {error}
                  </div>
                )}

                {successMsg && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-bold flex items-center space-x-2">
                    <span className="text-red-600">
                      <CheckIcon />
                    </span>
                    <span>{successMsg}</span>
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={loadData}
                    disabled={saving}
                    className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-xl transition"
                  >
                    Reset
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-md shadow-red-600/20 active:scale-[0.98] transition flex items-center space-x-2 disabled:opacity-60"
                  >
                    {saving ? (
                      <>
                        <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                        </svg>
                        <span>Saving Changes...</span>
                      </>
                    ) : (
                      <span>Save Operating Hours</span>
                    )}
                  </button>
                </div>
              </div>

              {/* Right Column (5 cols): Quick Timing Presets */}
              <div className="lg:col-span-5 bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                  <h2 className="text-sm font-bold text-gray-900">Quick Presets</h2>
                  <span className="text-xs text-gray-400">Click to apply</span>
                </div>

                <div className="space-y-2.5">
                  {PRESETS.map((p) => {
                    const isActive = fromTime === p.from && toTime === p.to;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => handleApplyPreset(p)}
                        className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between ${
                          isActive
                            ? 'border-red-600 bg-red-50 text-red-950 ring-1 ring-red-500/30 shadow-sm'
                            : 'border-gray-100 hover:border-red-200 hover:bg-red-50/30 text-gray-700'
                        }`}
                      >
                        <div>
                          <span className={`block font-bold text-xs ${isActive ? 'text-red-700' : 'text-gray-900'}`}>
                            {p.label}
                          </span>
                          <span className="text-[11px] text-gray-400 font-medium">{p.desc}</span>
                        </div>
                        {isActive && (
                          <span className="text-red-600 p-1 bg-white rounded-full shadow-xs">
                            <CheckIcon />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    </Layout>
  );
};

export default TimingsPage;
