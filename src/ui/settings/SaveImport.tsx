'use client';
import { useRef, useState } from 'react';
import { useStore } from '../../state/react';

export function SaveImport({ onImported }: { onImported(): void }) {
  const store = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ name: string; text: string } | null>(null);
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState('');

  async function select(file?: File) {
    if (!file) return;
    setReading(true);
    setMessage('');
    try {
      setPending({ name: file.name, text: await file.text() });
    } catch {
      setMessage('Could not read that file. Choose it again.');
    } finally {
      setReading(false);
    }
  }

  function confirm() {
    if (!pending) return;
    const result = store.importSave(pending.text);
    setPending(null);
    if (!result.ok) setMessage('Import failed: ' + result.error);
    else if (result.repaired.length) setMessage('Save imported. ' + result.repaired.join(' '));
    else onImported();
  }

  const replaces = pending && store.hasPlayerSave();
  return <>
    <button className="btn grow" data-testid="btn-import" disabled={reading || !!pending}
      onClick={() => input.current?.click()}>{reading ? 'Reading file…' : 'Import save'}</button>
    <input ref={input} type="file" accept="application/json,.json" hidden data-testid="input-import"
      onChange={event => { void select(event.target.files?.[0]); event.target.value = ''; }} />
    {pending && <div className="card stack tight" style={{ width: '100%', overflowWrap: 'anywhere' }}>
      <strong>{replaces ? 'Replace your saved hero?' : 'Import your player hero?'}</strong>
      <p>{replaces ? 'This replaces your player hero and workout history on this device with ' : 'Your player hero on this device will be loaded from '}<b>{pending.name}</b>.</p>
      <div className="row wrap">
        <button className="btn grow" autoFocus onClick={() => setPending(null)}>Cancel import</button>
        <button className="btn primary grow" onClick={confirm}>{replaces ? 'Replace hero' : 'Import hero'}</button>
      </div>
    </div>}
    {message && <p className="fine gold" role="status">{message}</p>}
  </>;
}
