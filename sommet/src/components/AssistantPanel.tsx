'use client';

import { Bot, Send, Sparkles } from 'lucide-react';
import { useState } from 'react';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  isFallback?: boolean;
}

interface AssistantPanelProps {
  contextSummary: string;
  userIdentifier: string;
  yourTurnLocked: boolean;
}

const QUICK_SUGGESTIONS = [
  "C'est quoi un coût réduit ?",
  'Pourquoi cette variable entre en base ?',
  'Pourquoi cette variable sort ?',
  'Que signifie Pᵢ ≤ 0 (non critique) ?',
];

export function AssistantPanel({
  contextSummary,
  userIdentifier,
  yourTurnLocked,
}: AssistantPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Bonjour ! Je suis l’assistant pédagogique de Sommet. Je connais votre problème et l’étape affichée. Posez-moi une question !',
    },
  ]);
  const [input, setInput] = useState('');
  const [deepMode, setDeepMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const sendQuestion = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || loading) return;

    setInput('');
    setNotice(null);
    setMessages((prev) => [...prev, { role: 'user', content: q }]);
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-sommet-user': userIdentifier,
        },
        body: JSON.stringify({
          question: q,
          deepMode,
          contextSummary,
          yourTurnLocked,
        }),
      });

      const contentType = res.headers.get('content-type') || '';

      if (contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let accumulated = '';
        setMessages((prev) => [...prev, { role: 'assistant', content: '' }]);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            if (data === '[DONE]') continue;
            try {
              const parsed = JSON.parse(data);
              if (parsed.text) {
                accumulated += parsed.text;
                setMessages((prev) => {
                  const copy = [...prev];
                  copy[copy.length - 1] = { role: 'assistant', content: accumulated };
                  return copy;
                });
              } else if (parsed.error) {
                setNotice(parsed.error);
              }
            } catch {
              // Ignorer ligne partielle
            }
          }
        }
      } else {
        const data = await res.json();
        if (data.fallback && data.answer) {
          if (data.reason) setNotice(data.reason);
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', content: data.answer, isFallback: true },
          ]);
        } else {
          setNotice(data.error || 'Réponse indisponible.');
        }
      }
    } catch {
      setNotice('Impossible de joindre le serveur de chat.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[520px] rounded-2xl border border-[#E2E6F3] dark:border-[#232D48] bg-white dark:bg-[#13192B] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#E2E6F3] dark:border-[#232D48] flex items-center justify-between gap-2 bg-[#151A2D] text-white">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-[#60A5FA]" />
          <span className="font-display font-bold text-sm">Assistant Sommet</span>
        </div>
        <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
          <input
            type="checkbox"
            checked={deepMode}
            onChange={(e) => setDeepMode(e.target.checked)}
            className="accent-[#2F4BE0]"
          />
          <Sparkles className="w-3 h-3 text-amber-400" />
          <span>Réponse approfondie</span>
        </label>
      </div>

      {notice && (
        <div className="px-3 py-2 bg-amber-50 dark:bg-amber-900/30 border-b border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200">
          {notice}
        </div>
      )}

      <div className="flex-1 p-4 space-y-3 overflow-y-auto text-xs bg-[#F7F8FC]/60 dark:bg-[#0B0F1A]/60">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`px-3.5 py-2.5 rounded-2xl max-w-[88%] leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-[#2F4BE0] text-white rounded-tr-sm'
                  : 'bg-white dark:bg-[#13192B] border border-[#E2E6F3] dark:border-[#232D48] rounded-tl-sm'
              }`}
            >
              {m.content || (loading && i === messages.length - 1 ? '...' : '')}
            </div>
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-[#E2E6F3] dark:border-[#232D48] space-y-2 bg-white dark:bg-[#13192B]">
        <div className="flex flex-wrap gap-1.5">
          {QUICK_SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => sendQuestion(s)}
              disabled={loading}
              className="px-2.5 py-1 rounded-full bg-[#F7F8FC] dark:bg-[#151A2D] border border-[#E2E6F3] dark:border-[#232D48] text-[11px] hover:border-[#2F4BE0] transition"
            >
              {s}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={600}
            placeholder="Posez une question sur cette étape..."
            className="flex-1 px-3 py-2 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] text-xs focus:outline-none focus:border-[#2F4BE0]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-3.5 py-2 rounded-xl bg-[#2F4BE0] text-white text-xs font-semibold disabled:opacity-40 flex items-center gap-1"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
