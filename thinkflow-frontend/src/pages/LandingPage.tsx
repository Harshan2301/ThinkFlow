import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  ListChecks,
  Mic,
  PencilLine,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/Logo';
import Reveal from '../components/Reveal';
import HeroSignal from '../components/HeroSignal';
import { PriorityChip } from '../components/StatusPill';

const METHODS = [
  {
    num: '01',
    icon: Mic,
    title: 'Speak your mind',
    text: 'Open the recorder, press the amber button, and just talk. Rambles welcome — every note gets up to sixty seconds.',
  },
  {
    num: '02',
    icon: Sparkles,
    title: 'Let it distill',
    text: 'Whisper transcribes every word, then a large language model pulls the summary, the key points, and the real action items.',
  },
  {
    num: '03',
    icon: ListChecks,
    title: "Act on what's left",
    text: 'Tasks arrive with priorities and deadlines. Edit the transcript, re-run the analysis, and tick things off as you go.',
  },
];

const FLOW_STAGES = [
  {
    num: '01',
    title: 'Capture',
    text: 'One press, up to a minute of audio straight from your browser microphone.',
  },
  {
    num: '02',
    title: 'Transcribe',
    text: 'Speech becomes text, with a confidence score you can inspect.',
  },
  {
    num: '03',
    title: 'Analyze',
    text: 'Summary, key points, priorities, and deadlines — extracted together.',
  },
  {
    num: '04',
    title: 'Review',
    text: 'Everything stays editable. Fix a word, re-analyze, tick off a task.',
  },
];

const CRAFT_ROWS = [
  {
    icon: ShieldCheck,
    title: 'Private by default',
    text: 'Your notes, audio, and tasks live behind your own sign-in. The API token stays in your browser and only ever talks to ThinkFlow.',
  },
  {
    icon: PencilLine,
    title: 'Transcripts you can edit',
    text: "Whisper doesn't always hear it your way. Fix a name or a piece of jargon, save it, and the record updates.",
  },
  {
    icon: RefreshCw,
    title: 'Re-analyze on demand',
    text: 'Tweak the transcript and rerun the analysis to refresh the summary, the key points, and the tasks.',
  },
  {
    icon: CalendarClock,
    title: 'Deadlines that stay honest',
    text: "Due dates read relative to today — “Today · 5:00 PM”, “Tomorrow”, “2d overdue” — so nothing hides behind a date.",
  },
  {
    icon: SlidersHorizontal,
    title: 'Priorities that mean something',
    text: 'Low, medium, high, urgent. Every task gets a level, you can change it, and the urgent ones float to the top of your day.',
  },
];

