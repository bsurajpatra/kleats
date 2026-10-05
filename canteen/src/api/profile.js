// Canteen profile, operating hours, password reset, and photo API helpers
import { getToken } from './auth';

function getBase() {
  return (import.meta.env.VITE_API_BASE_URL || import.meta.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '');
}

export async function fetchCanteenProfile() {
  const token = getToken();
  const res = await fetch(`${getBase()}/api/Canteen/profile`, {
    method: 'GET',
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
    },
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch (e) {
    throw new Error('Invalid server response');
  }
  if (!res.ok || data.code !== 1) {
    throw new Error(data.message || 'Failed to fetch canteen profile');
  }
  return data.data;
}

export async function updateCanteenProfile(payload) {
  const token = getToken();
  const res = await fetch(`${getBase()}/api/Canteen/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: token ? `Bearer ${token}` : '',
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch (e) {
    throw new Error('Invalid server response');
  }
  if (!res.ok || data.code !== 1) {
    throw new Error(data.message || 'Failed to update canteen profile');
  }
  return data;
}

export async function resetCanteenPassword({ currentPassword, newPassword }) {
  const token = getToken();
  const res = await fetch(`${getBase()}/api/Canteen/profile/reset-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: token ? `Bearer ${token}` : '',
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch (e) {
    throw new Error('Invalid server response');
  }
  if (!res.ok || data.code !== 1) {
    throw new Error(data.message || 'Failed to reset password');
  }
  return data;
}

export async function uploadCanteenPhoto(formDataOrBody) {
  const token = getToken();
  const isFormData = typeof FormData !== 'undefined' && formDataOrBody instanceof FormData;
  const headers = {
    Authorization: token ? `Bearer ${token}` : '',
  };
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${getBase()}/api/Canteen/profile/photo`, {
    method: 'POST',
    headers,
    body: isFormData ? formDataOrBody : JSON.stringify(formDataOrBody),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch (e) {
    throw new Error('Invalid server response');
  }
  if (!res.ok || data.code !== 1) {
    throw new Error(data.message || 'Failed to update canteen photo');
  }
  return data;
}

export async function updateCanteenHours({ fromTime, ToTime, Location, CanteenName }) {
  return updateCanteenProfile({ fromTime, ToTime, Location, CanteenName });
}
