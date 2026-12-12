import { FormEvent, useEffect, useRef, useState } from 'react';
import { CONTACT_EMAIL, FORM_ENDPOINT } from '../config/contact';

interface JoiningCtaProps {
  isInteractive: boolean;
  onOpenForm: () => void;
}

type PillHoverPhase = 'idle' | 'pair' | 'talk';

export function JoiningCta({ isInteractive, onOpenForm }: JoiningCtaProps) {
  const [phase, setPhase] = useState<PillHoverPhase>('idle');
  const [isPressed, setIsPressed] = useState(false);

  const timersRef = useRef<number[]>([]);
  const touchRunningRef = useRef(false);
  const lastTouchTimeRef = useRef(0);
  const lastPointerTypeRef = useRef<'mouse' | 'touch' | 'pen'>('mouse');

  const clearAllTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((item) => item !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  };

  useEffect(() => clearAllTimers, []);

  // Ensure button resets cleanly when scrolled out of interactive Belief zone
  useEffect(() => {
    if (!isInteractive) {
      clearAllTimers();
      touchRunningRef.current = false;
      setPhase('idle');
      setIsPressed(false);
    }
  }, [isInteractive]);

  const isRecentlyTouch = () => performance.now() - lastTouchTimeRef.current < 1100;

  const enterDesktopHover = () => {
    if (!isInteractive || touchRunningRef.current || isRecentlyTouch()) return;
    clearAllTimers();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setPhase('talk');
      return;
    }

    setPhase('pair');
    schedule(() => {
      setPhase('talk');
    }, 250);
  };

  const leaveDesktopHover = () => {
    if (touchRunningRef.current || isRecentlyTouch()) return;
    clearAllTimers();
    setPhase('idle');
    setIsPressed(false);
  };

  const runMobileTapSequence = () => {
    if (!isInteractive || touchRunningRef.current) return;
    touchRunningRef.current = true;
    clearAllTimers();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setPhase('talk');
      schedule(() => {
        onOpenForm();
        schedule(() => {
          setPhase('idle');
          touchRunningRef.current = false;
        }, 200);
      }, 140);
      return;
    }

    // Play full two-stage pill animation before opening the Join Us form
    setPhase('pair');
    schedule(() => {
      setPhase('talk');
      schedule(() => {
        onOpenForm();
        // Reset cleanly behind the modal overlay once it opens
        schedule(() => {
          setPhase('idle');
          touchRunningRef.current = false;
        }, 320);
      }, 620);
    }, 320);
  };

  return (
    <div
      className="belief-cta-wrap"
      style={{
        pointerEvents: isInteractive ? 'auto' : 'none',
      }}
      aria-hidden={!isInteractive}
    >
      <button
        type="button"
        className={`join-cta join-cta--${phase} ${isPressed ? 'join-cta--pressed' : ''}`}
        tabIndex={isInteractive ? 0 : -1}
        aria-label="BE PART OF IT"
        onPointerEnter={(e) => {
          lastPointerTypeRef.current =
            e.pointerType === 'touch' || e.pointerType === 'pen' ? e.pointerType : 'mouse';
          if (e.pointerType === 'mouse') {
            enterDesktopHover();
          }
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') {
            leaveDesktopHover();
          }
        }}
        onFocus={() => {
          if (!touchRunningRef.current && !isRecentlyTouch()) {
            enterDesktopHover();
          }
        }}
        onBlur={() => {
          if (!touchRunningRef.current && !isRecentlyTouch()) {
            leaveDesktopHover();
          }
        }}
        onTouchStart={() => {
          lastTouchTimeRef.current = performance.now();
          lastPointerTypeRef.current = 'touch';
        }}
        onPointerDown={(e) => {
          setIsPressed(true);
          if (e.pointerType !== 'mouse') {
            lastTouchTimeRef.current = performance.now();
            lastPointerTypeRef.current = e.pointerType === 'pen' ? 'pen' : 'touch';
          } else {
            lastPointerTypeRef.current = 'mouse';
          }
        }}
        onPointerUp={() => setIsPressed(false)}
        onPointerCancel={() => setIsPressed(false)}
        onClick={() => {
          if (!isInteractive) return;
          setIsPressed(false);

          const hasFineHover =
            typeof window !== 'undefined' &&
            window.matchMedia('(hover: hover) and (pointer: fine)').matches;
          const isTouchInteraction =
            lastPointerTypeRef.current !== 'mouse' || isRecentlyTouch() || !hasFineHover;

          if (isTouchInteraction) {
            runMobileTapSequence();
            return;
          }

          clearAllTimers();
          setPhase('idle');
          onOpenForm();
        }}
      >
        {/* Default centered CTA text */}
        <span className="join-cta__default" aria-hidden="true">
          BE PART OF IT
        </span>

        {/* Monochrome circular BTW7N emblem avatar */}
        <span className="join-cta__avatar" aria-hidden="true">
          <span className="join-cta__avatar-ring" />
          <span className="join-cta__avatar-mark">BTW7N</span>
        </span>

        {/* Brief pairing symbol between avatar and YOU */}
        <span className="join-cta__plus" aria-hidden="true">
          +
        </span>

        {/* White circular YOU badge */}
        <span className="join-cta__you" aria-hidden="true">
          YOU
        </span>

        {/* Final settled hover label */}
        <span className="join-cta__talk" aria-hidden="true">
          Let&apos;s talk!
        </span>
      </button>
    </div>
  );
}

