import React from 'react';

const CARDS = [
  { key: 'kids', title: 'Kids Campus', sub: 'Play Group to Class 5', color: '#1F6B57' },
  { key: 'boys', title: 'Boys Campus', sub: 'Class 6 to 10', color: '#D6B98C' },
  { key: 'girls', title: 'Girls Campus', sub: 'Class 6 to 10', color: '#1F6B57' }
];

export default function Landing({ user }) {
  async function logout() {
    try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }); } catch {}
    location.href = '/';
  }
  return (
    <div>
      <header className="band"><b>GS Education System</b><span>School Management System</span></header>
      <div className="land-body">
        <h2>Choose a campus</h2>
        <div className="land-grid">
          {CARDS.map(c => (
            <a key={c.key} href={'#' + c.key} className="land-card" style={{ borderTopColor: c.color }}>
              <b>{c.title}</b><br />{c.sub}
            </a>
          ))}
        </div>
        <p className="land-user">Logged in as <b>{user}</b> · <button className="ghost sm" onClick={logout}>Log out</button></p>
      </div>
    </div>
  );
}
