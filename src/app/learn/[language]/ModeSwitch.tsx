import Link from 'next/link'

interface Props {
  language: string
  active: 'learn' | 'practice' | null
}

export function ModeSwitch({ language, active }: Props) {
  return (
    <div className="mode-switch" role="group" aria-label="Learn or practice">
      <Link className={`mode-part${active === 'learn' ? ' on' : ''}`} href={`/learn/${language}`}>
        Learn
      </Link>
      <Link className={`mode-part${active === 'practice' ? ' on' : ''}`} href={`/learn/${language}/practice`}>
        Practice
      </Link>
    </div>
  )
}
