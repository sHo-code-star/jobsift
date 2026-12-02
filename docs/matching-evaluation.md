# Final report section on matching evaluation

JobSift's rule-based scorer agreed with the manual fit label for **13 of 18 resume–job pairs (72.2%)**. It identified three of the four manually labelled strong fits. This small synthetic evaluation illustrates how the scorer behaves on common profiles and where its output can diverge from a human reading of a resume.

## Dataset and method

Six synthetic resumes were paired with three synthetic jobs. The manual labels considered evidence of applied skills, relevance of prior work and the job's experience level. A strong fit showed practical evidence across the core requirements. A partial fit showed relevant work with a material gap in skills or level. A weak fit lacked enough practical evidence for the role. The fixture records a rationale for each label.

The scorer received only the structured JobSift profiles corresponding to the resumes. The manual labels used the full resume summaries. Scores of 75% and above were grouped as strong, scores from 40% to 74% as partial, and scores below 40% as weak. These bands are for evaluation. The Suggested Jobs view uses its own 20% display cutoff.

| Code | Job |
| --- | --- |
| F | Frontend developer |
| B | Backend API engineer |
| D | Data analyst |

| Code | Resume |
| --- | --- |
| R1 | Frontend specialist |
| R2 | Backend specialist |
| R3 | Junior analyst |
| R4 | Frontend newcomer |
| R5 | Full-stack generalist |
| R6 | Analyst with a sparse JobSift profile |

## Results

| Resume | Job | Manual fit | Score | Score band | Matched skills | Missing skills |
| --- | --- | --- | ---: | --- | --- | --- |
| R1 | F | Strong | 99% | Strong | React, TypeScript, CSS, Accessibility | None |
| R1 | B | Weak | 44% | Partial | None | Node.js, Express, PostgreSQL, Docker |
| R1 | D | Weak | 32% | Weak | None | Python, SQL, Tableau, Statistics |
| R2 | F | Weak | 43% | Partial | None | React, TypeScript, CSS, Accessibility |
| R2 | B | Strong | 98% | Strong | Node.js, Express, PostgreSQL, Docker | None |
| R2 | D | Weak | 45% | Partial | SQL | Python, Tableau, Statistics |
| R3 | F | Weak | 17% | Weak | None | React, TypeScript, CSS, Accessibility |
| R3 | B | Weak | 17% | Weak | None | Node.js, Express, PostgreSQL, Docker |
| R3 | D | Strong | 98% | Strong | Python, SQL, Tableau, Statistics | None |
| R4 | F | Partial | 93% | Strong | React, TypeScript, CSS, Accessibility | None |
| R4 | B | Weak | 37% | Weak | None | Node.js, Express, PostgreSQL, Docker |
| R4 | D | Weak | 32% | Weak | None | Python, SQL, Tableau, Statistics |
| R5 | F | Partial | 72% | Partial | React, TypeScript, CSS | Accessibility |
| R5 | B | Partial | 57% | Partial | Node.js, Express | PostgreSQL, Docker |
| R5 | D | Weak | 32% | Weak | None | Python, SQL, Tableau, Statistics |
| R6 | F | Weak | 34% | Weak | None | React, TypeScript, CSS, Accessibility |
| R6 | B | Weak | 34% | Weak | None | Node.js, Express, PostgreSQL, Docker |
| R6 | D | Strong | 43% | Partial | None | Python, SQL, Tableau, Statistics |

| Manual fit / score band | Weak | Partial | Strong |
| --- | ---: | ---: | ---: |
| Weak | 8 | 3 | 0 |
| Partial | 0 | 2 | 1 |
| Strong | 0 | 1 | 3 |

## Where the scorer failed

- **Preferences can lift weak skills matches.** R1–B and R2–F received 44% and 43% with zero matched skills. Experience, location and job type offset the skill gap. R2–D reached 45% with SQL as its only matched requirement.
- **A declared skill does not show depth of use.** R4–F scored 93% because the profile listed all four skills. The manual review found that the candidate had only studied TypeScript and accessibility in tutorials. The first run also exposed an experience parsing defect that treated six months as six years. Correcting the units lowered this score from 99% to 93% and moved R4–B into the weak band. The tables show the corrected run.
- **A sparse profile can hide relevant resume evidence.** R6–D scored 43%. The resume documented all four required skills, but the candidate had left the structured skills field blank. The scorer does not read the attached resume.

The cases were synthetic and assigned by one reviewer. The agreement measures this fixture set and provides no estimate of hiring outcomes or agreement on real applicants.

## Reproduce the evaluation

The [fixtures](../backend/evaluation/matching-fixtures.json) contain the job descriptions, resume summaries, scorer inputs and manual labels. The evaluation script calls the same scorer used by the job board and applicant ranking.

```sh
cd backend
npm run build
node evaluation/evaluate-matching.cjs
```

See the [matching methodology](matching-methodology.md) for the scoring rules.