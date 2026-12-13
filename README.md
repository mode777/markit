# MarkIt

**Your Stratofold notes, as a pocket book.**

MarkIt is a phone-first progressive web app for reading Markdown stored in a
[Stratofold](https://github.com/mode777/stratofold) virtual directory. Paste a
Stratofold connection string, browse the files and folders in that directory,
and read in a calm, typographic view built for a small screen. Select text,
tap **Highlight**, and MarkIt writes an Obsidian-compatible `==highlight==`
back into the Markdown file through Stratofold.

- **Static** — no MarkIt server, no account system, no database. It is a PWA on
  GitHub Pages.
- **Local-first** — the connection lives on the device; recent documents are
  cached for reading without a network.
- **File-native** — highlights are stored in the Markdown itself, so they show
  up in Obsidian, on the desktop, and anywhere else the file goes.
- **Phone-first** — one hand, one thumb, generous type, almost no chrome.

## Status

M1 is deployed at <https://mode777.github.io/markit/> and verified against a real
Stratofold vdir: connection setup, folder browsing, GFM reading, reading-position
memory, and persisted text-size/line-height controls.

M2 highlights are implemented, deployed, and verified on a real editor token:
selection mapping, Highlight/Copy, conditional marker-only uploads, conflict
handling, and tap-to-remove.

M3 offline is implemented and locally verified: prompted updates, install entry,
bounded document/listing caches, and an offline restart. A deployed-device check
for install/update behavior is pending.

A push to `main` runs the Pages workflow and deploys the current build.

v1 renders a placeholder for inline images. Images from the same vdir are on the
post-v1 roadmap as milestone M5 in [`docs/plan.md`](./docs/plan.md).

## Documentation

| Document | What it answers |
| --- | --- |
| [Product](./docs/product.md) | Who it is for, what v1 does, what it deliberately does not do |
| [Architecture](./docs/architecture.md) | How a static PWA browses and edits a Stratofold vdir safely |
| [Design](./docs/design.md) | The reading experience, typography, colour, and interaction rules |
| [Plan](./docs/plan.md) | Milestones, exit criteria, and open risks |
| [Spec baseline](./specs/project.md) | NanoSpec project baseline, requirements, and architecture |
| [Changes](./changes/) | Planned deltas and their progress |
| [Decisions](./docs/decisions/) | Why the static, file-native approach was chosen |

## The two-minute version

1. In Stratofold, mint a token for one virtual directory and copy its
   `sfconn_v1_…` connection string.
2. Open MarkIt, paste the string, and keep the connection on this device.
3. Browse only the Markdown in that directory. Folders stay folders.
4. Read. The page is set like a well-made book, not a dashboard.
5. Select a phrase and tap **Highlight**. MarkIt inserts `==` around the text
   and uploads the file with a conditional write, so a concurrent edit is
   caught instead of overwritten.
6. Tap an existing highlight to remove it.

A viewer token is enough to read. Writing highlights requires an **editor**
token. MarkIt never puts the token in a URL, logs it, or sends it anywhere
except the Stratofold origin embedded in the connection string.

## Development

The stack is Vite + React + TypeScript, with `@stratofold/client` for the data
plane and a PWA service worker for the app shell.

```sh
npm install
npm run dev        # http://127.0.0.1:5173/markit/
npm run verify     # lint, typecheck, unit tests, build, scan, Pages smoke
npm run test:e2e   # Playwright phone smoke using local Chrome
```

See [`AGENTS.md`](./AGENTS.md) for the working agreement.

## License

MIT — see [`LICENSE`](./LICENSE).
