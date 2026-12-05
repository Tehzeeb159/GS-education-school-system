import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './legacy/legacy.css';
import './mobile.css';

// Not using StrictMode: the school screens attach their own listeners once per page load.
createRoot(document.getElementById('root')).render(<App />);
