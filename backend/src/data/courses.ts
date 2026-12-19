// Premium learning paths (part of Learning Pro and JobSift Pro).
// Lesson text uses a small Markdown subset: "## " headings, "- " bullet lines,
// "> " tips, and blank lines between paragraphs.

export interface PracticeQuestion {
    question: string;
    options: string[];
    answer: number; // index into options
    explanation: string;
}

export interface Lesson {
    slug: string;
    title: string;
    minutes: number;
    body: string;
    practice: PracticeQuestion[];
}

export interface Course {
    slug: string;
    title: string;
    summary: string;
    level: "Beginner" | "Intermediate";
    skills: string[];
    lessons: Lesson[];
}

export const COURSES: Course[] = [
    {
        slug: "frontend-react",
        title: "Frontend Developer: React from zero to job-ready",
        summary: "Build modern, responsive websites with HTML, CSS, JavaScript and React, and ship a portfolio project recruiters can open.",
        level: "Beginner",
        skills: ["HTML", "CSS", "JavaScript", "React", "Git"],
        lessons: [
            {
                slug: "html-css-layouts",
                title: "HTML, CSS and responsive layouts",
                minutes: 12,
                body: `Every website is built from three layers: HTML gives the structure, CSS gives the look, and JavaScript adds behaviour. Recruiters expect a frontend developer to write clean, meaningful HTML before anything else.

## Write meaningful HTML
- Use semantic tags: header, nav, main, section, article, footer. They help screen readers and search engines understand the page.
- Every image needs an alt text that describes it.
- Use one h1 per page, then h2 and h3 in order. Never pick a heading just for its size.
- Forms need a label for every input, so people using screen readers know what to type.

## Lay out pages with Flexbox and Grid
Flexbox arranges items in one direction (a row or a column). It is ideal for navigation bars, buttons in a row, or centring something. CSS Grid arranges items in rows and columns at the same time, which suits card galleries and page layouts.

- display: flex with gap, justify-content and align-items covers most one-direction layouts.
- display: grid with grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)) makes a card grid that adapts to any screen.

## Make it responsive
Most visitors in Bangladesh browse on phones, so design for small screens first, then add media queries for wider screens. Use relative units (rem, %, vw) instead of fixed pixels for widths and font sizes, and always include the viewport meta tag.

> Tip: open your page in the browser's device toolbar at 360px wide. If anything scrolls sideways, fix it before you add more features.`,
                practice: [
                    {
                        question: "Which tag best describes the main content of a page?",
                        options: ["<div class=\"main\">", "<main>", "<section id=\"content\">", "<body>"],
                        answer: 1,
                        explanation: "<main> is the semantic tag for the page's main content, and there should be only one per page.",
                    },
                    {
                        question: "You need a gallery of cards that shows 1 column on phones and 4 on desktops. What is the simplest tool?",
                        options: ["Flexbox with fixed widths", "CSS Grid with repeat(auto-fill, minmax(...))", "Tables", "Absolute positioning"],
                        answer: 1,
                        explanation: "auto-fill with minmax lets the grid decide how many columns fit, without writing media queries for each size.",
                    },
                    {
                        question: "What does \"mobile-first\" mean?",
                        options: ["Building a separate mobile app", "Writing base styles for small screens and adding media queries for larger ones", "Hiding content on phones", "Testing only on Android"],
                        answer: 1,
                        explanation: "Mobile-first starts from the smallest screen and adds layout for bigger screens with min-width media queries.",
                    },
                ],
            },
            {
                slug: "javascript-essentials",
                title: "JavaScript essentials for React",
                minutes: 15,
                body: `React is plain JavaScript underneath, so the parts of the language it uses most are worth knowing well.

## Variables and functions
- Use const by default and let when a value must change. Avoid var.
- Arrow functions are short: const double = (n) => n * 2;
- Template strings build text: \`Hello, \${name}\`.

## Arrays and objects
React code constantly turns data into lists. Learn these three array methods:
- map: turn each item into something else (for example, each job into a card).
- filter: keep only the items that pass a test (for example, remote jobs).
- find: get the first item that matches.

Destructuring pulls values out: const { title, salary } = job; and the spread operator copies: const updated = { ...job, saved: true };

## Asynchronous code
Data from an API arrives later, so use async and await with fetch. Always handle errors with try and catch, and show the user a friendly message instead of a blank screen.

> Tip: never change state objects directly. Create a new copy with the spread operator. React only notices a change when it gets a new object.`,
                practice: [
                    {
                        question: "What does [3, 5, 8].filter((n) => n > 4) return?",
                        options: ["[5, 8]", "[3]", "true", "8"],
                        answer: 0,
                        explanation: "filter keeps every item for which the test returns true: 5 and 8.",
                    },
                    {
                        question: "Which line creates an updated copy of a job object without changing the original?",
                        options: ["job.saved = true", "const updated = { ...job, saved: true }", "const updated = job", "Object.freeze(job)"],
                        answer: 1,
                        explanation: "The spread operator copies the fields into a new object, and saved: true overrides one of them.",
                    },
                    {
                        question: "Why wrap await fetch(...) in try and catch?",
                        options: ["It makes the request faster", "To handle network or server errors gracefully", "It is required by JavaScript syntax", "To cache the response"],
                        answer: 1,
                        explanation: "Requests can fail. catch lets you show a helpful message instead of crashing the page.",
                    },
                ],
            },
            {
                slug: "react-components-state",
                title: "React components, props and state",
                minutes: 15,
                body: `A React app is a tree of components. Each component is a function that returns what should appear on screen.

## Props pass data down
A JobCard component can receive a job as a prop: function JobCard({ job }) { return <h3>{job.title}</h3>; }. Props are read-only inside the component.

## State remembers things
useState stores values that change over time, such as a search box or whether a job is saved. When you call the setter, React redraws the component with the new value.

## Effects talk to the outside world
useEffect runs code after the component appears, for example to load jobs from an API. Give it a list of dependencies so it runs only when those values change.

## Lists need keys
When you render a list with map, give each item a stable key, such as the job's id. Keys let React update the right item when the list changes.

- Keep components small and focused on one job.
- Lift state up to the nearest parent when two components need the same data.
- Show loading and error states, not just the happy path.

> Tip: if a component grows past about 150 lines, split it. Smaller components are easier to test and to explain in an interview.`,
                practice: [
                    {
                        question: "A child component needs to show a job title that its parent already has. How should it get it?",
                        options: ["Read it from a global variable", "Receive it as a prop", "Fetch it again", "Store it in useEffect"],
                        answer: 1,
                        explanation: "Props are how parents pass data to children in React.",
                    },
                    {
                        question: "Why does each item in a list need a key?",
                        options: ["For styling", "So React can tell items apart when the list changes", "To sort the list", "Keys are optional decoration"],
                        answer: 1,
                        explanation: "Stable keys let React match old and new items and update only what changed.",
                    },
                    {
                        question: "useEffect(() => loadJobs(), [category]) runs when…",
                        options: ["Every render", "Only once ever", "After the first render and whenever category changes", "Never"],
                        answer: 2,
                        explanation: "The dependency array tells React to rerun the effect only when category changes.",
                    },
                ],
            },
            {
                slug: "ship-portfolio-project",
                title: "Ship a portfolio project with Git",
                minutes: 12,
                body: `A live project you can link to beats a list of tutorials. Recruiters want to click a URL and read your code.

## Pick a small, real project
Good examples: a job board with filters, an expense tracker, or a weather app using a public API. It should solve a real problem and take one or two weeks, not months.

## Use Git from day one
- git init, then commit small, meaningful changes with clear messages ("Add job search filter", not "update").
- Push to GitHub and write a README: what it does, a screenshot, how to run it, and what you learned.
- Use branches for bigger features and merge them when they work.

## Deploy it
Static and React sites deploy for free on services such as Vercel, Netlify or GitHub Pages. Put the live link at the top of your README and your CV.

## Make it interview-ready
Be ready to explain one hard bug you fixed, why you chose your tools, and what you would improve next. That conversation often matters more than the code itself.

> Tip: three polished projects with live links and good READMEs are worth more than ten unfinished ones.`,
                practice: [
                    {
                        question: "Which commit message is most useful?",
                        options: ["update", "fix stuff", "Add salary filter to job search", "final final"],
                        answer: 2,
                        explanation: "A good message says what changed, so others (and future you) understand the history.",
                    },
                    {
                        question: "What should be at the top of a portfolio project's README?",
                        options: ["Your full CV", "A short description, a screenshot and the live link", "The licence text", "A list of every file"],
                        answer: 1,
                        explanation: "Recruiters skim. Show what it is and let them open it in one click.",
                    },
                    {
                        question: "In an interview about your project, what is most valuable to prepare?",
                        options: ["Memorising every line", "A hard problem you solved and why you made your choices", "The number of commits", "Your typing speed"],
                        answer: 1,
                        explanation: "Interviewers want to hear how you think: problems, trade-offs and what you'd improve.",
                    },
                ],
            },
        ],
    },
    {
        slug: "backend-node",
        title: "Backend Developer: Node.js, APIs and databases",
        summary: "Understand how the web works, build a REST API with Express, store data in MongoDB and protect it with sound security basics.",
        level: "Intermediate",
        skills: ["Node.js", "Express", "MongoDB", "REST API", "Security"],
        lessons: [
            {
                slug: "how-the-web-works",
                title: "How the web and HTTP work",
                minutes: 10,
                body: `When a browser opens a page, it sends an HTTP request to a server and gets back a response. Backend developers build what happens on the server.

## Requests and responses
A request has a method, a URL, headers and sometimes a body. The response has a status code, headers and a body, usually JSON for APIs.

## Methods you will use every day
- GET reads data (list jobs).
- POST creates something (submit an application).
- PATCH or PUT updates something (change an application stage).
- DELETE removes something.

## Status codes tell the story
- 200 OK and 201 Created: success.
- 400 Bad Request: the input was wrong.
- 401 Unauthorized: not signed in. 403 Forbidden: signed in, but not allowed.
- 404 Not Found. 429 Too Many Requests: rate limited.
- 500 Server Error: a bug on the server.

> Tip: returning the right status code makes your API easy to use and easy to test. Interviewers often ask the difference between 401 and 403.`,
                practice: [
                    {
                        question: "A signed-in candidate tries to approve a job, which only admins may do. Which status code fits?",
                        options: ["401", "403", "404", "500"],
                        answer: 1,
                        explanation: "403 Forbidden means the user is known but not allowed. 401 means not signed in.",
                    },
                    {
                        question: "Which method should create a new job application?",
                        options: ["GET", "POST", "DELETE", "HEAD"],
                        answer: 1,
                        explanation: "POST creates a new resource.",
                    },
                    {
                        question: "What usually comes back from a REST API?",
                        options: ["An HTML page", "JSON data with a status code", "A PDF", "Nothing"],
                        answer: 1,
                        explanation: "APIs return data, most often JSON, plus a status code describing the result.",
                    },
                ],
            },
            {
                slug: "rest-api-express",
                title: "Building a REST API with Express",
                minutes: 15,
                body: `Express is a small framework for Node.js that maps URLs to functions.

## Routes, controllers and services
- A route says which URL and method run which function: router.get("/jobs", listJobs).
- A controller reads the request, checks the input and sends the response.
- A service holds reusable business logic, such as calculating a match score.

Keeping these layers separate makes code easier to test and change.

## Middleware
Middleware runs before your controller: parsing JSON, checking the login token, checking the user's role, rate limiting. Each one either calls next() to continue or stops the request with an error.

## Validate every input
Never trust what the client sends. Check types, lengths and allowed values, and return 400 with a clear message when something is wrong.

## Handle errors in one place
Throw errors with a status code and let one error-handling middleware turn them into JSON responses. Never send stack traces to users.

> Tip: design URLs around nouns (/jobs/:id/applications) and let the HTTP method be the verb.`,
                practice: [
                    {
                        question: "Where should a reusable match-score calculation live?",
                        options: ["In the route file", "In a service", "In the front end only", "In the database"],
                        answer: 1,
                        explanation: "Services hold business logic so several controllers can reuse it and tests can call it directly.",
                    },
                    {
                        question: "What does a middleware do when a check passes?",
                        options: ["Sends the response", "Calls next()", "Restarts the server", "Deletes the request"],
                        answer: 1,
                        explanation: "next() passes the request on to the next middleware or the controller.",
                    },
                    {
                        question: "Which URL design is most RESTful for a job's applications?",
                        options: ["/getApplicationsForJob?id=5", "/jobs/5/applications", "/applications_list_5", "/api?action=apps&job=5"],
                        answer: 1,
                        explanation: "Nested nouns describe the resource; the HTTP method says what to do with it.",
                    },
                ],
            },
            {
                slug: "mongodb-data",
                title: "Storing data with MongoDB and Mongoose",
                minutes: 14,
                body: `MongoDB stores records as JSON-like documents grouped into collections. Mongoose adds schemas so bad data can't be saved.

## Design your documents
- Embed data that is always read together (a resume's education list inside the resume).
- Reference data that is shared or grows without limit (a job referenced by many applications).

## Schemas protect your data
Mark fields as required, give them types and allowed values, add defaults, and hide sensitive fields such as password hashes with select: false.

## Query efficiently
- Add indexes for fields you search or sort by often, such as email or createdAt.
- Use projections to return only the fields you need.
- Paginate long lists with skip and limit, or with a "last seen" cursor.

## Update safely
Use atomic operators such as $inc and $set, and put conditions in the filter so two requests at the same time can't break each other.

> Tip: if you can explain when you embed and when you reference, you can answer most MongoDB design questions in interviews.`,
                practice: [
                    {
                        question: "A user's password hash should…",
                        options: ["Be returned with every user", "Be hidden by default with select: false", "Be stored in plain text", "Be stored in the front end"],
                        answer: 1,
                        explanation: "Sensitive fields should never leave the server unless explicitly needed.",
                    },
                    {
                        question: "You often search users by email. What helps most?",
                        options: ["An index on email", "A bigger server", "Storing emails in a file", "Sorting in JavaScript"],
                        answer: 0,
                        explanation: "An index lets MongoDB find matching documents without scanning the whole collection.",
                    },
                    {
                        question: "Why use $inc instead of reading a counter, adding 1 and saving?",
                        options: ["It is shorter to type", "It is atomic, so simultaneous requests don't lose updates", "It is required by Mongoose", "It encrypts the value"],
                        answer: 1,
                        explanation: "Read-modify-write can lose updates under load; $inc happens in one step on the server.",
                    },
                ],
            },
            {
                slug: "auth-security",
                title: "Authentication and security basics",
                minutes: 14,
                body: `Most real-world breaches come from a few common mistakes. Getting the basics right puts you ahead of many candidates.

## Passwords
Never store passwords. Store a slow, salted hash made with bcrypt or argon2, and compare hashes at login.

## Sessions and tokens
JSON Web Tokens (JWT) are signed passes that prove who the user is. Keep access tokens short-lived, store them in HttpOnly cookies so scripts can't read them, and let users end their sessions.

## Authorisation
After you know who the user is, check what they may do on every route: roles (candidate, recruiter, admin) and ownership (a recruiter may only edit their own jobs).

## Common protections
- Validate and limit all input.
- Rate-limit logins and other sensitive actions.
- Allow only your own front end with CORS.
- Keep secrets in environment variables, never in Git.
- Follow the OWASP Top Ten as a checklist.

> Tip: in interviews, explain the difference between authentication (who you are) and authorisation (what you may do).`,
                practice: [
                    {
                        question: "How should passwords be stored?",
                        options: ["Plain text", "Encrypted with a key in the code", "As a salted bcrypt hash", "Base64 encoded"],
                        answer: 2,
                        explanation: "A slow salted hash can't be reversed, and bcrypt makes guessing very expensive.",
                    },
                    {
                        question: "Why put a login token in an HttpOnly cookie?",
                        options: ["It loads faster", "JavaScript on the page can't read it, so injected scripts can't steal it", "It never expires", "It works without HTTPS"],
                        answer: 1,
                        explanation: "HttpOnly cookies are sent to the server but hidden from page scripts.",
                    },
                    {
                        question: "\"A recruiter may only edit their own jobs\" is an example of…",
                        options: ["Authentication", "Authorisation", "Encryption", "Caching"],
                        answer: 1,
                        explanation: "Authorisation decides what a known user is allowed to do.",
                    },
                ],
            },
        ],
    },
    {
        slug: "get-hired",
        title: "Get hired: CV, interviews and your first job",
        summary: "Write a CV that passes ATS screening, present yourself online, answer interview questions with confidence and handle offers.",
        level: "Beginner",
        skills: ["CV writing", "Interviewing", "Communication", "LinkedIn"],
        lessons: [
            {
                slug: "ats-friendly-cv",
                title: "Write an ATS-friendly CV",
                minutes: 12,
                body: `Many companies scan CVs with an Applicant Tracking System (ATS) before a person reads them. A CV the software can't read may never reach a recruiter.

## Keep the format simple
- One column, standard headings: Summary, Experience, Projects, Education, Skills.
- Save as PDF from a text editor, not as a scanned image.
- Avoid tables, text boxes, icons for contact details and text inside images.

## Match the job's words
Read the job post and use the same terms for skills you really have. If the post says "REST API", write "REST API", not just "backend stuff".

## Show impact, not duties
Start bullets with action verbs and add numbers where you can:
- "Built a React dashboard used by 40 staff, cutting report time by 30%."
- "Automated invoice emails with Node.js, saving 5 hours a week."

## Keep it focused
One page for fresh graduates, two at most later. Put projects and internships above coursework, and link your GitHub or portfolio.

> Tip: use JobSift's resume analyzer to check your ATS score and missing keywords before you apply.`,
                practice: [
                    {
                        question: "Which CV is most likely to be misread by an ATS?",
                        options: ["A one-column PDF with standard headings", "A designed CV where text is inside images", "A two-page CV", "A CV with a skills section"],
                        answer: 1,
                        explanation: "Software can't reliably read text in images, so key details may be lost.",
                    },
                    {
                        question: "Which bullet shows impact best?",
                        options: ["Responsible for the website", "Worked on React", "Rebuilt the signup page in React, raising completed signups by 18%", "Did many tasks"],
                        answer: 2,
                        explanation: "It names the action, the tool and a measurable result.",
                    },
                    {
                        question: "How should you use keywords from a job post?",
                        options: ["Copy the whole post into your CV", "Use the same terms for skills you genuinely have", "Hide them in white text", "Ignore them"],
                        answer: 1,
                        explanation: "Honest matching wording helps the ATS and the recruiter see the fit; stuffing or hiding words backfires.",
                    },
                ],
            },
            {
                slug: "online-presence",
                title: "Your LinkedIn and portfolio",
                minutes: 10,
                body: `Recruiters often look you up before they call. Make sure what they find helps you.

## LinkedIn basics
- A clear, friendly profile photo and a headline that says what you do: "Frontend developer · React, TypeScript".
- An About section of three or four sentences: what you build, what you're good at, what you're looking for.
- Add projects with links, and ask a teacher or teammate for a short recommendation.

## Portfolio or GitHub
Pin your best two or three projects. Each should have a README, screenshots and a live link. Delete or archive half-finished experiments so the good work stands out.

## Be consistent
Your CV, LinkedIn and JobSift profile should tell the same story with the same dates and titles. Mismatches make recruiters doubtful.

> Tip: add your GitHub and portfolio links in JobSift under Social and portfolio links so recruiters see them next to your application.`,
                practice: [
                    {
                        question: "Which LinkedIn headline is most useful to a recruiter?",
                        options: ["Student", "Looking for opportunities", "Frontend developer · React, TypeScript", "Hardworking person"],
                        answer: 2,
                        explanation: "It says exactly what you do and your main skills.",
                    },
                    {
                        question: "What should you pin on GitHub?",
                        options: ["Every repository", "Your best two or three projects with READMEs and live links", "Only forks", "Nothing"],
                        answer: 1,
                        explanation: "A few polished projects show quality better than many unfinished ones.",
                    },
                    {
                        question: "Why keep CV and LinkedIn consistent?",
                        options: ["It is a legal rule", "Different dates or titles make recruiters doubt the details", "LinkedIn deletes mismatched profiles", "It doesn't matter"],
                        answer: 1,
                        explanation: "Consistency builds trust; contradictions raise questions.",
                    },
                ],
            },
            {
                slug: "interview-answers",
                title: "Answer interview questions with STAR",
                minutes: 14,
                body: `Behavioural questions ("Tell me about a time…") are easier with a structure. The STAR method keeps answers clear and short.

## STAR in four steps
- Situation: set the scene in one or two sentences.
- Task: what you needed to achieve.
- Action: what you did, in detail. Say "I", not only "we".
- Result: what happened, ideally with a number, and what you learned.

## Example
"Tell me about a time you solved a difficult problem."
Situation: our university project's job search was very slow. Task: I had to make it fast before the demo. Action: I found the database had no index on the search fields, added indexes and paginated the results. Result: searches went from about four seconds to under half a second, and we presented on time.

## Questions to prepare
- Tell me about yourself (a 60-second story: background, skills, what you want next).
- Why this company and this role?
- A project you're proud of, and a mistake you learned from.
- Your strengths, and one weakness you're working on.

## At the end, ask questions
Ask about the team, what success looks like in the first three months, and the next steps. It shows real interest.

> Tip: practise out loud. JobSift's AI mock interviews score your answers on communication, technical knowledge and problem solving.`,
                practice: [
                    {
                        question: "In STAR, which part should take the most time?",
                        options: ["Situation", "Task", "Action", "None of them"],
                        answer: 2,
                        explanation: "The Action shows what you personally did, which is what the interviewer is assessing.",
                    },
                    {
                        question: "Which result statement is strongest?",
                        options: ["It went well", "The team liked it", "Search time dropped from 4 seconds to under 0.5 seconds", "We finished"],
                        answer: 2,
                        explanation: "A measurable result makes the story convincing.",
                    },
                    {
                        question: "Why ask questions at the end of an interview?",
                        options: ["To fill time", "It shows interest and helps you judge the job", "Interviewers require it by law", "To ask about leave on day one"],
                        answer: 1,
                        explanation: "Good questions show engagement and help you decide if the role suits you.",
                    },
                ],
            },
            {
                slug: "offers-first-job",
                title: "Offers, salary and your first 90 days",
                minutes: 10,
                body: `Getting the offer is not the end. How you handle it, and your first three months, shape your career.

## Before you accept
- Read the offer letter: salary, probation period, working hours, leave and notice period.
- Research typical pay for the role and city. Ask seniors and check posted salary ranges.
- It is normal to ask questions or politely ask for a little more if you have a good reason, such as another offer or relevant experience.

## Your first 90 days
- First month: learn the product, the codebase or the processes, and the people. Ask questions early.
- Second month: deliver small tasks reliably and on time.
- Third month: take ownership of something a bit bigger and ask your manager for feedback.

## Keep growing
Keep notes of what you achieve; they make your next CV and appraisal easy. Keep learning one skill at a time, and keep your JobSift profile up to date for future opportunities.

> Tip: reliability beats brilliance early on. Doing what you said, when you said, builds trust fast.`,
                practice: [
                    {
                        question: "What should you check in an offer letter?",
                        options: ["Only the salary", "Salary, probation, hours, leave and notice period", "Only the start date", "The company logo"],
                        answer: 1,
                        explanation: "The full terms affect your pay, your rights and how easily you can leave later.",
                    },
                    {
                        question: "A good goal for your first month is to…",
                        options: ["Redesign the whole product", "Learn the product, codebase and people, and ask questions", "Avoid asking questions", "Ask for a promotion"],
                        answer: 1,
                        explanation: "Understanding comes first; it makes everything you do next better.",
                    },
                    {
                        question: "Why keep notes of your achievements?",
                        options: ["To show off", "They make CV updates and appraisals easy", "Companies require diaries", "They are not useful"],
                        answer: 1,
                        explanation: "Specific notes give you numbers and stories for reviews and future interviews.",
                    },
                ],
            },
        ],
    },
];

export const findCourse = (slug: string) => COURSES.find((course) => course.slug === slug);
