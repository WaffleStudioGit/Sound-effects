import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { formatDate } from '../game/daily';
import { correctOutcome, depthOf, judge, missedOutcome, shareText } from '../game/play';
import { promptById } from '../game/prompts';
import type { DaySave, Stats } from '../game/storage';
import {
  formatMeters,
  MAX_DEPTH,
  METERS_PER_POINT,
  MISS_SQUARE,
  SECONDS_PER_PROMPT,
  TIERS,
  TIER_ORDER,
  zoneFor,
} from '../game/tiers';
import type { Outcome, Prompt } from '../game/types';

export function TopBar({
  dive,
  depth,
  progress,
  onHome,
}: {
  dive: number;
  depth: number;
  progress?: string;
  onHome?: () => void;
}) {
  const zone = zoneFor(depth);
  return (
    <header className="topbar chrome">
      <div className="topbar-row">
        <span className="eyebrow">Dive {dive}</span>
        <span className="eyebrow">{progress}</span>
        {onHome ? (
          <button className="link-quiet" type="button" onClick={onHome}>
            Home
          </button>
        ) : null}
      </div>
      <div className="depth-readout">{formatMeters(depth)}</div>
      <div className="zone">{zone.name}</div>
      <div className="track">
        <div className="fill" style={{ width: `${Math.min(100, (depth / MAX_DEPTH) * 100)}%` }} />
      </div>
    </header>
  );
}

export function Home({
  today,
  dive,
  daily,
  practice,
  onDive,
  onPractice,
  onHowTo,
  onStats,
}: {
  today: string;
  dive: number;
  daily: DaySave | null;
  practice: DaySave | null;
  onDive: () => void;
  onPractice: () => void;
  onHowTo: () => void;
  onStats: () => void;
}) {
  const dailyLabel = !daily || daily.outcomes.length === 0
    ? 'Dive in'
    : daily.done
      ? "See today's depth"
      : 'Continue the dive';
  const practiceLabel = practice && !practice.done && practice.outcomes.length > 0
    ? 'Continue practice'
    : 'Practice';
  return (
    <div className="stack hero">
      <p className="eyebrow chrome">A fan-made daily</p>
      <h1 className="wordmark">Krillion</h1>
      <p className="tagline chrome">the daily trivia dive</p>
      <p className="hero-meta chrome">
        {formatDate(today)}
        <br />
        Dive {dive}
      </p>
      <button className="primary" type="button" onClick={onDive} data-testid="dive-in">
        {dailyLabel}
      </button>
      <div className="row-buttons">
        <button className="ghost" type="button" onClick={onPractice} data-testid="practice">
          {practiceLabel}
        </button>
        <button className="ghost" type="button" onClick={onHowTo}>
          How to play
        </button>
        <button className="ghost" type="button" onClick={onStats}>
          Stats
        </button>
      </div>
      <p className="fine">
        Seven prompts. Rarer correct answers sink deeper. A new dive starts at midnight
        Eastern, and your scores stay on this device.
      </p>
    </div>
  );
}

function Timer({ seconds }: { seconds: number }) {
  const radius = 16;
  const length = 2 * Math.PI * radius;
  const fraction = Math.max(0, Math.min(1, seconds / SECONDS_PER_PROMPT));
  return (
    <svg
      className={seconds <= 5 ? 'timer danger' : 'timer'}
      viewBox="0 0 40 40"
      role="timer"
      aria-label={`${Math.ceil(seconds)} seconds left`}
    >
      <circle className="timer-track" cx="20" cy="20" r={radius} />
      <circle
        className="timer-value"
        cx="20"
        cy="20"
        r={radius}
        strokeDasharray={length}
        strokeDashoffset={length * (1 - fraction)}
      />
      <text x="20" y="21">
        {Math.ceil(seconds)}
      </text>
    </svg>
  );
}

