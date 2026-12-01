import { formatDate } from 'date-fns'
import { Printer } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Tooltip } from '@/components/custom/tooltip'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { exportToCSV, formatCsvDateTime } from '@/utils/csv'
import { formatReportVehicle } from '@/utils/vehicle-prf'

import JointPlatesReportDownloadProgressAlert from './components/joint-plates-report-download-progress-alert'
import TrendsReportDownloadProgressAlert from './components/trends-report-download-progress-alert'
import { TripsReportDialogContent } from './components/trips-report-dialog-content'

enum FileType {
  'PDF' = 'PDF',
  'CSV' = 'CSV',
}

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

  useEffect(() => {
    setFormType('viagens')
    setNMinutes(1)
    setNPlates(10)
    setShowViagens(false)
    setShowPlacasConjuntas(false)
    setShowTendencias(false)
    setFileType(FileType.PDF)
    setAnalisesAprofundadas(true)
  }, [open])

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <Tooltip asChild text="Relatórios">
          <span tabIndex={0}>
            <DialogTrigger asChild>
              <Button
                variant="secondary"
                size="icon"
                disabled={
                  !trips || isLoadingTrips || !radars || isLoadingRadars
                }
              >
                <Printer className="size-4 shrink-0" />
              </Button>
            </DialogTrigger>
          </span>
        </Tooltip>
        {!showViagens && !showPlacasConjuntas && !showTendencias && (
          <DialogContent>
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
                    <RadioGroupItem value="viagens" id="viagens" />
                    <Label htmlFor="viagens">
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
                    <RadioGroupItem value={FileType.PDF} id={FileType.PDF} />
                    <Label htmlFor={FileType.PDF} className="cursor-pointer">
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
                  <Label>Análises incluídas:</Label>
                  <p className="text-xs text-muted-foreground">
                    O Quadro Resumo traz os principais achados de todas as
                    análises. As aprofundadas acrescentam as seções 3 a 5 e
                    deixam o relatório mais longo.
                  </p>
                  <label className="flex items-start gap-3 rounded-md border p-3">
                    <Checkbox
                      id="analises-padrao"
                      checked
                      disabled
                      className="mt-0.5"
                    />
                    <span className="space-y-1">
                      <span className="block text-sm font-medium">
                        Análises padrão
                      </span>
                      <span className="block text-xs text-foreground opacity-80">
                        Onde e quando o veículo é normalmente detectado: locais,
                        dias e horários de maior detecção e a distribuição das
                        detecções ao longo do período (seções 1 e 2). Sempre
                        incluídas.
                      </span>
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-3 rounded-md border p-3">
                    <Checkbox
                      id="analises-aprofundadas"
                      checked={analisesAprofundadas}
                      onCheckedChange={(value) =>
                        setAnalisesAprofundadas(Boolean(value))
                      }
                      className="mt-0.5"
                    />
                    <span className="space-y-1">
                      <span className="block text-sm font-medium">
                        Análises aprofundadas
                      </span>
                      <span className="block text-xs text-foreground opacity-80">
                        Locais de interesse, fluxos de deslocamento e locais de
                        permanência: hiatos de atividade, viagens inferidas e
                        possíveis permanências (seções 3 a 5).
                      </span>
                    </span>
                  </label>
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
                disabled={fileType === FileType.CSV && isPendingVehicle}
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
                          getValue: ({ tripIndex }: TripsCsvColumnContext) =>
                            tripIndex + 1,
                        },
                        {
                          header: 'Índice Detecção',
                          getValue: ({ pointIndex }: TripsCsvColumnContext) =>
                            pointIndex + 1,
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
                  }
                }}
              >
                Gerar relatório
              </Button>
            </DialogFooter>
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
      {config.enableTrendsReport && (
        <TrendsReportDownloadProgressAlert
          open={showTendencias}
          setOpen={setOpen}
          analisesAprofundadas={analisesAprofundadas}
        />
      )}
    </>
  )
}
