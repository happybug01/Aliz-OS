export const ZONES = Object.freeze([
  { id: 'Europe/Paris', label: 'Paris' },
  { id: 'Europe/London', label: 'Londres' },
  { id: 'America/New_York', label: 'New York' },
  { id: 'America/Los_Angeles', label: 'Los Angeles' },
  { id: 'America/Sao_Paulo', label: 'São Paulo' },
  { id: 'Africa/Casablanca', label: 'Casablanca' },
  { id: 'Africa/Dakar', label: 'Dakar' },
  { id: 'Asia/Dubai', label: 'Dubaï' },
  { id: 'Asia/Tokyo', label: 'Tokyo' },
  { id: 'Australia/Sydney', label: 'Sydney' }
]);

export function formatInZone(date, tz, clock24h = true) {
  const zone = ZONES.some((z) => z.id === tz) ? tz : 'Europe/Paris';
  const h = new Intl.DateTimeFormat('fr-FR', { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: !clock24h }).format(date);
  return h;
}

export function zoneLabel(tz) {
  return (ZONES.find((z) => z.id === tz) || ZONES[0]).label;
}
