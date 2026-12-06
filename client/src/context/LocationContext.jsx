import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_CENTER, getPosition } from '../lib/geo.js';

const LocationContext = createContext(null);
const KEY = 'pulse_last_location';

function loadSaved() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && Number.isFinite(v.lat) && Number.isFinite(v.lng)) return v;
  } catch {
    /* ignore */
  }
  return null;
}

export function LocationProvider({ children }) {
  const saved = loadSaved();
  const [position, setPosition] = useState(saved || DEFAULT_CENTER);
  const [source, setSource] = useState(saved ? 'saved' : 'default');
  const [status, setStatus] = useState('idle'); // idle | locating | ok | error
  const [error, setError] = useState('');

  const remember = (p) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ lat: p.lat, lng: p.lng }));
    } catch {
      /* ignore */
    }
  };

  const locate = useCallback(async () => {
    setStatus('locating');
    setError('');
    try {
      const p = await getPosition();
      setPosition({ lat: p.lat, lng: p.lng });
      setSource('gps');
      setStatus('ok');
      remember(p);
      return p;
    } catch (e) {
      setStatus('error');
      setError(e.message);
      throw e;
    }
  }, []);

  const setManual = useCallback((p) => {
    setPosition({ lat: p.lat, lng: p.lng });
    setSource('manual');
    remember(p);
  }, []);

  useEffect(() => {
    locate().catch(() => {});
  }, [locate]);

  const value = useMemo(
    () => ({ position, source, status, error, locate, setManual }),
    [position, source, status, error, locate, setManual]
  );
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export const useGeo = () => useContext(LocationContext);
