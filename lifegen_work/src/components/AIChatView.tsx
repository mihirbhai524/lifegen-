import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, KeyboardEvent } from 'react';
import { ArrowUp, Bot, Check, Copy, FileText, Globe2, Loader2, Paperclip, Sparkles, Trash2, X, Zap } from 'lucide-react';
import type { ChatLanguage, ChatMessage, ModelId } from '../types/lifegen';
import { AI_MODELS } from '../data/lifegenData';
import { extractTextFromFile, formatBytes } from '../services/documentService';
import { copyText } from '../utils/storage';
import { Badge, Button, Markdown, Select } from './Primitives';

export function AIChatView({
  messages,
  activeModel,
  chatLanguage,
  liveSearchEnabled,
  aiConnected,
  isOwner,
  isGenerating,
  onSelectModel,
  onChangeLanguage,
  onToggleLiveSearch,
  onSendMessage,
  onClearChat,
  onOpenApiModal,
}: {
  messages: ChatMessage[];
  activeModel: ModelId;
  chatLanguage: ChatLanguage;
  liveSearchEnabled: boolean;
  aiConnected: boolean;
  isOwner: boolean;
  isGenerating: boolean;
  onSelectModel: (model: ModelId) => void;
  onChangeLanguage: (language: ChatLanguage) => void;
  onToggleLiveSearch: () => void;
  onSendMessage: (content: string, attachmentName?: string, attachmentText?: string) => Promise<void>;
  onClearChat: () => void;
  onOpenApiModal: () => void;
}) {
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; text: string; size: number } | null>(null);
  const [readingFile, setReadingFile] = useState(false);
  const [fileError, setFileError] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isGenerating]);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    const content = input.trim();
    if ((!content && !attachment) || isGenerating) return;
    const question = content || `Please analyze the attached file "${attachment?.name}" and summarize its key points.`;
    setInput('');
    const currentAttachment = attachment;
    setAttachment(null);
    await onSendMessage(question, currentAttachment?.name, currentAttachment?.text);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submit();
    }
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setReadingFile(true);
    setFileError('');
    try {
      const text = await extractTextFromFile(file);
      if (!text.trim()) throw new Error('No readable text was found in this file.');
      setAttachment({ name: file.name, text, size: file.size });
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Could not read this file.');
    } finally {
      setReadingFile(false);
      event.target.value = '';
    }
  };

  const selectedModel = AI_MODELS.find((model) => model.id === activeModel);
  return (
    <div className="flex h-[calc(100vh-104px)] min-h-[560px] flex-col">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><div className="flex items-center gap-2"><h1 className="text-xl font-semibold text-white">AI Chat</h1><Badge tone={aiConnected ? 'green' : 'cyan'}>{aiConnected ? 'AI connected' : 'Free AI ready'}</Badge></div><p className="mt-1 text-xs text-slate-500">Ask, learn, plan and create with {selectedModel?.name}.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={activeModel} onChange={(event) => onSelectModel(event.target.value as ModelId)} className="h-9 w-auto min-w-40 text-xs" aria-label="AI model">{AI_MODELS.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}</Select>
          <Select value={chatLanguage} onChange={(event) => onChangeLanguage(event.target.value as ChatLanguage)} className="h-9 w-auto text-xs" aria-label="Response language"><option value="auto">Auto language</option><option value="en">English</option><option value="hi">हिन्दी</option><option value="hinglish">Hinglish</option></Select>
          {messages.length > 0 && <Button variant="ghost" size="icon" onClick={onClearChat} title="Clear chat"><Trash2 className="h-4 w-4" /></Button>}
        </div>
      </div>

      <div className="relative flex-1 overflow-y-auto rounded-2xl border border-white/[0.07] bg-slate-950/25">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-5 py-12 text-center">
            <div className="relative"><div className="absolute inset-0 rounded-full bg-violet-500/30 blur-2xl" /><div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-cyan-400 shadow-xl"><Sparkles className="h-7 w-7 text-white" /></div></div>
            <h2 className="mt-6 text-xl font-semibold text-white">What will we figure out today?</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Ask a question, attach a document, or choose a starting point. Your conversation is saved on this device.</p>
            <div className="mt-7 grid w-full max-w-2xl gap-2 sm:grid-cols-2">
              {['Explain a complex topic simply', 'Plan my most productive day', 'Write and debug code with me', 'Create a business growth strategy'].map((prompt) => <button key={prompt} onClick={() => setInput(prompt)} className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 text-left text-xs text-slate-400 transition hover:border-violet-400/25 hover:bg-violet-500/[0.06] hover:text-slate-200">{prompt}</button>)}
            </div>
            {!aiConnected && <button onClick={onOpenApiModal} className="mt-6 flex items-center gap-2 text-xs text-violet-300 hover:text-violet-200"><Zap className="h-3.5 w-3.5" />{isOwner ? 'Open Admin Dashboard to configure providers' : 'View AI connection status'}</button>}
          </div>
        ) : (
          <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
            {messages.map((message) => (
              <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {message.role === 'assistant' && <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-400"><Bot className="h-4 w-4 text-white" /></div>}
                <div className={`group min-w-0 max-w-[88%] ${message.role === 'user' ? 'order-first' : ''}`}>
                  {message.role === 'assistant' && <div className="mb-1.5 flex flex-wrap items-center gap-2"><span className="text-xs font-medium text-slate-300">LIFEGEN AI</span>{message.sourceBadge && <Badge tone="violet">{message.sourceBadge}</Badge>}<span className="text-[10px] text-slate-600">{message.timestamp}</span></div>}
                  <div className={`rounded-2xl px-4 py-3 ${message.role === 'user' ? 'rounded-br-md bg-violet-600/80 text-white' : 'rounded-tl-md border border-white/[0.07] bg-white/[0.04]'}`}>
                    {message.attachmentName && <div className="mb-2 flex items-center gap-2 rounded-lg bg-black/15 px-3 py-2 text-xs"><FileText className="h-3.5 w-3.5" />{message.attachmentName}</div>}
                    {message.role === 'assistant' ? <Markdown content={message.content} /> : <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>}
                    {message.citations && message.citations.length > 0 && <div className="mt-3 border-t border-white/[0.07] pt-3"><p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-slate-500">Live references</p><div className="flex flex-wrap gap-2">{message.citations.map((citation, index) => <a key={`${citation.title}-${index}`} href={citation.url} target="_blank" rel="noreferrer" className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-[10px] text-cyan-300 hover:bg-white/[0.07]">{index + 1}. {citation.title}</a>)}</div></div>}
                  </div>
                  {message.role === 'assistant' && <button onClick={() => void copyText(message.content).then(() => { setCopiedId(message.id); window.setTimeout(() => setCopiedId(''), 1500); })} className="mt-1.5 flex items-center gap-1 px-1 text-[10px] text-slate-600 opacity-0 transition hover:text-slate-300 group-hover:opacity-100">{copiedId === message.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}{copiedId === message.id ? 'Copied' : 'Copy response'}</button>}
                  {message.role === 'user' && <p className="mt-1 text-right text-[10px] text-slate-600">{message.timestamp}</p>}
                </div>
              </div>
            ))}
            {isGenerating && <div className="flex gap-3"><div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-400"><Bot className="h-4 w-4 text-white" /></div><div className="flex items-center gap-2 rounded-2xl rounded-tl-md border border-white/[0.07] bg-white/[0.04] px-4 py-3 text-xs text-slate-400"><Loader2 className="h-3.5 w-3.5 animate-spin text-violet-400" />Thinking with {selectedModel?.name}…</div></div>}
            <div ref={endRef} />
          </div>
        )}
      </div>

      <form onSubmit={(event) => void submit(event)} className="mt-3">
        {(attachment || fileError || readingFile) && <div className="mb-2 flex items-center gap-2">{readingFile && <span className="flex items-center gap-2 text-xs text-slate-400"><Loader2 className="h-3.5 w-3.5 animate-spin" />Reading document…</span>}{attachment && <Badge tone="cyan"><FileText className="h-3 w-3" />{attachment.name} · {formatBytes(attachment.size)}<button type="button" onClick={() => setAttachment(null)}><X className="h-3 w-3" /></button></Badge>}{fileError && <span className="text-xs text-rose-300">{fileError}</span>}</div>}
        <div className="rounded-2xl border border-white/10 bg-[#101326] p-2 shadow-xl shadow-black/20 focus-within:border-violet-400/40">
          <textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={onKeyDown} rows={2} placeholder="Message LIFEGEN AI… (Shift + Enter for a new line)" className="max-h-40 min-h-[52px] w-full resize-none bg-transparent px-3 py-2 text-sm leading-6 text-slate-100 outline-none placeholder:text-slate-600" />
          <div className="flex items-center gap-1.5 border-t border-white/[0.06] px-1 pt-2">
            <input ref={fileRef} type="file" className="hidden" onChange={(event) => void onFile(event)} accept=".pdf,.txt,.md,.markdown,.csv,.json,.html,.xml,.js,.ts,.tsx,.jsx,.css,.py,.java" />
            <Button type="button" variant="ghost" size="icon" onClick={() => fileRef.current?.click()} title="Attach a document"><Paperclip className="h-4 w-4" /></Button>
            <button type="button" onClick={onToggleLiveSearch} className={`flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-[11px] transition ${liveSearchEnabled ? 'bg-cyan-400/10 text-cyan-300' : 'text-slate-500 hover:bg-white/5'}`} title="Toggle live reference search"><Globe2 className="h-3.5 w-3.5" />Live context</button>
            <span className="hidden flex-1 text-center text-[10px] text-slate-600 sm:block">AI can make mistakes. Verify important information.</span>
            <Button type="submit" size="icon" className="ml-auto rounded-xl" disabled={isGenerating || (!input.trim() && !attachment)} aria-label="Send message">{isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}</Button>
          </div>
        </div>
      </form>
    </div>
  );
}
