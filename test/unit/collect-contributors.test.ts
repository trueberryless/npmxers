import { writeFile } from 'node:fs/promises'

import { afterEach, describe, expect, test, vi } from 'vitest'

vi.mock('node:fs/promises', () => ({ mkdir: vi.fn(), writeFile: vi.fn() }))

vi.mock('octokit', () => {
  const user = { id: 1, login: 'alice' }

  class Octokit {
    static plugin() {
      return Octokit
    }

    paginate = Object.assign(async () => [{ name: 'first' }, { name: 'second' }], {
      async *iterator(route: string, { repo }: { repo: string }) {
        if (repo === 'second') throw new Error('Bad gateway')
        yield { data: route === 'issues' ? [{ number: 1, user }] : [] }
      },
    })

    rest = {
      issues: { listCommentsForRepo: 'comments', listForRepo: 'issues' },
      pulls: { list: 'pulls' },
      repos: { listForOrg: 'repos' },
    }
  }

  return { Octokit }
})

afterEach(() => {
  process.exitCode = undefined
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('collect-contributors', () => {
  test('fails without saving anything when GitHub errors partway through', async () => {
    vi.stubEnv('NUXT_GITHUB_TOKEN', 'token')
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    await import('../../scripts/collect-contributors')
    await vi.waitFor(() => expect(error).toHaveBeenCalled())

    await vi.waitFor(() => expect(process.exitCode).toBe(1))
    expect(writeFile).not.toHaveBeenCalled()
  })
})
