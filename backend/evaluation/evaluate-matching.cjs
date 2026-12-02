const { scoreJob } = require("../dist/services/jobScore");
const { jobs, resumes } = require("./matching-fixtures.json");

const levels = ["Weak", "Partial", "Strong"];
const classify = (percent) => percent >= 75 ? "Strong" : percent >= 40 ? "Partial" : "Weak";
const counts = Object.fromEntries(levels.map((label) => [
    label, Object.fromEntries(levels.map((prediction) => [prediction, 0])),
]));
let agreements = 0;

console.log("| Resume | Job | Manual fit | Score | Score band | Matched skills | Missing skills |");
console.log("| --- | --- | --- | ---: | --- | --- | --- |");
for (const resume of resumes) {
    for (const job of jobs) {
        const [label] = resume.labels[job.id];
        const { matchPercent, matchedSkills, missingSkills } = scoreJob(resume.profile, job);
        const prediction = classify(matchPercent);
        counts[label][prediction]++;
        if (prediction === label) agreements++;
        console.log(`| ${resume.id} | ${job.id} | ${label} | ${matchPercent}% | ${prediction} | ${matchedSkills.join(", ") || "None"} | ${missingSkills.join(", ") || "None"} |`);
    }
}
console.log("\n| Manual fit / score band | Weak | Partial | Strong |");
console.log("| --- | ---: | ---: | ---: |");
for (const label of levels) {
    console.log(`| ${label} | ${levels.map((prediction) => counts[label][prediction]).join(" | ")} |`);
}
console.log(`\nExact agreement: ${agreements}/${jobs.length * resumes.length}`);