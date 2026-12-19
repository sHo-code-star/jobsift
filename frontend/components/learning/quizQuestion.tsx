"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";

export interface QuizItem {
    question: string;
    options: string[];
    answer: number;
    explanation: string;
}

/** One multiple-choice question; picking an option reveals the answer and why. */
const QuizQuestion = ({ item, number, onAnswer }: { item: QuizItem; number: number; onAnswer?: (correct: boolean) => void }) => {
    const [picked, setPicked] = useState<number | null>(null);
    const answered = picked !== null;

    const pick = (index: number) => {
        if (answered) return;
        setPicked(index);
        onAnswer?.(index === item.answer);
    };

    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="font-medium text-slate-900">
                <span className="mr-1.5 text-violet-700">{number}.</span>
                {item.question}
            </p>
            <div className="mt-3 grid gap-2">
                {item.options.map((option, index) => {
                    const correct = answered && index === item.answer;
                    const wrong = answered && index === picked && index !== item.answer;
                    return (
                        <button
                            key={index}
                            type="button"
                            onClick={() => pick(index)}
                            disabled={answered}
                            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left text-sm transition ${
                                correct
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                                    : wrong
                                      ? "border-rose-300 bg-rose-50 text-rose-900"
                                      : answered
                                        ? "border-slate-200 text-slate-500"
                                        : "border-slate-200 hover:border-violet-300 hover:bg-violet-50/50"
                            }`}
                        >
                            {option}
                            {correct ? <Check className="h-4 w-4 shrink-0" /> : wrong ? <X className="h-4 w-4 shrink-0" /> : null}
                        </button>
                    );
                })}
            </div>
            {answered ? (
                <p className={`mt-3 text-sm ${picked === item.answer ? "text-emerald-700" : "text-slate-700"}`}>
                    <span className="font-semibold">{picked === item.answer ? "Correct. " : "Not quite. "}</span>
                    {item.explanation}
                </p>
            ) : null}
        </div>
    );
};

export default QuizQuestion;
