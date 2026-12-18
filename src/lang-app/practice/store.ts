import type { SupabaseClient } from '@supabase/supabase-js'
import { newSession } from './session'
import type { PracticeItem, PracticeMessage, PracticeSession, PracticeSessionRow } from './types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const isSessionId = (id: unknown): id is string => typeof id === 'string' && UUID.test(id)

export type AbandonOutcome = 'abandoned' | 'already_abandoned' | 'finished' | 'not_found'

export interface PracticeStore {
  listForLanguage(userId: string, language: string): Promise<PracticeSession[]>
  getById(userId: string, id: string): Promise<PracticeSession | null>
  create(userId: string, language: string, now: number): Promise<PracticeSession>
  setItems(userId: string, id: string, items: PracticeItem[]): Promise<void>
  save(userId: string, session: PracticeSession): Promise<void>
  saveMessages(userId: string, id: string, messages: PracticeMessage[]): Promise<void>
  abandon(userId: string, id: string, now: number): Promise<AbandonOutcome>
}

export function fromRow(row: PracticeSessionRow): PracticeSession {
  return {
    id: row.id,
    items: row.items,
    results: row.results,
    messages: row.messages,
    startedAt: Date.parse(row.created_at),
    finishedAt: row.finished_at === null ? null : Date.parse(row.finished_at),
    abandonedAt: row.abandoned_at == null ? null : Date.parse(row.abandoned_at),
    score: row.score,
  }
}

export function createSupabasePracticeStore(supabase: SupabaseClient): PracticeStore {
  return {
    async listForLanguage(userId, language) {
      const { data, error } = await supabase
        .from('practice_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('language', language)
        .order('created_at', { ascending: true })
      if (error) throw new Error(error.message)
      return (data as PracticeSessionRow[]).map(fromRow)
    },

    async getById(userId, id) {
      if (!isSessionId(id)) return null
      const { data, error } = await supabase
        .from('practice_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('id', id)
        .maybeSingle()
      if (error) throw new Error(error.message)
      return data ? fromRow(data as PracticeSessionRow) : null
    },

    async create(userId, language, now) {
      const { data, error } = await supabase
        .from('practice_sessions')
        .insert({ user_id: userId, language, items: [], created_at: new Date(now).toISOString() })
        .select('*')
        .single()
      if (error) throw new Error(error.message)
      return fromRow(data as PracticeSessionRow)
    },

    async setItems(userId, id, items) {
      if (!isSessionId(id)) return
      const { error } = await supabase
        .from('practice_sessions')
        .update({ items })
        .eq('user_id', userId)
        .eq('id', id)
      if (error) throw new Error(error.message)
    },

    async save(userId, session) {
      const { error } = await supabase
        .from('practice_sessions')
        .update({
          results: session.results,
          finished_at: session.finishedAt === null ? null : new Date(session.finishedAt).toISOString(),
          score: session.score,
        })
        .eq('user_id', userId)
        .eq('id', session.id)
      if (error) throw new Error(error.message)
    },

    async saveMessages(userId, id, messages) {
      if (!isSessionId(id)) return
      const { error } = await supabase
        .from('practice_sessions')
        .update({ messages })
        .eq('user_id', userId)
        .eq('id', id)
      if (error) throw new Error(error.message)
    },

    async abandon(userId, id, now) {
      const session = await this.getById(userId, id)
      if (!session) return 'not_found'
      if (session.finishedAt !== null) return 'finished'
      if (session.abandonedAt !== null) return 'already_abandoned'
      const { data, error } = await supabase
        .from('practice_sessions')
        .update({ abandoned_at: new Date(now).toISOString() })
        .eq('user_id', userId)
        .eq('id', id)
        .is('finished_at', null)
        .is('abandoned_at', null)
        .select('id')
      if (error) throw new Error(error.message)
      if (data && data.length > 0) return 'abandoned'
      const current = await this.getById(userId, id)
      if (!current) return 'not_found'
      return current.finishedAt !== null ? 'finished' : 'already_abandoned'
    },
  }
}

export function createMemoryPracticeStore(): PracticeStore & { sessions: Map<string, { userId: string; language: string; session: PracticeSession }> } {
  const sessions = new Map<string, { userId: string; language: string; session: PracticeSession }>()
  return {
    sessions,
    async listForLanguage(userId, language) {
      return [...sessions.values()]
        .filter((s) => s.userId === userId && s.language === language)
        .map((s) => s.session)
        .sort((a, b) => a.startedAt - b.startedAt)
    },
    async getById(userId, id) {
      const entry = isSessionId(id) ? sessions.get(id) : undefined
      return entry && entry.userId === userId ? entry.session : null
    },
    async create(userId, language, now) {
      const session = newSession(crypto.randomUUID(), [], now)
      sessions.set(session.id, { userId, language, session })
      return session
    },
    async setItems(userId, id, items) {
      const entry = sessions.get(id)
      if (entry && entry.userId === userId) entry.session = { ...entry.session, items }
    },
    async save(userId, session) {
      const entry = sessions.get(session.id)
      if (entry && entry.userId === userId) entry.session = { ...session, messages: entry.session.messages, abandonedAt: entry.session.abandonedAt }
    },
    async saveMessages(userId, id, messages) {
      const entry = sessions.get(id)
      if (entry && entry.userId === userId) entry.session = { ...entry.session, messages }
    },
    async abandon(userId, id, now) {
      const entry = isSessionId(id) ? sessions.get(id) : undefined
      if (!entry || entry.userId !== userId) return 'not_found'
      if (entry.session.finishedAt !== null) return 'finished'
      if (entry.session.abandonedAt !== null) return 'already_abandoned'
      entry.session = { ...entry.session, abandonedAt: now }
      return 'abandoned'
    },
  }
}
