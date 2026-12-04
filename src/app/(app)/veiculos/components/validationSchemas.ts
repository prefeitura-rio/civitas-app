import { z } from 'zod'

import {
  RADAR_SEARCH_END_BEFORE_START_MESSAGE,
  RADAR_SEARCH_MAX_PERIOD_MESSAGE,
  RADAR_SEARCH_MAX_PERIOD_MS,
} from '@/utils/radar-search-period'
import {
  dateRangeSchema,
  optionalPlateHintSchema,
  requiredPlateHintSchema,
} from '@/utils/zod-schemas'

export const radarSearchSchema = z
  .object({
    startDate: z.date({ message: 'Data/hora de início obrigatória' }),
    endDate: z.date({ message: 'Data/hora de fim obrigatória' }),
    plate: optionalPlateHintSchema,
    radarIds: z
      .array(z.string(), { message: 'Campo obrigatório 2' })
      .min(1, { message: 'Campo obrigatório' }),
  })
  .superRefine((data, ctx) => {
    if (data.endDate <= data.startDate) {
      ctx.addIssue({
        code: 'custom',
        message: RADAR_SEARCH_END_BEFORE_START_MESSAGE,
        path: ['endDate'],
      })
      return
    }

    const timeDiff = data.endDate.getTime() - data.startDate.getTime()
    if (timeDiff > RADAR_SEARCH_MAX_PERIOD_MS) {
      ctx.addIssue({
        code: 'custom',
        message: RADAR_SEARCH_MAX_PERIOD_MESSAGE,
        path: ['endDate'],
      })
    }
  })

export const wideSearchSchema = z.object({
  date: dateRangeSchema,
  plate: requiredPlateHintSchema,
})

export type RadarSearchFormData = z.infer<typeof radarSearchSchema>
export type WideSearchFormData = z.infer<typeof wideSearchSchema>
