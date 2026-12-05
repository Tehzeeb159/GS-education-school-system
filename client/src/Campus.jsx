import React, { useEffect, useRef } from 'react';
import { SHELL } from './legacy/shell.js';
import { startLegacy } from './legacy/app.js';

let started = false;

export default function Campus({ campusKey }) {
  const ref = useRef(null);
  useEffect(() => {
    if (started) return;
    started = true;
    startLegacy(campusKey);
  }, [campusKey]);
  // The school screens build and manage their own contents inside this block.
  return <div ref={ref} dangerouslySetInnerHTML={{ __html: SHELL }} />;
}