export function Play({
  prompt,
  index,
  total,
  onFinish,
}: {
  prompt: Prompt;
  index: number;
  total: number;
  onFinish: (outcome: Outcome) => void;
}) {
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [misses, setMisses] = useState(0);
  const [seconds, setSeconds] = useState(SECONDS_PER_PROMPT);
  const [shake, setShake] = useState(false);
  const done = useRef(false);
  const missesRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const end = Date.now() + SECONDS_PER_PROMPT * 1000;
    const id = window.setInterval(() => {
      const left = Math.max(0, (end - Date.now()) / 1000);
      setSeconds(left);
      if (left <= 0) finish(null);
    }, 100);
    return () => window.clearInterval(id);
    // The timer belongs to this prompt. The parent remounts Play when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompt.id]);

  function finish(answer: Parameters<typeof correctOutcome>[1] | null) {
    if (done.current) return;
    done.current = true;
    onFinish(
      answer
        ? correctOutcome(prompt.id, answer, missesRef.current)
        : missedOutcome(prompt.id, missesRef.current),
    );
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const guess = judge(prompt, text);
    if (guess.kind === 'empty') {
      setNote('Type an answer first.');
      return;
    }
    if (guess.kind === 'correct') {
      finish(guess.answer);
      return;
    }
    if (guess.kind === 'unknown') {
      missesRef.current += 1;
      setMisses(missesRef.current);
      setNote('Not on the list. Try another.');
    } else {
      setNote('A few answers look like that. Be more specific.');
    }
    setShake(true);
    window.setTimeout(() => setShake(false), 360);
    inputRef.current?.select();
  }

  return (
    <form className={shake ? 'card shake' : 'card'} onSubmit={onSubmit} data-testid="play">
      <div className="spread">
        <span className="category">{prompt.category}</span>
        <span className="eyebrow">
          {index} / {total}
        </span>
      </div>
      <h2 className="prompt" data-testid="prompt-text">
        {prompt.text}
      </h2>
      {prompt.note ? <p className="note">{prompt.note}</p> : null}
      <div className="answer-row">
        <Timer seconds={seconds} />
        <input
          ref={inputRef}
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label="Your answer"
          placeholder="Type an answer"
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
          data-testid="answer-input"
        />
        <button className="primary" type="submit" data-testid="submit-answer">
          Dive
        </button>
      </div>
      <p className="feedback" role="status" data-testid="feedback">
        {note}
        {misses > 0 ? <span className="sr-only">{` ${misses} misses.`}</span> : null}
      </p>
      <button className="texty let-go" type="button" onClick={() => finish(null)}>
        Let this one go
      </button>
    </form>
  );
}

export function Reveal({
  outcome,
  prompt,
  last,
  onNext,
}: {
  outcome: Outcome;
  prompt: Prompt;
  last: boolean;
  onNext: () => void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    buttonRef.current?.focus();
  }, []);
  const tier = outcome.tier ? TIERS[outcome.tier] : null;
  const depth = outcome.points * METERS_PER_POINT;
  return (
    <section className="card" data-testid="reveal">
      <p className="note">{prompt.text}</p>
      {tier ? (
        <span className="pill" style={{ background: tier.color, color: tier.ink }} data-testid="reveal-tier">
          {tier.label}
        </span>
      ) : (
        <span className="pill" style={{ background: '#d9d3c7', color: '#142033' }} data-testid="reveal-tier">
          Still on the surface
        </span>
      )}
      <p className="reveal-points">{depth > 0 ? `+${formatMeters(depth)}` : '0 m'}</p>
      <p>
        {outcome.answer
          ? `${outcome.answer}. ${tier?.blurb ?? ''}`
          : 'Time ran out on this one.'}
      </p>
      {outcome.fact ? (
        <p className="fact">
          <strong>One in a Krillion. </strong>
          {outcome.fact}
        </p>
      ) : null}
      <button className="primary" type="button" ref={buttonRef} onClick={onNext} data-testid="continue">
        {last ? 'See the depth' : 'Keep sinking'}
      </button>
    </section>
  );
}

