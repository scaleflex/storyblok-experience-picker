# CLAUDE.md – scaleflex-experience-picker

Storyblok field plugin (Vue 3, TypeScript, Vite) that picks Scaleflex Spotlight experiences. User docs: [README.md](README.md). Plan, decisions and what is left: [docs/PLAN.md](docs/PLAN.md) (Vietnamese).

Related projects: `../storyblok-filerobot` (same kind of plugin, for DAM assets) and `D:\Projects\Scaleflex\chrome-experience-picker` (same picker, as a Chrome extension).

## Commands

`npm run dev` (port 8080), `npm run test` (Vitest, watch mode; `npx vitest run` for one run), `npm run build` (vue-tsc + Vite), `npm run deploy -- --name scaleflex-experience-picker`.

## Source (`src/components/FieldPlugin/`)

| File | Role |
|---|---|
| `index.vue` | Only caller of `useFieldPlugin()`. Options, list, add / remove / reorder, refresh; chooses between list, picker and preview |
| `ExperiencePicker.vue` | Loads the picker script, opens it inline, duplicate and error messages. Mounted only while the modal shows the picker |
| `PreviewModal.vue` | Embed iframe, details, previous / next |
| `ModalToggle.vue` | Add and Refresh buttons |
| `usePreviewState.ts` | Preview state, passed between iframes through `localStorage` |
| `experience.ts` | Types, picker payload → stored value, aspect ratio |
| `refresh.ts` | Spotlight list API, metadata merge |

## Things to know before changing code

- **The modal reloads the plugin.** With `enablePortalModal`, Storyblok reloads the plugin iframe when the modal opens or closes. In-memory state is lost; only the field content and `localStorage` survive. This is why "already in this field" is shown inside the modal.
- **SDK arrays have holes.** When content gets shorter, `useFieldPlugin` updates it in place with `delete`, leaving empty slots and the old `length` (SDK 1.4.1 and 1.7.2). Always read content through the `filter(Boolean)` watcher in `index.vue`.
- **`experiences` is a local copy** updated immediately by `save()`, so quick successive edits do not start from stale content. Write only through `save()`.
- **Never write on load.** Empty content is normalised by `validateContent`; calling `setContent` on load could mark untouched stories as changed.
- **Picker script** is pinned to 1.0.8: the CDN has no `latest`. `appUrl` is required, otherwise the library derives it from the CDN address. It removes its iframe before `onSelect` / `onCancel`, but not on `onError`.
- **Option values are strings.**
- **`theme` option is disabled for now** (commented out in `index.vue` and `ExperiencePicker.vue`); the picker uses Spotlight's default light theme. The comment in `index.vue` lists what to uncomment.
- **Refresh is all or nothing.** If any page fails, nothing is saved or flagged: a missing page would report live experiences as gone.
- **`types` filter is left out**: it was found unreliable in the Chrome extension (2026-12-07) and has to be re-tested with a real key.

## Dependencies

Keep `package-lock.json`. npm 10 crashes (`Cannot read properties of null (reading 'edgesOut')`) when it resolves these versions without a lockfile.

## Tests

`index.spec.ts` runs against the real SDK with a small stand-in for the Visual Editor (`setupStoryblok`), because the SDK's `setupFieldPlugin` cannot set options or content. Spotlight payloads are modelled on its docs, not recorded from a real key yet.
