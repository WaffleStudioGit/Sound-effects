import { useCallback, useState } from 'react';
import { dailyPrompts, dateKey, deal, diveNumber } from './game/daily';
import { applyStats, depthOf } from './game/play';
import { PROMPTS, promptById } from './game/prompts';
import {
  freshSave,
  loadDaily,
  loadPractice,
  loadStats,
  saveDaily,
  savePractice,
  saveStats,
  type DaySave,
  type Stats,
} from './game/storage';
import type { Outcome } from './game/types';
import { seaTint, Sea } from './ui/Sea';
import { Home, HowTo, Play, Results, Reveal, Sheet, StatsView, TopBar } from './ui/screens';

function bootDaily(): DaySave | null {
  const today = dateKey();
  const existing = loadDaily(today);
  if (existing?.done && !existing.recorded) {
    saveStats(applyStats(loadStats(), existing));
    const fixed = { ...existing, recorded: true };
    saveDaily(fixed);
    return fixed;
  }
  return existing;
}

function practiceIds(dive: number): string[] {
  const used = new Set(dailyPrompts(dive).map((prompt) => prompt.id));
  const pool = PROMPTS.filter((prompt) => !used.has(prompt.id));
  return deal(dive + 7919, pool).map((prompt) => prompt.id);
}

export function App() {
  const today = dateKey();
  const dive = diveNumber(today);
  const [daily, setDaily] = useState<DaySave | null>(bootDaily);
  const [practice, setPractice] = useState<DaySave | null>(loadPractice);
  const [stats, setStats] = useState<Stats>(loadStats);
  const [active, setActive] = useState<'daily' | 'practice'>('daily');
  const [phase, setPhase] = useState<'home' | 'dive' | 'results'>('home');
  const [showing, setShowing] = useState(false);
  const [overlay, setOverlay] = useState<'howto' | 'stats' | null>(null);
  const closeOverlay = useCallback(() => setOverlay(null), []);

  const save = active === 'daily' ? daily : practice;
  const depth = depthOf(phase === 'home' || !save ? [] : save.outcomes);

  function store(next: DaySave) {
    if (next.mode === 'daily') {
      setDaily(next);
      saveDaily(next);
    } else {
      setPractice(next);
      savePractice(next);
    }
  }

  function startDaily() {
    const next = daily && daily.dateKey === today
      ? daily
      : freshSave({
          dateKey: today,
          dive,
          mode: 'daily',
          promptIds: dailyPrompts(dive).map((prompt) => prompt.id),
        });
    if (next !== daily) store(next);
    setActive('daily');
    setShowing(false);
    setPhase(next.done ? 'results' : 'dive');
  }

  function startPractice(forceNew: boolean) {
    const resume = !forceNew && practice && !practice.done && practice.outcomes.length > 0
      ? practice
      : null;
    const next = resume ?? freshSave({
      dateKey: today,
      dive,
      mode: 'practice',
      promptIds: practiceIds(dive),
    });
    if (next !== practice) store(next);
    setActive('practice');
    setShowing(false);
    setPhase('dive');
  }

  function finish(outcome: Outcome) {
    if (!save) return;
    const outcomes = [...save.outcomes, outcome];
    const done = outcomes.length >= save.promptIds.length;
    let next: DaySave = { ...save, outcomes, done };
    if (done && next.mode === 'daily' && !next.recorded) {
      const updated = applyStats(stats, next);
      setStats(updated);
      saveStats(updated);
      next = { ...next, recorded: true };
    }
    store(next);
    setShowing(true);
  }

  function afterReveal() {
    setShowing(false);
    if (save?.done) setPhase('results');
  }

  let body = (
    <Home
      today={today}
      dive={dive}
      daily={daily}
      practice={practice}
      onDive={startDaily}
      onPractice={() => startPractice(false)}
      onHowTo={() => setOverlay('howto')}
      onStats={() => setOverlay('stats')}
    />
  );

  if (phase !== 'home' && save) {
    const progress = phase === 'results'
      ? undefined
      : showing
        ? `${save.outcomes.length} / ${save.promptIds.length}`
        : `${save.outcomes.length + 1} / ${save.promptIds.length}`;
    const currentId = showing
      ? save.outcomes[save.outcomes.length - 1]?.promptId
      : save.promptIds[save.outcomes.length];
    const prompt = currentId ? promptById(currentId) : undefined;
    body = (
      <>
        <TopBar
          dive={save.dive}
          depth={depth}
          progress={progress}
          onHome={phase === 'dive' ? () => { setShowing(false); setPhase('home'); } : undefined}
        />
        {phase === 'results' ? (
          <Results
            save={save}
            onHome={() => setPhase('home')}
            onPractice={() => startPractice(true)}
          />
        ) : showing && prompt && save.outcomes.length > 0 ? (
          <Reveal
            outcome={save.outcomes[save.outcomes.length - 1]}
            prompt={prompt}
            last={save.done}
            onNext={afterReveal}
          />
        ) : prompt ? (
          <Play
            key={prompt.id}
            prompt={prompt}
            index={save.outcomes.length + 1}
            total={save.promptIds.length}
            onFinish={finish}
          />
        ) : (
          <section className="card">
            <p>That prompt is not in this version of the list.</p>
            <button className="primary" type="button" onClick={() => setPhase('home')}>
              Home
            </button>
          </section>
        )}
      </>
    );
  }

  return (
    <div className="app" data-deep={seaTint(depth) > 0.35 ? 'yes' : 'no'}>
      <Sea depth={depth} />
      <main className="shell">{body}</main>
      {overlay === 'howto' ? (
        <Sheet title="How to play" onClose={closeOverlay}>
          <HowTo />
        </Sheet>
      ) : null}
      {overlay === 'stats' ? (
        <Sheet title="Stats" onClose={closeOverlay}>
          <StatsView stats={stats} />
        </Sheet>
      ) : null}
    </div>
  );
}
