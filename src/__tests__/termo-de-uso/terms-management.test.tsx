import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { toast } from 'sonner'

import TermoDeUsoDetailPage from '@/app/(app)/configuracoes/termo-de-uso/[id]/page'
import { extractTermsApiErrorMessage } from '@/app/(app)/configuracoes/termo-de-uso/components/terms-api-error'
import { TermsDraftEditorPage } from '@/app/(app)/configuracoes/termo-de-uso/components/terms-draft-editor-page'
import { TermsVersionReadonlyView } from '@/app/(app)/configuracoes/termo-de-uso/components/terms-version-readonly-view'
import { TermsVersionsDashboard } from '@/app/(app)/configuracoes/termo-de-uso/components/terms-versions-dashboard'
import NovoTermoDeUsoPage from '@/app/(app)/configuracoes/termo-de-uso/novo/page'
import * as termsHttp from '@/http/terms-of-use'
import type {
  TermsVersionDetail,
  TermsVersionSummary,
} from '@/http/terms-of-use/types'
import {
  computeSha256Hex,
  shortSha256,
} from '@/lib/terms-of-use/canonical-markdown'

const mockPush = jest.fn()
const mockReplace = jest.fn()
const mockRefresh = jest.fn()
let mockSearchParams = new URLSearchParams()

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    refresh: mockRefresh,
  }),
  useSearchParams: () => mockSearchParams,
}))

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

jest.mock('sonner', () => ({
  toast: {
    error: jest.fn(),
    warning: jest.fn(),
    success: jest.fn(),
  },
}))

jest.mock('@/http/terms-of-use', () => ({
  listTermsVersions: jest.fn(),
  getTermsVersion: jest.fn(),
  createTermsDraft: jest.fn(),
  updateTermsDraft: jest.fn(),
  deleteTermsDraft: jest.fn(),
  publishTermsVersion: jest.fn(),
  deactivateTermsVersion: jest.fn(),
}))

const mockListTermsVersions =
  termsHttp.listTermsVersions as jest.MockedFunction<
    typeof termsHttp.listTermsVersions
  >
const mockGetTermsVersion = termsHttp.getTermsVersion as jest.MockedFunction<
  typeof termsHttp.getTermsVersion
>
const mockCreateTermsDraft = termsHttp.createTermsDraft as jest.MockedFunction<
  typeof termsHttp.createTermsDraft
>
const mockUpdateTermsDraft = termsHttp.updateTermsDraft as jest.MockedFunction<
  typeof termsHttp.updateTermsDraft
>
const mockDeleteTermsDraft = termsHttp.deleteTermsDraft as jest.MockedFunction<
  typeof termsHttp.deleteTermsDraft
>
const mockPublishTermsVersion =
  termsHttp.publishTermsVersion as jest.MockedFunction<
    typeof termsHttp.publishTermsVersion
  >
const mockDeactivateTermsVersion =
  termsHttp.deactivateTermsVersion as jest.MockedFunction<
    typeof termsHttp.deactivateTermsVersion
  >

function renderWithQueryClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  )
}

const SAMPLE_HASH_ACTIVE =
  'a1b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff00'
const SAMPLE_HASH_INACTIVE =
  '1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff'

function makeSummary(
  overrides: Partial<TermsVersionSummary> = {},
): TermsVersionSummary {
  return {
    id: 'ver-1',
    version: '1.0.0',
    title: 'Termo de Uso CIVITAS',
    subtitle: 'Condições gerais',
    effective_label: 'Vigente a partir de 01/12/2026',
    change_summary: 'Versão inicial',
    status: 'draft',
    content_sha256: null,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-02T14:30:00Z',
    published_at: null,
    deactivated_at: null,
    created_by_name: 'Dev Admin',
    updated_by_name: 'Dev Admin',
    ...overrides,
  }
}

function makeDetail(
  overrides: Partial<TermsVersionDetail> = {},
): TermsVersionDetail {
  return {
    ...makeSummary(),
    content_markdown: '## 1. Objeto\n\nEste termo regula o uso da plataforma.',
    ...overrides,
  }
}

