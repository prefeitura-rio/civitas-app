import {
  getEmailsAguardandoResposta,
  getEmailsNaoLidos,
  getEmailsRespondidos,
  getEmailsSpam,
} from '@/http/emails/get-emails'
import { getInstitutionAuthorities } from '@/http/institution-authorities'
import { getMonitoredPlates } from '@/http/monitored-plates'
import { getRequestingInstitutions } from '@/http/requesting-institutions'
import { getTicketShiftClosings } from '@/http/tickets/get-ticket-shift-closings'
import { api } from '@/lib/api'

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn() },
}))

const mockedGet = api.get as jest.Mock

const emptyPage = { items: [], total: 120, page: 2, size: 50, pages: 3 }

describe('pagination contract', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockedGet.mockResolvedValue({ data: emptyPage })
  })

  it.each([
    ['/emails/unread', getEmailsNaoLidos],
    ['/emails/awaiting-response', getEmailsAguardandoResposta],
    ['/emails/spam', getEmailsSpam],
    ['/emails/responded', getEmailsRespondidos],
  ])('sends size to %s', async (url, fetchEmails) => {
    await fetchEmails({ page: 2, pageSize: 10 })
    expect(mockedGet).toHaveBeenCalledWith(url, {
      params: { page: 2, size: 10 },
    })
  })

  it('sends size to /tickets/shift-closings', async () => {
    await getTicketShiftClosings({ page: 3, size: 20 })
    expect(mockedGet).toHaveBeenCalledWith('/tickets/shift-closings', {
      params: expect.objectContaining({ page: 3, size: 20 }),
    })
    expect(mockedGet.mock.calls[0][1].params).not.toHaveProperty('page_size')
  })

  it.each([
    ['monitored plates', () => getMonitoredPlates({ page: 2, size: 50 })],
    [
      'institution authorities',
      () => getInstitutionAuthorities({ page: 2, size: 50 }),
    ],
    [
      'requesting institutions',
      () => getRequestingInstitutions({ page: 2, size: 50 }),
    ],
  ])('reads %s pagination from the response root', async (_, fetchPage) => {
    const { data } = await fetchPage()
    expect(data).toEqual({ items: [], total: 120, page: 2, size: 50, pages: 3 })
  })
})
