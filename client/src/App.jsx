import React, { useEffect, useState } from 'react';
import Login from './Login.jsx';
import Landing from './Landing.jsx';
import Campus from './Campus.jsx';
import { CAMPUSES } from './campuses.js';

// Changing campus (the part after # in the address) reloads the page, which keeps each campus perfectly separate.
window.addEventListener('hashchange', () => location.reload());

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = checking, null = logged out

  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then(r => (r.ok ? r.json() : null))
      .then(j => setUser(j ? j.username : null))
      .catch(() => setUser(null));
  }, []);

  if (user === undefined) return <div className="boot">Loading…</div>;
  if (!user) return <Login onDone={setUser} />;

  const key = location.hash.slice(1);
  if (CAMPUSES.includes(key)) return <Campus campusKey={key} />;
  return <Landing user={user} />;
}