beforeAll(() => {
  const emptyRectList = () =>
    ({
      length: 0,
      item: () => null,
      [Symbol.iterator]: function* () {},
    }) as unknown as DOMRectList

  const emptyRect = () =>
    ({
      top: 0,
      left: 0,
      bottom: 0,
      right: 0,
      width: 0,
      height: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect

  if (typeof Range !== 'undefined') {
    if (!Range.prototype.getClientRects) {
      Range.prototype.getClientRects = emptyRectList
    }
    if (!Range.prototype.getBoundingClientRect) {
      Range.prototype.getBoundingClientRect = emptyRect
    }
  }

  if (typeof Element !== 'undefined' && !Element.prototype.getClientRects) {
    Element.prototype.getClientRects = emptyRectList
  }

  if (typeof document !== 'undefined' && !document.elementFromPoint) {
    document.elementFromPoint = () => null
  }
})

beforeEach(() => {
  jest.clearAllMocks()
  mockSearchParams = new URLSearchParams()
})

describe('TermsVersionsDashboard', () => {
  it('displays active published card with version, effective label, short hash, and actions when a published version exists', async () => {
    const published = makeSummary({
      id: 'ver-pub',
      version: '2.0.0',
      title: 'Termo de Uso v2',
      effective_label: 'Vigente a partir de 05/12/2026',
      status: 'published',
      content_sha256: SAMPLE_HASH_ACTIVE,
      published_at: '2026-12-05T12:00:00Z',
    })
    const draft = makeSummary({
      id: 'ver-draft',
      version: '2.1.0-rc1',
      status: 'draft',
    })

    mockListTermsVersions.mockResolvedValue([published, draft])

    renderWithQueryClient(<TermsVersionsDashboard />)

    const activeCard = await screen.findByTestId('active-terms-card')
    expect(within(activeCard).getByText('Vigente')).toBeInTheDocument()
    expect(within(activeCard).getByText(/v2\.0\.0/)).toBeInTheDocument()
    expect(
      within(activeCard).getByText(/Vigente a partir de 05\/12\/2026/),
    ).toBeInTheDocument()
    expect(
      within(activeCard).getByText(new RegExp(shortSha256(SAMPLE_HASH_ACTIVE))),
    ).toBeInTheDocument()

    expect(
      within(activeCard).getByRole('link', { name: /visualizar/i }),
    ).toHaveAttribute('href', '/configuracoes/termo-de-uso/ver-pub')
    expect(
      within(activeCard).getByRole('link', {
        name: /duplicar para rascunho/i,
      }),
    ).toHaveAttribute('href', '/configuracoes/termo-de-uso/novo?from=ver-pub')
    expect(
      within(activeCard).getByRole('button', { name: /desativar/i }),
    ).toBeInTheDocument()
  })

  it('displays neutral empty active card when no version is published', async () => {
    mockListTermsVersions.mockResolvedValue([
      makeSummary({ id: 'ver-draft', version: '1.0.0', status: 'draft' }),
    ])

    renderWithQueryClient(<TermsVersionsDashboard />)

    expect(
      await screen.findByText(/nenhum termo de uso ativo no momento/i),
    ).toBeInTheDocument()
  })

  it('opens confirmation AlertDialog on Desativar and calls deactivateTermsVersion', async () => {
    const published = makeSummary({
      id: 'ver-pub',
      version: '2.0.0',
      status: 'published',
      content_sha256: SAMPLE_HASH_ACTIVE,
    })
    mockListTermsVersions.mockResolvedValue([published])
    mockDeactivateTermsVersion.mockResolvedValue(
      makeDetail({ ...published, status: 'inactive' }),
    )

    renderWithQueryClient(<TermsVersionsDashboard />)

    const activeCard = await screen.findByTestId('active-terms-card')
    fireEvent.click(
      within(activeCard).getByRole('button', { name: /desativar/i }),
    )

    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent(/desativar/i)

    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole('button', { name: /desativar/i }),
      )
    })

    await waitFor(() => {
      expect(mockDeactivateTermsVersion).toHaveBeenCalledWith('ver-pub')
    })
    expect(toast.success).toHaveBeenCalled()
    expect(mockRefresh).toHaveBeenCalled()
  })

  it('shows Excluir button only for draft rows, opens AlertDialog, and calls deleteTermsDraft', async () => {
    const published = makeSummary({
      id: 'ver-pub',
      version: '2.0.0',
      status: 'published',
      content_sha256: SAMPLE_HASH_ACTIVE,
    })
    const draft = makeSummary({
      id: 'ver-draft',
      version: '2.1.0',
      status: 'draft',
    })
    const inactive = makeSummary({
      id: 'ver-old',
      version: '1.0.0',
      status: 'inactive',
      content_sha256: SAMPLE_HASH_INACTIVE,
    })

    mockListTermsVersions.mockResolvedValue([published, draft, inactive])
    mockDeleteTermsDraft.mockResolvedValue(undefined)

    renderWithQueryClient(<TermsVersionsDashboard />)

    await screen.findByText('v2.1.0')

    const rows = screen.getAllByRole('row')
    const publishedRow = rows.find((r) => r.textContent?.includes('v2.0.0'))!
    const draftRow = rows.find((r) => r.textContent?.includes('v2.1.0'))!
    const inactiveRow = rows.find((r) => r.textContent?.includes('v1.0.0'))!

    expect(
      within(publishedRow).queryByRole('button', { name: /excluir/i }),
    ).not.toBeInTheDocument()
    expect(
      within(inactiveRow).queryByRole('button', { name: /excluir/i }),
    ).not.toBeInTheDocument()

    const deleteButton = within(draftRow).getByRole('button', {
      name: /excluir/i,
    })
    fireEvent.click(deleteButton)

    const dialog = await screen.findByRole('alertdialog')
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: /excluir/i }))
    })

    await waitFor(() => {
      expect(mockDeleteTermsDraft).toHaveBeenCalledWith('ver-draft')
    })
    expect(toast.success).toHaveBeenCalled()
  })

  it('publishes a draft from the table after AlertDialog confirmation and redirects immediately to /termo-de-uso', async () => {
    const draft = makeSummary({
      id: 'ver-draft',
      version: '3.0.0',
      status: 'draft',
    })
    mockListTermsVersions.mockResolvedValue([draft])
    mockPublishTermsVersion.mockResolvedValue(
      makeDetail({ ...draft, status: 'published' }),
    )

    renderWithQueryClient(<TermsVersionsDashboard />)

    await screen.findByText('v3.0.0')
    const rows = screen.getAllByRole('row')
    const draftRow = rows.find((r) => r.textContent?.includes('v3.0.0'))!

    fireEvent.click(within(draftRow).getByRole('button', { name: /publicar/i }))

    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent(/3\.0\.0/)

    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: /publicar/i }))
    })

    await waitFor(() => {
      expect(mockPublishTermsVersion).toHaveBeenCalledWith('ver-draft')
    })
    expect(toast.success).toHaveBeenCalled()
    expect(mockReplace).toHaveBeenCalledWith('/termo-de-uso')
    expect(mockRefresh).toHaveBeenCalled()
  })

  it('enables pagination controls when there are more than 10 versions and navigates to page 2', async () => {
    const versions = Array.from({ length: 11 }, (_, idx) =>
      makeSummary({
        id: `ver-${idx + 1}`,
        version: `${idx + 1}.0.0`,
        status: idx === 0 ? 'published' : 'inactive',
        content_sha256: SAMPLE_HASH_INACTIVE,
      }),
    )
    mockListTermsVersions.mockResolvedValue(versions)

    renderWithQueryClient(<TermsVersionsDashboard />)

    expect(await screen.findByText('v2.0.0')).toBeInTheDocument()
    expect(screen.queryByText('v11.0.0')).not.toBeInTheDocument()
    expect(screen.getByText('Total de 11 item(s)')).toBeInTheDocument()
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /próxima página/i }))

    expect(await screen.findByText('v11.0.0')).toBeInTheDocument()
    expect(screen.getByText('Página 2 de 2')).toBeInTheDocument()
  })

  it('uses Portuguese fallback on 500/network errors and parses FastAPI 422 array errors in dashboard actions', async () => {
    const draft = makeSummary({
      id: 'ver-draft-err',
      version: '4.0.0',
      status: 'draft',
    })
    mockListTermsVersions.mockResolvedValue([draft])
    mockDeleteTermsDraft
      .mockRejectedValueOnce(
        Object.assign(new Error('Request failed with status code 500'), {
          isAxiosError: true,
          response: { status: 500, data: { detail: 'Internal Server Error' } },
        }),
      )
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: {
          status: 422,
          data: {
            detail: [{ msg: 'Rascunho bloqueado para exclusão' }],
          },
        },
      })

    renderWithQueryClient(<TermsVersionsDashboard />)

    await screen.findByText('v4.0.0')
    const draftRow = screen
      .getAllByRole('row')
      .find((r) => r.textContent?.includes('v4.0.0'))!

    fireEvent.click(within(draftRow).getByRole('button', { name: /excluir/i }))
    let dialog = await screen.findByRole('alertdialog')
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: /excluir/i }))
    })

    expect(toast.error).toHaveBeenCalledWith(
      'Não foi possível excluir este rascunho.',
    )

    fireEvent.click(within(draftRow).getByRole('button', { name: /excluir/i }))
    dialog = await screen.findByRole('alertdialog')
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: /excluir/i }))
    })

    expect(toast.error).toHaveBeenCalledWith('Rascunho bloqueado para exclusão')
  })
})

