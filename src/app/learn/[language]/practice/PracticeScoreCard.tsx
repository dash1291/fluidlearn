'use client'

import { createContext, useContext } from 'react'
import Link from 'next/link'
import { Check, X } from 'lucide-react'
import type { ExerciseComponentProps } from '@fluid/ui'
import { useLanguage } from '@/lang-app/grading/LanguageContext'
import type { PracticeSummaryData } from '@/lang-app/practice/summary'

export const PracticeSessionContext = createContext<string | undefined>(undefined)

const MAX_PAST_POINTS = 6

function ScoreHistory({ summary }: { summary: PracticeSummaryData }) {
  const past = summary.pastScores.slice(-MAX_PAST_POINTS)
  if (past.length === 0) return null
  const points = [...past, { score: summary.score, size: summary.size }]
  const x = (i: number) => 46 + (i * 240) / (points.length - 1)
  const y = (p: { score: number; size: number }) => 100 - (80 * p.score) / p.size
  const last = points.length - 1
  const half = summary.size / 2

  return (
    <div className="history">
      <svg viewBox="0 0 320 120" role="img" aria-label={`Scores of the last ${points.length} practice sessions`}>
        <g stroke="#e5e5e3" strokeWidth="1">
          <line x1="30" y1="100" x2="310" y2="100" />
          <line x1="30" y1="60" x2="310" y2="60" />
          <line x1="30" y1="20" x2="310" y2="20" />
        </g>
        <g fontSize="10" fill="#5e5e59" textAnchor="end">
          <text x="24" y="103">0</text>
          <text x="24" y="63">{Number.isInteger(half) ? half : half.toFixed(1)}</text>
          <text x="24" y="23">{summary.size}</text>
        </g>
        <polyline
          fill="none"
          stroke="#1a1a18"
          strokeWidth="2"
          strokeLinejoin="round"
          points={points.map((p, i) => `${x(i)},${y(p)}`).join(' ')}
        />
        {points.map((p, i) =>
          i === last ? (
            <circle key={i} cx={x(i)} cy={y(p)} r="5" fill="#1a1a18" />
          ) : (
            <circle key={i} cx={x(i)} cy={y(p)} r="3.5" fill="#ffffff" stroke="#1a1a18" strokeWidth="2" />
          ),
        )}
        <g fontSize="10" fill="#1a1a18" textAnchor="middle">
          {points.map((p, i) => (
            <text key={i} x={x(i)} y={y(p) - 8} fontWeight={i === last ? 700 : 400}>{p.score}</text>
          ))}
        </g>
        <g fontSize="10" fill="#5e5e59" textAnchor="middle">
          {points.map((_, i) => (
            <text key={i} x={x(i)} y="115">{i === last ? 'This' : i + 1}</text>
          ))}
        </g>
      </svg>
    </div>
  )
}

export function PracticeScoreCard({ input }: ExerciseComponentProps<PracticeSummaryData>) {
  const language = useLanguage()
  const sessionId = useContext(PracticeSessionContext)
  const base = `/learn/${language}`

  const causeFor = (itemId: string) => {
    const area = input.areas.find((a) => a.misses.some((m) => m.testedItemId === itemId))
    return area && area.causeItemId !== itemId ? area.label : null
  }

  return (
    <div className="exercise-card score-card">
      <div className="exercise-card-header">
        <span className="exercise-label">Practice score</span>
        <p className="score-total">{input.score} <span>of {input.size} right</span></p>
      </div>
      <ol className="score-list">
        {input.results.map((r, i) => {
          const cause = r.correct ? null : causeFor(r.itemId)
          return (
            <li key={r.itemId} className="score-row">
              <span className="score-n">{i + 1}</span>
              <span className="score-item">
                <strong>{r.label}</strong>
                {r.correct && <>: {r.answer}</>}
              </span>
              <span className={`score-mark ${r.correct ? 'right' : 'wrong'}`}>
                {r.correct ? <Check size={13} aria-hidden="true" /> : <X size={13} aria-hidden="true" />}
                {r.correct ? 'Correct' : 'Not quite'}
              </span>
              {!r.correct && (
                <span className="score-sub">
                  You wrote {r.answer}. <span className="score-correction">Correct: {r.correctForm}.</span>
                  {r.correction && <> {r.correction}</>}
                  {cause && <> Miss came from {cause}.</>}
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <ScoreHistory summary={input} />
      {input.areas.length > 0 && (
        <div className="areas">
          <span className="exercise-label">Areas to work on</span>
          <ul className="areas-list">
            {input.areas.map((a) => (
              <li key={a.causeItemId}>
                <strong>{a.label}.</strong>{' '}
                {a.misses.map((m) => `${m.missNote} You wrote ${m.answer}; correct is ${m.correctForm}.`).join(' ')}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="score-actions">
        {input.areas.length > 0 && sessionId && (
          <Link className="btn-primary" href={`${base}?practiceSession=${sessionId}`}>Work on these in Learn</Link>
        )}
        <a className="btn-secondary" href={`${base}/practice`}>Practice again</a>
        <Link className="btn-secondary" href={base}>Back to the lesson</Link>
      </div>
    </div>
  )
}