export function Results({
  save,
  onHome,
  onPractice,
}: {
  save: DaySave;
  onHome: () => void;
  onPractice: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const depth = depthOf(save.outcomes);
  const zone = zoneFor(depth);
  const squares = save.outcomes
    .map((outcome) => (outcome.tier ? TIERS[outcome.tier].square : MISS_SQUARE))
    .join('');

  async function copy() {
    const text = shareText(save);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopied(true);
  }

  return (
    <section className="card" data-testid="results">
      <p className="eyebrow">{save.mode === 'practice' ? 'Practice' : `Dive ${save.dive}`}</p>
      <h2 className="prompt" data-testid="result-zone">
        {zone.name}
      </h2>
      <p className="reveal-points" data-testid="result-depth">
        {formatMeters(depth)}
      </p>
      <p>{zone.flavor}</p>
      <p className="squares" aria-label="Answer tiers">
        {squares}
      </p>
      <pre className="share-text" data-testid="share-text">{shareText(save)}</pre>
      <div className="stack">
        <button className="primary" type="button" onClick={copy} data-testid="share">
          {copied ? 'Copied' : 'Copy result'}
        </button>
        <button className="ghost" type="button" onClick={onHome}>
          Home
        </button>
        {save.mode === 'daily' ? (
          <button className="ghost" type="button" onClick={onPractice}>
            Practice another
          </button>
        ) : null}
      </div>
      <ol className="prompt-list">
        {save.outcomes.map((outcome) => {
          const prompt = promptById(outcome.promptId);
          const tier = outcome.tier ? TIERS[outcome.tier] : null;
          const rare = prompt?.answers.find((answer) => answer.tier === 'krillion');
          return (
            <li key={outcome.promptId}>
              <span className="eyebrow">{prompt?.category}</span>
              <p>{prompt?.text}</p>
              <p>
                {outcome.answer ?? 'No answer'}{' '}
                {tier ? (
                  <span className="pill" style={{ background: tier.color, color: tier.ink }}>
                    {tier.label} · {outcome.points}
                  </span>
                ) : (
                  <span className="pill" style={{ background: '#d9d3c7', color: '#142033' }}>
                    0
                  </span>
                )}
              </p>
              {outcome.fact ? <p className="fact">{outcome.fact}</p> : null}
              {!outcome.fact && rare ? (
                open === outcome.promptId ? (
                  <p className="fact">
                    <strong>{rare.name}. </strong>
                    {rare.fact}
                  </p>
                ) : (
                  <button className="linkish" type="button" onClick={() => setOpen(outcome.promptId)}>
                    Show a rare answer
                  </button>
                )
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="sheet-back" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-head">
          <h2 id="sheet-title">{title}</h2>
          <button className="ghost" type="button" onClick={onClose} ref={closeRef}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function HowTo() {
  return (
    <>
      <p>Every day there are seven prompts, the same ones for every player. You have 25 seconds each.</p>
      <p>A wrong guess is free. Keep trying until the timer runs out. The first correct answer is the one that scores, so an obvious answer locks out a rarer one.</p>
      <table className="tiers">
        <caption className="sr-only">Points and depth for each answer tier</caption>
        <tbody>
          {TIER_ORDER.map((id) => {
            const tier = TIERS[id];
            return (
              <tr key={id}>
                <td>
                  <span className="pill" style={{ background: tier.color, color: tier.ink }}>
                    {tier.square} {tier.label}
                  </span>
                </td>
                <td>{tier.points}</td>
                <td>{formatMeters(tier.points * METERS_PER_POINT)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>Too Clever is a technicality: true, but not the spirit of the question. One in a Krillion answers are hand-picked, and they come with a fact.</p>
      <p>Spelling can be a little off. Capitalization, “the”, and punctuation are ignored.</p>
      <p>The answer list is hand-built, so a true answer that is not on it will be marked wrong. This is a fan game in the style of Krillion, and it is not affiliated with 2002 Studio.</p>
      <p>The dive resets at midnight Eastern Time. Stats are saved in this browser only.</p>
    </>
  );
}

export function StatsView({ stats }: { stats: Stats }) {
  if (stats.played === 0) {
    return <p>No finished dives on this device yet.</p>;
  }
  const average = Math.round(
    stats.history.reduce((sum, item) => sum + item.depth, 0) / stats.history.length,
  );
  return (
    <>
      <div className="stat-grid">
        <div className="stat">
          Dives
          <b>{stats.played}</b>
        </div>
        <div className="stat">
          Streak
          <b>
            {stats.currentStreak} <span className="sr-only">days, best </span>
            <small>best {stats.bestStreak}</small>
          </b>
        </div>
        <div className="stat">
          Deepest
          <b>{formatMeters(stats.bestDepth)}</b>
        </div>
        <div className="stat">
          One in a Krillion
          <b>{stats.krillions}</b>
        </div>
      </div>
      <p>Average of the recent dives: {formatMeters(average)}.</p>
      <ol className="bars">
        {stats.history.map((item) => (
          <li key={item.date}>
            <span>{item.date.slice(5)}</span>
            <span className="bar">
              <span style={{ width: `${Math.min(100, (item.depth / MAX_DEPTH) * 100)}%` }} />
            </span>
            <span>{formatMeters(item.depth)}</span>
          </li>
        ))}
      </ol>
    </>
  );
}
