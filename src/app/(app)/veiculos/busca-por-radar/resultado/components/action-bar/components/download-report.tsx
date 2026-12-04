'use client'

import { Download } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { Spinner } from '@/components/custom/spinner'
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
import { useCarRadarSearchParams } from '@/hooks/useParams/useCarRadarSearchParams'
import { useCollectionPoints } from '@/hooks/useQueries/useCollectionPoints'
import type { DetectionDTO } from '@/hooks/useQueries/useRadarsSearch'
import type { UseSearchByRadarResultDynamicFilter } from '@/hooks/useSearchByRadarResultDynamicFilter'
import { generateRadarReport } from '@/http/cars/radar/generate-radar-report'
import { downloadFile } from '@/utils/download-file'

enum FileType {
  'PDF' = 'PDF',
  'CSV' = 'CSV',
}

enum ApplyFilters {
  'Sim' = 'Sim',
  'Não' = 'Não',
}

interface DownloadReportProps {
  data: DetectionDTO[]
  isLoading: boolean
  filters: UseSearchByRadarResultDynamicFilter
}

export function DownloadReport({
  data,
  isLoading,
  filters,
}: DownloadReportProps) {
  const { formattedSearchParams } = useCarRadarSearchParams()
  const [fileType, setFileType] = useState<FileType>(FileType.PDF)
  const [applyFilters, setApplyFilters] = useState<ApplyFilters>(
    ApplyFilters.Sim,
  )
  const [isDownloading, setIsDownloading] = useState(false)

  const { data: radars } = useCollectionPoints()

  const selectedData = useMemo(
    () => (applyFilters === ApplyFilters.Sim ? filters.filteredData : data),
    [applyFilters, filters.filteredData, data],
  )

  const handleDownload = useCallback(async () => {
    if (!filters.filteredData) throw new Error('filteredData is required')
    if (!formattedSearchParams)
      throw new Error('formattedSearchParams is required')

    setIsDownloading(true)
    try {
      const blob = await generateRadarReport({
        fileType,
        detections: selectedData || [],
        radars: (radars || []).filter((radar) =>
          formattedSearchParams.radarIds.includes(radar.cetRioCode),
        ),
        parameters: {
          startTime: new Date(formattedSearchParams.date.from).toISOString(),
          endTime: new Date(formattedSearchParams.date.to).toISOString(),
          radarIds: formattedSearchParams.radarIds,
          plate: formattedSearchParams.plate,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        filters: {
          applyFilters: applyFilters === ApplyFilters.Sim,
          selectedPlate: filters.selectedPlate,
          selectedLocations: filters.selectedLocations,
          selectedRadars: filters.selectedRadars,
        },
      })
      downloadFile(blob, `busca_por_equipamento.${fileType.toLowerCase()}`)
    } catch {
      toast.error('Não foi possível gerar o relatório. Tente novamente.')
    } finally {
      setIsDownloading(false)
    }
  }, [
    filters.filteredData,
    formattedSearchParams,
    fileType,
    selectedData,
    radars,
    applyFilters,
    filters.selectedLocations,
    filters.selectedPlate,
    filters.selectedRadars,
  ])

  const handleFileTypeChange = useCallback(
    (value: string) => setFileType(value as FileType),
    [],
  )

  const handleApplyFiltersChange = useCallback(
    (value: string) => setApplyFilters(value as ApplyFilters),
    [],
  )

  return (
    <Dialog>
      <Tooltip asChild text="Baixar Relatório">
        <span tabIndex={0}>
          <DialogTrigger asChild>
            <Button
              variant="secondary"
              size="icon"
              disabled={isLoading || isDownloading}
            >
              <Download className="size-4 shrink-0" />
            </Button>
          </DialogTrigger>
        </span>
      </Tooltip>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Relatório de Busca por Equipamento</DialogTitle>
          <DialogDescription>
            Baixe um relatório PDF ou CSV contendo o resultado da busca
            realizada. Você pode escolher por aplicar ou não os filtros
            dinâmicos.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <div className="flex gap-2">
            <Label>Formato do arquivo:</Label>
            <RadioGroup
              defaultValue={fileType}
              className="flex"
              value={fileType}
              onValueChange={handleFileTypeChange}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value={FileType.PDF} id={FileType.PDF} />
                <Label htmlFor={FileType.PDF} className="cursor-pointer">
                  PDF
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value={FileType.CSV} id={FileType.CSV} />
                <Label htmlFor={FileType.CSV} className="cursor-pointer">
                  CSV
                </Label>
              </div>
            </RadioGroup>
          </div>
          <div className="flex gap-2">
            <Label>Aplicar filtros dinâmicos: </Label>
            <RadioGroup
              defaultValue={applyFilters}
              className="flex"
              value={applyFilters}
              onValueChange={handleApplyFiltersChange}
            >
              <Tooltip text="Em breve">
                <div className="flex items-center space-x-2">
                  <RadioGroupItem
                    value={ApplyFilters.Sim}
                    id={ApplyFilters.Sim}
                  />
                  <Label htmlFor={ApplyFilters.Sim} className="cursor-pointer">
                    Sim
                  </Label>
                </div>
              </Tooltip>
              <div className="flex items-center space-x-2">
                <RadioGroupItem
                  value={ApplyFilters.Não}
                  id={ApplyFilters.Não}
                />
                <Label htmlFor={ApplyFilters.Não} className="cursor-pointer">
                  Não
                </Label>
              </div>
            </RadioGroup>
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancelar</Button>
          </DialogClose>
          <Button
            onClick={handleDownload}
            disabled={isDownloading}
            aria-busy={isDownloading}
          >
            {isDownloading && <Spinner className="mr-2 size-4 text-current" />}
            {isDownloading ? 'Preparando relatório...' : 'Obter Relatório'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
