// client/proxy.ts
// Next.js 16 proxy file (replaces middleware.ts). D-41 / Decision #4.
//
// Phase 13: NO-OP placeholder. The legacy SPA at app/page.tsx (client/app/page.tsx)
// still owns "/" until Phase 16 deletes it. Cosmetic redirects (e.g., "/" -> "/login")
// land in Phase 16+ when the legacy SPA is removed.
//
// IMPORTANT: NEVER validate JWTs here — proxy can't read localStorage and the security
// boundary is FastAPI + group layouts. See .planning/research/v2/SUMMARY.md Decision #4.

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(_request: NextRequest) {
  return NextResponse.next();
}

// Empty matcher = proxy doesn't run on any route. Once Phase 16 lands, replace with:
//   matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)']
// and add a "/" -> "/login" redirect inside proxy().
export const config = {
  matcher: [],
};
