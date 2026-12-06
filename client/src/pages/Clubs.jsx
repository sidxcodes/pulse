import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useGeo } from '../context/LocationContext.jsx';
import ClubCard from '../components/ClubCard.jsx';
import { Chip, Empty, ErrorNote, Spinner } from '../components/ui.jsx';
import { SPORTS, sportOf } from '../lib/sports.js';
import { plural } from '../lib/format.js';

export default function Clubs() {
  const { user } = useAuth();
  const { position } = useGeo();
  const [sport, setSport] = useState('all');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [clubs, setClubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const d = await api('/clubs', {
        query: { lat: position.lat, lng: position.lng, radiusKm: 40, sport: sport === 'all' ? undefined : sport, q: query || undefined },
      });
      setClubs(d.clubs);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position.lat, position.lng, sport, query]);

  const chips = useMemo(() => {
    const mine = user?.sports || [];
    return [...mine, ...SPORTS.map((s) => s.id).filter((id) => !mine.includes(id))];
  }, [user?.sports]);

  return (
    <div className="page">
      <header className="page__head">
        <h1 className="display-lg">Clubs near you</h1>
        <p className="muted">Turfs, courts, gaming lounges and board cafés with open sessions you can book.</p>
      </header>
      <div className="search">
        <Search size={18} aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or area" aria-label="Search clubs" />
      </div>
      <div className="chip-row" role="group" aria-label="Sport">
        <Chip active={sport === 'all'} onClick={() => setSport('all')}>All</Chip>
        {chips.map((id) => (
          <Chip key={id} active={sport === id} onClick={() => setSport(id)}>
            {sportOf(id).name}
          </Chip>
        ))}
      </div>
      <p className="muted small" aria-live="polite">{loading ? 'Loading…' : `${plural(clubs.length, 'club')} within 40 km`}</p>
      <ErrorNote error={error} onRetry={load} />
      {loading && clubs.length === 0 ? (
        <div className="list-loading"><Spinner /></div>
      ) : clubs.length === 0 && !error ? (
        <Empty title="No clubs match that.">Try another sport or clear the search.</Empty>
      ) : (
        <div className="card-grid">
          {clubs.map((c) => (
            <ClubCard key={c.id} club={c} />
          ))}
        </div>
      )}
    </div>
  );
}
