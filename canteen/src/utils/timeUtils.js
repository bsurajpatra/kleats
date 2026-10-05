// Utility functions for time handling and operating hours

export function isOpenNow(fromTime, toTime) {
  const start = (fromTime || '').trim();
  const end = (toTime || '').trim();
  if (!start || !end) return null;

  const parseTime = (t) => {
    const ampmMatch = t.match(/^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i);
    let hours, minutes;
    if (ampmMatch) {
      hours = parseInt(ampmMatch[1], 10) % 12;
      if (ampmMatch[3].toUpperCase() === 'PM') hours += 12;
      minutes = parseInt(ampmMatch[2], 10);
    } else {
      const match = t.match(/^\s*(\d{1,2}):(\d{2})/);
      if (!match) return NaN;
      hours = parseInt(match[1], 10);
      minutes = parseInt(match[2], 10);
    }
    return hours * 60 + minutes;
  };

  const startMin = parseTime(start);
  const endMin = parseTime(end);
  if (isNaN(startMin) || isNaN(endMin)) return null;

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  if (startMin <= endMin) {
    return nowMin >= startMin && nowMin <= endMin;
  } else {
    return nowMin >= startMin || nowMin <= endMin;
  }
}

export function formatTime12(timeStr) {
  if (!timeStr) return '';
  const t = String(timeStr).trim();
  if (!t) return '';
  const ampmMatch = t.match(/^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i);
  if (ampmMatch) {
    const h = parseInt(ampmMatch[1], 10);
    const m = ampmMatch[2];
    const period = ampmMatch[3].toUpperCase();
    return `${h}:${m} ${period}`;
  }
  const match = t.match(/^\s*(\d{1,2}):(\d{2})/);
  if (!match) return t;
  let h = parseInt(match[1], 10);
  const m = match[2];
  const period = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${m} ${period}`;
}

export function formatOperatingHours(fromTime, toTime) {
  const start = formatTime12(fromTime);
  const end = formatTime12(toTime);
  if (start && end) return `${start} - ${end}`;
  if (start) return `Opens at ${start}`;
  if (end) return `Closes at ${end}`;
  return 'Hours not configured';
}

export function toInputTime24(t) {
  if (!t) return '08:00';
  const str = String(t).trim();
  const ampmMatch = str.match(/^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i);
  if (ampmMatch) {
    let h = parseInt(ampmMatch[1], 10) % 12;
    if (ampmMatch[3].toUpperCase() === 'PM') h += 12;
    const m = ampmMatch[2];
    return `${String(h).padStart(2, '0')}:${m}`;
  }
  const match = str.match(/^\s*(\d{1,2}):(\d{2})/);
  if (match) {
    const h = parseInt(match[1], 10);
    const m = match[2];
    return `${String(h).padStart(2, '0')}:${m}`;
  }
  return '08:00';
}

export function formatOrderDateTime(val) {
  if (!val) return '—';
  if (typeof val === 'string' && /^\d{1,2}:\d{2}(\s*(AM|PM))?$/i.test(val.trim())) {
    return formatTime12(val.trim());
  }
  const safeVal = typeof val === 'string' && val.includes(' ') && !val.includes('T') ? val.replace(' ', 'T') : val;
  const d = new Date(safeVal);
  if (isNaN(d.getTime())) return String(val);
  
  const datePart = d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  const timePart = d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
  return `${datePart}, ${timePart}`;
}

export function formatDateTimeSplit(val) {
  if (!val) return { date: '—', time: '' };
  if (typeof val === 'string' && /^\d{1,2}:\d{2}(\s*(AM|PM))?$/i.test(val.trim())) {
    return { date: 'Today', time: formatTime12(val.trim()) };
  }
  const safeVal = typeof val === 'string' && val.includes(' ') && !val.includes('T') ? val.replace(' ', 'T') : val;
  const d = new Date(safeVal);
  if (isNaN(d.getTime())) return { date: String(val), time: '' };
  
  const date = d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  const time = d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
  return { date, time };
}
