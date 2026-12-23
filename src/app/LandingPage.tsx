import Link from 'next/link'
import { SUPPORTED_LANGUAGES } from '@/lang-app/config'
import { cardClass, FeedbackBand } from '@/lang-app/tools/components/FeedbackBand'

const PLAN_UNITS = ['Greetings and introductions', 'Ordering food and drink', 'Asking for directions']

function PlanPreview() {
  return (
    <div className="landing-preview" aria-hidden="true">
      <div className={cardClass(false)}>
        <div className="exercise-card-header">
          <span className="exercise-label">Learning plan</span>
        </div>
        <ol className="landing-plan">
          {PLAN_UNITS.map((title, i) => (
            <li key={title} className={i === 0 ? 'landing-plan-unit current' : 'landing-plan-unit'}>
              <span>{title}</span>
              {i === 0 && <span className="landing-plan-tag">Current</span>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

function FeedbackPreview() {
  return (
    <div className="landing-preview" aria-hidden="true">
      <div className={cardClass(false)}>
        <div className="exercise-card-header">
          <span className="exercise-label">Translation</span>
        </div>
        <p className="prompt-text prompt-gloss">I am tired</p>
        <div className="translation-result result-wrong">Soy cansado</div>
      </div>
      <FeedbackBand correct={false} answer="Estoy cansado" />
      <p className="landing-comment">Use estar for how you feel right now. Ser is for what you are.</p>
    </div>
  )
}

function ScorePreview() {
  return (
    <div className="landing-preview" aria-hidden="true">
      <div className="exercise-card score-card">
        <div className="exercise-card-header">
          <span className="exercise-label">Practice score</span>
          <p className="score-total">8 <span>of 10 right</span></p>
        </div>
        <div className="areas">
          <span className="exercise-label">Areas to work on</span>
          <ul className="areas-list">
            <li><strong>Ser and estar</strong></li>
            <li><strong>Preterite of regular verbs</strong></li>
          </ul>
        </div>
      </div>
    </div>
  )
}

export function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-header">
        <Link href="/" className="landing-brand">
          <img src="/icon.svg" alt="" width={28} height={28} />
          <span>Fluid</span>
        </Link>
        <nav aria-label="Account">
          <Link href="/login" className="btn-secondary">Sign in</Link>
        </nav>
      </header>

      <main className="landing-main">
        <section className="landing-hero">
          <h1 className="home-title">A language tutor for any level and any goal</h1>
          <p className="landing-lead">
            Fluid uses AI to give you lessons that adapt to you: where you are starting, what you want
            to learn, and what you keep getting wrong.
          </p>
          <div className="landing-actions">
            <Link href="/login" className="btn-primary">Start learning</Link>
            <a href="#lessons" className="btn-secondary">See how it works</a>
          </div>
        </section>

        <section id="lessons" className="landing-section landing-section-media" aria-labelledby="lessons-heading">
          <div className="landing-text">
            <h2 id="lessons-heading" className="landing-heading">Short, interactive lessons</h2>
            <p>
              Tell the tutor your level and what you want to learn. It builds a plan for you and teaches
              it through short cards you answer: flashcards, fill in the blank, translation, and more.
            </p>
          </div>
          <PlanPreview />
        </section>

        <section className="landing-section landing-section-media landing-section-flip" aria-labelledby="practice-heading">
          <div className="landing-text">
            <h2 id="practice-heading" className="landing-heading">Practice that makes it last</h2>
            <p>
              You don't learn a language without practicing. Fluid uses research-backed strategies to help
              you practice what you've learned, so you build command of the language over time.
            </p>
          </div>
          <FeedbackPreview />
        </section>

        <section className="landing-section landing-section-media" aria-labelledby="score-heading">
          <div className="landing-text">
            <h2 id="score-heading" className="landing-heading">Get better each time</h2>
            <p>
              Every session ends with a summary of your weaknesses which you can work on with the AI tutor.
              The app helps you keep moving forward in your learning journey.
            </p>
          </div>
          <ScorePreview />
        </section>

        <section className="landing-section landing-languages" aria-labelledby="languages-heading">
          <h2 id="languages-heading" className="landing-heading">Pick a language to start</h2>
          <div className="language-grid">
            {SUPPORTED_LANGUAGES.map(lang => (
              <Link key={lang.code} href={`/learn/${lang.code}`} className="language-card">
                <span className="language-native">{lang.nativeName}</span>
                <span className="language-name">{lang.name}</span>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <footer className="app-footer">
        <span className="app-footer-text">© {new Date().getFullYear()} Medai Engineering</span>
      </footer>
    </div>
  )
}
