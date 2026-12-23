'use client'

import { useEffect, useState } from 'react'
import { formatSessionTime, formatStudyTime } from './formatStudyTime'

interface Props {
  initialTotalSeconds: number
}

export function StudyTimer({ initialTotalSeconds }: Props) {
  const [sessionSeconds, setSessionSeconds] = useState(0)
  const [totalSeconds, setTotalSeconds] = useState(initialTotalSeconds)

  useEffect(() => {
    let lastTime = Date.now()

    const tick = () => {
      if (!document.hidden) {
        const now = Date.now()
        const delta = Math.floor((now - lastTime) / 1000)
        if (delta > 0) {
          setSessionSeconds(prev => prev + delta)
          setTotalSeconds(prev => prev + delta)
          lastTime += delta * 1000
        }
      }
    }

    const id = setInterval(tick, 1000)

    return () => clearInterval(id)
  }, [])

  return (
    <div className="study-timer">
      <span className="study-timer-session">This session {formatSessionTime(sessionSeconds)}</span>
      <span className="study-timer-divider">&middot;</span>
      <span className="study-timer-total">Total {formatStudyTime(totalSeconds)}</span>
    </div>
  )
}
