import { createClient } from '@/lib/supabase/server'
import { LanguagePicker } from './LanguagePicker'
import { LandingPage } from './LandingPage'

export default async function Home() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return user ? <LanguagePicker /> : <LandingPage />
}
