import type { Location } from '../lib/types';

export function formatShortDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function toDateTimeLocalValue(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDateTimeLocalValue(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? new Date().toISOString()
    : parsed.toISOString();
}

export function formatSlipLabel(minutes: number): string {
  if (minutes === 0) return 'On time (0 min)';
  return minutes > 0 ? `+${minutes} min` : `${minutes} min`;
}

const KNOWN_CITIES: Record<string, { lat: number; lng: number }> = {
  hyderabad: { lat: 17.385, lng: 78.4867 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
  ahmedabad: { lat: 23.0225, lng: 72.5714 },
  pune: { lat: 18.5204, lng: 73.8567 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
  bhubaneswar: { lat: 20.2961, lng: 85.8245 },
  kochi: { lat: 9.9312, lng: 76.2673 },
  jaipur: { lat: 26.9124, lng: 75.7873 },
  lucknow: { lat: 26.8467, lng: 80.9462 },
  nagpur: { lat: 21.1458, lng: 79.0882 },
  indore: { lat: 22.7196, lng: 75.8577 },
  patna: { lat: 25.5941, lng: 85.1376 },
  'los angeles': { lat: 34.0522, lng: -118.2437 },
  chicago: { lat: 41.8781, lng: -87.6298 },
  newark: { lat: 40.7357, lng: -74.1724 },
  atlanta: { lat: 33.749, lng: -84.388 },
  denver: { lat: 39.7392, lng: -104.9903 },
};

export function buildLocation(name: string): Location {
  const trimmed = name.trim();
  const normalized = trimmed.toLowerCase().split(',')[0].trim();
  const coords = KNOWN_CITIES[normalized] ?? { lat: 20.5937, lng: 78.9629 };
  return {
    name: trimmed,
    lat: coords.lat,
    lng: coords.lng,
  };
}
