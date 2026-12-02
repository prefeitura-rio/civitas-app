'use client'

import { CheckIcon, ChevronsUpDown } from 'lucide-react'
import { type Ref, useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { useCollectionPoints } from '@/hooks/useQueries/useCollectionPoints'
import { cn } from '@/lib/utils'
import {
  describeRadarCollectionPoint,
  filterRadarCollectionPoints,
  normalizeRadarCollectionPointCode,
  radarCollectionPointError,
} from '@/utils/radar-collection-point'

import styles from './radar-equipment-combobox.module.css'

type Props = {
  value: string
  onChange: (code: string) => void
  onBlur?: () => void
  /** Códigos já gravados no serviço: a API não os confere de novo, então aqui também não. */
  savedCodes?: readonly string[]
  ariaLabel: string
  className?: string
  /** Classes extras da lista; use z-[120] dentro do drawer, que fica acima do z-50 padrão. */
  popoverContentClassName?: string
  name?: string
  triggerRef?: Ref<HTMLButtonElement>
}

export function RadarEquipmentCombobox({
  value,
  onChange,
  onBlur,
  savedCodes,
  ariaLabel,
  className,
  popoverContentClassName,
  name,
  triggerRef,
}: Props) {
  const { data: points, isError, refetch } = useCollectionPoints()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  // Lista vazia é tratada como falha: sem ela, todo código seria acusado como inexistente.
  const unavailable = isError || points?.length === 0

  const byCode = useMemo(
    () => new Map((points ?? []).map((p) => [p.cetRioCode, p])),
    [points],
  )
  const knownCodes = useMemo(
    () => (points && !unavailable ? new Set(byCode.keys()) : null),
    [points, unavailable, byCode],
  )

  const { items, total } = useMemo(
    () => filterRadarCollectionPoints(points ?? [], search),
    [points, search],
  )

  const selectedCode = normalizeRadarCollectionPointCode(value)
  const selectedPoint = byCode.get(selectedCode)
  const error = radarCollectionPointError(value, knownCodes, savedCodes)

  const typedCode = normalizeRadarCollectionPointCode(search)
  const canUseTyped =
    typedCode !== '' &&
    /^\d+$/.test(search.trim()) &&
    !items.some((p) => p.cetRioCode === typedCode)

  function select(code: string) {
    onChange(code)
    setOpen(false)
    setSearch('')
    onBlur?.()
  }

  return (
    <div className="min-w-0 flex-1 space-y-1">
      <Popover
        modal
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setSearch('')
        }}
      >
        <PopoverTrigger asChild>
          <Button
            ref={triggerRef}
            type="button"
            variant="outline"
            role="combobox"
            aria-label={ariaLabel}
            aria-expanded={open}
            aria-invalid={error ? true : undefined}
            name={name}
            className={cn(
              'w-full min-w-0 justify-between overflow-hidden',
              !value && 'text-muted-foreground',
              className,
            )}
          >
            <span className="min-w-0 flex-1 truncate text-left">
              {value || 'Selecionar equipamento'}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className={cn(
            'w-[var(--radix-popover-trigger-width)] min-w-[18rem] p-0',
            styles.popover,
            popoverContentClassName,
          )}
        >
          <Command shouldFilter={false} className={styles.command}>
            <CommandInput
              placeholder="Código, local ou bairro"
              className="h-9"
              value={search}
              onValueChange={setSearch}
            />
            <CommandList>
              {unavailable ? (
                <div className="space-y-1 p-2 text-center text-sm text-muted-foreground">
                  <p>Não foi possível carregar a lista de equipamentos.</p>
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0"
                    onClick={() => refetch()}
                  >
                    Tentar de novo
                  </Button>
                </div>
              ) : items.length === 0 && !canUseTyped ? (
                <CommandEmpty className="p-2 text-center text-sm text-muted-foreground">
                  {points ? 'Nenhum equipamento encontrado' : 'Carregando…'}
                </CommandEmpty>
              ) : null}
              <CommandGroup>
                {canUseTyped ? (
                  <CommandItem
                    value={`usar-${typedCode}`}
                    onSelect={() => select(typedCode)}
                  >
                    Usar {typedCode}
                  </CommandItem>
                ) : null}
                {items.map((point) => (
                  <CommandItem
                    key={point.cetRioCode}
                    value={point.cetRioCode}
                    onSelect={() => select(point.cetRioCode)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{point.cetRioCode}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {describeRadarCollectionPoint(point)}
                      </span>
                    </span>
                    <CheckIcon
                      className={cn(
                        'ml-2 h-4 w-4 shrink-0',
                        point.cetRioCode === selectedCode
                          ? 'opacity-100'
                          : 'opacity-0',
                      )}
                    />
                  </CommandItem>
                ))}
                {total > items.length ? (
                  <p className="px-2 py-1.5 text-center text-xs text-muted-foreground">
                    Mostrando {items.length} de {total}. Refine a busca.
                  </p>
                ) : null}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {selectedPoint && !error ? (
        <p className="truncate text-xs text-muted-foreground">
          {describeRadarCollectionPoint(selectedPoint)}
        </p>
      ) : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
