import { useEffect, useState } from 'react'

import {
  RADAR_SEARCH_END_BEFORE_START_MESSAGE,
  RADAR_SEARCH_MAX_PERIOD_MS,
} from '@/utils/radar-search-period'

interface TimeValidation {
  isValid: boolean
  message: string
  duration: number
}

export function useTimeValidation(
  startDate: Date | null,
  endDate: Date | null,
) {
  const [timeValidation, setTimeValidation] = useState<TimeValidation>({
    isValid: true,
    message: '',
    duration: 0,
  })

  useEffect(() => {
    if (!startDate || !endDate) return

    const timeDiff = endDate.getTime() - startDate.getTime()
    const isValid = timeDiff > 0 && timeDiff <= RADAR_SEARCH_MAX_PERIOD_MS

    const hours = Math.floor(timeDiff / (1000 * 60 * 60))
    const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60))

    const message = isValid
      ? ''
      : timeDiff <= 0
        ? RADAR_SEARCH_END_BEFORE_START_MESSAGE
        : `Máximo de 5 horas permitido (atual: ${hours}h ${minutes}min)`

    setTimeValidation({ isValid, message, duration: timeDiff })
  }, [startDate, endDate])

  return timeValidation
}
