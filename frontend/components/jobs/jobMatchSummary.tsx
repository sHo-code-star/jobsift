type JobMatch = {
    matchPercent?: number;
    matchedSkills?: string[];
    missingSkills?: string[];
};

export default function JobMatchSummary({ match }: { match: JobMatch }) {
    if (typeof match.matchPercent !== "number") return null;
    return (
        <div className="space-y-2 rounded-xl border border-violet-100 bg-violet-50/50 p-3 text-sm">
            <p className="font-semibold text-violet-800">{match.matchPercent}% match</p>
            <dl className="space-y-1">
                <div><dt className="inline font-medium text-slate-700">Matched skills</dt>{" "}
                    <dd className="inline break-words text-slate-600">{match.matchedSkills?.join(", ") || "None"}</dd></div>
                <div><dt className="inline font-medium text-slate-700">Missing skills</dt>{" "}
                    <dd className="inline break-words text-slate-600">{match.missingSkills?.join(", ") || "None"}</dd></div>
            </dl>
        </div>
    );
}