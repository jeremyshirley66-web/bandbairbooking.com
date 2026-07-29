import { useEffect, useState, useRef } from "react";
import { api, API } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sparkles, Send, User2, Bot } from "lucide-react";

export default function ConciergePage() {
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Welcome to BnB Arbooking's autopilot concierge. Tell me where you want to go — dates, vibe, budget — and I'll assemble your journey." }
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [sessionId] = useState(() => `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    if (!input.trim() || busy) return;
    const text = input.trim();
    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }, { role: "assistant", content: "" }]);
    setBusy(true);

    try {
      const res = await fetch(`${API}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, message: text }),
      });
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop();
        for (const chunk of lines) {
          if (!chunk.startsWith("data:")) continue;
          const data = chunk.slice(5).trim();
          if (data === "[DONE]") continue;
          try {
            const parsed = JSON.parse(data);
            if (parsed.delta) {
              setMessages((m) => {
                const copy = [...m];
                copy[copy.length - 1] = { role: "assistant", content: copy[copy.length - 1].content + parsed.delta };
                return copy;
              });
            } else if (parsed.error) {
              setMessages((m) => {
                const copy = [...m];
                copy[copy.length - 1] = { role: "assistant", content: `Error: ${parsed.error}` };
                return copy;
              });
            }
          } catch {}
        }
      }
    } catch (e) {
      setMessages((m) => [...m, { role: "assistant", content: "Concierge is offline. Please retry." }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 lg:px-10 py-16 min-h-[calc(100vh-5rem)]" data-testid="concierge-page">
      <div className="mb-8">
        <div className="eyebrow flex items-center gap-2"><Sparkles size={12} /> AI Autopilot Concierge</div>
        <h1 className="font-display text-4xl md:text-5xl mt-3">Plan out loud. Book on autopilot.</h1>
      </div>

      <div ref={scrollRef} className="border border-brand-charcoal/15 bg-white p-6 md:p-8 min-h-[500px] max-h-[65vh] overflow-y-auto space-y-6" data-testid="chat-scroll">
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-4 ${m.role === "user" ? "flex-row-reverse" : ""}`} data-testid={`msg-${i}`}>
            <div className={`h-9 w-9 flex-shrink-0 flex items-center justify-center border ${m.role === "user" ? "border-brand-charcoal bg-brand-charcoal text-white" : "border-brand-terracotta bg-brand-terracotta/10 text-brand-terracotta"}`}>
              {m.role === "user" ? <User2 size={16} /> : <Bot size={16} />}
            </div>
            <div className={`max-w-[80%] px-5 py-4 whitespace-pre-wrap leading-relaxed text-[15px] ${m.role === "user" ? "bg-brand-sand" : "bg-brand-bone border border-brand-charcoal/10"}`}>
              {m.content || <span className="text-brand-charcoal/40">…</span>}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 flex gap-3" data-testid="chat-composer">
        <Input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Two weeks in Japan next April, mid-luxury, ryokans and modernism…"
          className="h-14 rounded-none border-brand-charcoal/25" data-testid="chat-input" />
        <Button onClick={send} disabled={busy} className="h-14 px-6 rounded-none bg-brand-charcoal hover:bg-brand-terracotta text-white uppercase tracking-[0.18em] text-[12px] transition-colors duration-300" data-testid="chat-send-btn">
          <Send size={16} className="mr-2" /> {busy ? "Thinking…" : "Send"}
        </Button>
      </div>
      <p className="mt-4 text-xs text-brand-charcoal/60">Powered by Claude Sonnet 4.6 · Streams in real time · Not medical or financial advice.</p>
    </div>
  );
}
