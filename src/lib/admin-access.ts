/**
 * Admin login switch — kept in its own tiny module so the proxy can import it.
 *
 * For now /admin is OPEN (no login) while developing locally with `npm run dev`.
 * Production builds (Netlify, `next start`) still require a signed-in admin,
 * unless ADMIN_OPEN=true is set. Don't set that on the public site: the admin
 * shows learner emails and can refund enrollments.
 *
 * When the admin login is ready, delete the NODE_ENV check so it's always required.
 */
export const adminLoginRequired =
  process.env.NODE_ENV === "production" && process.env.ADMIN_OPEN !== "true";
