import React, { useState } from 'react';

export default function Login({ onDone }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!username.trim() || !password) { setErr('Please enter your username and password.'); return; }
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Could not log in.');
      onDone(j.username);
    } catch (x) {
      setErr(x.message === 'Failed to fetch' ? 'No internet connection.' : x.message);
    } finally { setBusy(false); }
  }

  return (
    <div className="login-wrap">
      <header className="band"><b>GS Education System</b><span>School Management System</span></header>
      <form className="login-card pan" onSubmit={submit} noValidate>
        <h2>Log in</h2>
        <label>Username
          <input value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" autoFocus />
        </label>
        <label>Password
          <input type={show ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        <label className="inline"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> Show password</label>
        <p className="err" role="alert">{err}</p>
        <button className="pri" disabled={busy}>{busy ? 'Please wait…' : 'Log in'}</button>
      </form>
    </div>
  );
}
