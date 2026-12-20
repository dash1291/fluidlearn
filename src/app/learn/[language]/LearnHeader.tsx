import Link from 'next/link'
import { UserMenu } from '@/app/components/UserMenu'
import { ModeSwitch } from './ModeSwitch'
import { StudyTimer } from './StudyTimer'

interface Props {
  language: { code: string; name: string; flag: string }
  active: 'learn' | 'practice' | null
  initialTotalSeconds: number | null
}

export function LearnHeader({ language, active, initialTotalSeconds }: Props) {
  return (
    <div className="learn-header-wrap">
      <div className="learn-header">
        <div className="learn-header-left">
          <Link href="/" className="back-link" aria-label="Back">
            <svg className="btn-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          </Link>
          <span className="learn-flag">{language.flag}</span>
          <h1 className="learn-title">{language.name}</h1>
        </div>
        <ModeSwitch language={language.code} active={active} />
        <div className="learn-header-right">
          <UserMenu />
        </div>
      </div>
      {initialTotalSeconds !== null && <StudyTimer initialTotalSeconds={initialTotalSeconds} />}
    </div>
  )
}
