'use client'

import { useEffect, useState } from 'react'
import type { LanguageMemoryStore } from '@/lang-app/memory/store'
import type { ExtractItem } from '@/lang-app/practice/compactions'
import { matchesQuery } from './matchesQuery'

interface Props {
  store: LanguageMemoryStore
  languageName: string
  extractItems?: ExtractItem[]
  language: string
  refreshMemory: () => Promise<void>
}

export function VocabularyPanel({ store, language, languageName, extractItems = [], refreshMemory }: Props) {
  const [open, setOpen] = useState(false)
  const [version, setVersion] = useState(0)
  const [query, setQuery] = useState('')
  const vocab = open ? store.getVocabulary(extractItems) : null
  const total = vocab ? vocab.fromPlan.length + vocab.fromCards.length : 0
  const plan = vocab?.fromPlan.filter(p => matchesQuery([p.native, p.romanized, p.english], query)) ?? []
  const cards = vocab?.fromCards.filter(w => matchesQuery([w.word, w.pronunciation, w.translation], query)) ?? []
  const practised = vocab?.practised.filter(w => matchesQuery([w.word, w.meaning], query)) ?? []
  const hasItems = !!vocab && total + vocab.practised.length > 0

  // Words scored before their meaning was recorded get one looked up once.
  useEffect(() => {
    if (!open) return
    const missing = store
      .getVocabulary()
      .practised.filter(w => w.needsLookup)
      .map(w => w.word)
    if (missing.length === 0) return
    fetch('/api/agent/word-meanings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, languageName, words: missing }),
    })
      .then(r => r.json())
      .then(async ({ meanings }) => {
        if (meanings && typeof meanings === 'object') {
          await refreshMemory()
          setVersion(v => v + 1)
        }
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  return (
    <>
      <button className="vocab-button" onClick={() => setOpen(true)}>
        <svg className="btn-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" /></svg>
        Vocabulary
      </button>

      {open && vocab && (
        <div className="vocab-overlay" onClick={() => setOpen(false)}>
          <div className="vocab-panel" onClick={e => e.stopPropagation()}>
            <div className="vocab-panel-header">
              <h2 className="vocab-panel-title">
                {languageName} vocabulary
                <span className="vocab-count">{total} items</span>
              </h2>
              <button className="vocab-close" onClick={() => setOpen(false)} aria-label="Close">
                ×
              </button>
            </div>

            {hasItems && (
              <input
                className="vocab-search"
                type="search"
                placeholder="Search"
                aria-label="Search vocabulary"
                value={query}
                onChange={e => setQuery(e.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            )}

            <div className="vocab-panel-body">
              {total === 0 && vocab.practised.length === 0 && (
                <p className="vocab-empty">Nothing recorded yet. Words appear here as your tutor introduces them.</p>
              )}

              {hasItems && plan.length + cards.length + practised.length === 0 && (
                <p className="vocab-empty">No matches.</p>
              )}

              {plan.length > 0 && (
                <section className="vocab-section">
                  <h3>From your units</h3>
                  <table className="vocab-table">
                    <tbody>
                      {plan.map(p => (
                        <tr key={`${p.unitId}-${p.native}`}>
                          <td className="vocab-native">{p.native}</td>
                          <td className="vocab-roman">{p.romanized}</td>
                          <td>{p.english}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}

              {cards.length > 0 && (
                <section className="vocab-section">
                  <h3>Introduced in lessons</h3>
                  <table className="vocab-table">
                    <tbody>
                      {cards.map(w => (
                        <tr key={w.word}>
                          <td className="vocab-native">{w.word}</td>
                          <td className="vocab-roman">{w.pronunciation ?? ''}</td>
                          <td>{w.translation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}

              {practised.length > 0 && (
                <section className="vocab-section" key={version}>
                  <h3>Practised in exercises</h3>
                  <table className="vocab-table">
                    <tbody>
                      {practised.map(w => (
                        <tr key={w.word} className={w.incorrect > w.correct ? 'vocab-weak' : undefined}>
                          <td className="vocab-native">{w.word}</td>
                          <td>{w.meaning ?? ''}</td>
                          <td className="vocab-score">
                            {w.correct} right, {w.incorrect} wrong
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
