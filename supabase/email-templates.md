# Supabase email templates for ProX

**Optional, and not needed yet.** ProX works with Supabase's standard emails.
Supabase only lets you edit templates once custom SMTP (your own email sender)
is set up. Do that before real families join, then paste these in. They make
links work even when someone opens the email on a different device.

Where to change them: Supabase Dashboard → **Authentication** → **Emails**
(you may see it as **Email Templates**). For each template below, replace
the **Subject** and the **Body** with the text shown, then press **Save**.

---

## 1. Confirm signup

**Subject:** `Confirm your ProX account`

```html
<h2>Welcome to ProX</h2>
<p>Tap the button below to confirm your email and finish setting up your family account.</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/home">Confirm my email</a></p>
<p>If you didn't sign up for ProX, you can ignore this email.</p>
```

## 2. Invite user (used for athlete invites)

**Subject:** `You're invited to ProX`

```html
<h2>Your ProX login is ready</h2>
<p>Your parent added you to ProX. Tap below to choose your password.</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/set-password">Set my password</a></p>
```

## 3. Reset password

**Subject:** `Reset your ProX password`

```html
<h2>Reset your password</h2>
<p>Tap below to choose a new ProX password.</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/set-password">Choose a new password</a></p>
<p>If you didn't ask for this, you can ignore this email.</p>
```

---

`{{ .SiteURL }}` comes from Authentication → **URL Configuration** → **Site
URL**, so that must be your live Netlify address (e.g.
`https://prox-app.netlify.app`).
