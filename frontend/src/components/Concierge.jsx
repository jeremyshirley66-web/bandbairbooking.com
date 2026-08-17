import { useState, useRef, useEffect } from "react";
import { Sparkles, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { API } from "@/lib/api";

const sid = "concierge-" + Math.random().toString(36).slice(2);

export default function Concierge() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", text: "Hi, I'm Ava, your AI travel concierge ✦ Tell me your vibe — beach, mountains, city? I'll find your perfect stay." },
  ]);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text }, { role: "assistant", text: "" }]);
    setBusy(true);
    try {
      const res = await fetch(`${API}/ai/concierge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, session_id: sid }),
      });
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop();
        for (const p of parts) {
          const line = p.replace(/^data: /, "").trim();
          if (!line) continue;
          try {
            const j = JSON.parse(line);
            if (j.delta) {
              setMessages((m) => {
                const copy = [...m];
                copy[copy.length - 1] = { role: "assistant", text: copy[copy.length - 1].text + j.delta };
                return copy;
              });
            }
          } catch {}
        }
      }
    } catch {
      setMessages((m) => {
        const copy = [...m];
        copy[copy.length - 1] = { role: "assistant", text: "Sorry, I'm offline for a moment. Try again shortly." };
        return copy;
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          data-testid="concierge-open-button"
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-secondary text-white pl-4 pr-5 py-3.5 rounded-full shadow-2xl hover:-translate-y-1 transition-transform"
        >
          <Sparkles className="w-5 h-5" />
          <span className="font-semibold text-sm">Ask Ava</span>
        </button>
      )}
      {open && (
        <div
          data-testid="concierge-panel"
          className="fixed bottom-6 right-6 z-50 w-[min(92vw,380px)] h-[560px] max-h-[80vh] bg-[#0A0A0A] text-white rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-white/10"
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className="grid place-items-center w-8 h-8 rounded-full bg-primary"><Sparkles className="w-4 h-4" /></span>
              <div>
                <p className="font-dash font-bold leading-none">Ava</p>
                <p className="text-[11px] text-white/50 mt-0.5">AI Concierge · online</p>
              </div>
            </div>
            <button data-testid="concierge-close-button" onClick={() => setOpen(false)} className="text-white/60 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === "user" ? "bg-primary text-white rounded-br-sm" : "bg-white/10 text-white rounded-bl-sm"
                  }`}
                >
                  {m.text || <span className="opacity-50">…</span>}
                </div>
              </div>
            ))}
          </div>
          <div className="p-3 border-t border-white/10 flex items-center gap-2">
            <input
              data-testid="concierge-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Where to next?"
              className="flex-1 bg-white/10 rounded-full px-4 py-2.5 text-sm outline-none placeholder:text-white/40 focus:ring-2 focus:ring-primary"
            />
            <Button data-testid="concierge-send-button" onClick={send} disabled={busy} size="icon" className="rounded-full bg-primary hover:bg-primary/90 shrink-0">
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