const LandingPage = () => {
  const { isAuthenticated } = useAuth();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const primaryTo = isAuthenticated ? '/dashboard' : '/register';
  const primaryLabel = isAuthenticated ? 'Open your workspace' : 'Start recording — it’s free';

  return (
    <div className="lp">
      <header className={`lp-nav${scrolled ? ' is-scrolled' : ''}`}>
        <div className="lp-nav-inner">
          <Link to="/" aria-label="ThinkFlow home">
            <Logo />
          </Link>
          <nav className="lp-links" aria-label="Sections">
            <a className="lp-link" href="#how">
              How it works
            </a>
            <a className="lp-link" href="#flow">
              The flow
            </a>
            <a className="lp-link" href="#craft">
              Craft
            </a>
          </nav>
          <div className="lp-nav-actions">
            {isAuthenticated ? (
              <Link to="/dashboard" className="btn btn-primary btn-sm">
                Open workspace
                <ArrowRight size={14} className="btn-arrow" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-quiet btn-sm">
                  Sign in
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Start free
                  <ArrowRight size={14} className="btn-arrow" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-glow" aria-hidden="true" />
          <span className="eyebrow eyebrow--amber hero-eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Voice notes, set in order
          </span>
          <h1 className="hero-title">
            Say it out loud.
            <em>We’ll make it make sense.</em>
          </h1>
          <p className="hero-sub">
            ThinkFlow turns a sixty-second voice note into a clean transcript, a sharp summary, and
            tasks with real priorities and deadlines — so thinking out loud actually moves your day
            forward.
          </p>
          <div className="hero-actions">
            <Link to={primaryTo} className="btn btn-primary btn-lg">
              {primaryLabel}
              <ArrowRight size={17} className="btn-arrow" aria-hidden="true" />
            </Link>
            <a href="#how" className="btn btn-ghost btn-lg">
              See how it works
            </a>
          </div>
          <div className="hero-notes">
            <span>Live transcription</span>
            <span>Summary &amp; key points</span>
            <span>Tasks with deadlines</span>
          </div>
          <HeroSignal className="hero-signal" />
        </section>

        <section className="lp-preview" aria-label="Product preview">
          <Reveal>
            <div className="preview-frame">
              <div className="preview-bar">
                <span className="preview-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="preview-label">Spoken note · a Tuesday stand-up</span>
              </div>
              <div className="preview-grid">
                <div className="preview-col">
                  <div className="preview-col-label">
                    <Mic size={13} aria-hidden="true" />
                    Transcript
                  </div>
                  <p className="preview-quote">
                    “Okay so for the launch — we’re shipping Thursday, but the{' '}
                    <mark>pricing page</mark> still needs sign-off from Maya before then. Someone
                    should also book the dentist, my crown’s been… anyway, and I need to send the
                    quarterly report to Priya by five.”
                  </p>
                </div>
                <div className="preview-col">
                  <div className="preview-col-label">
                    <Sparkles size={13} aria-hidden="true" />
                    Summary
                  </div>
                  <p className="preview-summary-text">
                    The launch is set for Thursday, with the pricing page waiting on Maya’s sign-off.
                    A personal errand and a hard 5:00 PM deadline for the quarterly report round out
                    the note.
                  </p>
                  <ul className="preview-kp">
                    <li>Launch moves forward on Thursday</li>
                    <li>Pricing page needs Maya’s approval first</li>
                    <li>Quarterly report due to Priya at 5:00 PM today</li>
                  </ul>
                </div>
                <div className="preview-col">
                  <div className="preview-col-label">
                    <ListChecks size={13} aria-hidden="true" />
                    Action items
                  </div>
                  <div className="preview-tasks">
                    <div className="preview-task">
                      <span className="preview-task-box" aria-hidden="true" />
                      <div className="preview-task-body">
                        <div className="preview-task-desc">Get pricing page sign-off from Maya</div>
                        <div className="preview-task-meta">
                          <PriorityChip priority="HIGH" />
                          <span className="preview-task-due">Tomorrow · 10:00 AM</span>
                        </div>
                      </div>
                    </div>
                    <div className="preview-task">
                      <span className="preview-task-box" aria-hidden="true" />
                      <div className="preview-task-body">
                        <div className="preview-task-desc">Book dentist appointment</div>
                        <div className="preview-task-meta">
                          <PriorityChip priority="MEDIUM" />
                          <span className="preview-task-due">Sat · 9:00 AM</span>
                        </div>
                      </div>
                    </div>
                    <div className="preview-task">
                      <span className="preview-task-box" aria-hidden="true" />
                      <div className="preview-task-body">
                        <div className="preview-task-desc">Send quarterly report to Priya</div>
                        <div className="preview-task-meta">
                          <PriorityChip priority="URGENT" />
                          <span className="preview-task-due">Today · 5:00 PM</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        <section className="lp-section" id="how">
          <Reveal>
            <div className="lp-section-head">
              <span className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                The method
              </span>
              <h2 className="lp-h2">
                Talk for a minute.
                <br />
                Get back <em>an ordered day.</em>
              </h2>
              <p className="lp-lead">
                No templates to pick, no prompt to write, no workflow to build. One press starts a
                three-step pipeline that ends with something you can act on.
              </p>
            </div>
          </Reveal>
          <div className="method-grid">
            {METHODS.map((method, index) => {
              const Icon = method.icon;
              return (
                <Reveal key={method.num} className="method-step" delay={index * 90}>
                  <div className="method-top">
                    <span className="method-num">{method.num}</span>
                    <span className="method-glyph" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                  </div>
                  <h3 className="method-title">{method.title}</h3>
                  <p className="method-text">{method.text}</p>
                </Reveal>
              );
            })}
          </div>
        </section>

        <section className="flow-band" id="flow">
          <div className="flow-inner">
            <Reveal>
              <div className="flow-head">
                <div>
                  <span className="eyebrow">
                    <span className="eyebrow-dot" aria-hidden="true" />
                    The flow
                  </span>
                  <h2 className="lp-h2">
                    Four quiet steps.
                    <br />
                    <em>Zero busywork.</em>
                  </h2>
                </div>
                <p className="lp-lead">
                  Nothing to configure. Press record and the pipeline runs — you can watch each stage
                  land in real time.
                </p>
              </div>
            </Reveal>
            <div className="flow-stages">
              {FLOW_STAGES.map((stage, index) => (
                <Reveal key={stage.num} className="flow-stage" delay={index * 80}>
                  <span className="flow-stage-num">{stage.num}</span>
                  <h3 className="flow-stage-title">{stage.title}</h3>
                  <p className="flow-stage-text">{stage.text}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section" id="craft">
          <div className="craft-grid">
            <Reveal className="craft-sticky">
              <span className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                Craft
              </span>
              <h2 className="lp-h2">
                Details you’ll
                <br />
                <em>actually feel.</em>
              </h2>
              <p className="lp-lead">
                Less of a tool, more of a habit. Every part of ThinkFlow is built to make the next
                note feel effortless.
              </p>
            </Reveal>
            <div className="craft-list">
              {CRAFT_ROWS.map((row, index) => {
                const Icon = row.icon;
                return (
                  <Reveal key={row.title} className="craft-row" delay={index * 60}>
                    <span className="craft-icon" aria-hidden="true">
                      <Icon size={19} />
                    </span>
                    <div>
                      <h3 className="craft-title">{row.title}</h3>
                      <p className="craft-text">{row.text}</p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        <section className="statement">
          <Reveal>
            <div className="statement-inner">
              <p className="statement-text">
                Your voice is the fastest input <em>you own.</em>
              </p>
              <p className="statement-sub">
                Typing is a bottleneck between the thought and the plan. ThinkFlow closes that gap —
                without making you write a prompt, pick a template, or learn a workflow.
              </p>
            </div>
          </Reveal>
        </section>

        <section className="lp-cta">
          <Reveal>
            <h2 className="lp-cta-title">
              Stop typing what
              <br />
              <em>you already know.</em>
            </h2>
            <p className="lp-cta-sub">
              Record your first note in the next thirty seconds. See what comes back.
            </p>
            <div className="hero-actions">
              <Link to={primaryTo} className="btn btn-primary btn-lg">
                {isAuthenticated ? 'Open your workspace' : 'Create your free account'}
                <ArrowRight size={17} className="btn-arrow" aria-hidden="true" />
              </Link>
              {!isAuthenticated && (
                <Link to="/login" className="btn btn-ghost btn-lg">
                  Sign in
                </Link>
              )}
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="footer-inner">
          <div className="footer-grid">
            <div>
              <Logo />
              <p className="footer-brand-text">
                A calmer way to turn spoken thoughts into transcripts, summaries, and tasks you
                actually finish.
              </p>
            </div>
            <div>
              <div className="footer-col-title">Product</div>
              <div className="footer-links">
                <a href="#how">How it works</a>
                <a href="#flow">The flow</a>
                <a href="#craft">Craft</a>
              </div>
            </div>
            <div>
              <div className="footer-col-title">Workspace</div>
              <div className="footer-links">
                <Link to="/record">Record a note</Link>
                <Link to="/results">AI results</Link>
                <Link to="/tasks">Tasks</Link>
              </div>
            </div>
            <div>
              <div className="footer-col-title">Account</div>
              <div className="footer-links">
                <Link to="/login">Sign in</Link>
                <Link to="/register">Create account</Link>
                <Link to="/">Home</Link>
              </div>
            </div>
          </div>
          <div className="footer-mark">
            <span className="footer-word" aria-hidden="true">
              ThinkFlow
            </span>
            <div className="footer-bottom">
              <span>© 2026 ThinkFlow</span>
              <span>Spoken thoughts, set in order</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
