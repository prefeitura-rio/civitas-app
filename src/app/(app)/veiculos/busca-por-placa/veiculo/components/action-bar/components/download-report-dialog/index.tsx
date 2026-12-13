import { useMutation } from '@tanstack/react-query'
import { formatDate } from 'date-fns'
import { AlertCircle, HelpCircle, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Tooltip } from '@/components/custom/tooltip'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Slider } from '@/components/ui/slider'
import { config } from '@/config'
import { useMap } from '@/hooks/useContexts/use-map-context'
import { useCarPathsSearchParams } from '@/hooks/useParams/useCarPathsSearchParams'
import { useCollectionPoints } from '@/hooks/useQueries/useCollectionPoints'
import { useReportVehicle } from '@/hooks/useQueries/useReportVehicle'
import {
  generateTrendsPDFReport,
  getTrendsPeriodValidationError,
} from '@/http/cars/trends/generate-trends-pdf-report'
import { cn } from '@/lib/utils'
import { exportToCSV, formatCsvDateTime } from '@/utils/csv'
import { downloadFile } from '@/utils/download-file'
import { formatReportVehicle } from '@/utils/vehicle-prf'

import JointPlatesReportDownloadProgressAlert from './components/joint-plates-report-download-progress-alert'
import TrendsReportDownloadProgressAlert from './components/trends-report-download-progress-alert'
import { TripsReportDialogContent } from './components/trips-report-dialog-content'

enum FileType {
  'PDF' = 'PDF',
  'CSV' = 'CSV',
}

interface TrendsScopeOption {
  value: 'completo' | 'resumido'
  id: string
  label: string
  description: string
  tooltipTitle: string
  tooltipItems: readonly (readonly [string, string])[]
  tooltipNote?: string
}

const TRENDS_SCOPE_OPTIONS: readonly TrendsScopeOption[] = [
  {
    value: 'completo',
    id: 'tendencias-completo',
    label: 'Completo',
    description: 'Todas as análises, incluindo hiatos, viagens e permanências.',
    tooltipTitle: 'O que entra no relatório Completo',
    tooltipItems: [
      [
        'Quadro Resumo',
        'reúne em uma página os principais achados de todas as análises.',
      ],
      [
        'Locais e horários',
        'mostra os locais, dias da semana, turnos e faixas horárias em que o veículo aparece com mais frequência.',
      ],
      [
        'Distribuição histórica',
        'mostra o volume diário e as vias mais recorrentes. Quando há dados suficientes, destaca dias atípicos, mudanças de eixo e visitas isoladas a bairros afastados.',
      ],
      [
        'Hiatos de atividade (≥ 8h)',
        'identifica intervalos longos sem registro da placa e os locais observados logo antes e depois dessas pausas.',
      ],
      [
        'Viagens',
        'mostra os deslocamentos entre pontos monitorados, destacando bairros de origem e destino e trajetos que se repetem.',
      ],
      [
        'Possíveis permanências',
        'aponta os locais e horários em que o veículo teve leituras seguidas no mesmo ponto por tempo prolongado.',
      ],
    ],
  },
  {
    value: 'resumido',
    id: 'tendencias-resumido',
    label: 'Resumido',
    description: 'Quadro Resumo, locais/horários e histórico.',
    tooltipTitle: 'O que entra no relatório Resumido',
    tooltipItems: [
      [
        'Quadro Resumo',
        'reúne em uma página os principais achados de todas as análises, inclusive um resumo de hiatos, viagens e permanências.',
      ],
      [
        'Locais e horários',
        'mostra os locais, dias da semana, turnos e faixas horárias em que o veículo aparece com mais frequência.',
      ],
      [
        'Distribuição histórica',
        'mostra o volume diário e as vias mais recorrentes. Quando há dados suficientes, destaca dias atípicos, mudanças de eixo e visitas isoladas a bairros afastados.',
      ],
    ],
    tooltipNote:
      'Mais curto e rápido de consultar: deixa de fora as seções detalhadas de hiatos, viagens e permanências.',
  },
]

