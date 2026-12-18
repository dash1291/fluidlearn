import Link from 'next/link'
import { UserMenu } from '@/app/components/UserMenu'
import { ModeSwitch } from './ModeSwitch'
import { StudyTimer } from './StudyTimer'

interface Props {
  language: { code: string; name: string; flag: string }
  active: 'learn' | 'practice'
  initialTotalSeconds: number
}

export function LearnHeader({ language, active, initialTotalSeconds }: Props) {
  return (
    <div className="learn-header">
      <Link href="/" className="back-link">Back</Link>
      <span className="learn-flag">{language.flag}</span>
      <h1 className="learn-title">{language.name}</h1>
      <ModeSwitch language={language.code} active={active} />
      <StudyTimer initialTotalSeconds={initialTotalSeconds} />
      <UserMenu />
    </div>
  )
}
