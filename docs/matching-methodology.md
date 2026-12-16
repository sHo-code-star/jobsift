# Job matching methodology

JobSift compares a candidate profile with a job using a deterministic rule-based score. Job cards, job details, and Suggested Jobs use the same scoring function. Suggested Jobs displays matches of at least 20% from up to 500 recent, open and approved jobs outside the candidate’s application history.

| Signal | Base weight | Reason for the weight |
| --- | ---: | --- |
| Required skills | 50 | Direct overlap with declared requirements is the strongest observable signal of fit. A job with required skills contributes this signal even when the candidate lists none. |
| Experience | 15 | Experience affects the suitability of a role. Partial credit allows for adjacent levels. |
| Location | 15 | Location affects whether a candidate can take a role. Remote jobs receive partial credit when locations differ. |
| Job type | 10 | Differences such as full-time versus contract affect preference fit. A different type still earns 1 point. |
| Work arrangement | 10 | Remote, hybrid or on-site preference affects whether a candidate can take a role. A different arrangement earns 2 points; the signal is skipped when the preference is Any. |
| Profile text | 10 | Shared terms in the candidate’s bio, education and skills provide supporting context. Keyword overlap is a weaker signal than required skills. |
| Salary | 5 | Salary is a preference signal. The score compares the candidate expectation with the maximum posted salary. Imported jobs skip this signal because their salary estimates are generated during import. |

Each signal contributes between zero and its base weight. The score divides the points earned by the sum of applicable weights and rounds to a whole percentage. The base weights sum to 115, so they express relative importance. The denominator is recalculated when signals such as salary, job type or work arrangement preference are unavailable.

The skills breakdown compares declared candidate skills with the job’s structured requirements. Common aliases such as React.js and React are normalized. Job descriptions and profile text can influence the score through term overlap. The scorer uses candidate profile fields and does not parse attached resume files.

Recruiters see applicants ordered by score on each job. The same rules compare the job with each candidate’s current profile. The date of application breaks ties, with the earliest application first. If an older application cannot be linked unambiguously to a candidate profile, the ranking lists it last and marks its score as unavailable.

The [matching evaluation](matching-evaluation.md) compares the scorer with manually labelled synthetic resume–job pairs.