describe('TermsDraftEditorPage', () => {
  it('validates required fields via Zod before saving or publishing', async () => {
    renderWithQueryClient(<TermsDraftEditorPage />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /salvar rascunho/i }))
    })

    expect(await screen.findByText(/informe a versão/i)).toBeInTheDocument()
    expect(screen.getByText(/informe o título/i)).toBeInTheDocument()
    expect(screen.getByText(/informe o texto de vigência/i)).toBeInTheDocument()
    expect(
      screen.getByText(/o conteúdo do termo não pode estar vazio/i),
    ).toBeInTheDocument()
    expect(mockCreateTermsDraft).not.toHaveBeenCalled()

    // Also validates no spaces in version
    fireEvent.change(screen.getByLabelText(/versão/i), {
      target: { value: '1.0 0' },
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /publicar versão/i }))
    })
    expect(
      await screen.findByText(/versão não pode conter espaços/i),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('keeps content validation error visible when saving or publishing from the Pré-visualização tab', async () => {
    const user = userEvent.setup()
    renderWithQueryClient(<TermsDraftEditorPage />)

    fireEvent.change(screen.getByLabelText(/versão/i), {
      target: { value: '1.0.0' },
    })
    fireEvent.change(screen.getByLabelText(/vigência/i), {
      target: { value: 'Vigente em 2027' },
    })
    fireEvent.change(screen.getByLabelText(/^título/i), {
      target: { value: 'Termo Sem Conteúdo' },
    })

    await user.click(screen.getByRole('tab', { name: /pré-visualização/i }))

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /salvar rascunho/i }))
    })

    expect(
      await screen.findByText(/o conteúdo do termo não pode estar vazio/i),
    ).toBeInTheDocument()
    expect(mockCreateTermsDraft).not.toHaveBeenCalled()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /publicar versão/i }))
    })

    expect(
      await screen.findByText(/o conteúdo do termo não pode estar vazio/i),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('prevents duplicate draft creation on rapid double-submit and normalizes initial markdown so form is not falsely dirty', async () => {
    let resolveCreate!: (value: TermsVersionDetail) => void
    mockCreateTermsDraft.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve
        }),
    )

    const draftWithCrLf = makeDetail({
      id: 'draft-norm',
      version: '1.2.0',
      content_markdown: '## 1. Objeto  \r\n\r\nTexto com CRLF.  \r\n',
    })

    const { unmount } = renderWithQueryClient(
      <TermsDraftEditorPage initialDraft={draftWithCrLf} />,
    )

    // Clicking Voltar immediately should NOT open discard dialog (initial markdown normalized)
    fireEvent.click(screen.getByRole('button', { name: /voltar/i }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(mockPush).toHaveBeenCalledWith('/configuracoes/termo-de-uso')
    unmount()

    const prefill = makeDetail({
      id: 'prefill-1',
      version: '1.0.0',
      content_markdown: '## 1. Objeto\n\nConteúdo válido.',
    })
    const created = makeDetail({
      id: 'draft/special?id=1',
      version: '3.0.0',
      title: prefill.title,
      effective_label: prefill.effective_label,
      content_markdown: prefill.content_markdown,
    })

    renderWithQueryClient(<TermsDraftEditorPage prefillFrom={prefill} />)

    fireEvent.change(screen.getByLabelText(/versão/i), {
      target: { value: '3.0.0' },
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /publicar versão/i }))
    })

    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Publicar a versão v3.0.0?')
    const confirmBtn = within(dialog).getByRole('button', {
      name: /^publicar$/i,
    })

    mockPublishTermsVersion.mockRejectedValueOnce(new Error('Publish failed'))

    await act(async () => {
      fireEvent.click(confirmBtn)
      fireEvent.click(confirmBtn)
    })

    expect(mockCreateTermsDraft).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveCreate(created)
    })

    await waitFor(() => {
      expect(mockPublishTermsVersion).toHaveBeenCalledTimes(1)
      expect(mockReplace).toHaveBeenCalledWith(
        `/configuracoes/termo-de-uso/${encodeURIComponent(created.id)}`,
      )
    })
  })

  it('switches to Pré-visualização tab and renders TermsDocumentView with current content and live SHA-256 hash', async () => {
    const user = userEvent.setup()
    const markdown = '## 1. Objeto\n\nTexto da versão preliminar.'
    const expectedHash = await computeSha256Hex(markdown)

    const draft = makeDetail({
      id: 'draft-1',
      version: '1.2.0',
      title: 'Termo Preliminar',
      effective_label: 'Vigente em 10/12/2026',
      content_markdown: markdown,
    })

    renderWithQueryClient(<TermsDraftEditorPage initialDraft={draft} />)

    const previewTab = screen.getByRole('tab', { name: /pré-visualização/i })
    await user.click(previewTab)

    expect(
      await screen.findByRole('heading', { name: 'Termo Preliminar' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(new RegExp(shortSha256(expectedHash))),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/texto da versão preliminar\./i),
    ).toBeInTheDocument()
  })

  it('on /novo: saves draft first on Publicar versão, preserves draftId and updates URL on 409 without duplicating drafts on retry, then redirects on success', async () => {
    const prefill = makeDetail({
      id: 'old-ver',
      version: '1.0.0',
      title: 'Termo Base',
      subtitle: 'Subtítulo base',
      effective_label: 'Vigente a partir de 01/12/2026',
      content_markdown: '## 1. Objeto\n\nConteúdo válido do termo.',
    })

    renderWithQueryClient(<TermsDraftEditorPage prefillFrom={prefill} />)

    // prefillFrom leaves version and change_summary blank
    expect(screen.getByLabelText(/versão/i)).toHaveValue('')
    expect(screen.getByLabelText(/resumo das alterações/i)).toHaveValue('')

    fireEvent.change(screen.getByLabelText(/versão/i), {
      target: { value: '2.0.0' },
    })

    const createdDraft = makeDetail({
      id: 'created-draft-99',
      version: '2.0.0',
      title: 'Termo Base',
      subtitle: 'Subtítulo base',
      effective_label: 'Vigente a partir de 01/12/2026',
      content_markdown: '## 1. Objeto\n\nConteúdo válido do termo.',
      status: 'draft',
    })

    mockCreateTermsDraft.mockResolvedValue(createdDraft)
    mockPublishTermsVersion.mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 409,
        data: { detail: 'Já existe uma versão com este identificador.' },
      },
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /publicar versão/i }))
    })

    const confirmDialog = await screen.findByRole('alertdialog')
    await act(async () => {
      fireEvent.click(
        within(confirmDialog).getByRole('button', { name: /publicar/i }),
      )
    })

    await waitFor(() => {
      expect(mockCreateTermsDraft).toHaveBeenCalledTimes(1)
      expect(mockPublishTermsVersion).toHaveBeenCalledWith('created-draft-99')
    })

    expect(mockReplace).toHaveBeenCalledWith(
      '/configuracoes/termo-de-uso/created-draft-99',
    )
    expect(
      await screen.findByText(/já existe uma versão com este identificador/i),
    ).toBeInTheDocument()
    expect(toast.error).toHaveBeenCalled()

    // User fixes version and retries publishing — must update existing draft, NOT create a second draft!
    fireEvent.change(screen.getByLabelText(/versão/i), {
      target: { value: '2.0.1' },
    })

    const updatedDraft = makeDetail({
      ...createdDraft,
      version: '2.0.1',
    })
    mockUpdateTermsDraft.mockResolvedValue(updatedDraft)
    mockPublishTermsVersion.mockResolvedValueOnce({
      ...updatedDraft,
      status: 'published',
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /publicar versão/i }))
    })

    const retryDialog = await screen.findByRole('alertdialog')
    await act(async () => {
      fireEvent.click(
        within(retryDialog).getByRole('button', { name: /publicar/i }),
      )
    })

    await waitFor(() => {
      expect(mockUpdateTermsDraft).toHaveBeenCalledWith(
        'created-draft-99',
        expect.objectContaining({ version: '2.0.1' }),
      )
      expect(mockPublishTermsVersion).toHaveBeenCalledWith('created-draft-99')
    })

    expect(mockCreateTermsDraft).toHaveBeenCalledTimes(1)
    expect(toast.success).toHaveBeenCalled()
    expect(mockReplace).toHaveBeenCalledWith('/termo-de-uso')
    expect(mockRefresh).toHaveBeenCalled()
  })

  it('prompts confirmation AlertDialog when clicking Voltar with unsaved changes', async () => {
    const draft = makeDetail({ id: 'draft-1' })
    renderWithQueryClient(<TermsDraftEditorPage initialDraft={draft} />)

    fireEvent.change(screen.getByLabelText(/^título/i), {
      target: { value: 'Título alterado' },
    })

    fireEvent.click(screen.getByRole('button', { name: /voltar/i }))

    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent(/alterações não salvas/i)

    fireEvent.click(
      within(dialog).getByRole('button', { name: /descartar e voltar/i }),
    )
    expect(mockPush).toHaveBeenCalledWith('/configuracoes/termo-de-uso')
  })
})

