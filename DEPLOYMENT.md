# Deployment

JobSift runs as two Node.js web apps on **Hostinger**:

| App | Folder | Live URL |
|---|---|---|
| Frontend (Next.js 16) | `frontend/` | https://jobsift.revexstudio.tech |
| Backend API (Express 5) | `backend/` | https://starry-plum-elk-26.hostingersite.com |

The project was first deployed on Vercel (frontend) and Render (backend). It was
moved to Hostinger because Render's free tier blocks outbound SMTP, which the OTP
and notification e-mails need, and to keep both apps on one host and one domain.

MongoDB Atlas (database), Redis (OTP and session store) and Cloudinary (file
uploads) are external services. Both apps only need their connection strings.

## Backend

| Setting | Value |
|---|---|
| Node.js | 20 or newer |
| Install | `pnpm install` |
| Build | `pnpm build` (TypeScript to `dist/`) |
| Start | `pnpm start` (`node dist/index.js`) |
| Health check | `GET /health` |

Set these environment variables in the Hostinger panel. Never commit their values.

```dotenv
# Core
PORT=                     # Hostinger usually provides this
MONGO_URI=
REDIS_CONNECTION_URI=
JWT_SECRET=
FRONTEND_URL=https://jobsift.revexstudio.tech   # used for e-mail links and CORS
ALLOWED_ORIGINS=          # optional, extra browser origins, comma-separated

# E-mail (Gmail SMTP, port 465)
SMTP_SENDER=
APP_PASSWORD=             # a Google App Password, not the account password
CONTACT_INBOX=            # optional, where contact-form messages go

# Google sign-in
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URL=https://jobsift.revexstudio.tech/api/backend/auth/google/callback

# AI
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODELS=   # optional, comma-separated
OPENAI_API_KEY=           # optional, only for the unused alternative provider
OPENAI_MODEL=             # optional

# Payments for the Pro plans (Interview Pro ৳149, Learning Pro ৳99, JobSift Pro ৳199;
# 30 days each, candidates only). Without SSLCommerz details, plans are sold through
# JobSift Pay: a QR checkout approved on the phone with an e-mailed one-time code,
# in test mode (no money moves). PAYMENT_MODE=off disables buying.
# Job alerts need no settings: matching candidates get an in-app notification when a
# job is approved, and a daily digest e-mail at 9am Bangladesh time (FRONTEND_URL is
# used for the links).
PAYMENT_MODE=             # optional: off
SSLCZ_STORE_ID=           # from the SSLCommerz sandbox (or live) store
SSLCZ_STORE_PASSWORD=
SSLCZ_IS_LIVE=false       # true only with a live merchant store
BACKEND_PUBLIC_URL=https://starry-plum-elk-26.hostingersite.com   # where SSLCommerz sends customers back

# Files
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Job import (RapidAPI "Remote Jobs" API)
RAPID_API_KEY=
RAPID_API_HOST=remote-jobs1.p.rapidapi.com
JOB_API_URI=https://remote-jobs1.p.rapidapi.com/jobs
```

Background work runs inside the API process, so nothing extra has to be scheduled:

- application status updates are pushed every 15 seconds;
- deadline reminder e-mails for saved jobs are checked every hour.

The job import is run by hand: `pnpm jobs:import`.
To give an existing verified account admin rights: `pnpm admin:promote -- someone@example.com`.

## Frontend

| Setting | Value |
|---|---|
| Node.js | 20 or newer |
| Install | `pnpm install` |
| Build | `pnpm build` (`next build --webpack`) |
| Start | `pnpm start` |

```dotenv
SERVER_URL=https://starry-plum-elk-26.hostingersite.com
NEXT_PUBLIC_SERVER_URL=https://starry-plum-elk-26.hostingersite.com
NEXT_PUBLIC_SITE_URL=https://jobsift.revexstudio.tech
```

`NEXT_PUBLIC_*` values are baked in at build time, so rebuild the frontend after
changing them.

Browser requests go through the frontend's `/api/backend` gateway, which forwards
them to `SERVER_URL` and sets the login cookies on the frontend domain. That is why
the Google OAuth callback above points at the frontend, not the backend. Keep
`SERVER_URL` pointing at the real backend, never at the frontend or `/api/backend`.

Image optimisation is turned off (`images.unoptimized`) because the host cannot run
Next.js's native image optimiser.

## Redeploying

1. Push to `main` on GitHub.
2. In Hostinger, redeploy (or pull and rebuild) the backend, then the frontend.
3. Open `/health` on the backend and the home page on the frontend to check both.

## Troubleshooting

- **Sign-up or OTP e-mail fails:** check `SMTP_SENDER` and `APP_PASSWORD`, and that the
  Google account has 2-Step Verification on. Then check `MONGO_URI` and
  `REDIS_CONNECTION_URI`. Look in the backend logs for the error. Never paste secrets
  into logs or messages.
- **"Not allowed by CORS" in the browser:** the page's origin is not in the allowed
  list. Set `FRONTEND_URL` correctly or add the origin to `ALLOWED_ORIGINS`.
- **Frontend shows "Invalid backend configuration" in its logs:** `SERVER_URL` is
  missing, wrong, or points to localhost.
- **Google sign-in returns to the wrong place:** the redirect URL in Google Cloud and
  `GOOGLE_REDIRECT_URL` must both be the frontend callback shown above.
