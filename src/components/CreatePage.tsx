interface CreatePageProps {
  onNavigateExperiences: () => void;
  onGoToJoin: () => void;
  prefersReducedMotion: boolean;
}

const TOOL_DIRECTIONS = [
  {
    index: '01.1',
    title: 'Photography Equipment',
    status: 'Intended capability',
    detail:
      'Planned access to medium-format, full-frame, and tactile optical kits structured for editorial and experimental portraiture.',
  },
  {
    index: '01.2',
    title: 'Video & Filmmaking',
    status: 'Intended capability',
    detail:
      'Modular cinema camera packages, prime glass, and movement support systems envisioned for narrative and visual studies.',
  },
  {
    index: '01.3',
    title: 'Lighting & Modifiers',
    status: 'Intended capability',
    detail:
      'Continuous tungsten, daylight arrays, haze, and sculptural shaping modifiers to control atmosphere with intention.',
  },
  {
    index: '01.4',
    title: 'Audio & Sound',
    status: 'Intended capability',
    detail:
      'Field recorders, vocal condensers, spatial monitoring, and tactile synthesis hardware for original sound design.',
  },
  {
    index: '01.5',
    title: 'Production Technology',
    status: 'Intended capability',
    detail:
      'Projection hardware, real-time capture workflows, and physical-digital bridging tools for installations and live media.',
  },
  {
    index: '01.6',
    title: 'Digital Tools & Software',
    status: 'Intended capability',
    detail:
      'Shared editing, color, spatial audio, and generative computational stations connecting digital craft with physical making.',
  },
] as const;

const SPACE_DIRECTIONS = [
  {
    index: '02.1',
    title: 'Photography Studios',
    scope: 'Planned environment',
    detail:
      'Clean cyclorama and adaptable daylight or blackout bays sized for focused still image-making.',
  },
  {
    index: '02.2',
    title: 'Film & Video Spaces',
    scope: 'Planned environment',
    detail:
      'Acoustically treated soundstages with overhead rigging grids for controlled set builds and moving-image shoots.',
  },
  {
    index: '02.3',
    title: 'Audio & Recording',
    scope: 'Planned environment',
    detail:
      'Isolated listening, vocal tracking, and score-writing rooms built for intimate acoustic clarity.',
  },
  {
    index: '02.4',
    title: 'Creative Workshops',
    scope: 'Planned environment',
    detail:
      'Long concrete fabrication and prototyping benches where physical objects, hardware, and experiments take shape.',
  },
  {
    index: '02.5',
    title: 'Collaborative Workspaces',
    scope: 'Planned environment',
    detail:
      'Open editorial tables and quiet project rooms bringing multiple disciplines together under one roof.',
  },
  {
    index: '02.6',
    title: 'Exhibition & Event Spaces',
    scope: 'Planned environment',
    detail:
      'Blank-canvas architectural halls capable of transforming from intimate previews into full spatial showcases.',
  },
] as const;

