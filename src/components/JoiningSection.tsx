import { FormEvent, useState } from 'react';
import { CONTACT_EMAIL, FORM_ENDPOINT } from '../config/contact';
import { PointerOffset } from '../hooks/usePointerParallax';
import { computeScrollMotion } from '../utils/math';

interface JoiningSectionProps {
  scrollProgress: number;
  pointerOffset: PointerOffset;
  isMobile: boolean;
  prefersReducedMotion: boolean;
  isFormOpen: boolean;
  onOpenForm: () => void;
  onCloseForm: () => void;
  onEnsureScrolledToJoin: () => void;
}

const JOIN_FOCAL_SCROLL = {
  enterStart: 0.78,
  enterEnd: 0.96,
  exitStart: 1,
  exitEnd: 1,
  scrollDrift: { x: 0, y: 36 },
};

export function JoiningSection({
  scrollProgress,
  pointerOffset,
  isMobile,
  prefersReducedMotion,
  isFormOpen,
  onOpenForm,
  onCloseForm,
  onEnsureScrolledToJoin,
}: JoiningSectionProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [practice, setPractice] = useState('');
  const [explore, setExplore] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const { opacity, driftX, driftY } = computeScrollMotion(
    'join',
    scrollProgress,
    JOIN_FOCAL_SCROLL,
  );

  const px = isMobile || prefersReducedMotion || isFormOpen ? 0 : pointerOffset.x * 6;
  const py = isMobile || prefersReducedMotion || isFormOpen ? 0 : pointerOffset.y * 4;
  const ty = (prefersReducedMotion ? 0 : driftY) + py;
  const tx = (prefersReducedMotion ? 0 : driftX) + px;

  const isInteractive = opacity > 0.35;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPractice = practice.trim();
    const trimmedExplore = explore.trim();

    if (!trimmedName) {
      setError('please share your name.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('a valid email address helps us reply.');
      return;
    }
    if (!trimmedPractice) {
      setError('share briefly what you do, know, make, or study.');
      return;
    }
    if (!trimmedExplore) {
      setError('tell us what you want to explore or why you want to connect.');
      return;
    }
    if (!consent) {
      setError('please confirm that we may store your note privately to reply.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          practice: trimmedPractice,
          explore: trimmedExplore,
          consent,
          company: honeypot,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(
          data.error ||
            `could not send right now. your note is still here — please retry or write to ${CONTACT_EMAIL}.`,
        );
        return;
      }

      setSubmitted(true);
    } catch {
      setError(
        `connection failed. your text has been preserved — please retry in a moment or write to ${CONTACT_EMAIL}.`,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    if (submitted) {
      setName('');
      setEmail('');
      setPractice('');
      setExplore('');
      setConsent(false);
      setSubmitted(false);
    }
    setError(null);
    onCloseForm();
  };

  return (
    <section
      aria-label="joining"
      className={`join-focal ${isFormOpen ? 'join-focal--shifted' : ''}`}
      style={{
        opacity,
        transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`,
        pointerEvents: isInteractive ? 'auto' : 'none',
      }}
      aria-hidden={!isInteractive}
    >
      <h2 className="join-focal__headline">
        there is more to explore.
        <br />
        come be part of it.
      </h2>

      {!isFormOpen && (
        <>
          <p className="join-focal__sub">
            whatever you know, whatever you practice, whatever you imagine — bring
            your perspective to what doesn&apos;t exist yet.
          </p>

          <button
            type="button"
            className="join-cta"
            tabIndex={isInteractive ? 0 : -1}
            onFocus={onEnsureScrolledToJoin}
            onClick={() => {
              onEnsureScrolledToJoin();
              onOpenForm();
            }}
          >
            <span className="join-cta__label">be part of it.</span>
            <span className="join-cta__arrow" aria-hidden="true">
              →
            </span>
          </button>
        </>
      )}

      {isFormOpen && !submitted && (
        <form className="join-form" onSubmit={handleSubmit} noValidate>
          {/* Offscreen honeypot field for basic automated spam filtering */}
          <div className="form-honeypot" aria-hidden="true">
            <label htmlFor="join-company">company</label>
            <input
              id="join-company"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="join-name">
              name
            </label>
            <input
              id="join-name"
              className="form-input"
              type="text"
              autoComplete="name"
              placeholder="your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus={!isMobile}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="join-email">
              email
            </label>
            <input
              id="join-email"
              className="form-input"
              type="email"
              autoComplete="email"
              placeholder="you@domain.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="join-practice">
              what do you do, know, make, or study?
            </label>
            <input
              id="join-practice"
              className="form-input"
              type="text"
              placeholder="your language, craft, or curiosity"
              value={practice}
              onChange={(e) => setPractice(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="join-explore">
              why connect / what would you like to explore?
            </label>
            <textarea
              id="join-explore"
              className="form-textarea"
              rows={2}
              placeholder="a thought, a question, or an unfinished idea"
              value={explore}
              onChange={(e) => setExplore(e.target.value)}
            />
          </div>

          <label className="form-consent">
            <input
              type="checkbox"
              className="form-consent__checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span className="form-consent__text">
              stored privately for studio review and reply only — never shared
              publicly.
            </span>
          </label>

          {error && (
            <p className="form-error" role="status">
              {error}
            </p>
          )}

          <div className="form-actions">
            <button type="submit" className="form-submit" disabled={submitting}>
              {submitting ? 'sending...' : 'open conversation.'}
            </button>
            <button type="button" className="quiet-link" onClick={handleReset}>
              not yet
            </button>
          </div>
        </form>
      )}

      {isFormOpen && submitted && (
        <div className="handoff-state" role="status">
          <p className="handoff-state__title">received.</p>
          <p className="handoff-state__body">
            thank you for opening this conversation. your note has been stored
            privately for review.
          </p>
          <div className="handoff-state__actions">
            <button type="button" className="quiet-link" onClick={handleReset}>
              return to canvas
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
