import { fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import FieldPlugin from './index.vue'
import { aspectRatioOf, toExperience } from './experience'
import type { Experience, PickerResult } from './experience'
import { stopPreview } from './usePreviewState'

// Shaped after https://spotlight.scaleflex.com/docs/experience-picker. To be replaced with a real payload.
const pickerResult = (id: string): PickerResult => ({
  experience: {
    id,
    type: 'HOTSPOT',
    name: `Experience ${id}`,
    description: 'Interactive product callouts',
    thumbnail: `https://cdn.scaleflex.it/${id}.jpg`,
    aspectRatio: '4:3',
    tags: ['product'],
    updatedAt: '2025-01-20T14:00:00Z',
  },
  embedCode: {
    js: `<div data-spotlight-embed="${id}"></div>`,
    iframe: `<iframe src="https://spotlight.scaleflex.com/embed/${id}"></iframe>`,
    react: 'function SpotlightEmbed() {}',
    link: `https://spotlight.scaleflex.com/embed/${id}`,
  },
})
const stored = (id: string): Experience => toExperience(pickerResult(id))

/**
 * Stands in for the Visual Editor, so the tests run against the real SDK. The SDK's own `setupFieldPlugin`
 * cannot set options or initial content.
 */
const setupStoryblok = (options: Record<string, string>, initial: unknown) => {
  const origin = 'https://plugin-sandbox.storyblok.com'
  const state = { model: initial, isModalOpen: false }
  const setContent = vi.fn()
  let listeners: ((event: unknown) => void)[] = []

  const send = (action: string, callbackId?: string) => {
    const data = structuredClone({
      action,
      callbackId,
      uid: 'uid',
      language: '',
      story: { content: {} },
      schema: {
        field_type: 'test',
        options: Object.entries(options).map(([name, value]) => ({ name, value })),
      },
      ...state,
    })
    listeners.forEach((listener) => listener({ data, origin }))
  }

  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.stubGlobal('location', {
    search: '?protocol=https%3A&host=plugin-sandbox.storyblok.com&uid=uid',
  })
  vi.stubGlobal('addEventListener', (name: string, listener: never) => {
    if (name === 'message') listeners.push(listener)
  })
  vi.stubGlobal('removeEventListener', (name: string, listener: never) => {
    if (name === 'message') listeners = listeners.filter((l) => l !== listener)
  })
  vi.stubGlobal('parent', {
    postMessage: (message: any) => {
      if (message.event === 'loaded') send('loaded', message.callbackId)
      if (message.event === 'update') {
        state.model = message.model
        setContent(message.model)
        send('state-changed', message.callbackId)
      }
      if (message.event === 'toggleModal') {
        state.isModalOpen = message.status
        send('state-changed', message.callbackId)
      }
    },
  })
  return {
    state,
    setContent,
    closeModal: () => {
      state.isModalOpen = false
      send('state-changed')
    },
  }
}

const picker = { open: vi.fn(), close: vi.fn(), destroy: vi.fn() }
const pickerOptions = () => picker.open.mock.lastCall![0]

const setup = async (
  initial: unknown = [],
  options: Record<string, string> = { apiKey: 'slx_test' },
) => {
  const storyblok = setupStoryblok(options, initial)
  const view = render(FieldPlugin)
  await waitFor(() => expect(view.container).not.toBeEmptyDOMElement())
  return { ...storyblok, user: userEvent.setup() }
}

const addButton = () => screen.getByRole('button', { name: 'Add experience' })
const openPicker = async (user: ReturnType<typeof userEvent.setup>) => {
  picker.open.mockClear()
  await user.click(addButton())
  await waitFor(() => expect(picker.open).toHaveBeenCalledOnce())
}
const names = () =>
  screen
    .queryAllByTestId('experience')
    .map((item) => within(item).getByText(/^Experience/).textContent)

beforeEach(() => {
  stopPreview()
  picker.open.mockReset().mockReturnValue(picker)
  picker.destroy.mockReset()
  window.SpotlightPicker = picker
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('configuration', () => {
  test('asks for the API key but still lists stored experiences', async () => {
    await setup([stored('a')], {})
    expect(screen.getByText('apiKey')).toBeInTheDocument()
    expect(names()).toEqual(['Experience a'])
    expect(screen.queryByRole('button', { name: 'Add experience' })).toBeNull()
  })

  test('reads an empty field without writing to the story', async () => {
    const { setContent } = await setup('')
    expect(names()).toEqual([])
    expect(setContent).not.toHaveBeenCalled()
  })
})

describe('picker', () => {
  test('stores the selected experience and closes the modal', async () => {
    const { user, state } = await setup([stored('a')], { apiKey: ' slx_test ' })
    await openPicker(user)
    expect(pickerOptions()).toMatchObject({
      apiKey: 'slx_test',
      appUrl: 'https://spotlight.scaleflex.com',
    })

    pickerOptions().onSelect(pickerResult('b'))
    await waitFor(() => expect(names()).toEqual(['Experience a', 'Experience b']))
    expect(state.model).toEqual([stored('a'), stored('b')])
    expect(state.isModalOpen).toBe(false)
  })

  test('copes with optional fields missing from the payload', () => {
    const { embedCode } = pickerResult('a')
    expect(
      toExperience({ experience: { id: 'a', type: 'TOUR', name: 'A' }, embedCode }),
    ).toMatchObject({ description: null, thumbnail: null, aspectRatio: null, tags: [] })
  })

  test('refuses an experience that is already in the field', async () => {
    const { user, setContent, state } = await setup([stored('a')])
    await openPicker(user)
    pickerOptions().onSelect(pickerResult('a'))
    expect(await screen.findByText(/already in this field/)).toBeInTheDocument()
    expect(setContent).not.toHaveBeenCalled()
    expect(state.isModalOpen).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Back to the picker' }))
    expect(picker.open).toHaveBeenCalledTimes(2)
  })

  test('disables adding once the limit is reached', async () => {
    const { user } = await setup([stored('a'), stored('b')], {
      apiKey: 'slx_test',
      limit: '2',
    })
    expect(addButton()).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Remove Experience a' }))
    expect(addButton()).toBeEnabled()
  })

  test('closes without changes on cancel', async () => {
    const { user, setContent, state } = await setup([stored('a')])
    await openPicker(user)
    pickerOptions().onCancel()
    await waitFor(() => expect(addButton()).toBeInTheDocument())
    expect(state.isModalOpen).toBe(false)
    expect(setContent).not.toHaveBeenCalled()
  })

  test('replaces the picker with a message when the key is rejected', async () => {
    const { user, state } = await setup()
    await openPicker(user)
    pickerOptions().onError({ message: 'Nope', code: 'INVALID_API_KEY' })
    expect(await screen.findByText(/API key is invalid/)).toBeInTheDocument()
    expect(picker.destroy).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(state.isModalOpen).toBe(false)
  })

  test('leaves other errors to the picker', async () => {
    const { user } = await setup()
    await openPicker(user)
    pickerOptions().onError({ message: 'Failed to load experiences' })
    expect(picker.destroy).not.toHaveBeenCalled()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  test('offers a retry when the script cannot be loaded', async () => {
    delete window.SpotlightPicker
    const { user } = await setup()
    await user.click(addButton())
    const script = await waitFor(() => {
      const el = document.querySelector('script[src*="experiences-picker"]')
      expect(el).not.toBeNull()
      return el!
    })
    await fireEvent(script, new Event('error'))
    expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument()

    window.SpotlightPicker = picker
    await user.click(screen.getByRole('button', { name: 'Back to the picker' }))
    expect(picker.open).toHaveBeenCalledOnce()
  })

  test('destroys the picker when Storyblok closes the modal', async () => {
    const { user, closeModal } = await setup()
    await openPicker(user)
    closeModal()
    await waitFor(() => expect(picker.destroy).toHaveBeenCalled())
  })
})

describe('list', () => {
  test('removes an item from the middle without leaving a gap', async () => {
    const { user, state } = await setup(['a', 'b', 'c'].map(stored))
    await user.click(screen.getByRole('button', { name: 'Remove Experience b' }))
    expect(names()).toEqual(['Experience a', 'Experience c'])
    await user.click(screen.getByRole('button', { name: 'Remove Experience a' }))
    expect(names()).toEqual(['Experience c'])
    expect(state.model).toEqual([stored('c')])
  })

  test('removes everything', async () => {
    const { user, state } = await setup(['a', 'b'].map(stored))
    await user.click(screen.getByRole('button', { name: 'Remove all experiences' }))
    expect(names()).toEqual([])
    expect(state.model).toEqual([])
  })

  test('stores the new order after a drag', async () => {
    const { state } = setupStoryblok({ apiKey: 'slx_test' }, ['a', 'b'].map(stored))
    // jsdom has no layout, so a button stands in for the drag itself
    const VueDraggableNext = {
      props: ['modelValue'],
      emits: ['update:modelValue'],
      template: `<button @click="$emit('update:modelValue', [...modelValue].reverse())">drag</button>`,
    }
    render(FieldPlugin, { global: { stubs: { VueDraggableNext } } })
    await userEvent.click(await screen.findByText('drag'))
    expect(state.model).toEqual(['b', 'a'].map(stored))
  })
})

describe('preview', () => {
  test('shows the chosen experience and navigates', async () => {
    const { user } = await setup(['a', 'b', 'c'].map(stored))
    await user.click(screen.getByRole('button', { name: 'Preview Experience b' }))
    expect(await screen.findByTitle('Experience b')).toHaveAttribute(
      'src',
      'https://spotlight.scaleflex.com/embed/b',
    )
    await user.click(screen.getByRole('button', { name: 'Next experience' }))
    expect(screen.getByTitle('Experience c')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next experience' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Previous experience' }))
    expect(screen.getByTitle('Experience b')).toBeInTheDocument()
  })

  test('opens the picker, not the preview, after Storyblok closed a preview', async () => {
    const { user, closeModal } = await setup([stored('a')])
    await user.click(screen.getByRole('button', { name: 'Preview Experience a' }))
    closeModal()
    await waitFor(() => expect(addButton()).toBeInTheDocument())
    await openPicker(user)
    expect(screen.queryByText('Open in new tab')).toBeNull()
  })

  test('carries the preview over to the modal iframe through localStorage', async () => {
    const { user } = await setup(['a', 'b'].map(stored))
    await user.click(screen.getByRole('button', { name: 'Preview Experience b' }))

    vi.resetModules()
    const modalIframe = await import('./usePreviewState')
    expect(modalIframe.isPreviewMode.value).toBe(true)
    expect(modalIframe.previewIndex.value).toBe(1)

    vi.resetModules()
    const reloaded = await import('./usePreviewState')
    expect(reloaded.isPreviewMode.value).toBe(false)
  })

  test('reads aspect ratios', () => {
    expect(aspectRatioOf('4:3')).toBeCloseTo(4 / 3)
    expect(aspectRatioOf('1 / 1')).toBe(1)
    for (const value of [null, '', 'auto', 'custom']) {
      expect(aspectRatioOf(value)).toBeCloseTo(16 / 9)
    }
  })
})

describe('refresh', () => {
  const published = (id: string, changes = {}) => ({
    ...pickerResult(id).experience,
    ...changes,
  })
  const mockPages = (...pages: unknown[]) => {
    const fetchMock = vi.fn()
    for (const page of pages) {
      fetchMock.mockResolvedValueOnce(
        typeof page === 'number'
          ? { ok: false, status: page }
          : { ok: true, json: async () => page },
      )
    }
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }
  const refresh = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Refresh' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled(),
    )
  }

  test('updates metadata, keeping the order and the embed code', async () => {
    const { user, state } = await setup(['b', 'a'].map(stored))
    const fetchMock = mockPages({
      data: [published('a'), published('b', { name: 'Experience renamed' })],
      total: 2,
    })
    await refresh(user)
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://spotlight.scaleflex.com/api/v1/picker/slx_test/experiences?take=100&skip=0',
    )
    expect(state.model).toEqual([
      { ...stored('b'), name: 'Experience renamed' },
      stored('a'),
    ])
  })

  test('keeps stored fields the API leaves out', async () => {
    const { user, state } = await setup([stored('a')])
    mockPages({
      data: [published('a', { name: 'Experience new', aspectRatio: undefined })],
      total: 1,
    })
    await refresh(user)
    expect(state.model).toEqual([{ ...stored('a'), name: 'Experience new' }])
  })

  test('looks through further pages and stops once everything is found', async () => {
    const { user } = await setup([stored('a')])
    const fetchMock = mockPages(
      { data: [published('x'), published('y')], total: 6 },
      { data: [published('a'), published('z')], total: 6 },
    )
    await refresh(user)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1][0]).toContain('skip=2')
    expect(screen.queryByText('No longer available')).toBeNull()
  })

  test('flags, but keeps, an experience that is no longer published', async () => {
    const { user, setContent } = await setup(['a', 'b'].map(stored))
    mockPages({ data: [published('a')], total: 1 })
    await refresh(user)
    expect(names()).toEqual(['Experience a', 'Experience b'])
    expect(
      within(screen.getAllByTestId('experience')[1]).getByText('No longer available'),
    ).toBeInTheDocument()
    expect(screen.getAllByText('No longer available')).toHaveLength(1)
    expect(setContent).not.toHaveBeenCalled()
  })

  test.each([
    [500, /try again later/],
    [429, /try again later/],
    [401, /API key is invalid/],
  ])('changes nothing when a page fails with %i', async (status, message) => {
    const { user, setContent } = await setup(['a', 'b'].map(stored))
    mockPages(
      { data: [published('a', { name: 'Experience renamed' })], total: 2 },
      status,
    )
    await refresh(user)
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(names()).toEqual(['Experience a', 'Experience b'])
    expect(screen.queryByText('No longer available')).toBeNull()
    expect(setContent).not.toHaveBeenCalled()
  })

  test('does not bring back an experience removed while refreshing', async () => {
    const { user, state } = await setup(['a', 'b'].map(stored))
    let respond = (_: unknown) => {}
    vi.stubGlobal('fetch', () => new Promise((resolve) => (respond = resolve)))
    await user.click(screen.getByRole('button', { name: 'Refresh' }))
    await user.click(screen.getByRole('button', { name: 'Remove Experience a' }))
    respond({
      ok: true,
      json: async () => ({
        data: [published('a'), published('b', { name: 'Experience renamed' })],
        total: 2,
      }),
    })
    await waitFor(() => expect(names()).toEqual(['Experience renamed']))
    expect(state.model).toHaveLength(1)
  })
})
