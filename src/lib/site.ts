// Site-wide marketing copy. Business details (provider numbers, support email)
// are edited in Admin → Settings instead.

export const hero = {
  eyebrow: "California-based continuing education",
  headline: ["Advance Your Practice.", "Make a Greater Impact."] as const,
  body: "Continuing education courses for healthcare professionals in California. Learn online, track your contact hours, and grow your career, all in one place.",
};

/**
 * Coming Soon mode. While on, the site shows only the Coming Soon page and every
 * other route (pages and API) redirects to it / returns 404.
 * Turn the full site on by setting COMING_SOON=false (netlify.toml), then redeploy.
 */
export const comingSoon = process.env.COMING_SOON !== "false";
