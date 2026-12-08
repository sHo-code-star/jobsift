/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";
import { Bot, Loader2, Mic, MicOff, PhoneOff, RotateCcw, SkipForward } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Interview, TranscriptLine } from "./types";

/*
 * Free voice interview that runs entirely in the browser:
 * - questions are read aloud with the Web Speech API's speechSynthesis
 * - answers are turned into text with SpeechRecognition (Chrome and Edge)
 * Browsers without speech recognition (e.g. Firefox) can type their answers instead.
 * Gemini, on the backend, writes the questions and scores the transcript.
 */

type Status = "idle" | "running" | "scoring" | "error";
type Phase = "speaking" | "answering";

const getRecognitionCtor = (): any =>
    typeof window === "undefined"
        ? null
        : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;

const noopSubscribe = () => () => {};
const useBrowserSupport = () => {
    const recognition = useSyncExternalStore(noopSubscribe, () => Boolean(getRecognitionCtor()), () => true);
    const speech = useSyncExternalStore(noopSubscribe, () => "speechSynthesis" in window, () => true);
    return { recognition, speech };
};

const pickVoice = () => {
    const voices = window.speechSynthesis?.getVoices() ?? [];
    const english = voices.filter((v) => v.lang?.toLowerCase().startsWith("en"));
    return (
        english.find((v) => /natural|google|samantha|aria|jenny/i.test(v.name)) ||
        english[0] ||
        null
    );
};

const speak = (text: string) =>
    new Promise<void>((resolve) => {
        const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
        if (!synth) return resolve();
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "en-US";
        utterance.rate = 1;
        const voice = pickVoice();
        if (voice) utterance.voice = voice;
        utterance.onend = () => resolve();
        utterance.onerror = () => resolve();
        synth.speak(utterance);
    });

