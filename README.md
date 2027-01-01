# CompassCEU

Continuing-education platform for California RNs, LVNs and CNAs.
Next.js 16 (App Router) · Tailwind 4 · Supabase (Auth + Postgres + Storage) · Stripe · Resend.

## Run it locally

1. `npm install`
2. Create a Supabase project, then run all of `supabase/schema.sql` in its SQL Editor. Run the whole file again after
   every update; it keeps your data.
3. Copy the names from `.env.example` into `.env.local` and fill in the Supabase keys.
4. Supabase → Authentication → URL Configuration: Site URL `http://localhost:3000`, Redirect URL `http://localhost:3000/**`.
5. `npm run dev`, then open http://localhost:3000/admin/launch.

Without Supabase keys, `npm run dev` shows the sample catalog only. `/admin` needs no login under `npm run dev`;
every production build requires an admin.

## Make an admin

Supabase → Authentication → Users → Add user (or sign up on the site), then run in the SQL Editor:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```

Admins can sign in at `/sign-in?next=/admin` even in Coming Soon mode.

## Add a real course

1. **Instructors:** add the author.
2. **Courses:** add a course, or import the sample outlines as drafts.
3. Write the lessons, quiz, references and how the hours were computed. Use **Preview saved draft** to review.
4. **Save and publish.** Each publish makes a permanent new version. Learners stay on the version they enrolled in.

## How a learner finishes a course

Lessons in order (with optional minimum reading time) → quiz → evaluation → certificate.

## Payments

| Setup | Paid checkout |
| --- | --- |
| `npm run dev` without Stripe keys | Test button, no charge |
| Production without Stripe keys | Closed (free courses still work) |
| `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` | Stripe Checkout |

Stripe webhook address: `https://YOUR-DOMAIN/api/stripe/webhook`. Events: `checkout.session.completed`,
`checkout.session.async_payment_succeeded`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.created`.
Refund single courses in Admin → Enrollments. A full refund made in Stripe also removes access.

## Before launch

Admin → **Launch checklist** checks most of this live. Also do these by hand:

- [ ] Supabase email templates and SMTP (`supabase/email-templates.md`)
- [ ] Supabase Site URL and Redirect URL set to the real domain
- [ ] Supabase paid plan for daily backups, or your own regular export. Download the completion records (Admin → Certificates) monthly.
- [ ] One full purchase with Stripe test keys, then one real purchase and refund
- [ ] `COMING_SOON = "false"` in `netlify.toml`, then deploy

## Where things live

- `src/lib/catalog.ts` courses from the database · `src/lib/course-draft.ts` what a course needs before publishing
- `src/lib/pricing.ts` cart prices · `src/lib/orders.ts` orders and Stripe · `src/lib/certificates.ts` certificates
- `src/lib/settings.ts` provider numbers and contact details · `src/app/actions/` server actions
- `supabase/schema.sql` tables, access rules and the money/access functions

## Security notes

- Learners can only read their own rows. Enrollments, progress, orders and certificates are written only by the server.
- Quiz answers and unpublished courses are never sent to the browser.
- Prices are always recomputed on the server, and access is given only after Stripe confirms the full amount.
- Accounts with enrollments, quiz results or certificates can't be deleted, because providers must keep records for 4 years.
- Files added to lessons have random names but are public to anyone who has the link.