export function DownloadReportDialog() {
  const {
    layers: {
      trips: { trips, isLoading: isLoadingTrips },
    },
  } = useMap()
  const { formattedSearchParams } = useCarPathsSearchParams()
  if (!formattedSearchParams)
    throw new Error('formattedSearchParams is required')
  const { data: radars, isLoading: isLoadingRadars } = useCollectionPoints()
  const isViagensDisabled =
    !trips || isLoadingTrips || !radars || isLoadingRadars
  const trendsPeriodError = getTrendsPeriodValidationError(
    formattedSearchParams.from,
    formattedSearchParams.to,
  )

  const [open, setOpen] = useState(false)
  const [formType, setFormType] = useState<
    'viagens' | 'placas conjuntas' | 'tendencias'
  >('viagens')
  const [nMinutes, setNMinutes] = useState(1)
  const [nPlates, setNPlates] = useState(10)
  const [showViagens, setShowViagens] = useState(false)
  const [showPlacasConjuntas, setShowPlacasConjuntas] = useState(false)
  const [showTendencias, setShowTendencias] = useState(false)
  const [fileType, setFileType] = useState<FileType>(FileType.PDF)
  const [analisesAprofundadas, setAnalisesAprofundadas] = useState(true)
  const { vehicle, isPending: isPendingVehicle } = useReportVehicle(
    formattedSearchParams.plate,
    open && fileType === FileType.CSV,
  )
  const {
    mutate: triggerTrendsReport,
    reset: resetTrendsReport,
    isPending: isPendingTrends,
    isError: isErrorTrends,
    error: trendsError,
  } = useMutation({
    mutationFn: (inDepth: boolean) =>
      generateTrendsPDFReport({
        plate: formattedSearchParams.plate,
        startTime: formattedSearchParams.from,
        endTime: formattedSearchParams.to,
        analisesAprofundadas: inDepth,
      }),
    onSuccess: (result) => {
      downloadFile(result.blob, result.filename)
      setOpen(false)
    },
  })

  useEffect(() => {
    const defaultFormType = isViagensDisabled
      ? config.enableTrendsReport
        ? 'tendencias'
        : 'placas conjuntas'
      : 'viagens'
    setFormType(defaultFormType)
    setNMinutes(1)
    setNPlates(10)
    setShowViagens(false)
    setShowPlacasConjuntas(false)
    setShowTendencias(false)
    setFileType(FileType.PDF)
    setAnalisesAprofundadas(true)
    resetTrendsReport()
  }, [open, resetTrendsReport])

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <Tooltip asChild text="Relatórios" hideContent={open}>
          <span>
            <DialogTrigger asChild>
              <Button variant="secondary" size="icon">
                <Printer className="size-4 shrink-0" />
              </Button>
            </DialogTrigger>
          </span>
        </Tooltip>
        {!showViagens && !showPlacasConjuntas && (
          <DialogContent
            className={showTendencias ? '[&>button]:hidden' : undefined}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onInteractOutside={
              showTendencias ? (event) => event.preventDefault() : undefined
            }
            onEscapeKeyDown={
              showTendencias ? (event) => event.preventDefault() : undefined
            }
          >
            {showTendencias && config.enableTrendsReport ? (
              <TrendsReportDownloadProgressAlert
                isPending={isPendingTrends}
                isError={isErrorTrends}
                error={trendsError instanceof Error ? trendsError : null}
                onClose={() => setOpen(false)}
              />
            ) : (
              <>
                <DialogHeader>
                  <DialogTitle>Relatórios</DialogTitle>
                  <DialogDescription>Parâmetros do relatório</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Tipo:</Label>
                    <RadioGroup
                      defaultValue="viagens"
                      value={formType}
                      className="pl-4"
                      onValueChange={(value) => {
                        const nextType = value as typeof formType
                        setFormType(nextType)
                        if (nextType === 'tendencias') {
                          setFileType(FileType.PDF)
                        }
                      }}
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem
                          value="viagens"
                          id="viagens"
                          disabled={isViagensDisabled}
                        />
                        <Label
                          htmlFor="viagens"
                          className={
                            isViagensDisabled
                              ? 'cursor-not-allowed text-muted-foreground'
                              : undefined
                          }
                        >
                          Relatório de Pontos de Detecção (viagens)
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem
                          value="placas conjuntas"
                          id="placas conjuntas"
                        />
                        <Label htmlFor="placas conjuntas">
                          Relatório de Placas Conjuntas
                        </Label>
                      </div>
                      {config.enableTrendsReport && (
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="tendencias" id="tendencias" />
                          <Label htmlFor="tendencias">
                            Relatório de Tendências
                          </Label>
                        </div>
                      )}
                    </RadioGroup>
                  </div>
                  <div className="flex gap-2">
                    <Label>Formato do arquivo:</Label>
                    <RadioGroup
                      defaultValue={fileType}
                      className="flex"
                      value={fileType}
                      onValueChange={(e) => setFileType(e as FileType)}
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem
                          value={FileType.PDF}
                          id={FileType.PDF}
                        />
                        <Label
                          htmlFor={FileType.PDF}
                          className="cursor-pointer"
                        >
                          PDF
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem
                          value={FileType.CSV}
                          id={FileType.CSV}
                          disabled={formType === 'tendencias'}
                        />
                        <Label
                          htmlFor={FileType.CSV}
                          className={
                            formType === 'tendencias'
                              ? 'cursor-not-allowed text-muted-foreground'
                              : 'cursor-pointer'
                          }
                        >
                          CSV
                        </Label>
                      </div>
                    </RadioGroup>
                  </div>
                  {formType === 'tendencias' && (
                    <div className="space-y-2">
                      {trendsPeriodError && (
                        <div
                          role="alert"
                          className="flex items-center gap-3 text-xs leading-relaxed"
                        >
                          <AlertCircle className="size-6 shrink-0 text-destructive" />
                          <p className="text-muted-foreground">
                            <span className="font-medium text-foreground">
                              Período inválido:{' '}
                            </span>
                            {trendsPeriodError}
                          </p>
                        </div>
                      )}
                      <Label>Escopo do relatório:</Label>
                      <RadioGroup
                        value={analisesAprofundadas ? 'completo' : 'resumido'}
                        onValueChange={(value) =>
                          setAnalisesAprofundadas(value === 'completo')
                        }
                        className="space-y-2"
                      >
                        {TRENDS_SCOPE_OPTIONS.map((option) => {
                          const selected =
                            (option.value === 'completo') ===
                            analisesAprofundadas
                          return (
                            <div
                              key={option.value}
                              className={cn(
                                'flex items-start justify-between gap-2 rounded-md border p-3 transition-colors',
                                selected
                                  ? 'border-primary bg-primary/5'
                                  : 'hover:border-primary/50',
                              )}
                            >
                              <label
                                htmlFor={option.id}
                                className="flex flex-1 cursor-pointer items-start gap-3"
                              >
                                <RadioGroupItem
                                  value={option.value}
                                  id={option.id}
                                  className="mt-0.5 shrink-0"
                                />
                                <span className="space-y-0.5">
                                  <span className="block text-sm font-medium">
                                    {option.label}
                                  </span>
                                  <span className="block text-xs text-muted-foreground">
                                    {option.description}
                                  </span>
                                </span>
                              </label>
                              <Tooltip
                                asChild
                                side="top"
                                className="max-w-xs p-3 text-left"
                                render={
                                  <div className="space-y-2">
                                    <p className="text-xs font-semibold text-popover-foreground">
                                      {option.tooltipTitle}
                                    </p>
                                    <ul className="list-disc space-y-1 pl-3.5 text-xs leading-snug text-muted-foreground">
                                      {option.tooltipItems.map(
                                        ([title, desc]) => (
                                          <li key={title}>
                                            <span className="font-medium text-popover-foreground">
                                              {title}:
                                            </span>{' '}
                                            {desc}
                                          </li>
                                        ),
                                      )}
                                    </ul>
                                    {option.tooltipNote && (
                                      <p className="border-t pt-1.5 text-[11.5px] leading-snug text-muted-foreground">
                                        {option.tooltipNote}
                                      </p>
                                    )}
                                  </div>
                                }
                              >
                                <button
                                  type="button"
                                  aria-label={`Ver detalhes do relatório ${option.label}`}
                                  className="mt-0.5 inline-flex size-5 shrink-0 cursor-help items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <HelpCircle className="size-4" />
                                </button>
                              </Tooltip>
                            </div>
                          )
                        })}
                      </RadioGroup>
                    </div>
                  )}
                  {formType === 'placas conjuntas' && (
                    <>
                      <div className="space-y-2">
                        <Label>
                          Intervalo de interesse ao redor das detecções:
                        </Label>
                        <div className="w-full space-y-2 pl-4 pr-2 pt-6">
                          <Slider
                            unity="min"
                            value={[nMinutes]}
                            onValueChange={(value) => {
                              setNMinutes(value[0])
                            }}
                            defaultValue={[nMinutes]}
                            max={5}
                            min={1}
                            step={1}
                          />
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>Min: 1 min</span>
                            <span>Max: 5 min</span>
                          </div>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>
                          Número máximo de placas ao redor das detecções:
                        </Label>
                        <div className="w-full space-y-2 pl-4 pr-2 pt-6">
                          <Slider
                            unity="placas"
                            value={[nPlates]}
                            onValueChange={(value) => {
                              setNPlates(value[0])
                            }}
                            defaultValue={[nPlates]}
                            max={50}
                            min={5}
                            step={1}
                          />
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>Min: 5 placas</span>
                            <span>Max: 50 placas</span>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
                <DialogFooter className="gap-2">
                  <DialogClose>Cancelar</DialogClose>
                  <Button
                    disabled={
                      (formType === 'viagens' && isViagensDisabled) ||
                      (formType === 'tendencias' &&
                        (Boolean(trendsPeriodError) || isPendingTrends)) ||
                      (fileType === FileType.CSV && isPendingVehicle)
                    }
                    onClick={() => {
                      if (formType === 'viagens') {
                        if (fileType === FileType.PDF) {
                          setShowViagens(true)
                        }
                        if (fileType === FileType.CSV && trips) {
                          const vehicleInfo = formatReportVehicle(vehicle)
                          const metadataCell = [
                            'Nome do relatório: Relatório de Pontos de Detecção (viagens)',
                            `Gerado em: ${formatDate(
                              new Date(),
                              'dd/MM/yyyy HH:mm:ss',
                            )}`,
                            `Placa pesquisada: ${formattedSearchParams.plate}`,
                            `Veículo: ${vehicleInfo}`,
                            `Período da busca: De ${formatDate(
                              new Date(formattedSearchParams.from),
                              'dd/MM/yyyy HH:mm:ss',
                            )} até ${formatDate(
                              new Date(formattedSearchParams.to),
                              'dd/MM/yyyy HH:mm:ss',
                            )}`,
                          ].join('\n')
                          type Trip = (typeof trips)[number]
                          type TripPoint = Trip['points'][number]
                          type TripsCsvColumnContext = {
                            trip: Trip
                            tripIndex: number
                            point: TripPoint
                            pointIndex: number
                          }

                          const tripsCsvColumns = [
                            {
                              header: 'Índice Viagem',
                              getValue: ({
                                tripIndex,
                              }: TripsCsvColumnContext) => tripIndex + 1,
                            },
                            {
                              header: 'Índice Detecção',
                              getValue: ({
                                pointIndex,
                              }: TripsCsvColumnContext) => pointIndex + 1,
                            },
                            {
                              header: 'Data Hora',
                              getValue: ({ point }: TripsCsvColumnContext) =>
                                formatCsvDateTime(point.startTime),
                            },
                            {
                              header: 'Radar',
                              getValue: ({ point }: TripsCsvColumnContext) =>
                                point.cetRioCode,
                            },
                            {
                              header: 'Latitude',
                              getValue: ({ point }: TripsCsvColumnContext) =>
                                point.from[1].toString().replace('.', ','),
                            },
                            {
                              header: 'Longitude',
                              getValue: ({ point }: TripsCsvColumnContext) =>
                                point.from[0].toString().replace('.', ','),
                            },
                            {
                              header: 'Bairro',
                              getValue: ({ point }: TripsCsvColumnContext) =>
                                point.district,
                            },
                            {
                              header: 'Logradouro',
                              getValue: ({ point }: TripsCsvColumnContext) =>
                                point.location,
                            },
                            {
                              header: 'Direção',
                              getValue: ({ point }: TripsCsvColumnContext) =>
                                point.direction,
                            },
                            {
                              header: 'Velocidade',
                              getValue: ({ point }: TripsCsvColumnContext) =>
                                point.speed,
                            },
                            {
                              header: 'Faixa',
                              getValue: ({ point }: TripsCsvColumnContext) =>
                                point.lane,
                            },
                            {
                              header: 'Alerta Placa Clonada',
                              getValue: ({ point }: TripsCsvColumnContext) =>
                                point.cloneAlert ? 'Sim' : 'Não',
                            },
                          ] as const
                          const tripsCsvHeaders = tripsCsvColumns.map(
                            (column) => column.header,
                          )
                          const tripsCsvDataRows = trips.flatMap(
                            (trip, tripIndex) =>
                              trip.points.map((point, pointIndex) =>
                                tripsCsvColumns.map((column) =>
                                  column.getValue({
                                    trip,
                                    tripIndex,
                                    point,
                                    pointIndex,
                                  }),
                                ),
                              ),
                          )

                          exportToCSV(
                            `pontos_de_deteccao_${formattedSearchParams.plate}`,
                            {
                              topRows: [[metadataCell], []],
                              headers: tripsCsvHeaders,
                              dataRows: tripsCsvDataRows,
                            },
                          )
                        }
                      } else if (formType === 'placas conjuntas') {
                        setShowPlacasConjuntas(true)
                      } else {
                        setShowTendencias(true)
                        triggerTrendsReport(analisesAprofundadas)
                      }
                    }}
                  >
                    Gerar relatório
                  </Button>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        )}
        {showViagens && <TripsReportDialogContent />}
      </Dialog>
      <JointPlatesReportDownloadProgressAlert
        open={showPlacasConjuntas}
        setOpen={setOpen}
        nMinutes={nMinutes}
        nPlates={nPlates}
        fileType={fileType}
        vehicle={vehicle}
      />
    </>
  )
}