const InterviewRoom = ({
    interview,
    candidateName,
    onCompleted,
}: {
    interview: Interview;
    candidateName: string;
    onCompleted: (interview: Interview) => void;
}) => {
    const questions = interview.questions;
    const support = useBrowserSupport();

    const [status, setStatus] = useState<Status>("idle");
    const [phase, setPhase] = useState<Phase>("speaking");
    const [index, setIndex] = useState(0);
    const [spokenText, setSpokenText] = useState("");
    const [answer, setAnswer] = useState("");
    const [interim, setInterim] = useState("");
    const [listening, setListening] = useState(false);
    const [hasAnswers, setHasAnswers] = useState(false);
    const [errorText, setErrorText] = useState("");

    const transcriptRef = useRef<TranscriptLine[]>([]);
    const recognitionRef = useRef<any>(null);
    const keepListeningRef = useRef(false);
    // Bumped whenever the flow is restarted or ended, so stale async steps stop.
    const runRef = useRef(0);

    const stopListening = useCallback(() => {
        keepListeningRef.current = false;
        const recognition = recognitionRef.current;
        recognitionRef.current = null;
        if (recognition) {
            recognition.onresult = null;
            recognition.onend = null;
            recognition.onerror = null;
            try {
                recognition.abort();
            } catch {}
        }
        setListening(false);
        setInterim("");
    }, []);

    const startListening = useCallback(() => {
        const Recognition = getRecognitionCtor();
        if (!Recognition) return;
        stopListening();
        const recognition = new Recognition();
        recognition.lang = "en-US";
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.onresult = (event: any) => {
            let finalText = "";
            let interimText = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const result = event.results[i];
                if (result.isFinal) finalText += result[0].transcript;
                else interimText += result[0].transcript;
            }
            if (finalText.trim()) setAnswer((prev) => `${prev} ${finalText}`.trim());
            setInterim(interimText);
        };
        recognition.onerror = (event: any) => {
            if (event?.error === "not-allowed" || event?.error === "service-not-allowed") {
                keepListeningRef.current = false;
                setListening(false);
                setErrorText("Microphone access is blocked. Allow it in your browser, or type your answer below.");
            }
        };
        // Chrome stops recognising after a pause; restart while the candidate is still answering.
        recognition.onend = () => {
            setInterim("");
            if (keepListeningRef.current && recognitionRef.current === recognition) {
                try {
                    recognition.start();
                } catch {}
            } else {
                setListening(false);
            }
        };
        recognitionRef.current = recognition;
        keepListeningRef.current = true;
        try {
            recognition.start();
            setListening(true);
        } catch {
            setListening(false);
        }
    }, [stopListening]);

    const say = useCallback(async (text: string, run: number) => {
        setPhase("speaking");
        setSpokenText(text);
        await speak(text);
        return runRef.current === run;
    }, []);

    const askQuestion = useCallback(
        async (i: number, run: number) => {
            setIndex(i);
            setAnswer("");
            setInterim("");
            transcriptRef.current.push({ role: "assistant", content: questions[i] });
            if (!(await say(questions[i], run))) return;
            setPhase("answering");
            startListening();
        },
        [questions, say, startListening],
    );

    const submitFeedback = useCallback(async () => {
        const transcript = transcriptRef.current;
        if (!transcript.some((line) => line.role === "user")) {
            setStatus("idle");
            toast.error("No answers were recorded. Start the interview again when you're ready.");
            return;
        }
        setStatus("scoring");
        try {
            const res = await fetch(`${API_BASE_URL}/interview/${interview._id}/feedback`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ transcript }),
            });
            const json = await res.json();
            if (!res.ok || !json?.success) throw new Error(json?.message || "Could not generate feedback.");
            onCompleted(json.data);
        } catch (err: any) {
            setStatus("error");
            setErrorText(err?.message || "Could not generate feedback.");
        }
    }, [interview._id, onCompleted]);

    // Stop speaking and listening if the candidate leaves the page.
    useEffect(
        () => () => {
            runRef.current++;
            stopListening();
            if (typeof window !== "undefined") window.speechSynthesis?.cancel();
        },
        [stopListening],
    );

    const startInterview = async () => {
        const run = ++runRef.current;
        transcriptRef.current = [];
        setHasAnswers(false);
        setErrorText("");
        setStatus("running");
        // Some browsers load voices lazily; asking once warms the list.
        window.speechSynthesis?.getVoices();
        const firstName = candidateName.trim().split(/\s+/)[0] || "there";
        const intro = `Hello ${firstName}, thank you for joining. This is a mock interview for the ${interview.role} position${
            interview.companyName ? ` at ${interview.companyName}` : ""
        }. I will ask you ${questions.length} questions. Answer each one out loud, then press Next when you are done.`;
        transcriptRef.current.push({ role: "assistant", content: intro });
        if (!(await say(intro, run))) return;
        askQuestion(0, run);
    };

    const commitAnswer = () => {
        const text = `${answer} ${interim}`.trim();
        stopListening();
        if (text) {
            transcriptRef.current.push({ role: "user", content: text });
            setHasAnswers(true);
        }
    };

    const nextQuestion = () => {
        commitAnswer();
        const run = runRef.current;
        if (index + 1 < questions.length) {
            askQuestion(index + 1, run);
            return;
        }
        const closing = "Thank you, that was the last question. Your feedback will appear on the screen in a moment.";
        transcriptRef.current.push({ role: "assistant", content: closing });
        setPhase("speaking");
        setSpokenText(closing);
        speak(closing);
        submitFeedback();
    };

    const repeatQuestion = async () => {
        const run = runRef.current;
        const wasListening = keepListeningRef.current;
        stopListening();
        if (!(await say(questions[index], run))) return;
        setPhase("answering");
        if (wasListening || support.recognition) startListening();
    };

    const endInterview = () => {
        if (phase === "answering") commitAnswer();
        runRef.current++;
        stopListening();
        window.speechSynthesis?.cancel();
        submitFeedback();
    };

    const toggleMic = () => (listening ? stopListening() : startListening());

    if (!support.speech && !support.recognition) {
        return (
            <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
                This browser does not support voice. Please open the interview in Google Chrome or Microsoft Edge.
            </div>
        );
    }

    if (status === "scoring") {
        return (
            <div className="flex min-h-60 flex-col items-center justify-center gap-3 rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
                <p className="text-sm font-semibold text-slate-900">Preparing your feedback…</p>
                <p className="text-xs text-slate-500">Gemini is reviewing your answers.</p>
            </div>
        );
    }

    if (status === "idle" || status === "error") {
        return (
            <div className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex items-start gap-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                        <Bot className="h-6 w-6" />
                    </span>
                    <div className="text-sm leading-6 text-slate-600">
                        <p className="font-semibold text-slate-900">How it works</p>
                        <p>
                            The interviewer reads {questions.length} questions aloud. Answer each one by speaking,
                            then press <span className="font-semibold">Next</span>. Your answers are scored when you finish.
                        </p>
                        {!support.recognition && (
                            <p className="mt-2 text-amber-700">
                                Speech recognition is not available in this browser, so you will type your answers.
                                Use Chrome or Edge to answer by voice.
                            </p>
                        )}
                    </div>
                </div>
                {status === "error" && errorText && (
                    <p className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{errorText}</p>
                )}
                <div className="flex flex-wrap gap-3">
                    {status === "error" && hasAnswers && (
                        <Button size="lg" onClick={submitFeedback}>
                            Retry feedback
                        </Button>
                    )}
                    <Button size="lg" variant={status === "error" && hasAnswers ? "outline" : "default"} onClick={startInterview}>
                        <Mic className="mr-2 h-4 w-4" /> {status === "error" ? "Restart interview" : "Start interview"}
                    </Button>
                </div>
            </div>
        );
    }

    const speaking = phase === "speaking";
    const isLast = index + 1 >= questions.length;

    return (
        <div className="space-y-5">
            <div className="flex flex-col items-center gap-4 rounded-3xl border border-violet-100 bg-gradient-to-b from-violet-50 to-white p-6 text-center sm:p-8">
                <span className="relative grid h-20 w-20 place-items-center rounded-full bg-white text-violet-700 shadow-sm ring-1 ring-violet-100">
                    {speaking && <span className="absolute inset-0 animate-ping rounded-full bg-violet-200/70" />}
                    <Bot className="relative h-9 w-9" />
                </span>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-700">
                    Question {Math.min(index + 1, questions.length)} of {questions.length}
                </p>
                <p className="max-w-2xl text-base font-medium leading-7 text-slate-900">{spokenText}</p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900">Your answer</p>
                    {support.recognition && !speaking && (
                        <Button size="sm" variant="outline" onClick={toggleMic}>
                            {listening ? (
                                <>
                                    <span className="mr-2 h-2 w-2 animate-pulse rounded-full bg-rose-500" /> Listening — pause mic
                                </>
                            ) : (
                                <>
                                    <MicOff className="mr-2 h-4 w-4" /> Mic off — resume
                                </>
                            )}
                        </Button>
                    )}
                </div>
                <textarea
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    disabled={speaking}
                    rows={5}
                    placeholder={
                        speaking
                            ? "Listen to the question…"
                            : support.recognition
                              ? "Start speaking. Your words appear here, and you can correct them."
                              : "Type your answer here."
                    }
                    className="w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-sm leading-6 text-slate-800 outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100 disabled:opacity-60"
                />
                {interim && <p className="mt-2 text-sm italic text-slate-400">{interim}</p>}
                {errorText && <p className="mt-2 text-sm text-rose-700">{errorText}</p>}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={repeatQuestion} disabled={speaking}>
                        <RotateCcw className="mr-2 h-4 w-4" /> Repeat question
                    </Button>
                    <Button variant="destructive" onClick={endInterview}>
                        <PhoneOff className="mr-2 h-4 w-4" /> End interview
                    </Button>
                </div>
                <Button size="lg" onClick={nextQuestion} disabled={speaking}>
                    {isLast ? "Finish and get feedback" : "Next question"}
                    <SkipForward className="ml-2 h-4 w-4" />
                </Button>
            </div>
        </div>
    );
};

export default InterviewRoom;