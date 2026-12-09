import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  AudioLines,
  BarChart3,
  BookmarkCheck,
  Bot,
  Check,
  Menu,
  Mic,
  Play,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import ThemeToggle from '../components/common/ThemeToggle.jsx';
import '../styles/landing.css';

const questions = [
  {
    question: 'Tell me about a project you are proud of. What was your role, and what made it successful?',
    category: 'Behavioral',
  },
  {
    question: 'How do you approach a problem when the requirements are not completely clear?',
    category: 'Problem solving',
  },
  {
    question: 'What is one skill you have been working to improve recently?',
    category: 'Growth',
  },
  {
    question: 'How would you explain a difficult idea to a teammate who is new to it?',
    category: 'Communication',
  },
  {
    question: 'Tell me about a time you had to change your plan after getting new information.',
    category: 'Situational',
  },
  {
    question: 'What would you like to learn in your next role?',
    category: 'Motivation',
  },
];

function Brand({ compact = false }) {
  return (
    <Link className={`landing-brand${compact ? ' landing-brand-compact' : ''}`} to="/" aria-label="IntelliMock home">
      <span className="landing-brand-mark" aria-hidden="true"><AudioLines size={19} strokeWidth={2.4} /></span>
      <span>IntelliMock</span>
    </Link>
  );
}

function Header({ isAuthenticated, appPath }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="landing-header">
      <div className="landing-header-inner">
        <Brand />
        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="landing-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav id="landing-navigation" className={`landing-nav${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
          <a href="#home" onClick={closeMenu}>Home</a>
          <a href="#get-started" onClick={closeMenu}>How it works</a>
          <a href="#get-started" onClick={closeMenu}>Features</a>
          <a href="#get-started" onClick={closeMenu}>Interview practice</a>
          <a href="#get-started" onClick={closeMenu}>Pricing</a>
          <div className="landing-nav-mobile-actions">
            <Link className="landing-login" to={isAuthenticated ? '/app' : '/login'} onClick={closeMenu}>
              {isAuthenticated ? 'My workspace' : 'Log in'}
            </Link>
            <ThemeToggle className="landing-theme-toggle" />
            <Link className="landing-button landing-button-primary" to={appPath} onClick={closeMenu}>
              Get started <ArrowRight size={16} />
            </Link>
          </div>
        </nav>
        <div className="landing-header-actions">
          <ThemeToggle className="landing-theme-toggle" />
          <Link className="landing-login" to={isAuthenticated ? '/app' : '/login'}>
            {isAuthenticated ? 'My workspace' : 'Log in'}
          </Link>
          <Link className="landing-button landing-button-primary landing-button-small" to={appPath}>
            Get started <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </header>
  );
}

function InterviewPreview({ appPath }) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const currentQuestion = questions[questionIndex];

  return (
    <div className="interview-preview-card" aria-label="Interactive interview preview">
      <div className="preview-topbar">
        <div className="preview-title-wrap">
          <span className="preview-live-dot" />
          <span>Interview room</span>
        </div>
        <span className="preview-session-tag"><span /> Practice session</span>
      </div>
      <div className="preview-content">
        <div className="preview-interviewer">
          <div className="preview-avatar">
            <span className="avatar-glow" />
            <Bot size={32} strokeWidth={1.6} />
          </div>
          <div className="preview-interviewer-copy">
            <strong>Your AI interview agent</strong>
            <span>Ready to guide your practice</span>
          </div>
          <span className="preview-online"><i /> Online</span>
        </div>
        <div className="preview-question">
          <div className="preview-question-meta">
            <span>{currentQuestion.category}</span>
            <span>Question {questionIndex + 1} <span className="preview-of">of {questions.length}</span></span>
          </div>
          <h2>{currentQuestion.question}</h2>
        </div>
        <div className="preview-agent-card">
          <span className="preview-agent-icon"><Sparkles size={16} /></span>
          <span className="preview-agent-copy"><strong>AI agent</strong><span>Personalized questions, thoughtful feedback</span></span>
          <span className="preview-agent-status">Ready</span>
        </div>
        <div className="preview-controls">
          <span className="preview-next-label">Explore another question</span>
          <button
            type="button"
            className="preview-next-button"
            aria-label="Next sample question"
            onClick={() => setQuestionIndex((index) => (index + 1) % questions.length)}
          >
            <ArrowRight size={18} />
          </button>
        </div>
        <div className="preview-transcript">
          <span className="transcript-indicator"><AudioLines size={14} /></span>
          <span>Your agent helps you practice one answer at a time.</span>
        </div>
      </div>
      <div className="preview-bottom">
        <div className="preview-progress-label"><span>Session progress</span><strong>{questionIndex + 1} / {questions.length}</strong></div>
        <div className="preview-progress-track"><span style={{ width: `${((questionIndex + 1) / questions.length) * 100}%` }} /></div>
        <Link to={appPath} className="preview-end-link">Open your practice space <ArrowRight size={14} /></Link>
      </div>
      <div className="floating-note floating-note-top"><span className="note-icon"><Sparkles size={15} /></span><span><b>Thoughtful feedback</b><small>After every session</small></span></div>
      <div className="floating-note floating-note-bottom"><span className="note-check"><Check size={14} /></span><span><b>Practice at your pace</b><small>One answer at a time</small></span></div>
    </div>
  );
}

