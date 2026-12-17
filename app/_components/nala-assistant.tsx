"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { SparkIcon } from "./icons";

type Message = {
  role: "nala" | "user";
  text: string;
};

const startingMessages: Message[] = [
  {
    role: "nala",
    text: "Hi, I’m Nala. I can help you find a lift, understand safety tools, or navigate LiftClub.",
  },
];

export function NalaAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>(startingMessages);
  const [isThinking, setIsThinking] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    panelRef.current?.querySelector<HTMLInputElement>("input")?.focus();
  }, [isOpen]);

  async function sendMessage() {
    const question = draft.trim();
    if (!question || isThinking) return;
    setMessages((current) => [
      ...current,
      { role: "user", text: question },
    ]);
    setDraft("");

    setIsThinking(true);
    try {
      const response = await fetch("/api/nala", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const result: unknown = await response.json();
      const reply =
        typeof result === "object" && result !== null && "reply" in result && typeof result.reply === "string"
          ? result.reply
          : typeof result === "object" && result !== null && "error" in result && typeof result.error === "string"
            ? result.error
            : "Nala could not answer right now. Please try again.";
      setMessages((current) => [...current, { role: "nala", text: reply }]);
    } catch {
      setMessages((current) => [
        ...current,
        { role: "nala", text: "Nala could not connect right now. Please check your connection and try again." },
      ]);
    } finally {
      setIsThinking(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage();
  }

  return (
    <div className="fixed bottom-4 right-4 z-[70] sm:bottom-6 sm:right-6">
      {isOpen && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Nala assistant"
          className="mb-3 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between bg-slate-950 px-4 py-3 text-white">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full bg-brand-500">
                <SparkIcon className="size-5" />
              </span>
              <div>
                <p className="font-bold">Nala</p>
                <p className="text-xs text-slate-300">LiftClub AI assistant</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close Nala assistant"
              className="grid size-9 place-items-center rounded-full text-xl text-slate-300 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            >
              ×
            </button>
          </div>

            <p className="border-b border-slate-200 bg-amber-50 px-4 py-2 text-xs leading-relaxed text-amber-900">
              Questions are sent to OpenAI to generate replies. Don&apos;t include passwords, payment details, ID numbers, or live location.
            </p>

          <div className="max-h-[22rem] space-y-3 overflow-y-auto p-4" aria-live="polite">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[88%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                  message.role === "nala"
                    ? "bg-slate-100 text-slate-800"
                    : "ml-auto bg-brand-600 text-white"
                }`}
              >
                {message.text}
              </div>
            ))}
            {isThinking && (
              <p role="status" className="text-sm text-slate-500">Nala is thinking...</p>
            )}
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2 border-t border-slate-200 p-3">
            <label htmlFor="nala-message" className="sr-only">Ask Nala</label>
            <input
              id="nala-message"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={500}
              placeholder="Ask Nala..."
              className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            <button
              type="submit"
              disabled={!draft.trim() || isThinking}
              className="rounded-xl bg-brand-600 px-3 py-2 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {isThinking ? "..." : "Send"}
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close Nala assistant" : "Open Nala assistant"}
        aria-expanded={isOpen}
        className="ml-auto flex items-center gap-2 rounded-full bg-slate-950 px-4 py-3 text-sm font-bold text-white shadow-xl shadow-slate-900/20 transition hover:-translate-y-0.5 hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <SparkIcon className="size-5" />
        {!isOpen && <span>Nala</span>}
      </button>
    </div>
  );
}
