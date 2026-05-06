<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Phase 13 Architectural Rules

## Decisions (D-35 to D-50)

- **D-35**: Route groups use `(parens)` syntax — does NOT contribute to URL path
- **D-36**: Auth state lives in `providers.tsx` (AuthContext), NOT URL params
- **D-37**: ALL auth redirects use `window.location.href` (hard redirect), NOT `router.push`
- **D-38**: `providers.tsx` is a Client Component with `'use client'`
- **D-39**: Root `layout.tsx` stays a Server Component (wraps children in `<AuthProvider>`)
- **D-40**: 401 responses trigger hard redirect to `/login` (security boundary)
- **D-41**: Use `proxy.ts` at project root, NOT `middleware.ts` (Next 16 rename)
- **D-42**: Hand-rolled fetch API in `lib/api.ts` — NO TanStack Query, NO SWR, NO axios
- **D-43**: TypeScript types in `lib/types.ts` mirror backend openapi.json
- **D-45**: Dark-only theme — GitHub-dark palette from `@theme {}` in globals.css
- **D-46**: ZERO arbitrary hex classes — use token classes (bg-bg-canvas, text-fg-default, etc.)
- **D-47**: NO shadcn/ui, NO Radix, NO cva, NO tailwind-merge
- **D-48**: `next.config.ts` has `cacheComponents: false` (explicit, documented)
- **D-50**: Root layout wraps in `<AuthProvider>` but stays Server Component

## Route Group Mapping

| URL Path | File Location | Role Gate |
|----------|---------------|-----------|
| `/login` | `(auth)/login/page.tsx` | None (open) |
| `/employee` | `(employee)/employee/page.tsx` | employee or admin |
| `/developer` | `(developer)/developer/page.tsx` | developer or admin |
| `/admin` | `(admin)/admin/page.tsx` | admin only |
| `/review` | `(review)/review/page.tsx` | admin only (Decision #13) |

## Key Files

- `client/proxy.ts` — Next 16 proxy (empty matcher for Phase 13)
- `client/app/providers.tsx` — AuthProvider, useAuth hook, UnauthorizedError
- `client/lib/api.ts` — login(), getUserMe() helpers
- `client/lib/types.ts` — Role, User, LoginRequest, LoginResponse types
- `client/app/globals.css` — @theme {} block with GitHub-dark tokens
