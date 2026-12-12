import { useRef, useState } from 'react';
import type { GameRuntime } from '../../state/boot';
import { checkImport, recoveryKey } from './model';
import { download } from './Picture';

export function Backup({
  rt,
  run,
  done,
}: {
  rt: GameRuntime;
  run: (write: () => void, success: () => void) => void;
  done: () => void;
}) {
  const { store, storage } = rt;
  const game = store.getState();
  const [pending, setPending] = useState<{ text: string; name: string; count: number; notes: string[] } | null>(null);
  const [message, setMessage] = useState('');
  const [reading, setReading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const previous = storage.getItem(recoveryKey);
  function preview(text: string) {
    const res = checkImport(rt, text);
    if (!res.ok) {
      setMessage(res.error);
      return;
    }
    setPending({ text, name: res.save.hero.name, count: res.save.workouts.length, notes: res.repaired });
    setMessage('');
  }
  function restore() {
    if (!pending) return;
    run(() => {
      const prior = store.exportSave();
      const result = store.importSave(pending.text);
      if (!result.ok) throw Error(result.error);
      // The previous export and replacement share one IndexedDB write batch.
      if (prior) storage.setItem(recoveryKey, prior);
      setPending(null);
    }, done);
  }
  return (
    <div className="rb-box rb-stack">
      <h2>Keep a backup</h2>
      <p>
        This browser holds your training history. Clearing site data or losing your device can erase it. Save a
        private copy in Files or your own secure storage after training.
      </p>
      {game.save && (
        <button
          className="rb-main"
          onClick={() => {
            const json = store.exportSave();
            if (!json) return setMessage('No readable save found.');
            download(new Blob([json], { type: 'application/json' }), 'repbound-' + rt.clock().slice(0, 10) + '.json');
            setMessage('Download requested. Check the file is saved outside this browser.');
          }}
        >
          Download backup
        </button>
      )}
      {!game.readOnly && (
        <>
          <input
            ref={input}
            type="file"
            hidden
            accept="application/json,.json"
            aria-label="Backup file"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              if (file.size > 16 * 1024 * 1024)
                return setMessage('This file is over 16 MB. Keep it safe and contact the organiser.');
              setReading(true);
              try {
                preview(await file.text());
              } catch {
                setMessage('Unable to read this file. Your save is unchanged.');
              } finally {
                setReading(false);
              }
            }}
          />
          {!pending && (
            <>
              <button disabled={reading} onClick={() => input.current?.click()}>
                {reading ? 'Reading…' : 'Restore from file'}
              </button>
              {previous && (
                <button disabled={reading} onClick={() => preview(previous)}>
                  Review pre-restore copy
                </button>
              )}
            </>
          )}
          {pending && (
            <div className="rb-stack" role="group" aria-label="Review backup">
              <h3>
                {pending.name} · {pending.count} sessions
              </h3>
              <p>
                {game.save
                  ? 'This replaces your athlete and all workouts in both modes. A local copy of the current save will be kept until the next restore.'
                  : 'This loads the selected athlete on this device.'}
              </p>
              {pending.notes.map((note, i) => (
                <p key={i}>{note}</p>
              ))}
              <button autoFocus onClick={() => setPending(null)}>
                Cancel restore
              </button>
              <button className="rb-warn" onClick={restore}>
                {game.save ? 'Replace my history' : 'Restore athlete'}
              </button>
            </div>
          )}
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
