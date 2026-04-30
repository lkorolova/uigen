# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run setup        # First-time setup: install deps, generate Prisma client, run migrations
npm run dev          # Start dev server (Next.js with Turbopack)
npm run build        # Production build
npm run lint         # ESLint
npm run test         # Vitest test suite
npm run db:reset     # Reset SQLite database (destructive)
```

To run a single test file:
```bash
npx vitest run src/lib/__tests__/file-system.test.ts
```

## Environment

- `ANTHROPIC_API_KEY` — optional; without it, a `MockLanguageModel` generates static placeholder components instead of calling Claude
- `JWT_SECRET` — for auth token signing; defaults to `"development-secret-key"` if unset
- SQLite database at `prisma/dev.db`, auto-created by `npm run setup`
- `node-compat.cjs` is required via `NODE_OPTIONS` in all scripts to remove `localStorage`/`sessionStorage` globals for Node 25+ SSR compatibility

## Architecture

This is an AI-powered React component generator. Users describe components in a chat interface; Claude generates/edits files in a virtual file system; a live preview renders the result in an iframe.

### Three-panel layout

`src/app/main-content.tsx` renders a resizable three-panel UI: chat on the left, live preview in the center, code editor (Monaco) on the right.

### Virtual file system

All files exist in-memory only — nothing is written to disk. `src/lib/file-system.ts` implements the `VirtualFileSystem` class (CRUD, rename, serialization). `FileSystemContext` (`src/lib/contexts/file-system-context.tsx`) holds the React state and exposes mutation handlers that are also the dispatch targets for AI tool calls.

### AI generation flow

1. User sends a prompt via `ChatContext` (`src/lib/contexts/chat-context.tsx`), which wraps the Vercel AI SDK `useChat` hook.
2. `POST /api/chat` (`src/app/api/chat/route.ts`) receives `{ messages, files, projectId }`, injects the system prompt from `src/lib/prompts/generation.tsx`, and streams Claude's response.
3. Claude has two tools: `str_replace_editor` (view/create/edit files) and `file_manager` (rename/delete). These operate on a server-side `VirtualFileSystem` instance reconstructed from the serialized `files` payload.
4. Tool call results are streamed back; `FileSystemContext` on the client applies them to update the in-memory FS state.
5. On stream completion, the `onFinish` hook persists all messages and files to the `Project` record in SQLite (authenticated users only).

### Preview rendering

`PreviewFrame` (`src/components/preview/`) renders `/App.jsx` as the entry point inside an iframe. `src/lib/transform/jsx-transformer.ts` uses Babel standalone to compile JSX/TSX to executable JS at runtime. CSS imports are stripped (unsupported); missing module imports are replaced with placeholder stubs.

### Auth

JWT-based sessions via `src/lib/auth.ts`. `src/middleware.ts` protects `/api/projects` and `/api/filesystem`. Server actions in `src/actions/` handle `signUp`, `signIn`, `signOut`, `getUser`. Anonymous users can use the app without signing in; their work is tracked in `localStorage` via `src/lib/anon-work-tracker.ts` but never persisted to the database.

### AI tool rules (from system prompt)

- Every project must have `/App.jsx` as root entry point
- Use Tailwind CSS, not inline/hardcoded styles
- Import local modules with `@/` alias (e.g., `@/components/Button`)
- No HTML files in the virtual FS

### Key paths

| Path | Role |
|------|------|
| `src/app/api/chat/route.ts` | AI streaming endpoint |
| `src/lib/file-system.ts` | VirtualFileSystem implementation |
| `src/lib/contexts/file-system-context.tsx` | File state + tool call dispatch |
| `src/lib/contexts/chat-context.tsx` | Vercel AI SDK integration |
| `src/lib/provider.ts` | Real vs. mock model selection |
| `src/lib/tools/str-replace.ts` | `str_replace_editor` Claude tool |
| `src/lib/tools/file-manager.ts` | `file_manager` Claude tool |
| `src/lib/transform/jsx-transformer.ts` | Babel JSX→JS for preview |
| `src/lib/prompts/generation.tsx` | System prompt given to Claude |
| `src/actions/index.ts` | Auth server actions |
| `prisma/schema.prisma` | SQLite schema (User, Project) — reference this whenever reasoning about the structure of data stored in the database |

## Testing

- Framework: Vitest with jsdom environment
- Test files live in `__tests__/` subdirectories alongside source
- `src/lib/__tests__/file-system.test.ts` — VirtualFileSystem unit tests
- `src/lib/contexts/__tests__/chat-context.test.tsx` — ChatContext integration tests
