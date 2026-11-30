const PRELIMINARY_SURVEY_TYPE_NAME = 'levantamento prévio'

export function isPreliminarySurveyTypeName(name: string | null | undefined) {
  return (name ?? '').trim().toLowerCase() === PRELIMINARY_SURVEY_TYPE_NAME
}
