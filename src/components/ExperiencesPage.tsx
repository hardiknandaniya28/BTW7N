interface ExperiencesPageProps {
  onNavigateCreate: () => void;
  onGoToJoin: () => void;
  prefersReducedMotion: boolean;
}

const CHAPTERS = [
  {
    index: '01 — CULTURAL EXPERIENCES',
    title: 'New worlds framed through art, perspective and shared inquiry.',
    body: 'Experiences that introduce people to new perspectives, cultures, art and creative expressions.',
    image: null,
    alt: '',
    layout: 'typographic',
  },
  {
    index: '02 — IMMERSIVE EXPERIENCES',
    title: 'Spaces you do not observe from outside—you step inside.',
    body: 'Environments and installations that allow people to enter, interact with and become part of something.',
    image: '/images/exp-immersive-light.jpg',
    alt: 'Monumental dark concrete exhibition space pierced by volumetric beams of crisp white architectural light',
    layout: 'fullbleed',
  },
  {
    index: '03 — LIVE EXPERIENCES',
    title: 'Presence, sound and cinema in one shared pulse.',
    body: 'Gatherings, performances, music, screenings and events that bring people together.',
    image: '/images/exp-live-gathering.jpg',
    alt: 'Intimate live audiovisual performance and cinema projection inside a raw architectural hall',
    layout: 'asymmetric-right',
  },
  {
    index: '04 — UNEXPECTED CONNECTIONS',
    title: 'Collisions between minds that rarely share the same room.',
    body: 'Experiences that connect people from different backgrounds, interests and creative disciplines.',
    image: '/images/exp-cultural-connection.jpg',
    alt: 'Eclectic group of creators in close conversation around an illuminated stone table in a concrete pavilion',
    layout: 'asymmetric-left',
  },
  {
    index: '05 — ORIGINAL PROJECTS',
    title: 'Culture initiated from scratch.',
    body: 'Our own cultural experiments, collaborations and original creative productions.',
    image: null,
    alt: '',
    layout: 'monument',
  },
] as const;

export function ExperiencesPage({
  onNavigateCreate,
  onGoToJoin,
  prefersReducedMotion,
}: ExperiencesPageProps) {
  return (
    <article
      className={`wall-page wall-page--experiences ${
        prefersReducedMotion ? 'wall-page--reduced' : ''
      }`}
    >
      {/* Hero */}
      <header className="wp-hero wp-hero--experiences">
        <div className="wp-hero__copy">
          <p className="wp-kicker">02 / LEFT WALL · CULTURAL &amp; SPATIAL AMBITION</p>
          <h1 className="wp-display-title">EXPERIENCES</h1>
          <p className="wp-statement">
            WE BELIEVE GREAT EXPERIENCES CAN CHANGE THE WAY PEOPLE SEE, FEEL AND CONNECT
            WITH THE WORLD.
          </p>
          <p className="wp-sublead">
            We bring together unconventional combinations of people, ideas, disciplines
            and environments to create experiences that go beyond the ordinary. From
            intimate gatherings to large-scale cultural projects, we want to create
            moments that people don&apos;t just attend — they remember.
          </p>
        </div>

        <figure className="wp-hero__fullbleed">
          <img
            src="/images/exp-immersive-light.jpg"
            alt="Volumetric light shafts inside a dark brutalist cultural hall"
            className="wp-media-img"
            loading="eager"
          />
        </figure>
      </header>

      {/* Moving Editorial Typographic Stream */}
      <div className="exp-marquee" aria-hidden="true">
        <div className="exp-marquee__track">
          <span>WE WANT TO CREATE GREAT EXPERIENCES</span>
          <span>·</span>
          <span>CULTURAL</span>
          <span>·</span>
          <span>IMMERSIVE</span>
          <span>·</span>
          <span>LIVE</span>
          <span>·</span>
          <span>UNEXPECTED CONNECTIONS</span>
          <span>·</span>
          <span>ORIGINAL PROJECTS</span>
          <span>·</span>
          <span>WE WANT TO CREATE GREAT EXPERIENCES</span>
          <span>·</span>
          <span>CULTURAL</span>
          <span>·</span>
          <span>IMMERSIVE</span>
          <span>·</span>
        </div>
      </div>

      {/* 5 Philosophical Chapters */}
      <div className="exp-chapters">
        {CHAPTERS.map((chapter) => (
          <section
            key={chapter.index}
            className={`exp-chapter exp-chapter--${chapter.layout}`}
          >
            <div className="exp-chapter__text">
              <span className="wp-section__num">{chapter.index}</span>
              <h2 className="exp-chapter__title">{chapter.title}</h2>
              <p className="exp-chapter__body">{chapter.body}</p>
            </div>

            {chapter.image && (
              <figure className="exp-chapter__figure">
                <img
                  src={chapter.image}
                  alt={chapter.alt}
                  className="wp-media-img"
                  loading="eager"
                />
              </figure>
            )}
          </section>
        ))}
      </div>

      {/* Closing Ambition Bridge */}
      <section className="wp-section wp-closing" aria-label="experiences closing">
        <div className="wp-closing__inner">
          <span className="wp-section__num">BEYOND THE ORDINARY</span>
          <h2 className="wp-closing__headline">
            Moments engineered to linger long after the lights come back up.
          </h2>
          <p className="wp-closing__body">
            Everything we stage draws directly from the creators, tools, and studios
            inside BTW7N—turning experimentation into lived cultural memory.
          </p>

          <div className="wp-closing__actions">
            <button
              type="button"
              className="wp-action-link"
              onClick={onNavigateCreate}
            >
              Enter Create (Tools &amp; Spaces) →
            </button>
            <button
              type="button"
              className="wp-action-link wp-action-link--secondary"
              onClick={onGoToJoin}
            >
              Join BTW7N →
            </button>
          </div>
        </div>
      </section>
    </article>
  );
}