export default function HomePage() {
  const { status } = useAuth();
  const isAuthenticated = status === 'authenticated';
  const appPath = isAuthenticated ? '/setup' : '/register';

  return (
    <div className="landing-page" id="home">
      <Header isAuthenticated={isAuthenticated} appPath={appPath} />
      <main>
        <section className="landing-hero">
          <div className="hero-ambient hero-ambient-one" />
          <div className="hero-ambient hero-ambient-two" />
          <div className="landing-container hero-grid">
            <div className="hero-copy">
              <div className="hero-kicker"><span className="kicker-spark"><Sparkles size={14} /></span> A calmer way to prepare</div>
              <h1>Practice smarter.<br /><span>Interview better.</span><br />Get hired.</h1>
              <p className="hero-description">Experience realistic AI-powered mock interviews, improve your communication skills, and receive instant feedback to become interview-ready.</p>
              <div className="hero-actions">
                <Link className="landing-button landing-button-primary landing-button-large" to={appPath}>Start free interview <ArrowRight size={17} /></Link>
                <a className="landing-button landing-button-secondary landing-button-large" href="#get-started"><span className="explore-play"><Play size={12} fill="currentColor" /></span> Explore features</a>
              </div>
              <div className="hero-trust-row"><span><Check size={14} /> Practice at your pace</span><span className="trust-divider" /><span><ShieldCheck size={15} /> Your progress, your way</span></div>
            </div>
            <div className="hero-visual">
              <div className="hero-visual-orbit orbit-one" />
              <div className="hero-visual-orbit orbit-two" />
              <InterviewPreview appPath={appPath} />
            </div>
          </div>
          <a href="#get-started" className="hero-scroll-hint"><span /> Scroll to explore</a>
        </section>

        <section className="trust-strip" aria-label="Product highlights">
          <div className="landing-container trust-strip-inner">
            <span className="trust-strip-label">Made for every step of your prep</span>
            <span><Mic size={16} /> Voice or text practice</span>
            <span><BarChart3 size={16} /> Useful progress insights</span>
            <span><BookmarkCheck size={16} /> Feedback you can revisit</span>
          </div>
        </section>

        <section className="landing-cta-section" id="get-started">
          <div className="cta-shape cta-shape-one" /><div className="cta-shape cta-shape-two" />
          <div className="landing-container cta-content"><span className="cta-kicker"><Sparkles size={14} /> EVERY GOOD ANSWER STARTS SOMEWHERE</span><h2>Your dream job<br />starts with practice.</h2><p>Build confidence, improve your skills and prepare for your next interview with AI.</p><Link to={appPath} className="landing-button landing-button-white">Start your free interview <ArrowRight size={17} /></Link><span className="cta-reassurance"><ShieldCheck size={14} /> Your practice journey, one step at a time</span></div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="landing-container footer-main">
          <div className="footer-brand-column"><Brand compact /><p>Thoughtful AI-powered practice to help you feel more prepared for what’s next.</p><div className="footer-socials"><a href="https://www.linkedin.com/" aria-label="LinkedIn" target="_blank" rel="noreferrer">in</a><a href="https://www.instagram.com/" aria-label="Instagram" target="_blank" rel="noreferrer"><span className="instagram-glyph">◎</span></a><a href="https://x.com/" aria-label="X" target="_blank" rel="noreferrer">𝕏</a></div></div>
          <div className="footer-link-column"><strong>Explore</strong><a href="#get-started">Features</a><a href="#get-started">How it works</a><a href="#get-started">Interview practice</a><Link to={appPath}>Get started</Link></div>
          <div className="footer-link-column"><strong>Company</strong><a href="#home">About us</a><a href="mailto:support@aimockinterview.app">Contact</a><a href="mailto:support@aimockinterview.app?subject=FAQs">FAQs</a></div>
          <div className="footer-link-column"><strong>Your account</strong><Link to="/login">Log in</Link><Link to="/register">Create account</Link><Link to="/app">Practice workspace</Link></div>
        </div>
        <div className="landing-container footer-bottom"><span>© {new Date().getFullYear()} IntelliMock. Made for your next step.</span><div><a href="mailto:support@aimockinterview.app?subject=Privacy%20policy">Privacy policy</a><a href="mailto:support@aimockinterview.app?subject=Terms%20and%20conditions">Terms &amp; conditions</a></div></div>
      </footer>
    </div>
  );
}