interface JoiningFormModalProps {
  isMobile: boolean;
  isFormOpen: boolean;
  onCloseForm: () => void;
}

export function JoiningSection({
  isMobile,
  isFormOpen,
  onCloseForm,
}: JoiningFormModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [practice, setPractice] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Allow Escape key to return cleanly to the Belief page
  useEffect(() => {
    if (!isFormOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onCloseForm();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFormOpen, onCloseForm]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPractice = practice.trim();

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

    setSubmitting(true);
    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          practice: trimmedPractice,
          consent: true,
          company: honeypot,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        const contactHint = CONTACT_EMAIL ? ` or write to ${CONTACT_EMAIL}` : '';
        setError(
          data.error ||
          `could not send right now. your note is still here — please retry${contactHint}.`,
        );
        return;
      }

      setSubmitted(true);
    } catch {
      const contactHint = CONTACT_EMAIL ? ` or write to ${CONTACT_EMAIL}` : '';
      setError(
        `connection failed. your text has been preserved — please retry in a moment${contactHint}.`,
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
      setSubmitted(false);
    }
    setError(null);
    onCloseForm();
  };

  return (
    <div
      className={`join-form-overlay ${isFormOpen ? 'join-form-overlay--open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="join us"
      aria-hidden={!isFormOpen}
    >
      <div className="join-form-shell">
        <h2 className="join-focal__headline">
          there is more to explore.
          <br />
          come be part of it.
        </h2>

        {isFormOpen && !submitted && (
          <form className="join-form" onSubmit={handleSubmit} noValidate>
            {/* Offscreen honeypot field for automated spam filtering (readOnly until focused prevents browser autofill false positives) */}
            <div className="form-honeypot" aria-hidden="true">
              <label htmlFor="studio-extra-check">leave blank</label>
              <input
                id="studio-extra-check"
                name="hp_extra_check"
                type="text"
                tabIndex={-1}
                autoComplete="new-password"
                readOnly
                value={honeypot}
                onFocus={(e) => {
                  e.currentTarget.readOnly = false;
                }}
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
              We're glad you found your way here. We've got your note, and we're looking forward to getting to know you and seeing what we might create together.
            </p>
            <div className="handoff-state__actions">
              <button type="button" className="quiet-link" onClick={handleReset}>
                return to canvas
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
