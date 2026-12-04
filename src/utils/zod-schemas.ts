import { z } from 'zod'

import {
  RADAR_SEARCH_MAX_PERIOD_MESSAGE,
  RADAR_SEARCH_MAX_PERIOD_MS,
} from './radar-search-period'

function isPlateFormatValid(val: string) {
  // If the value contains a wildcard character, it's valid
  if (val.includes('*')) {
    return true
  }
  // Otherwise, it must match the regex pattern
  return /^[A-Z]{3}\d[A-Z\d]\d{2}$/.test(val)
}

export const requiredPlateHintSchema = z
  .string()
  .min(1, { message: 'Campo Obrigatório' })
  .refine((val) => isPlateFormatValid(val), { message: 'Formato inválido' })

export const optionalPlateHintSchema = z
  .string()
  .optional()
  .refine((val) => (val ? isPlateFormatValid(val) : true), {
    message: 'Formato inválido',
  })

export const dateRangeSchema = z
  .object(
    {
      from: z.date({ message: 'Campo obrigatório' }),
      to: z.date({ message: 'Selecione uma data de término' }),
    },
    { message: 'Campo obrigatório' },
  )
  .superRefine((val, ctx) => {
    if (val.to > new Date()) {
      ctx.addIssue({
        code: 'invalid_date',
        message: 'A data de término deve ser menor ou igual à data atual',
      })
    }
  })

// Schema específico para busca por radar com limite de 5 horas
export const radarDateRangeSchema = z
  .object(
    {
      from: z.date({ message: 'Campo obrigatório' }),
      to: z.date({ message: 'Selecione uma data de término' }),
    },
    { message: 'Campo obrigatório' },
  )
  .superRefine((val, ctx) => {
    if (val.to > new Date()) {
      ctx.addIssue({
        code: 'invalid_date',
        message: 'A data de término deve ser menor ou igual à data atual',
      })
    }

    const timeDiff = val.to.getTime() - val.from.getTime()
    if (timeDiff > RADAR_SEARCH_MAX_PERIOD_MS) {
      ctx.addIssue({
        code: 'custom',
        message: RADAR_SEARCH_MAX_PERIOD_MESSAGE,
        path: ['to'],
      })
    }
  })
