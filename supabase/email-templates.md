# Supabase email templates

Supabase → Authentication → Emails → Templates. With these links, confirmation and
password-reset emails work even when they're opened on a different device.

**Confirm signup**

```html
<h2>Confirm your email</h2>
<p>Welcome to CompassCEU. Confirm your email to activate your account.</p>
<p><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email&next=/dashboard">Confirm my email</a></p>
```

**Reset password**

```html
<h2>Reset your password</h2>
<p>Someone asked to reset the password for this account. If it wasn't you, ignore this email.</p>
<p><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password">Choose a new password</a></p>
```

Supabase's built-in email sender is only for testing. Before launch, set up
Authentication → Emails → SMTP Settings with your Resend account.
