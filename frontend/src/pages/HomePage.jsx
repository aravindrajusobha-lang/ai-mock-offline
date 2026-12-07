import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowDownRight,
  ArrowRight,
  AudioLines,
  BarChart3,
  BookmarkCheck,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Code2,
  FileText,
  Lightbulb,
  Menu,
  Mic,
  MicOff,
  Play,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  UserRound,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import ThemeToggle from '../components/common/ThemeToggle.jsx';
import '../styles/landing.css';

const features = [
  {
    icon: AudioLines,
    title: 'AI mock interviews',
    copy: 'Practice with thoughtful, role-relevant questions in a calm, realistic interview flow.',
  },
  {
    icon: Sparkles,
    title: 'Real-time AI feedback',
    copy: 'Get clear feedback after each answer, with practical ways to make your next one stronger.',
  },
  {
    icon: BarChart3,
    title: 'Performance analytics',
    copy: 'See your scores and progress over time, so your next practice has a clear focus.',
  },
  {
    icon: Code2,
    title: 'Technical practice',
    copy: 'Work through technical concepts and explain your thinking out loud, one prompt at a time.',
  },
  {
    icon: BriefcaseBusiness,
    title: 'HR interview prep',
    copy: 'Prepare for behavioral conversations with space to shape confident, specific answers.',
  },
  {
    icon: BookmarkCheck,
    title: 'Interview history',
    copy: 'Revisit completed sessions and feedback to keep the lessons from every practice.',
  },
];

const steps = [
  {
    number: '01',
    icon: Target,
    title: 'Choose your interview',
    copy: 'Pick a role, experience level and category to make each session feel relevant.',
  },
  {
    number: '02',
    icon: Mic,
    title: 'Start your AI interview',
    copy: 'Answer AI-generated questions using your voice or a written response.',
  },
  {
    number: '03',
    icon: Lightbulb,
    title: 'Get thoughtful feedback',
    copy: 'Review your strengths, areas to improve and practical next steps.',
  },
];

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

const faqs = [
  {
    question: 'What is an AI Mock Interview?',
    answer: 'It is a guided practice session where you respond to interview-style questions and get feedback to help you prepare. You can choose a subject and work through questions at your own pace.',
  },
  {
    question: 'How does AI feedback work?',
    answer: 'After a session, the app analyses your responses and presents feedback such as answer quality, strengths and areas to improve. Your results are available in your interview history.',
  },
  {
    question: 'Can I practice technical interviews?',
    answer: 'Yes. Choose technical material to practice explaining concepts and answering role-relevant questions. You can also bring your own study notes into a session.',
  },
  {
    question: 'Can I view previous interview results?',
    answer: 'Yes. Sign in to revisit completed sessions from Interview History and review your performance and feedback.',
  },
  {
    question: 'Is the application free?',
    answer: 'You can create an account to explore the available practice experience. Any features available to you are shown in the app; no pricing or success claims are assumed here.',
  },
];

const samplePerformance = [
  { session: 'Session 1', score: 48 },
  { session: 'Session 2', score: 57 },
  { session: 'Session 3', score: 53 },
  { session: 'Session 4', score: 69 },
  { session: 'Session 5', score: 76 },
  { session: 'Session 6', score: 82 },
];

const formatTime = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

