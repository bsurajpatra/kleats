// Canteen profile and operating hours API helpers
import { getToken } from './auth';

function getBase() {
  return (import.meta.env.VITE_API_BASE_URL || import.meta.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '');
}

export async function fetchCanteenProfile() {
  const token = getToken();
  const res = await fetch(`${getBase()}/api/Canteen/profile`, {
    method: 'GET',
    headers: {
      Authorization: token || '',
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

export async function updateCanteenHours({ fromTime, ToTime, Location, CanteenName }) {
  const token = getToken();
  const res = await fetch(`${getBase()}/api/Canteen/profile/timings`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: token || '',
    },
    body: JSON.stringify({ fromTime, ToTime, Location, CanteenName }),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch (e) {
    throw new Error('Invalid server response');
  }
  if (!res.ok || data.code !== 1) {
    throw new Error(data.message || 'Failed to update canteen operating hours');
  }
  return data.data;
}
