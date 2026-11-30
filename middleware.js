// Route-level protection via NextAuth middleware.
// Unauthenticated hits on /dashboard/* are redirected to /?callbackUrl=/dashboard
// so the landing page can auto-open the login modal.

import { withAuth } from 'next-auth/middleware'

export default withAuth({
  pages: {
    signIn: '/',
  },
})

export const config = {
  matcher: ['/dashboard/:path*'],
}
