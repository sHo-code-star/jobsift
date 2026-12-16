# JobSift

JobSift is an AI-assisted job platform for Bangladesh. Candidates build a resume,
get matched to jobs and practise interviews; recruiters post jobs and see ranked
applicants; admins review jobs and verify identities.

Final-year project, Department of CSE, Metropolitan University, Sylhet.

**Live site:** https://jobsift.revexstudio.tech

## Team

| Name | ID |
|---|---|
| Khubayeb Ahmed Sahil | 222-115-112 |
| Sadat Ibna Haque Sobuj | 222-115-132 |

## Demo accounts

All demo accounts use the password **`Demo@12345`**.

| Role | E-mail |
|---|---|
| Admin | admin@jobsift.demo |
| Recruiter | farhana.recruiter@jobsift.demo |
| Recruiter | kamrul.recruiter@jobsift.demo |
| Recruiter | nusrat.recruiter@jobsift.demo |
| Candidate | rahim.candidate@jobsift.demo |
| Candidate | sadia.candidate@jobsift.demo |
| Candidate | tanvir.candidate@jobsift.demo |
| Candidate | mim.candidate@jobsift.demo |

## Main features

- E-mail + OTP sign-up and Google sign-in, with candidate, recruiter and admin roles
- Identity verification (NID / passport / company ID, optional trade licence) and verified badges
- Job posting with admin review, job search and filters, saved jobs and applications
- Skill-based match score and applicant ranking (see `docs/matching-methodology.md`)
- AI resume analyser, AI mock interview and AI cover-letter drafts (Google Gemini, `gemini-3.5-flash-lite`)
- Resume builder with three templates and direct PDF download
- Real-time chat with file sharing and video-meeting invites, plus notifications
- E-mail notifications, including deadline reminders for saved jobs
- Learning materials, About, Contact, Privacy Policy and Terms pages

## Tech stack

| Part | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Zustand |
| Backend | Node.js, Express 5, TypeScript, Socket.IO |
| Data | MongoDB Atlas (Mongoose), Redis |
| Services | Google Gemini, Cloudinary, Gmail SMTP, RapidAPI Remote Jobs API |
| Hosting | Hostinger (both apps) |

## Project structure

```
backend/    Express API (src/), tests (tests/), matching evaluation (evaluation/)
frontend/   Next.js app (app/, components/, state/, utils/)
docs/       Matching methodology and evaluation
DEPLOYMENT.md
```

## Running locally

Requirements: Node.js 20+, pnpm, and access to MongoDB, Redis and Cloudinary.

```bash
# Backend (http://localhost:3001)
cd backend
pnpm install
# create backend/.env with the variables listed in DEPLOYMENT.md
pnpm dev

# Frontend (http://localhost:3000), in a second terminal
cd frontend
pnpm install
# create frontend/.env.local with:
#   SERVER_URL=http://localhost:3001
#   NEXT_PUBLIC_SERVER_URL=http://localhost:3001
pnpm dev
```

Environment files are git-ignored. Only variable names are documented here and in
`DEPLOYMENT.md`; never commit real values.

## Useful scripts

| Where | Command | What it does |
|---|---|---|
| backend | `pnpm test` | Runs the automated tests (Vitest) |
| backend | `pnpm build` / `pnpm start` | Production build and start |
| backend | `pnpm jobs:import` | Imports jobs from the RapidAPI Remote Jobs API |
| backend | `pnpm admin:promote -- email` | Gives an existing verified account admin rights |
| backend | `pnpm build && node evaluation/evaluate-matching.cjs` | Re-runs the matching evaluation |
| frontend | `pnpm build` / `pnpm start` | Production build and start |
| frontend | `pnpm lint` | ESLint |

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md).