function Reveal({ children, className = '', delay = 0 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function Brand({ compact = false }) {
  return (
    <Link className={`landing-brand${compact ? ' landing-brand-compact' : ''}`} to="/" aria-label="AI Mock Interview home">
      <span className="landing-brand-mark" aria-hidden="true"><AudioLines size={19} strokeWidth={2.4} /></span>
      <span>AI Mock Interview</span>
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
          <a href="#how-it-works" onClick={closeMenu}>How it works</a>
          <a href="#features" onClick={closeMenu}>Features</a>
          <a href="#practice" onClick={closeMenu}>Interview practice</a>
          <a href="#pricing" onClick={closeMenu}>Pricing</a>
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
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const currentQuestion = questions[questionIndex];

  useEffect(() => {
    if (!recording) return undefined;
    const timer = window.setInterval(() => setElapsed((time) => time + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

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
            <UserRound size={32} strokeWidth={1.6} />
          </div>
          <div className="preview-interviewer-copy">
            <strong>Your AI interviewer</strong>
            <span>Here to help you practice</span>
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
        <div className={`preview-waveform${recording ? ' is-recording' : ''}`} aria-label={recording ? 'Recording in progress' : 'Voice waveform preview'}>
          {Array.from({ length: 35 }, (_, index) => (
            <span key={index} style={{ '--bar-height': `${13 + ((index * 19 + 7) % 29)}px`, '--bar-delay': `${(index % 9) * 55}ms` }} />
          ))}
        </div>
        <div className="preview-controls">
          <div className="preview-timer"><Clock3 size={15} /><span>{formatTime(elapsed)}</span><span className="timer-label">{recording ? 'Recording' : 'Ready when you are'}</span></div>
          <button
            type="button"
            className={`preview-mic-button${recording ? ' is-recording' : ''}`}
            onClick={() => setRecording((active) => !active)}
            aria-label={recording ? 'Stop recording preview' : 'Start recording preview'}
          >
            {recording ? <MicOff size={20} /> : <Mic size={20} />}
          </button>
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
          <span>{recording ? 'Listening to your answer…' : 'Your answer will appear here as you speak.'}</span>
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

function FeatureCard({ feature, index }) {
  const Icon = feature.icon;
  return (
    <Reveal className="feature-card" delay={index * 0.055}>
      <span className="feature-icon"><Icon size={21} strokeWidth={1.8} /></span>
      <h3>{feature.title}</h3>
      <p>{feature.copy}</p>
      <span className="feature-card-arrow" aria-hidden="true"><ArrowDownRight size={17} /></span>
    </Reveal>
  );
}

function DashboardPreview() {
  const { theme } = useTheme();
  const chartColors = theme === 'dark'
    ? { accent: '#E6BD73', grid: '#3C3327', label: '#9C907F', tooltip: '#1C1914', tooltipBorder: '#3C3327', text: '#F4EDE2' }
    : { accent: '#BD8A35', grid: '#E3D5BD', label: '#897A64', tooltip: '#FFFAF1', tooltipBorder: '#E3D5BD', text: '#261E15' };

  return (
    <div className="dashboard-preview" id="dashboard-preview">
      <aside className="dashboard-sidebar">
        <span className="dashboard-mini-mark"><AudioLines size={16} /></span>
        <span className="dashboard-side-active"><BarChart3 size={17} /></span>
        <span><FileText size={17} /></span>
        <span><Clock3 size={17} /></span>
      </aside>
      <div className="dashboard-main">
        <div className="dashboard-top">
          <div><span className="dashboard-greeting">YOUR OVERVIEW</span><strong>Your practice dashboard</strong></div>
          <span className="dashboard-avatar">AM</span>
        </div>
        <div className="dashboard-stats">
          <div className="dashboard-stat"><span className="dashboard-stat-icon"><AudioLines size={16} /></span><small>Total interviews</small><strong>—</strong><em>Complete a session to see your total</em></div>
          <div className="dashboard-stat"><span className="dashboard-stat-icon"><Target size={16} /></span><small>Average score</small><strong>—</strong><em>Your score appears after practice</em></div>
          <div className="dashboard-stat"><span className="dashboard-stat-icon"><BarChart3 size={16} /></span><small>Improvement</small><strong>—</strong><em>Progress builds with each session</em></div>
        </div>
        <div className="dashboard-lower">
          <div className="dashboard-chart-card">
            <div className="dashboard-chart-heading"><div><strong>Performance over time</strong><span>Illustrative preview · your own sessions appear here</span></div><span className="chart-period">Preview</span></div>
            <div className="dashboard-chart">
              <span className="sr-only">Illustrative performance chart. Your interview results appear here after completing a session.</span>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={samplePerformance} margin={{ top: 10, right: 3, left: -24, bottom: 0 }}>
                  <defs><linearGradient id="performanceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={chartColors.accent} stopOpacity={0.2} /><stop offset="95%" stopColor={chartColors.accent} stopOpacity={0.015} /></linearGradient></defs>
                  <CartesianGrid stroke={chartColors.grid} vertical={false} />
                  <XAxis dataKey="session" tickLine={false} axisLine={false} tick={{ fill: chartColors.label, fontSize: 10 }} tickFormatter={(_, index) => `0${index + 1}`} />
                  <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fill: chartColors.label, fontSize: 10 }} />
                  <Tooltip contentStyle={{ border: `1px solid ${chartColors.tooltipBorder}`, borderRadius: 12, color: chartColors.text, backgroundColor: chartColors.tooltip, fontSize: 12 }} />
                  <Area type="monotone" dataKey="score" stroke={chartColors.accent} strokeWidth={2.5} fill="url(#performanceFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="dashboard-recommendation">
            <span className="recommendation-spark"><Lightbulb size={17} /></span>
            <span className="dashboard-greeting">A GOOD PLACE TO START</span>
            <strong>Make your next answer more specific</strong>
            <p>Try adding one concrete example to support your main point.</p>
            <span className="recommendation-label"><Star size={13} /> Suggested focus</span>
          </div>
        </div>
        <div className="dashboard-history">
          <strong>Recent interview history</strong>
          <span><span className="history-empty-mark"><Clock3 size={14} /></span>Your completed interviews will show up here.</span>
        </div>
      </div>
    </div>
  );
}

function FeedbackPreview() {
  const scores = [
    { label: 'Communication', value: 78 },
    { label: 'Answer quality', value: 84 },
    { label: 'Confidence', value: 71 },
    { label: 'Technical knowledge', value: 66 },
  ];
  return (
    <div className="feedback-card">
      <div className="feedback-card-heading">
        <span className="feedback-heading-icon"><Sparkles size={18} /></span>
        <div><strong>Your interview feedback</strong><span>A clear place to grow from</span></div>
        <span className="feedback-sample-tag">PREVIEW</span>
      </div>
      <div className="feedback-score">
        <div className="score-ring"><span><strong>78</strong><small>overall</small></span></div>
        <div><span className="score-eyebrow">YOUR OVERALL SCORE</span><strong className="score-title">A strong start</strong><span className="score-caption">Keep building on your good ideas.</span></div>
      </div>
      <div className="feedback-bars">
        {scores.map((score) => (
          <div className="feedback-bar-row" key={score.label}>
            <div className="feedback-bar-label"><span>{score.label}</span><strong>{score.value}</strong></div>
            <div className="feedback-track"><span style={{ width: `${score.value}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="feedback-takeaways">
        <div><span className="takeaway-mark strength-mark"><Check size={13} /></span><span><strong>Strength</strong><small>Clear structure in your response</small></span></div>
        <div><span className="takeaway-mark improve-mark"><Lightbulb size={13} /></span><span><strong>Try next</strong><small>Add a specific example to support your point</small></span></div>
      </div>
    </div>
  );
}

function FaqItem({ item, expanded, onToggle, index }) {
  const answerId = `faq-answer-${index}`;
  return (
    <article className={`faq-item${expanded ? ' is-expanded' : ''}`}>
      <h3>
        <button type="button" aria-expanded={expanded} aria-controls={answerId} onClick={onToggle}>
          <span>{item.question}</span><ChevronDown size={19} />
        </button>
      </h3>
      <div className="faq-answer-wrap" id={answerId} hidden={!expanded}>
        <p>{item.answer}</p>
      </div>
    </article>
  );
}

export default function HomePage() {
  const { status } = useAuth();
  const isAuthenticated = status === 'authenticated';
  const appPath = isAuthenticated ? '/setup' : '/register';
  const [openFaq, setOpenFaq] = useState(0);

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
                <a className="landing-button landing-button-secondary landing-button-large" href="#features"><span className="explore-play"><Play size={12} fill="currentColor" /></span> Explore features</a>
              </div>
              <div className="hero-trust-row"><span><Check size={14} /> Practice at your pace</span><span className="trust-divider" /><span><ShieldCheck size={15} /> Your progress, your way</span></div>
            </div>
            <div className="hero-visual">
              <div className="hero-visual-orbit orbit-one" />
              <div className="hero-visual-orbit orbit-two" />
              <InterviewPreview appPath={appPath} />
            </div>
          </div>
          <a href="#features" className="hero-scroll-hint"><span /> Scroll to explore</a>
        </section>

        <section className="trust-strip" aria-label="Product highlights">
          <div className="landing-container trust-strip-inner">
            <span className="trust-strip-label">Made for every step of your prep</span>
            <span><Mic size={16} /> Voice or text practice</span>
            <span><BarChart3 size={16} /> Useful progress insights</span>
            <span><BookmarkCheck size={16} /> Feedback you can revisit</span>
          </div>
        </section>

        <section className="landing-section features-section" id="features">
          <div className="landing-container">
            <Reveal className="section-heading">
              <span className="section-eyebrow"><span /> WHAT YOU CAN DO</span>
              <h2>Everything you need to feel<br className="desktop-break" /> ready for the room.</h2>
              <p>Thoughtful practice tools to help you show up with clarity, confidence and a stronger story.</p>
            </Reveal>
            <div className="feature-grid">{features.map((feature, index) => <FeatureCard key={feature.title} feature={feature} index={index} />)}</div>
          </div>
        </section>

        <section className="landing-section how-section" id="how-it-works">
          <div className="landing-container">
            <Reveal className="section-heading">
              <span className="section-eyebrow"><span /> YOUR PRACTICE, MADE SIMPLE</span>
              <h2>Three steps closer<br className="desktop-break" /> to interview-ready.</h2>
              <p>No pressure. Just a little practice, a little feedback, and a lot more confidence.</p>
            </Reveal>
            <div className="steps-grid">
              {steps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <Reveal className="step-card" key={step.number} delay={index * 0.1}>
                    <div className="step-top"><span className="step-number">{step.number}</span><span className="step-icon"><Icon size={22} /></span></div>
                    <h3>{step.title}</h3><p>{step.copy}</p>
                    {index < steps.length - 1 && <span className="step-connector" aria-hidden="true"><ArrowRight size={17} /></span>}
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        <section className="landing-section practice-section" id="practice">
          <div className="landing-container practice-grid">
            <Reveal className="practice-copy">
              <span className="section-eyebrow"><span /> A LITTLE LIKE THE REAL THING</span>
              <h2>Get comfortable<br />thinking out loud.</h2>
              <p>Find your rhythm with a focused interview space. Take a moment to think, answer naturally, and move through each question at your own pace.</p>
              <ul className="practice-check-list">
                <li><span><Check size={14} /></span> Role-relevant questions, one at a time</li>
                <li><span><Check size={14} /></span> Voice and written answer options</li>
                <li><span><Check size={14} /></span> A clear transcript of your responses</li>
              </ul>
              <Link className="text-link" to={appPath}>Try an interview <ArrowRight size={16} /></Link>
            </Reveal>
            <Reveal className="practice-device">
              <div className="device-glow" />
              <div className="mini-interview">
                <div className="mini-interview-top"><span>INTERVIEW PRACTICE</span><span className="mini-session-dot"><i /> Live session</span></div>
                <div className="mini-avatar-area"><div className="mini-avatar"><UserRound size={31} /></div><div><strong>AI Interviewer</strong><small>Question 2 of 5</small></div><span className="mini-time"><Clock3 size={13} /> 04:32</span></div>
                <div className="mini-question"><span>BEHAVIORAL QUESTION</span><strong>How do you handle competing priorities when everything feels important?</strong></div>
                <div className="mini-transcript"><div><AudioLines size={14} /><span>YOUR RESPONSE</span></div><p>I start by understanding which tasks have the greatest impact and then...</p><span className="transcript-caret" /></div>
                <div className="mini-record-row"><span><span className="recording-dot" /> Recording your answer</span><button type="button" aria-label="Recording preview"><Mic size={17} /></button></div>
              </div>
              <span className="practice-side-note"><span><Check size={13} /></span> No pressure. Just practice.</span>
            </Reveal>
          </div>
        </section>

        <section className="landing-section dashboard-section" id="analytics">
          <div className="landing-container dashboard-grid">
            <Reveal className="dashboard-copy">
              <span className="section-eyebrow"><span /> YOUR OWN PROGRESS, AT A GLANCE</span>
              <h2>See how far<br />you’ve come.</h2>
              <p>Your dashboard brings past interviews, scores and helpful next steps together, so every practice session can build on the last.</p>
              <div className="dashboard-benefits">
                <div><span><BarChart3 size={17} /></span><strong>Performance over time</strong><small>Spot patterns across your completed interviews.</small></div>
                <div><span><FileText size={17} /></span><strong>Recent interview history</strong><small>Find your past sessions and revisit their feedback.</small></div>
                <div><span><Lightbulb size={17} /></span><strong>Recommended improvements</strong><small>Keep your next practice focused and practical.</small></div>
              </div>
            </Reveal>
            <Reveal className="dashboard-visual-wrap"><DashboardPreview /></Reveal>
          </div>
        </section>

        <section className="landing-section feedback-section" id="feedback">
          <div className="landing-container feedback-grid">
            <Reveal className="feedback-visual-wrap"><FeedbackPreview /></Reveal>
            <Reveal className="feedback-copy">
              <span className="section-eyebrow"><span /> FEEDBACK THAT MOVES YOU FORWARD</span>
              <h2>Know what’s working.<br />Know what’s next.</h2>
              <p>Useful feedback should feel encouraging and clear. Review a rounded view of your communication, answer quality, confidence and subject knowledge.</p>
              <div className="feedback-points"><span><Check size={15} /> Strengths worth repeating</span><span><Check size={15} /> Specific ways to improve</span><span><Check size={15} /> Actionable suggestions for next time</span></div>
              <small className="illustrative-note">Illustrative preview — your feedback is based on your completed session.</small>
            </Reveal>
          </div>
        </section>

        <section className="practice-stats-section" aria-labelledby="stats-title">
          <div className="landing-container">
            <Reveal className="stats-heading"><span className="section-eyebrow section-eyebrow-light"><span /> LESS GUESSWORK, MORE PRACTICE</span><h2 id="stats-title">A better interview prep<br />starts with you.</h2><p>No big promises or made-up success rates. Just useful tools for your next step.</p></Reveal>
            <div className="stats-grid">
              <Reveal className="stat-tile"><span className="stat-icon"><AudioLines size={19} /></span><strong>Your interviews</strong><span>Keep every completed practice session in one place.</span></Reveal>
              <Reveal className="stat-tile" delay={0.08}><span className="stat-icon"><BarChart3 size={19} /></span><strong>Your progress</strong><span>Follow your own scores as you practice over time.</span></Reveal>
              <Reveal className="stat-tile" delay={0.16}><span className="stat-icon"><Lightbulb size={19} /></span><strong>Your next steps</strong><span>Turn feedback into a focus for your next answer.</span></Reveal>
            </div>
          </div>
        </section>

        <section className="landing-section pricing-section" id="pricing">
          <div className="landing-container pricing-inner">
            <Reveal className="pricing-copy"><span className="section-eyebrow"><span /> START WHERE YOU ARE</span><h2>Your next interview<br />is worth practicing for.</h2><p>Explore the available practice experience by creating an account. No pressure, no inflated promises — just a place to get started.</p></Reveal>
            <Reveal className="pricing-card">
              <span className="pricing-card-icon"><Sparkles size={20} /></span><span className="pricing-card-label">YOUR PRACTICE SPACE</span><h3>Start with a session</h3><p>Choose your focus, answer at your own pace, and see what you can build on.</p>
              <ul><li><Check size={15} /> Guided interview practice</li><li><Check size={15} /> Session feedback</li><li><Check size={15} /> Progress and history tools</li></ul>
              <Link className="landing-button landing-button-primary pricing-cta" to={appPath}>Get started <ArrowRight size={16} /></Link>
              <span className="pricing-fineprint">Available features may depend on your account and setup.</span>
            </Reveal>
          </div>
        </section>

        <section className="landing-section faq-section" id="faq">
          <div className="landing-container faq-grid">
            <Reveal className="faq-heading"><span className="faq-heading-icon"><CircleHelp size={20} /></span><span className="section-eyebrow"><span /> GOOD TO KNOW</span><h2>A few things<br />you might wonder.</h2><p>Still have a question? <a href="mailto:support@aimockinterview.app">Get in touch <ArrowRight size={14} /></a></p></Reveal>
            <div className="faq-list">{faqs.map((item, index) => <FaqItem key={item.question} item={item} index={index} expanded={openFaq === index} onToggle={() => setOpenFaq((current) => current === index ? -1 : index)} />)}</div>
          </div>
        </section>

        <section className="landing-cta-section">
          <div className="cta-shape cta-shape-one" /><div className="cta-shape cta-shape-two" />
          <div className="landing-container cta-content"><span className="cta-kicker"><Sparkles size={14} /> EVERY GOOD ANSWER STARTS SOMEWHERE</span><h2>Your dream job<br />starts with practice.</h2><p>Build confidence, improve your skills and prepare for your next interview with AI.</p><Link to={appPath} className="landing-button landing-button-white">Start your free interview <ArrowRight size={17} /></Link><span className="cta-reassurance"><ShieldCheck size={14} /> Your practice journey, one step at a time</span></div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="landing-container footer-main">
          <div className="footer-brand-column"><Brand compact /><p>Thoughtful AI-powered practice to help you feel more prepared for what’s next.</p><div className="footer-socials"><a href="https://www.linkedin.com/" aria-label="LinkedIn" target="_blank" rel="noreferrer">in</a><a href="https://www.instagram.com/" aria-label="Instagram" target="_blank" rel="noreferrer"><span className="instagram-glyph">◎</span></a><a href="https://x.com/" aria-label="X" target="_blank" rel="noreferrer">𝕏</a></div></div>
          <div className="footer-link-column"><strong>Explore</strong><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#practice">Interview practice</a><Link to={appPath}>Get started</Link></div>
          <div className="footer-link-column"><strong>Company</strong><a href="#home">About us</a><a href="mailto:support@aimockinterview.app">Contact</a><a href="#faq">FAQs</a></div>
          <div className="footer-link-column"><strong>Your account</strong><Link to="/login">Log in</Link><Link to="/register">Create account</Link><Link to="/app">Practice workspace</Link></div>
        </div>
        <div className="landing-container footer-bottom"><span>© {new Date().getFullYear()} AI Mock Interview. Made for your next step.</span><div><a href="mailto:support@aimockinterview.app?subject=Privacy%20policy">Privacy policy</a><a href="mailto:support@aimockinterview.app?subject=Terms%20and%20conditions">Terms &amp; conditions</a></div></div>
      </footer>
    </div>
  );
}