describe('TermsVersionReadonlyView', () => {
  it('renders TermsDocumentView in read-only mode without editable inputs and provides duplicate link', () => {
    const published = makeDetail({
      id: 'ver-pub-42',
      version: '2.0.0',
      title: 'Termo Vigente',
      effective_label: 'Vigente a partir de 01/12/2026',
      status: 'published',
      content_sha256: SAMPLE_HASH_ACTIVE,
      content_markdown: '## 1. Cláusula\n\nConteúdo imutável.',
      acceptance_count: 15,
    })

    renderWithQueryClient(<TermsVersionReadonlyView version={published} />)

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Termo Vigente' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/conteúdo imutável\./i)).toBeInTheDocument()

    const duplicateLink = screen.getByRole('link', {
      name: /duplicar para novo rascunho/i,
    })
    expect(duplicateLink).toHaveAttribute(
      'href',
      '/configuracoes/termo-de-uso/novo?from=ver-pub-42',
    )
  })
})

describe('Terms management App Router pages', () => {
  it('NovoTermoDeUsoPage loads ?from=<id> and pre-fills title/effective_label/content while leaving version empty', async () => {
    mockSearchParams = new URLSearchParams('from=ver-source')
    mockGetTermsVersion.mockResolvedValue(
      makeDetail({
        id: 'ver-source',
        version: '1.0.0',
        title: 'Termo Clonado',
        effective_label: 'Vigente desde 2025',
        change_summary: 'Resumo antigo',
        status: 'published',
      }),
    )

    renderWithQueryClient(<NovoTermoDeUsoPage />)

    expect(await screen.findByDisplayValue('Termo Clonado')).toBeInTheDocument()
    expect(screen.getByLabelText(/versão/i)).toHaveValue('')
    expect(screen.getByLabelText(/resumo das alterações/i)).toHaveValue('')
    expect(mockGetTermsVersion).toHaveBeenCalledWith('ver-source')
  })

  it('TermoDeUsoDetailPage renders destructive 404 alert, draft editor for draft, and readonly view for published', async () => {
    mockGetTermsVersion.mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 404 },
    })

    const { unmount } = renderWithQueryClient(
      <TermoDeUsoDetailPage params={{ id: 'missing-id' }} />,
    )

    expect(
      await screen.findByText(/versão do termo de uso não encontrada/i),
    ).toBeInTheDocument()
    unmount()

    mockGetTermsVersion.mockResolvedValueOnce(
      makeDetail({
        id: 'draft-7',
        version: '1.5.0',
        title: 'Rascunho Editável',
        status: 'draft',
      }),
    )
    const draftRender = renderWithQueryClient(
      <TermoDeUsoDetailPage params={{ id: 'draft-7' }} />,
    )
    expect(
      await screen.findByRole('button', { name: /salvar rascunho/i }),
    ).toBeInTheDocument()
    draftRender.unmount()

    mockGetTermsVersion.mockResolvedValueOnce(
      makeDetail({
        id: 'pub-7',
        version: '1.0.0',
        title: 'Versão Publicada',
        status: 'published',
        content_sha256: SAMPLE_HASH_ACTIVE,
      }),
    )
    renderWithQueryClient(<TermoDeUsoDetailPage params={{ id: 'pub-7' }} />)
    expect(
      await screen.findByRole('link', {
        name: /duplicar para novo rascunho/i,
      }),
    ).toBeInTheDocument()
  })

  it('remounts TermsDraftEditorPage with fresh state when navigating between drafts with warm cache', async () => {
    const draftA = makeDetail({
      id: 'draft-a',
      version: '1.1.0',
      title: 'Rascunho A',
      effective_label: 'Vigência A',
      status: 'draft',
    })
    const draftB = makeDetail({
      id: 'draft-b',
      version: '2.2.0',
      title: 'Rascunho B',
      effective_label: 'Vigência B',
      status: 'draft',
    })

    mockGetTermsVersion.mockResolvedValueOnce(draftA)

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    })

    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <TermoDeUsoDetailPage params={{ id: 'draft-a' }} />
      </QueryClientProvider>,
    )

    expect(await screen.findByDisplayValue('Rascunho A')).toBeInTheDocument()
    expect(screen.getByLabelText(/versão/i)).toHaveValue('1.1.0')

    // Pre-populate warm cache for draft-b so isLoading stays false (no Spinner unmount)
    queryClient.setQueryData(['terms-of-use', 'versions', 'draft-b'], draftB)

    rerender(
      <QueryClientProvider client={queryClient}>
        <TermoDeUsoDetailPage params={{ id: 'draft-b' }} />
      </QueryClientProvider>,
    )

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByDisplayValue('Rascunho B')).toBeInTheDocument()
    expect(screen.getByLabelText(/versão/i)).toHaveValue('2.2.0')
  })

  it('remounts TermsDraftEditorPage when ?from= changes on NovoTermoDeUsoPage', async () => {
    const sourceA = makeDetail({
      id: 'src-a',
      version: '1.0.0',
      title: 'Origem A',
      effective_label: 'Vigência A',
      status: 'published',
    })
    const sourceB = makeDetail({
      id: 'src-b',
      version: '2.0.0',
      title: 'Origem B',
      effective_label: 'Vigência B',
      status: 'published',
    })

    mockGetTermsVersion.mockResolvedValueOnce(sourceA)

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    })

    mockSearchParams = new URLSearchParams('from=src-a')
    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <NovoTermoDeUsoPage />
      </QueryClientProvider>,
    )

    expect(await screen.findByDisplayValue('Origem A')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/versão/i), {
      target: { value: '1.9.9' },
    })
    expect(screen.getByLabelText(/versão/i)).toHaveValue('1.9.9')

    // Pre-populate warm cache for src-b so isLoading stays false (no Spinner unmount)
    queryClient.setQueryData(['terms-of-use', 'versions', 'src-b'], sourceB)

    mockSearchParams = new URLSearchParams('from=src-b')
    rerender(
      <QueryClientProvider client={queryClient}>
        <NovoTermoDeUsoPage />
      </QueryClientProvider>,
    )

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByDisplayValue('Origem B')).toBeInTheDocument()
    expect(screen.getByLabelText(/versão/i)).toHaveValue('')
  })
})

describe('extractTermsApiErrorMessage', () => {
  it('returns Portuguese fallback for Axios 5xx and network errors even when error.message is in English', () => {
    const fallback = 'Não foi possível salvar o rascunho.'
    const serverError = Object.assign(
      new Error('Request failed with status code 500'),
      {
        isAxiosError: true,
        response: { status: 500, data: { detail: 'Internal error' } },
      },
    )
    const networkError = Object.assign(new Error('Network Error'), {
      isAxiosError: true,
    })

    expect(extractTermsApiErrorMessage(serverError, fallback)).toBe(fallback)
    expect(extractTermsApiErrorMessage(networkError, fallback)).toBe(fallback)
  })

  it('extracts FastAPI 422 array detail messages cleanly', () => {
    const validationError = Object.assign(
      new Error('Request failed with status code 422'),
      {
        isAxiosError: true,
        response: {
          status: 422,
          data: {
            detail: [
              { loc: ['body', 'version'], msg: 'Versão inválida' },
              { loc: ['body', 'title'], msg: 'Título obrigatório' },
            ],
          },
        },
      },
    )

    expect(extractTermsApiErrorMessage(validationError, 'Fallback')).toBe(
      'Versão inválida; Título obrigatório',
    )
  })
})
