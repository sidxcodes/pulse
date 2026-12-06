import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useGeo } from '../context/LocationContext.jsx';
import MapView from '../components/MapView.jsx';
import Logo from '../components/Logo.jsx';
import SportArt from '../components/SportArt.jsx';
import { SPORTS } from '../lib/sports.js';
import { formatWhen, formatDistance } from '../lib/format.js';

export default function Landing() {
  const { position } = useGeo();
  const [games, setGames] = useState([]);
  const [pulse, setPulse] = useState(null);

  useEffect(() => {
    let alive = true;
    const q = { lat: position.lat, lng: position.lng };
    api('/games', { query: { ...q, when: 'live', radiusKm: 30 } })
      .then((d) => alive && setGames(d.games))
      .catch(() => {});
    api('/games/pulse', { query: q })
      .then((d) => alive && setPulse(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [position.lat, position.lng]);

  return (
    <div className="landing">
      <header className="landing__nav">
        <Logo />
        <nav>
          <Link to="/login" className="btn btn--ghost">Log in</Link>
          <Link to="/signup" className="btn btn--volt">Get started</Link>
        </nav>
      </header>

      <section className="hero">
        <div className="hero__copy">
          <p className="hero__eyebrow">
            <strong>PULSE</strong> · Players United for Leagues, Sports &amp; Events
          </p>
          <h1 className="display-xl">
            Someone near you is playing right now.
          </h1>
          <p className="hero__lede">
            PULSE shows live cricket, football, badminton, gaming and chess games, team matches and club events on a map. Walk
            over and join, or drop a pin and invite people to play with you.
          </p>
          <div className="hero__cta">
            <Link to="/signup" className="btn btn--volt btn--lg">Find a game</Link>
            <Link to="/login" className="btn btn--ghost btn--lg">I have an account</Link>
          </div>
          {pulse && (
            <dl className="hero__pulse">
              <div>
                <dt>Live near you</dt>
                <dd><span className="live-dot" aria-hidden />{pulse.live}</dd>
              </div>
              <div>
                <dt>Starting later today</dt>
                <dd>{pulse.today}</dd>
              </div>
              <div>
                <dt>Clubs and venues</dt>
                <dd>{pulse.clubs}</dd>
              </div>
            </dl>
          )}
        </div>

        <div className="hero__map">
          <MapView center={position} zoom={13} games={games} interactive={false} me={position} className="map--hero" />
          <div className="hero__ticker" aria-label="Games live now">
            {games.slice(0, 2).map((g) => (
              <div key={g.id} className="ticker-card">
                <SportArt sport={g.sport} size="xs" word={false} />
                <div>
                  <strong>{g.title}</strong>
                  <span>
                    {formatWhen(g)}
                    {g.distanceKm != null ? `, ${formatDistance(g.distanceKm)} away` : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="landing__sports" aria-label="Sports on PULSE">
        <div className="sport-strip">
          {[...SPORTS, ...SPORTS].map((s, i) => (
            <SportArt key={`${s.id}-${i}`} sport={s.id} size="strip" />
          ))}
        </div>
      </section>

      <section className="landing__how">
        <article>
          <h2>See who’s playing now</h2>
          <p>Green pulses on the map are games happening this minute. Each one shows open spots and the age range of the players.</p>
        </article>
        <article>
          <h2>Drop a pin, gather a crew</h2>
          <p>Playing already? Mark your spot so others can join. Planning ahead? Set a date and time and let people react and sign up.</p>
        </article>
        <article>
          <h2>Show up, check in, earn trust</h2>
          <p>Check in at the spot to build your reliability score. Teammates give kudos after the game, so good players get found.</p>
        </article>
      </section>

      <footer className="landing__foot">
        <Logo size={22} tagline />
        <span className="muted">Built for people who’d rather be playing.</span>
      </footer>
    </div>
  );
}
