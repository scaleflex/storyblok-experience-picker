# Scaleflex Experience Picker for Storyblok

A Storyblok field plugin to pick [Scaleflex Spotlight](https://spotlight.scaleflex.com) experiences (Hotspot, 360° Spin, Before/After, Tour, 3D View, Video Hotspot, Spotlight) inside the Visual Editor. The field stores the picked experiences with their embed code, ready to render on your website.

Editors can add, reorder, preview and remove experiences. **Refresh** updates the stored name, type, description, thumbnail, tags and date from Spotlight, and flags experiences that are no longer published.

## Set up the field

1. In the Spotlight dashboard, go to **Settings → API Keys** and create a key (it starts with `slx_`).
2. In Storyblok, add a field of type **Plugin** to a block and choose `scaleflex-experience-picker`.
3. Add the options below to the field.

| Option | Required | Description |
|---|---|---|
| `apiKey` | Yes | Spotlight API key |
| `limit` | No | Maximum number of experiences. Empty or `0` means no limit |

Anyone who can see the field's options can read the key. It is read-only and only lists the **published** experiences of one workspace. It is never saved in the story.

## Stored value

An array, in the order chosen by the editor:

```json
[
  {
    "id": "exp_abc123",
    "type": "HOTSPOT",
    "name": "Product Hotspot",
    "description": "Interactive product callouts",
    "thumbnail": "https://cdn.scaleflex.it/...",
    "aspectRatio": "16:9",
    "tags": ["product"],
    "updatedAt": "2025-01-20T14:00:00Z",
    "source": "spotlight",
    "embedCode": {
      "link": "https://spotlight.scaleflex.com/embed/exp_abc123",
      "iframe": "<iframe src=\"...\"></iframe>",
      "js": "<div data-spotlight-embed=\"exp_abc123\"></div><script src=\"...\" async></script>",
      "react": "import { useEffect, useRef } from 'react' ..."
    }
  }
]
```

- `description`, `thumbnail` and `aspectRatio` can be `null`. `aspectRatio` can also be `auto` or `custom`.
- A field that was never edited holds an empty string, not an array.
- Embeds point to the experience by ID, so changes published in Spotlight show up on your website without touching the story.

## Render on your website

The simplest way, in any framework, is an iframe on `embedCode.link`:

```vue
<iframe
  v-for="experience in blok.experiences || []"
  :key="experience.id"
  :src="experience.embedCode.link"
  :title="experience.name"
  allow="autoplay; fullscreen"
  loading="lazy"
  style="width: 100%; aspect-ratio: 16 / 9; border: none"
/>
```

- `embedCode.js` renders the experience directly in the page, without an iframe. It contains a `<script>` tag, which browsers **do not run** when inserted with `innerHTML`, `v-html` or `dangerouslySetInnerHTML` on the client. Output it in server-rendered HTML, or load the script yourself.
- `embedCode.react` is source code to paste into a project, not something to render at runtime.
- If your workspace has a domain whitelist (Spotlight → **Settings → Embed Defaults**), add your website's domain; other domains get a 403.

## Good to know

- The picker lists published experiences only and adds one at a time. The same experience cannot be added twice to a field.
- Refresh never removes anything: experiences that are no longer published are labelled "No longer available" until the field reloads, which also happens when a picker or preview is opened. The label is not stored.
- Refresh does not touch `embedCode`. To renew the placeholder image or ratio inside a snippet, remove the experience and add it again.

## Development

Requires Node 22.12 or later.

```shell
npm install
npm run dev     # http://localhost:8080, open it in the Sandbox link printed in the terminal
npm run test
npm run build   # type-check, then dist/index.js
```

Add the `apiKey` option in the [Sandbox](https://plugin-sandbox.storyblok.com/field-plugin/) settings to try the picker.

### Deploy

Copy `.env.local.example` to `.env.local`, set `STORYBLOK_PERSONAL_ACCESS_TOKEN` ([create a token](https://app.storyblok.com/#/me/account?tab=token)), then:

```shell
npm run deploy -- --name scaleflex-experience-picker
```
