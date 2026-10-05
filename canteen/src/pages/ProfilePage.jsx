import React, { useState, useEffect, useRef } from 'react';
import Layout from '../components/Layout';
import { fetchCanteenProfile, updateCanteenProfile, resetCanteenPassword, uploadCanteenPhoto } from '../api/profile';

// --- Icons ---
const UserIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
  </svg>
);

const MailIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
  </svg>
);

const PhoneIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
  </svg>
);

const TelegramIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-sky-500" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
  </svg>
);

const KeyIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
  </svg>
);

const CameraIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);

const LocationIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);

const ClockIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const CheckCircleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-emerald-500" viewBox="0 0 20 20" fill="currentColor">
    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
  </svg>
);

const EyeIcon = ({ visible }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    {visible ? (
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
    ) : (
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    )}
  </svg>
);

export default function ProfilePage({ onLogout, navigateTo, currentPage }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('general'); // 'general' | 'telegram' | 'hours' | 'security'

  // General Form States
  const [canteenName, setCanteenName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [prepTime, setPrepTime] = useState('15-20 mins');
  const [packingCharge, setPackingCharge] = useState(10);
  const [isOpen, setIsOpen] = useState(true);
  const [upiId, setUpiId] = useState('');
  const [posterUrl, setPosterUrl] = useState('');

  // Telegram States
  const [telegramId, setTelegramId] = useState('');
  const [telegramOrderNotify, setTelegramOrderNotify] = useState(true);

  // Timing States
  const [fromTime, setFromTime] = useState('08:00');
  const [toTime, setToTime] = useState('22:00');

  // Password Reset States
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);

  // Status & Feedback
  const [saving, setSaving] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef(null);

  const loadProfile = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchCanteenProfile();
      setProfile(data);
      setCanteenName(data.CanteenName || '');
      setEmail(data.email || '');
      setPhone(data.phone || '');
      setLocation(data.Location || '');
      setPrepTime(data.prepTime || '15-20 mins');
      setPackingCharge(data.packingCharge !== undefined ? data.packingCharge : 10);
      setIsOpen(data.isOpen !== false);
      setUpiId(data.upiId || '');
      setPosterUrl(data.poster || '');
      setTelegramId(data.telegramId || '');
      setTelegramOrderNotify(data.telegramOrderNotify !== false);
      setFromTime(data.fromTime || '08:00');
      setToTime(data.ToTime || '22:00');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load canteen profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const showToast = (msg, isErr = false) => {
    if (isErr) {
      setErrorMsg(msg);
      setSuccessMsg('');
    } else {
      setSuccessMsg(msg);
      setErrorMsg('');
    }
    setTimeout(() => {
      setSuccessMsg('');
      setErrorMsg('');
    }, 4500);
  };

  // 1. Save Profile Details (General, Telegram, or Hours)
  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      await updateCanteenProfile({
        CanteenName: canteenName,
        email,
        phone,
        Location: location,
        prepTime,
        isOpen,
        upiId,
        fromTime,
        ToTime,
        telegramId: String(telegramId || '').trim(),
        telegramOrderNotify: Boolean(telegramOrderNotify),
        packingCharge: Math.max(0, Number(packingCharge) || 0)
      });
      showToast('Profile information updated successfully!');
      await loadProfile();
    } catch (err) {
      showToast(err.message || 'Failed to update profile.', true);
    } finally {
      setSaving(false);
    }
  };

  // 1b. Dedicated Telegram Tab Save Handler
  const handleSaveTelegram = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      await updateCanteenProfile({
        telegramId: String(telegramId || '').trim(),
        telegramOrderNotify: Boolean(telegramOrderNotify)
      });
      showToast('Telegram notification settings saved successfully!');
      await loadProfile();
    } catch (err) {
      showToast(err.message || 'Failed to update Telegram settings.', true);
    } finally {
      setSaving(false);
    }
  };

  // 2. Handle Password Reset
  const handlePasswordReset = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      return showToast('Please enter your current password.', true);
    }
    if (!newPassword || newPassword.length < 6) {
      return showToast('New password must be at least 6 characters long.', true);
    }
    if (newPassword !== confirmPassword) {
      return showToast('New password and confirmation do not match.', true);
    }

    setSaving(true);
    try {
      await resetCanteenPassword({ currentPassword, newPassword });
      showToast('Password changed successfully! Keep it safe.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      showToast(err.message || 'Failed to reset password.', true);
    } finally {
      setSaving(false);
    }
  };

  // 3. Handle Photo Upload
  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      return showToast('Please select a valid image file (JPG, PNG, WebP).', true);
    }

    const formData = new FormData();
    formData.append('photo', file);

    setPhotoUploading(true);
    try {
      const res = await uploadCanteenPhoto(formData);
      setPosterUrl(res.poster);
      showToast('Canteen photo uploaded successfully!');
      loadProfile();
    } catch (err) {
      showToast(err.message || 'Failed to upload photo.', true);
    } finally {
      setPhotoUploading(false);
    }
  };

  return (
    <Layout
      onLogout={onLogout}
      navigateTo={navigateTo}
      currentPage={currentPage}
    >
      <div className="max-w-6xl mx-auto space-y-6 pb-12">
        {/* Alerts */}
        {successMsg && (
          <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl shadow-sm text-sm animate-fade-in">
            <CheckCircleIcon />
            <span className="font-semibold">{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl shadow-sm text-sm animate-fade-in">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-red-500" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <span className="font-semibold">{errorMsg}</span>
          </div>
        )}

        {/* --- Canteen Profile Hero Card --- */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {/* Cover Photo / Banner */}
          <div className="relative h-44 sm:h-52 bg-gradient-to-r from-red-600 via-rose-600 to-amber-500">
            {posterUrl && (
              <img
                src={posterUrl}
                alt={canteenName || 'Canteen'}
                className="w-full h-full object-cover opacity-60 mix-blend-overlay"
                onError={(e) => { e.target.style.display = 'none'; }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

            {/* Quick Live Badge in Cover */}
            <div className="absolute top-4 right-4 flex items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-md backdrop-blur-md ${
                isOpen ? 'bg-emerald-500/90 text-white' : 'bg-red-500/90 text-white'
              }`}>
                <span className={`w-2 h-2 rounded-full ${isOpen ? 'bg-white animate-pulse' : 'bg-white'}`} />
                {isOpen ? 'Store Active (Open)' : 'Paused / Closed'}
              </span>
            </div>
          </div>

          {/* Profile Header Bar */}
          <div className="px-6 pb-6 pt-0 relative flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-16 sm:-mt-14">
            <div className="flex items-end gap-4">
              {/* Photo Avatar with upload trigger */}
              <div className="relative group flex-shrink-0">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border-4 border-white shadow-xl overflow-hidden bg-gray-100">
                  <img
                    src={posterUrl || '/KL-eats.png'}
                    alt={canteenName || 'Canteen'}
                    className="w-full h-full object-cover"
                    onError={(e) => { e.target.src = '/KL-eats.png'; }}
                  />
                  {photoUploading && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white text-xs font-semibold">
                      Uploading...
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Change Canteen Photo"
                  className="absolute bottom-1 right-1 p-2 bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-md transition-transform hover:scale-105"
                >
                  <CameraIcon />
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                />
              </div>

              {/* Title & Metadata */}
              <div className="pt-2 sm:pt-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-gray-900 leading-tight">
                    {canteenName || 'Canteen Profile'}
                  </h1>
                  <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 font-mono rounded-md font-semibold">
                    ID #{profile?.CanteenId || '1'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-gray-500 font-medium flex items-center gap-1.5 mt-0.5">
                  <LocationIcon />
                  <span>{location || 'KL Campus'}</span>
                  <span className="text-gray-300">•</span>
                  <span>@{profile?.username || 'canteen'}</span>
                </p>
              </div>
            </div>

            {/* Quick Store Open/Close Toggle */}
            <div className="flex items-center gap-3 bg-gray-50 border border-gray-200/80 px-4 py-2.5 rounded-xl self-start sm:self-end">
              <div>
                <p className="text-xs font-bold text-gray-800">Accepting Orders</p>
                <p className="text-[11px] text-gray-400">Toggle live ordering</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextState = !isOpen;
                  setIsOpen(nextState);
                  updateCanteenProfile({ isOpen: nextState })
                    .then(() => showToast(`Canteen is now ${nextState ? 'OPEN' : 'CLOSED'} for orders`))
                    .catch((err) => showToast(err.message, true));
                }}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  isOpen ? 'bg-emerald-500' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    isOpen ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="border-t border-gray-100 px-6 flex items-center gap-2 sm:gap-6 overflow-x-auto">
            {[
              { id: 'general', label: 'General & Contact', icon: <UserIcon /> },
              { id: 'telegram', label: 'Telegram Bot Alerts', icon: <TelegramIcon /> },
              { id: 'security', label: 'Password Reset', icon: <KeyIcon /> },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 py-3.5 px-3 border-b-2 font-semibold text-xs sm:text-sm whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'border-red-600 text-red-600'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* --- TAB 1: General & Contact Details --- */}
        {activeTab === 'general' && (
          <form onSubmit={handleSaveProfile} className="space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8">
              <div className="border-b border-gray-100 pb-4 mb-6">
                <h2 className="text-base font-bold text-gray-900">Canteen Information & Contact</h2>
                <p className="text-xs text-gray-500">Contact details shown to students and administrative staff</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* Canteen Name */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Canteen Display Name <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={canteenName}
                      onChange={(e) => setCanteenName(e.target.value)}
                      placeholder="e.g. KL Adda"
                      className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition"
                    />
                  </div>
                </div>

                {/* Username / ID (Read-only) */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Canteen Portal Username
                  </label>
                  <input
                    type="text"
                    disabled
                    value={profile?.username || ''}
                    className="w-full px-3.5 py-2.5 bg-gray-100 border border-gray-200 rounded-xl text-sm font-mono text-gray-500 cursor-not-allowed"
                  />
                  <span className="text-[11px] text-gray-400 mt-1 block">Used for logging into this portal</span>
                </div>

                {/* Contact Email */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Contact Email Address <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                      <MailIcon />
                    </div>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="canteen@kleats.in"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition"
                    />
                  </div>
                </div>

                {/* Phone Number */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Contact Phone Number <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                      <PhoneIcon />
                    </div>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 9876543210"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition"
                    />
                  </div>
                </div>

                {/* Campus Location */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Campus Location Details
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                      <LocationIcon />
                    </div>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. C-Block Ground Floor"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition"
                    />
                  </div>
                </div>

                {/* UPI ID for settlements */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Canteen UPI ID (Payments & Settlements)
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g. canteen@upi or mobile@okhdfcbank"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono text-gray-900 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition"
                  />
                  <span className="text-[11px] text-gray-400 mt-1 block">For automated accounting & refund verifications</span>
                </div>

                {/* Average Preparation Time */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Average Food Prep Time
                  </label>
                  <select
                    value={prepTime}
                    onChange={(e) => setPrepTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition"
                  >
                    <option value="5-10 mins">5 - 10 mins (Fast Food / Beverages)</option>
                    <option value="10-15 mins">10 - 15 mins (Standard Snacks & Rolls)</option>
                    <option value="15-20 mins">15 - 20 mins (Fresh Meals & Combos)</option>
                    <option value="20-30 mins">20 - 30 mins (Biryani & Tandoori Items)</option>
                    <option value="30+ mins">30+ mins (Peak Rush Hours)</option>
                  </select>
                  <span className="text-[11px] text-gray-400 mt-1 block">Displayed on student checkout screen</span>
                </div>

                {/* Parcel / Packaging Charge */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Parcel / Packaging Charge (₹ per item)
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-500 font-bold text-sm">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={packingCharge}
                      onChange={(e) => setPackingCharge(e.target.value)}
                      placeholder="10"
                      className="w-full pl-8 pr-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-900 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition"
                    />
                  </div>
                  <span className="text-[11px] text-gray-400 mt-1 block">
                    Charged per item when students select Pickup / Takeaway (Set 0 for free packaging)
                  </span>
                </div>

                {/* Operating Hours Shortcut Notice */}
                <div className="flex items-center justify-between p-3.5 bg-gray-50 border border-gray-200/80 rounded-xl">
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-red-100 text-red-600">
                      <ClockIcon />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-800">Operating Hours & Schedule</p>
                      <p className="text-[11px] text-gray-500">Currently set to {fromTime} - {toTime}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('timings')}
                    className="px-3 py-1.5 bg-white hover:bg-gray-100 text-red-600 text-xs font-bold rounded-lg border border-red-200 shadow-sm transition"
                  >
                    Change Hours →
                  </button>
                </div>
              </div>

              {/* Photo Image URL option */}
              <div className="mt-5 pt-5 border-t border-gray-100">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Poster / Photo Direct Image URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={posterUrl}
                    onChange={(e) => setPosterUrl(e.target.value)}
                    placeholder="https://... or /images/canteens/..."
                    className="flex-1 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono text-gray-900 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition"
                  >
                    Upload File
                  </button>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold text-sm shadow-md shadow-red-200 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save General Details'}
              </button>
            </div>
          </form>
        )}

        {/* --- TAB 2: Telegram Bot Alerts & Orders --- */}
        {activeTab === 'telegram' && (
          <form onSubmit={handleSaveTelegram} className="space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8">
              <div className="border-b border-gray-100 pb-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <TelegramIcon />
                    <h2 className="text-base font-bold text-gray-900">Telegram Order Notification System</h2>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Receive real-time order alerts directly on Telegram with one-tap <b>Mark Delivered</b> and <b>Refund</b> actions
                  </p>
                </div>

                {/* Status indicator */}
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                  telegramOrderNotify
                    ? 'bg-sky-50 text-sky-700 border border-sky-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${telegramOrderNotify ? 'bg-sky-500' : 'bg-amber-500'}`} />
                  {telegramOrderNotify ? 'Telegram Alerts Active' : 'Alerts Paused'}
                </span>
              </div>

              {/* Opt-in Toggle */}
              <div className="bg-sky-50/60 border border-sky-100 rounded-2xl p-5 mb-6 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Receive New Orders on Telegram</h3>
                  <p className="text-xs text-gray-600 mt-0.5 max-w-xl">
                    When enabled, every confirmed and paid student order will immediately notify your designated Telegram Chat ID(s).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTelegramOrderNotify(!telegramOrderNotify)}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    telegramOrderNotify ? 'bg-sky-600' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      telegramOrderNotify ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Telegram ID input */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Telegram Chat ID(s)
                  </label>
                  <input
                    type="text"
                    value={telegramId}
                    onChange={(e) => setTelegramId(e.target.value)}
                    placeholder="e.g. 1208250539, 987654321"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono text-gray-900 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-100 outline-none transition"
                  />
                  <p className="text-xs text-gray-400 mt-1.5">
                    Enter one or more Telegram Chat IDs separated by commas.
                  </p>
                </div>

                {/* Helpful Instruction Box */}
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200/60 text-xs text-gray-600 space-y-2">
                  <p className="font-bold text-gray-800 flex items-center gap-1.5">
                    <span>💡</span> How to find your Telegram Chat ID:
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-gray-600 pl-1">
                    <li>Open Telegram and search for <b>@userinfobot</b> or <b>@RawDataBot</b>.</li>
                    <li>Send <code className="bg-gray-200 px-1 py-0.5 rounded font-mono text-gray-800">/start</code> to the bot.</li>
                    <li>Copy your numeric <b>Id</b> (e.g. <code className="bg-gray-200 px-1 py-0.5 rounded font-mono text-gray-800">1208250539</code>) and paste it into the box above.</li>
                    <li>Make sure you have started a chat with the KL Eats bot so it can message you!</li>
                  </ol>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold text-sm shadow-md shadow-sky-200 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Telegram Settings'}
              </button>
            </div>
          </form>
        )}

        {/* --- TAB 3: Security & Password Reset --- */}
        {activeTab === 'security' && (
          <form onSubmit={handlePasswordReset} className="space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8">
              <div className="border-b border-gray-100 pb-4 mb-6">
                <h2 className="text-base font-bold text-gray-900">Change Canteen Account Password</h2>
                <p className="text-xs text-gray-500">Your password is encrypted with bcrypt and stored securely in MySQL</p>
              </div>

              <div className="max-w-md space-y-4">
                {/* Current Password */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Current Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPass ? 'text' : 'password'}
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      className="w-full px-3.5 py-2.5 pr-10 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPass(!showCurrentPass)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <EyeIcon visible={showCurrentPass} />
                    </button>
                  </div>
                </div>

                {/* New Password */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    New Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPass ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2.5 pr-10 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass(!showNewPass)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      <EyeIcon visible={showNewPass} />
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Confirm New Password <span className="text-red-500">*</span>
                  </label>
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none transition"
                  />
                </div>

                {/* Password requirement notice */}
                <div className="bg-amber-50 border border-amber-100 rounded-xl p-3.5 text-xs text-amber-800">
                  <p className="font-semibold mb-1">Security Recommendation:</p>
                  <p className="text-amber-700">Use a strong password combining uppercase, lowercase, numbers, and symbols.</p>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 bg-gray-900 hover:bg-black text-white rounded-xl font-bold text-sm shadow-md transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
              >
                {saving ? 'Updating Password...' : 'Reset Password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </Layout>
  );
}
