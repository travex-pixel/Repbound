'use client';
import { useEffect, useMemo, useState } from 'react';
import { useGame, useStore } from '../../state/react';
import type { ActivityCategory, Workout, WorkoutTemplate } from '../../core/types';
import { RULES } from '../../core/progression/rules';
import { trainingWeek } from './trainingWeek';
import { BUILT_IN_TEMPLATES } from '../../core/workouts';
import { CategoryIcon, IconRepeat, IconPlus, IconTrash } from '../icons';
import { Dock, Sheet } from '../kit';
import { useScene, play } from '../hooks';
import { CATEGORY_LABEL, formatDuration, formatKm, groupHistoryByDay, timeOfDay } from '../format';
import {
  CategoryPicker, SessionForm, blankDraft, draftFromTemplate, draftFromWorkout, draftToWorkout, type Draft,
} from './SessionForm';

type Mode =
  | { kind: 'confirm'; draft: Draft; sample?: boolean }
  | { kind: 'custom-pick' }
  | { kind: 'custom'; draft: Draft }
  | { kind: 'edit'; workout: Workout; draft: Draft }
  | null;

export function TrainScreen({ onboarding }: { onboarding?: boolean }) {
  const g = useGame();
  const store = useStore();
  const [mode, setMode] = useState<Mode>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useScene(() => g.derived && g.save ? {
    kind: 'hearth', look: g.derived.look, tier: g.derived.progress.sanctuaryTier,
    trophies: Object.keys(g.save.bossesDefeated), vitality: g.derived.vitality.state, mood: 'prepare',
  } : null, [g.derived?.look]);

  const save = g.save!;
  const templates: WorkoutTemplate[] = [...BUILT_IN_TEMPLATES, ...save.templates];
  const day = useTrainingDay(store.clock);
  const rewards = g.derived!.progress.rewards;
  const history = useMemo(
    () => groupHistoryByDay(save.workouts, rewards, day),
    [save.workouts, rewards, day],
  );
  const now = store.clock();
  const week = trainingWeek(save.workouts, rewards, now);
  const { weeklyBonusDays, firstSessionOfDay, weeklyBonus } = RULES.mastery;
  const last = useMemo(() => [...save.workouts].sort((a, b) => (a.performedAt < b.performedAt ? 1 : -1))[0], [save.workouts]);

  const close = () => { setMode(null); setErrors([]); setConfirmDelete(false); };

  const forge = (d: Draft) => {
    const res = store.logWorkout(draftToWorkout(d, store.clock()));
    if (res.ok) { play('log_stamp'); close(); } else setErrors(res.errors);
  };
  const saveEdit = (w: Workout, d: Draft) => {
    const res = store.editWorkout(w.id, draftToWorkout(d, store.clock(), w.performedAt));
    if (res.ok) close(); else setErrors(res.errors);
  };
  const remove = (w: Workout) => { store.deleteWorkout(w.id); close(); };

  const sampleTemplate = BUILT_IN_TEMPLATES.find((t) => t.id === 'full-body')!;

  return (
    <>
      <Dock title={onboarding ? 'Your first session' : 'Train'} testid="train-dock" startTall={onboarding}
        right={!onboarding && (
          <div className="row" style={{ gap: 6 }}>
            {last && <button className="btn small ghost" data-testid="btn-repeat-last" onClick={() => setMode({ kind: 'confirm', draft: draftFromWorkout(last) })}><IconRepeat width={18} height={18} />Repeat last</button>}
            <button className="btn small" data-testid="btn-custom" onClick={() => setMode({ kind: 'custom-pick' })}><IconPlus width={18} height={18} />Custom</button>
          </div>
        )}>
        {onboarding && (
          <div className="stack" style={{ marginBottom: 12 }}>
            <button className="tile hl" data-testid="btn-sample-session" style={{ width: '100%' }}
              onClick={() => setMode({ kind: 'confirm', sample: true, draft: draftFromTemplate(sampleTemplate, 'Sample session') })}>
              <CategoryIcon category="strength" />
              <span className="t-name">Sample session</span>
              <span className="fine">Log a sample session to see how it works. You can delete it later.</span>
            </button>
            <p className="muted">Or log your own, below.</p>
            <button className="btn ghost" data-testid="btn-custom" onClick={() => setMode({ kind: 'custom-pick' })}><IconPlus width={18} height={18} />Log my own session</button>
          </div>
        )}
        {!onboarding && <section className="training-week" aria-label="Training consistency">
          <div className="row"><b>This week</b><span className="num">{Math.min(week.count, weeklyBonusDays)} of {weeklyBonusDays} days</span></div>
          <p>{week.todayCredited ? 'Today’s training counted.' : `First credited session today: +${firstSessionOfDay} Mastery.`}{' '}
            {week.count >= weeklyBonusDays ? `Weekly bonus earned: +${weeklyBonus} Mastery.` : `Train on ${weeklyBonusDays} separate days for +${weeklyBonus} Mastery.`}</p>
          {week.streak > 0 && <span>{week.streak} {week.streak === 1 ? 'week' : 'weeks'} of consistency</span>}
        </section>}
        <div className="tiles" data-testid="template-grid">
          {templates.map((t) => (
            <button key={t.id} className="tile" data-testid={`tpl-${t.id}`} onClick={() => setMode({ kind: 'confirm', draft: draftFromTemplate(t) })}>
              <CategoryIcon category={t.category} />
              <span className="t-name">{t.name}</span>
              <span className="t-sub">{formatDuration(t.durationMin)}{t.distanceKm ? ` · ${formatKm(t.distanceKm)}` : ''}</span>
            </button>
          ))}
        </div>
        <h3 className="label" style={{ margin: '18px 0 0' }}>History</h3>
        {history.length === 0 && <p className="muted" style={{ marginTop: 8 }}>Nothing logged yet. Your first session starts the story.</p>}
        <div data-testid="history">
          {history.map((day) => (
            <div key={day.dayKey}>
              <div className="day-head"><b>{day.label}</b><span className="num jade">+{day.xp} XP</span></div>
              <div className="list">
                {day.entries.map(({ workout: w, xp, notes }) => (
                  <button key={w.id} className="li" data-testid={`hist-${w.id}`} style={{ alignItems: 'flex-start' }}
                    onClick={() => setMode({ kind: 'edit', workout: w, draft: draftFromWorkout(w) })}>
                    <CategoryIcon category={w.category} />
                    <span className="main">
                      <b>{w.title ?? CATEGORY_LABEL[w.category]}</b>
                      <small>{timeOfDay(w.performedAt)} · {formatDuration(w.durationMin)}{w.distanceKm ? ` · ${formatKm(w.distanceKm)}` : ''}</small>
                      {notes.map((n) => <span className="note" key={n}>{n}</span>)}
                    </span>
                    <span className="num jade" data-testid="hist-xp">+{xp}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Dock>

      <Sheet open={mode?.kind === 'confirm'} onClose={close} title={mode?.kind === 'confirm' && mode.sample ? 'Sample session' : 'Confirm session'} initial="full" testid="confirm-sheet"
        footer={mode?.kind === 'confirm' && (
          <button className="btn primary block" data-sfx="confirm" data-testid="btn-forge-it" onClick={() => forge(mode.draft)}>Forge it</button>
        )}>
        {mode?.kind === 'confirm' && (
          <div className="stack">
            <div className="row"><CategoryIcon category={mode.draft.category} /><b>{mode.draft.title ?? CATEGORY_LABEL[mode.draft.category]}</b></div>
            {mode.sample && <p className="fine gold">Sample session, labelled as such. You can delete it later.</p>}
            <SessionForm draft={mode.draft} onChange={(draft) => setMode({ ...mode, draft })} />
            {errors.map((e) => <p className="err" key={e}>{e}</p>)}
          </div>
        )}
      </Sheet>

      <Sheet open={mode?.kind === 'custom-pick'} onClose={close} title="Custom session" initial="full" testid="custom-pick-sheet">
        <p className="muted" style={{ marginBottom: 12 }}>What did you do?</p>
        <CategoryPicker onPick={(c: ActivityCategory) => setMode({ kind: 'custom', draft: blankDraft(c) })} />
      </Sheet>

      <Sheet open={mode?.kind === 'custom'} onClose={close} title={mode?.kind === 'custom' ? CATEGORY_LABEL[mode.draft.category] : ''} initial="full" testid="custom-sheet"
        footer={mode?.kind === 'custom' && (
          <button className="btn primary block" data-sfx="confirm" data-testid="btn-forge-it-custom" onClick={() => forge(mode.draft)}>Forge it</button>
        )}>
        {mode?.kind === 'custom' && (
          <div className="stack">
            <SessionForm draft={mode.draft} onChange={(draft) => setMode({ ...mode, draft })} />
            {errors.map((e) => <p className="err" key={e}>{e}</p>)}
          </div>
        )}
      </Sheet>

      <Sheet open={mode?.kind === 'edit'} onClose={close} title="Edit session" initial="full" testid="edit-sheet"
        footer={mode?.kind === 'edit' && (
          <div className="stack tight">
            <p className="fine muted">Rewards will be recalculated.</p>
            <div className="row">
              {confirmDelete ? (
                <button className="btn danger grow" data-testid="btn-delete-confirm" onClick={() => remove(mode.workout)}>Yes, delete</button>
              ) : (
                <button className="btn danger" data-testid="btn-delete" aria-label="Delete session" onClick={() => setConfirmDelete(true)}><IconTrash width={20} height={20} /></button>
              )}
              <button className="btn primary grow" data-sfx="confirm" data-testid="btn-save-edit" onClick={() => saveEdit(mode.workout, mode.draft)}>Save changes</button>
            </div>
          </div>
        )}>
        {mode?.kind === 'edit' && (
          <div className="stack">
            <div className="row"><CategoryIcon category={mode.workout.category} /><b>{mode.workout.title ?? CATEGORY_LABEL[mode.workout.category]}</b></div>
            <SessionForm hideWhen draft={mode.draft} onChange={(draft) => setMode({ ...mode, draft })} />
            {errors.map((e) => <p className="err" key={e}>{e}</p>)}
          </div>
        )}
      </Sheet>
    </>
  );
}

function useTrainingDay(clock: () => string) {
  const [day, setDay] = useState(() => clock().slice(0, 10));
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const now = clock();
      setDay(now.slice(0, 10));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = window.setTimeout(refresh, midnight.getTime() - Date.parse(now));
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, [clock]);
  return day;
}
