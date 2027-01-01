/**
 * Admin login switch, kept in its own tiny module so the proxy can import it.
 *
 * /admin opens without login only under `npm run dev` on your own computer.
 * Every production build requires a signed-in admin; nothing can turn that off.
 */
export const adminLoginRequired = process.env.NODE_ENV === "production";
