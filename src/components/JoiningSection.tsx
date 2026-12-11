import { FormEvent, useEffect, useState } from 'react';
import { CONTACT_EMAIL, FORM_ENDPOINT } from '../config/contact';

interface JoiningCtaProps {
  isInteractive: boolean;
  onOpenForm: () => void;
}

export function JoiningCta({ isInteractive, onOpenForm }: JoiningCtaProps) {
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
        className="join-cta"
        tabIndex={isInteractive ? 0 : -1}
        onClick={onOpenForm}
      >
        <span className="join-cta__label">Be part of it.</span>
        <span className="join-cta__arrow" aria-hidden="true">
          ↗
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
  const [explore, setExplore] = useState('');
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
      setExplore('');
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