export function CreatePage({
  onNavigateExperiences,
  onGoToJoin,
  prefersReducedMotion,
}: CreatePageProps) {
  return (
    <article
      className={`wall-page wall-page--create ${
        prefersReducedMotion ? 'wall-page--reduced' : ''
      }`}
    >
      {/* Hero */}
      <header className="wp-hero wp-hero--create">
        <div className="wp-hero__copy">
          <p className="wp-kicker">01 / RIGHT WALL · TOOLS, SPACES &amp; PRODUCTION</p>
          <h1 className="wp-display-title">CREATE</h1>
          <p className="wp-lead">A space for ideas to become real.</p>
          <p className="wp-sublead">
            We bring together the tools, spaces, resources and creative support needed to
            experiment, build and bring ambitious ideas to life.
          </p>
        </div>

        <figure className="wp-hero__media">
          <img
            src="/images/create-workshop-collab.jpg"
            alt="Multidisciplinary creators collaborating across a raw concrete production table"
            className="wp-media-img"
            loading="eager"
          />
          <figcaption className="wp-caption">
            Collaborative production environment direction — cross-disciplinary making
          </figcaption>
        </figure>
      </header>

      {/* Section 01 — TOOLS */}
      <section className="wp-section" aria-labelledby="create-tools-heading">
        <div className="wp-section__head">
          <span className="wp-section__num">01 — TOOLS</span>
          <h2 id="create-tools-heading" className="wp-section__title">
            Shared creative instruments without friction.
          </h2>
          <p className="wp-section__desc">
            Rather than functioning as a commercial rental catalog, BTW7N is shaping a
            curated toolkit framework—aligning hardware, optics, sound, and software with
            the projects that need them. Capabilities below reflect intended studio access
            currently in development.
          </p>
        </div>

        <figure className="wp-feature-figure">
          <img
            src="/images/create-tools-camera.jpg"
            alt="Cinema camera body, light meter, and condenser microphone on dark concrete bench"
            className="wp-media-img"
            loading="eager"
          />
          <figcaption className="wp-caption">
            Intended production toolkit categories — camera, optics, sound &amp; metering
          </figcaption>
        </figure>

        <div className="wp-matrix">
          {TOOL_DIRECTIONS.map((item) => (
            <div className="wp-matrix__cell" key={item.index}>
              <div className="wp-matrix__top">
                <span className="wp-matrix__idx">{item.index}</span>
                <span className="wp-matrix__tag">{item.status}</span>
              </div>
              <h3 className="wp-matrix__title">{item.title}</h3>
              <p className="wp-matrix__body">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 02 — SPACES */}
      <section className="wp-section" aria-labelledby="create-spaces-heading">
        <div className="wp-section__head">
          <span className="wp-section__num">02 — SPACES</span>
          <h2 id="create-spaces-heading" className="wp-section__title">
            Rooms engineered to adapt around an idea.
          </h2>
          <p className="wp-section__desc">
            Inspired by integrated cultural studios where production and presentation live
            side by side, BTW7N is outlining six core room archetypes—each treated as an
            open canvas rather than a fixed office. Specific venues and physical locations
            will be shared as confirmed.
          </p>
        </div>

        <figure className="wp-feature-figure wp-feature-figure--tall">
          <img
            src="/images/create-spaces-stage.jpg"
            alt="Minimalist concrete production hall with overhead truss rig and curved cyclorama wall"
            className="wp-media-img"
            loading="eager"
          />
          <figcaption className="wp-caption">
            Architectural studio direction — adaptable blank-canvas production stage
          </figcaption>
        </figure>

        <div className="wp-matrix">
          {SPACE_DIRECTIONS.map((space) => (
            <div className="wp-matrix__cell" key={space.index}>
              <div className="wp-matrix__top">
                <span className="wp-matrix__idx">{space.index}</span>
                <span className="wp-matrix__tag">{space.scope}</span>
              </div>
              <h3 className="wp-matrix__title">{space.title}</h3>
              <p className="wp-matrix__body">{space.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 03 — MAKE IT HAPPEN */}
      <section className="wp-section wp-closing" aria-labelledby="create-make-heading">
        <div className="wp-closing__inner">
          <span className="wp-section__num">03 — MAKE IT HAPPEN</span>
          <h2 id="create-make-heading" className="wp-closing__headline">
            Connecting raw intention with people, tools and form.
          </h2>
          <p className="wp-closing__body">
            Most ambitious ideas stall between conception and execution—not from lack of
            talent, but from missing the right room, collaborator, or technical bridge.
            BTW7N maps what a project demands, assembles unexpected combinations of minds,
            and pairs them with the environment to build it cleanly.
          </p>

          <div className="wp-closing__actions">
            <button
              type="button"
              className="wp-action-link"
              onClick={onGoToJoin}
            >
              Start a conversation / Join BTW7N →
            </button>
            <button
              type="button"
              className="wp-action-link wp-action-link--secondary"
              onClick={onNavigateExperiences}
            >
              Explore Experiences →
            </button>
          </div>
        </div>
      </section>
    </article>
  );
}

