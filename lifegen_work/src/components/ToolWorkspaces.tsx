import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  BrainCircuit,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileSearch,
  FileText,
  Filter,
  Globe2,
  GraduationCap,
  History,
  Lightbulb,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Sparkles,
  Timer,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import type { AIStatus, ApiSettings, DailyTask, HistoryEntry, ModelId, NavView } from '../types/lifegen';
import { AI_MODELS } from '../data/lifegenData';
import { askAI } from '../services/aiService';
import { extractTextFromFile, formatBytes } from '../services/documentService';
import { copyText, downloadText, extractJson, uid } from '../utils/storage';
import { Badge, Button, Card, EmptyState, Field, Input, Markdown, PageHeader, ProgressBar, Select, StatCard, Textarea } from './Primitives';

function ErrorBox({ message }: { message: string }) {
  return message ? <div className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] p-4 text-sm leading-6 text-rose-200">{message}</div> : null;
}

function useCopy() {
  const [copied, setCopied] = useState(false);
  const copy = async (text: string) => {
    if (await copyText(text)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };
  return { copied, copy };
}

export function AllModelsView({ activeModel, onSelectAndChat }: { activeModel: ModelId; onSelectAndChat: (id: ModelId) => void }) {
  return (
    <div>
      <PageHeader eyebrow="Model library" title="Choose your intelligence" description="Select a model route for chat and tools. Provider availability depends on your API Manager settings." />
      <div className="grid gap-5 md:grid-cols-2">{AI_MODELS.map((model) => <Card key={model.id} className={`relative overflow-hidden p-6 transition ${activeModel === model.id ? 'border-violet-400/40 ring-1 ring-violet-400/10' : 'hover:border-white/15'}`}><div className={`absolute right-[-3rem] top-[-3rem] h-32 w-32 rounded-full bg-gradient-to-br ${model.gradient} opacity-10 blur-2xl`} /><div className="relative"><div className="flex items-start justify-between"><div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${model.gradient} shadow-lg`}><BrainCircuit className="h-6 w-6 text-white" /></div><Badge tone={activeModel === model.id ? 'green' : 'slate'}>{activeModel === model.id ? 'Active' : model.badge}</Badge></div><h2 className="mt-5 text-xl font-semibold text-white">{model.name}</h2><p className="mt-1 text-xs text-slate-500">{model.provider}</p><p className="mt-4 text-sm leading-6 text-slate-400">{model.description}</p><div className="mt-5 flex flex-wrap gap-2">{model.capabilities.map((capability) => <Badge key={capability} tone="slate">{capability}</Badge>)}</div><div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/[0.07] pt-4"><div><p className="text-[10px] text-slate-600">Speed</p><p className="mt-1 text-xs text-slate-300">{model.speed}</p></div><div><p className="text-[10px] text-slate-600">Context</p><p className="mt-1 text-xs text-slate-300">{model.context}</p></div></div><Button className="mt-5 w-full" variant={activeModel === model.id ? 'secondary' : 'primary'} onClick={() => onSelectAndChat(model.id)}>{activeModel === model.id ? 'Chat with active model' : 'Select & start chat'}<ArrowRight className="h-4 w-4" /></Button></div></Card>)}</div>
      <Card className="mt-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-center"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-300"><Zap className="h-5 w-5" /></div><div className="flex-1"><h3 className="text-sm font-medium text-white">Need a specific provider?</h3><p className="mt-1 text-xs leading-5 text-slate-500">LIFEGEN Core automatically routes to your configured provider. Explicit Gemini selections require a Gemini key, and OpenRouter Auto requires an OpenRouter key.</p></div></Card>
    </div>
  );
}

const languageExtensions: Record<string, string> = { html: 'html', css: 'css', javascript: 'js', typescript: 'ts', python: 'py', java: 'java', json: 'json', sql: 'sql' };

export function AICodingView({ apiSettings, onAwardXp }: { apiSettings: ApiSettings; onAwardXp: () => void }) {
  const [prompt, setPrompt] = useState('');
  const [language, setLanguage] = useState('html');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { copied, copy } = useCopy();
  const generate = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    setError('');
    try {
      const result = await askAI({
        messages: [{ role: 'user', content: `Create ${language} code for this request:\n${prompt}\n\nReturn only the complete code, without Markdown fences or explanation. Make it functional, clean and production-minded.` }],
        modelId: 'gemini-pro',
        language: 'en',
        memory: apiSettings.customMemory, temperature: apiSettings.temperature,
        systemPrompt: 'You are an expert software engineer. Output only valid code. For HTML include complete self-contained HTML with CSS and JavaScript. Avoid placeholders and fake functionality.',
        liveSearchEnabled: false,
      });
      const cleaned = result.text.trim().replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/, '');
      setCode(cleaned);
      onAwardXp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Code generation failed.');
    } finally {
      setLoading(false);
    }
  };
  return (
    <div>
      <PageHeader eyebrow="Build with intelligence" title="AI Coding" description="Describe what you want, generate real code, edit it, preview HTML and download the result." actions={code && <><Button variant="secondary" onClick={() => void copy(code)}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Copied' : 'Copy'}</Button><Button variant="secondary" onClick={() => downloadText(`lifegen-code.${languageExtensions[language] || 'txt'}`, code)}><Download className="h-4 w-4" />Download</Button></>} />
      <Card className="p-5"><div className="grid gap-4 md:grid-cols-[1fr_180px_auto] md:items-end"><Field label="What should we build?"><Input value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="e.g. A responsive expense tracker with localStorage" /></Field><Field label="Language"><Select value={language} onChange={(event) => setLanguage(event.target.value)}>{Object.keys(languageExtensions).map((item) => <option key={item} value={item}>{item.toUpperCase()}</option>)}</Select></Field><Button onClick={() => void generate()} loading={loading} disabled={!prompt.trim()}><Code2 className="h-4 w-4" />Generate</Button></div></Card>
      <ErrorBox message={error} />
      {code ? <div className="mt-5 grid gap-5 xl:grid-cols-2"><Card className="overflow-hidden"><div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3"><div className="flex items-center gap-2"><Code2 className="h-4 w-4 text-violet-300" /><span className="text-xs font-medium text-slate-300">Editable code</span></div><Badge tone="slate">{code.split('\n').length} lines</Badge></div><textarea value={code} onChange={(event) => setCode(event.target.value)} spellCheck={false} className="h-[540px] w-full resize-none bg-slate-950/60 p-4 font-mono text-xs leading-6 text-slate-300 outline-none" /></Card><Card className="overflow-hidden"><div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3"><span className="text-xs font-medium text-slate-300">Live preview</span><Badge tone={language === 'html' ? 'green' : 'slate'}>{language === 'html' ? 'Running' : 'HTML preview only'}</Badge></div>{language === 'html' ? <iframe title="Generated code preview" srcDoc={code} sandbox="allow-scripts allow-forms allow-modals" className="h-[540px] w-full bg-white" /> : <div className="flex h-[540px] items-center justify-center p-8 text-center"><div><FileSearch className="mx-auto h-8 w-8 text-slate-700" /><p className="mt-4 text-sm text-slate-400">This language cannot run in the browser preview.</p><p className="mt-2 text-xs leading-5 text-slate-600">Edit or download the generated code and run it in your preferred {language} environment.</p></div></div>}</Card></div> : <div className="mt-5"><EmptyState icon={Code2} title="Your generated project will appear here" description="Try asking for a complete HTML tool, a Python script, an API function or any other working code." /></div>}
    </div>
  );
}

interface Flashcard { front: string; back: string }
interface StudyQuiz { question: string; options: string[]; answer: number; explanation?: string }

export function StudyAssistantView({ apiSettings, onAwardXp }: { apiSettings: ApiSettings; onAwardXp: () => void }) {
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [mode, setMode] = useState<'summary' | 'flashcards' | 'quiz'>('summary');
  const [summary, setSummary] = useState('');
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [quiz, setQuiz] = useState<StudyQuiz[]>([]);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const generate = async () => {
    if (!topic.trim() && !notes.trim()) return;
    setLoading(true);
    setError('');
    setSummary('');
    setCards([]);
    setQuiz([]);
    setAnswers({});
    setSubmitted(false);
    const source = `Topic: ${topic || 'Infer from notes'}\n\nNotes/source material:\n${notes || 'No notes supplied. Use accurate general knowledge and state important uncertainty.'}`;
    try {
      if (mode === 'summary') {
        const result = await askAI({ messages: [{ role: 'user', content: `${source}\n\nCreate structured study notes with: key concepts, simple explanations, important details, one worked example, common mistakes and a short revision checklist.` }], modelId: 'lifegen-core', language: 'auto', memory: apiSettings.customMemory, temperature: apiSettings.temperature, systemPrompt: 'You are an excellent tutor. Be clear, accurate and useful. Use Markdown.', liveSearchEnabled: true });
        setSummary(result.text);
      } else if (mode === 'flashcards') {
        const result = await askAI({ messages: [{ role: 'user', content: `${source}\n\nCreate 8 active-recall flashcards. Return ONLY a JSON array of objects with front and back strings.` }], modelId: 'lifegen-core', language: 'auto', memory: apiSettings.customMemory, temperature: apiSettings.temperature, systemPrompt: 'You are a learning scientist. Return only parseable JSON.', liveSearchEnabled: true });
        const parsed = extractJson<Flashcard[]>(result.text);
        if (!Array.isArray(parsed) || !parsed.length) throw new Error('Could not parse flashcards. Please try again.');
        setCards(parsed.filter((card) => card.front && card.back).slice(0, 12));
      } else {
        const result = await askAI({ messages: [{ role: 'user', content: `${source}\n\nCreate a 5-question multiple-choice quiz. Return ONLY a JSON array with question, options (4 strings), answer (zero-based index), explanation.` }], modelId: 'lifegen-core', language: 'auto', memory: apiSettings.customMemory, temperature: apiSettings.temperature, systemPrompt: 'You are an assessment expert. Return only parseable JSON with unambiguous answers.', liveSearchEnabled: true });
        const parsed = extractJson<StudyQuiz[]>(result.text);
        if (!Array.isArray(parsed) || !parsed.length) throw new Error('Could not parse the quiz. Please try again.');
        setQuiz(parsed.filter((question) => question.question && question.options?.length === 4).slice(0, 8));
      }
      onAwardXp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate study material.');
    } finally {
      setLoading(false);
    }
  };
  const score = quiz.reduce((sum, question, index) => sum + (answers[index] === question.answer ? 1 : 0), 0);
  return (
    <div>
      <PageHeader eyebrow="Learn actively" title="Study Assistant" description="Turn a topic or your own notes into structured summaries, flashcards and scored quizzes." />
      <Card className="p-5"><div className="grid gap-4 lg:grid-cols-[1fr_180px]"><Field label="Topic"><Input value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="e.g. Human nervous system" /></Field><Field label="Study format"><Select value={mode} onChange={(event) => setMode(event.target.value as typeof mode)}><option value="summary">Smart notes</option><option value="flashcards">Flashcards</option><option value="quiz">Practice quiz</option></Select></Field><Field label="Your notes (optional)" className="lg:col-span-2"><Textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={5} placeholder="Paste class notes, textbook excerpts or points you want to revise…" /></Field></div><div className="mt-4 flex justify-end"><Button onClick={() => void generate()} loading={loading} disabled={!topic.trim() && !notes.trim()}><GraduationCap className="h-4 w-4" />Generate {mode}</Button></div></Card>
      <ErrorBox message={error} />
      {summary && <Card className="mt-5 p-5 sm:p-7"><div className="mb-4 flex items-center justify-between border-b border-white/[0.07] pb-4"><h2 className="text-base font-semibold text-white">Your study notes</h2><Button size="sm" variant="secondary" onClick={() => downloadText(`${topic || 'study-notes'}.md`, summary, 'text/markdown')}><Download className="h-3.5 w-3.5" />Export</Button></div><Markdown content={summary} /></Card>}
      {cards.length > 0 && <div className="mt-5"><div className="mb-4 flex items-center justify-between"><h2 className="text-base font-semibold text-white">Flashcards</h2><Badge tone="violet">Click a card to flip</Badge></div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map((card, index) => <button key={index} onClick={() => setFlipped((previous) => ({ ...previous, [index]: !previous[index] }))} className="min-h-52 rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.055] to-violet-500/[0.04] p-5 text-left transition hover:border-violet-400/30"><div className="flex items-center justify-between"><Badge tone={flipped[index] ? 'green' : 'violet'}>{flipped[index] ? 'Answer' : `Card ${index + 1}`}</Badge><RefreshCw className="h-3.5 w-3.5 text-slate-600" /></div><p className="mt-6 text-sm leading-7 text-slate-200">{flipped[index] ? card.back : card.front}</p></button>)}</div></div>}
      {quiz.length > 0 && <div className="mt-5 space-y-4"><div className="flex items-center justify-between"><h2 className="text-base font-semibold text-white">Practice quiz</h2>{submitted && <Badge tone={score >= 4 ? 'green' : 'amber'}>Score {score}/{quiz.length}</Badge>}</div>{quiz.map((question, questionIndex) => <Card key={questionIndex} className="p-5"><p className="text-sm font-medium text-slate-100">{questionIndex + 1}. {question.question}</p><div className="mt-4 grid gap-2 sm:grid-cols-2">{question.options.map((option, optionIndex) => { const selected = answers[questionIndex] === optionIndex; const correct = submitted && optionIndex === question.answer; const wrong = submitted && selected && !correct; return <button key={optionIndex} disabled={submitted} onClick={() => setAnswers((previous) => ({ ...previous, [questionIndex]: optionIndex }))} className={`rounded-xl border p-3 text-left text-xs leading-5 ${correct ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-100' : wrong ? 'border-rose-400/40 bg-rose-400/10 text-rose-100' : selected ? 'border-violet-400/40 bg-violet-500/15 text-violet-100' : 'border-white/[0.07] text-slate-400 hover:bg-white/[0.04]'}`}>{String.fromCharCode(65 + optionIndex)}. {option}</button>; })}</div>{submitted && question.explanation && <p className="mt-3 text-xs leading-6 text-slate-500">{question.explanation}</p>}</Card>)}{!submitted && <Button disabled={Object.keys(answers).length < quiz.length} onClick={() => setSubmitted(true)}><CheckCircle2 className="h-4 w-4" />Check answers</Button>}</div>}
      {!summary && !cards.length && !quiz.length && !loading && <div className="mt-5"><EmptyState icon={BookOpen} title="Build your personal study session" description="Add a topic or paste notes, then choose smart notes, flashcards or a practice quiz." /></div>}
    </div>
  );
}

export function BusinessAdvisorView({ apiSettings, onAwardXp }: { apiSettings: ApiSettings; onAwardXp: () => void }) {
  const [form, setForm] = useState({ business: '', revenue: '', expenses: '', customers: '', challenge: '' });
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { copied, copy } = useCopy();
  const analyze = async () => {
    if (!form.business.trim() || !form.challenge.trim()) return;
    setLoading(true);
    setError('');
    try {
      const result = await askAI({ messages: [{ role: 'user', content: `Business: ${form.business}\nMonthly revenue: ${form.revenue || 'Not provided'}\nMonthly expenses: ${form.expenses || 'Not provided'}\nActive customers: ${form.customers || 'Not provided'}\nMain challenge: ${form.challenge}\n\nProvide a practical diagnosis, 5 prioritized actions, simple unit-economics observations based only on supplied data, a 30-day plan, and metrics to track. Clearly mark assumptions.` }], modelId: 'gemini-pro', language: 'auto', memory: apiSettings.customMemory, temperature: apiSettings.temperature, systemPrompt: 'You are a pragmatic small-business advisor. Never invent financial figures. Separate facts from assumptions and avoid guaranteed outcomes.', liveSearchEnabled: true });
      setAnswer(result.text);
      onAwardXp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Business analysis failed.');
    } finally {
      setLoading(false);
    }
  };
  return (
    <div>
      <PageHeader eyebrow="Practical strategy" title="Business Advisor" description="Turn your real numbers and biggest challenge into a focused, assumption-aware action plan." actions={answer && <><Button variant="secondary" onClick={() => void copy(answer)}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Copied' : 'Copy'}</Button><Button variant="secondary" onClick={() => downloadText('business-advice.md', answer, 'text/markdown')}><Download className="h-4 w-4" />Export</Button></>} />
      <Card className="p-5"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Field label="Business / industry" className="xl:col-span-2"><Input value={form.business} onChange={(event) => setForm({ ...form, business: event.target.value })} placeholder="e.g. Organic grocery store in Indore" /></Field><Field label="Monthly revenue (optional)"><Input value={form.revenue} onChange={(event) => setForm({ ...form, revenue: event.target.value })} placeholder="₹ amount" /></Field><Field label="Monthly expenses (optional)"><Input value={form.expenses} onChange={(event) => setForm({ ...form, expenses: event.target.value })} placeholder="₹ amount" /></Field><Field label="Active customers (optional)"><Input value={form.customers} onChange={(event) => setForm({ ...form, customers: event.target.value })} placeholder="Approximate count" /></Field><Field label="Main challenge" className="sm:col-span-2 xl:col-span-3"><Textarea rows={3} value={form.challenge} onChange={(event) => setForm({ ...form, challenge: event.target.value })} placeholder="What is stopping growth right now?" /></Field></div><div className="mt-4 flex justify-end"><Button onClick={() => void analyze()} loading={loading} disabled={!form.business.trim() || !form.challenge.trim()}><BriefcaseBusiness className="h-4 w-4" />Analyze business</Button></div></Card>
      <ErrorBox message={error} />
      {answer ? <Card className="mt-5 p-5 sm:p-7"><div className="mb-4 flex items-center gap-2 border-b border-white/[0.07] pb-4"><Lightbulb className="h-4 w-4 text-amber-300" /><h2 className="text-base font-semibold text-white">Your advisory report</h2><Badge tone="violet">AI generated</Badge></div><Markdown content={answer} /></Card> : <div className="mt-5"><EmptyState icon={BriefcaseBusiness} title="Get advice grounded in your situation" description="Enter your business and challenge. Financial fields are optional—the advisor will not invent figures you leave blank." /></div>}
    </div>
  );
}

interface DocMessage { id: string; role: 'user' | 'assistant'; content: string }

export function DocumentReaderView({ apiSettings, onAwardXp }: { apiSettings: ApiSettings; onAwardXp: () => void }) {
  const [document, setDocument] = useState<{ name: string; size: number; text: string } | null>(null);
  const [messages, setMessages] = useState<DocMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [reading, setReading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setReading(true);
    setError('');
    try {
      const text = await extractTextFromFile(file);
      if (!text.trim()) throw new Error('No readable text was found in this document.');
      setDocument({ name: file.name, size: file.size, text });
      setMessages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read this file.');
    } finally {
      setReading(false);
      event.target.value = '';
    }
  };
  const askDocument = async (prompt?: string) => {
    const query = prompt || question.trim();
    if (!document || !query) return;
    setLoading(true);
    setError('');
    if (!prompt) setMessages((previous) => [...previous, { id: uid('doc-q'), role: 'user', content: query }]);
    setQuestion('');
    try {
      const result = await askAI({ messages: [{ role: 'user', content: `Document: ${document.name}\n\nDocument content (may be truncated):\n${document.text.slice(0, 45000)}\n\nUser request: ${query}\n\nAnswer using the document. If the answer is not present, clearly say so. Reference page markers when available.` }], modelId: 'gemini-pro', language: 'auto', memory: apiSettings.customMemory, temperature: apiSettings.temperature, systemPrompt: 'You are a precise document analyst. Ground answers in the provided text and do not invent missing content.', liveSearchEnabled: false });
      setMessages((previous) => [...previous, { id: uid('doc-a'), role: 'assistant', content: result.text }]);
      onAwardXp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document analysis failed.');
    } finally {
      setLoading(false);
    }
  };
  return (
    <div>
      <PageHeader eyebrow="Document intelligence" title="Document Reader" description="Upload PDF or text-based files, extract real content, summarize it and ask grounded questions." actions={document && <Button variant="secondary" onClick={() => downloadText(`${document.name}.txt`, document.text)}><Download className="h-4 w-4" />Extracted text</Button>} />
      <input ref={fileRef} type="file" className="hidden" onChange={(event) => void onFile(event)} accept=".pdf,.txt,.md,.markdown,.csv,.json,.html,.xml,.js,.ts,.tsx,.jsx,.css,.py,.java" />
      {!document ? <Card className="p-6"><button onClick={() => fileRef.current?.click()} className="flex w-full flex-col items-center rounded-2xl border border-dashed border-white/15 bg-slate-950/20 px-6 py-16 text-center transition hover:border-violet-400/40 hover:bg-violet-500/[0.03]">{reading ? <Loader2 className="h-9 w-9 animate-spin text-violet-300" /> : <Upload className="h-9 w-9 text-violet-300" />}<span className="mt-5 text-base font-medium text-white">{reading ? 'Extracting document…' : 'Choose a document'}</span><span className="mt-2 max-w-md text-xs leading-6 text-slate-500">PDF, TXT, Markdown, CSV, JSON, HTML and common code files up to 15 MB. Files are parsed on your device.</span></button></Card> : <><div className="grid gap-3 sm:grid-cols-3"><StatCard label="Document" value={document.name.length > 18 ? `${document.name.slice(0, 18)}…` : document.name} detail={formatBytes(document.size)} icon={FileText} tone="violet" /><StatCard label="Words" value={document.text.split(/\s+/).filter(Boolean).length.toLocaleString()} detail="Extracted text" icon={BookOpen} tone="cyan" /><Card className="flex items-center justify-between p-4"><div><p className="text-xs text-slate-500">Document actions</p><p className="mt-2 text-sm text-slate-300">Ready for questions</p></div><Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>Replace</Button></Card></div>
        <div className="mt-5 flex flex-wrap gap-2"><Button variant="secondary" onClick={() => void askDocument('Summarize this document with key points, important facts, action items and any uncertainties.')} disabled={loading}><Sparkles className="h-4 w-4" />Summarize document</Button><Button variant="ghost" onClick={() => { setDocument(null); setMessages([]); }}>Clear document</Button></div>
        <Card className="mt-4 p-5"><div className="max-h-[480px] space-y-4 overflow-y-auto">{!messages.length ? <div className="py-10 text-center"><FileSearch className="mx-auto h-7 w-7 text-slate-700" /><p className="mt-3 text-sm text-slate-400">Ask anything about {document.name}</p><p className="mt-1 text-xs text-slate-600">Answers are grounded in the extracted document content.</p></div> : messages.map((message) => <div key={message.id} className={message.role === 'user' ? 'flex justify-end' : ''}><div className={message.role === 'user' ? 'max-w-[85%] rounded-2xl rounded-br-md bg-violet-600/70 px-4 py-3 text-sm text-white' : 'rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4'}>{message.role === 'assistant' ? <Markdown content={message.content} /> : message.content}</div></div>)}{loading && <div className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-violet-400" />Reading and reasoning…</div>}</div><div className="mt-4 flex gap-2 border-t border-white/[0.07] pt-4"><Input value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && void askDocument()} placeholder="Ask about a clause, number, concept or section…" /><Button onClick={() => void askDocument()} disabled={!question.trim() || loading}><Send className="h-4 w-4" />Ask</Button></div></Card></>}
      <ErrorBox message={error} />
    </div>
  );
}

interface ResearchSource { title: string; url: string; extract: string }

export function ResearchAssistantView({ apiSettings, onAwardXp }: { apiSettings: ApiSettings; onAwardXp: () => void }) {
  const [query, setQuery] = useState('');
  const [sources, setSources] = useState<ResearchSource[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [answer, setAnswer] = useState('');
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const search = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError('');
    setSources([]);
    setAnswer('');
    try {
      const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=6&prop=extracts|info&exintro=1&explaintext=1&inprop=url&format=json&origin=*`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('Wikipedia search is unavailable right now.');
      const data = await response.json();
      const pages = Object.values(data?.query?.pages || {}) as Array<{ title: string; fullurl: string; extract?: string }>;
      const results = pages.map((page) => ({ title: page.title, url: page.fullurl, extract: page.extract || 'No summary available.' }));
      if (!results.length) throw new Error('No sources found. Try a broader or different search.');
      setSources(results);
      setSelected(Object.fromEntries(results.slice(0, 3).map((source) => [source.url, true])));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Research search failed.');
    } finally {
      setSearching(false);
    }
  };
  const synthesize = async () => {
    const chosen = sources.filter((source) => selected[source.url]);
    if (!chosen.length) return;
    setLoading(true);
    setError('');
    try {
      const sourceText = chosen.map((source, index) => `[${index + 1}] ${source.title}\nURL: ${source.url}\n${source.extract}`).join('\n\n');
      const result = await askAI({ messages: [{ role: 'user', content: `Research question: ${query}\n\nSources:\n${sourceText}\n\nWrite a clear research brief with key findings, areas of uncertainty, and a conclusion. Cite sources inline as [1], [2], etc. Do not add facts that are not supported by these sources.` }], modelId: 'gemini-pro', language: 'auto', memory: apiSettings.customMemory, temperature: apiSettings.temperature, systemPrompt: 'You are a careful research assistant. Synthesize the supplied sources, cite claims and distinguish source limitations.', liveSearchEnabled: false });
      setAnswer(result.text);
      onAwardXp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Research synthesis failed.');
    } finally {
      setLoading(false);
    }
  };
  return (
    <div>
      <PageHeader eyebrow="Source-backed exploration" title="Research Assistant" description="Search real Wikipedia sources, select the relevant pages and synthesize a cited research brief." />
      <Card className="p-5"><form onSubmit={(event) => void search(event)} className="flex flex-col gap-2 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-600" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Research a person, place, concept, technology or event…" className="pl-10" /></div><Button type="submit" loading={searching} disabled={!query.trim()}><Globe2 className="h-4 w-4" />Find sources</Button></form></Card>
      <ErrorBox message={error} />
      {sources.length > 0 && <div className="mt-5 grid gap-5 xl:grid-cols-[.85fr_1.15fr]"><div><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Sources found</h2><Badge tone="slate">{sources.length} results</Badge></div><div className="space-y-3">{sources.map((source) => <Card key={source.url} className={`p-4 ${selected[source.url] ? 'border-violet-400/30 bg-violet-500/[0.055]' : ''}`}><label className="flex cursor-pointer items-start gap-3"><input type="checkbox" checked={Boolean(selected[source.url])} onChange={(event) => setSelected((previous) => ({ ...previous, [source.url]: event.target.checked }))} className="mt-1 accent-violet-500" /><div className="min-w-0 flex-1"><p className="text-sm font-medium text-slate-200">{source.title}</p><p className="mt-2 line-clamp-4 text-xs leading-5 text-slate-500">{source.extract}</p><a href={source.url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()} className="mt-2 inline-flex items-center gap-1 text-[10px] text-cyan-300">Open source <ExternalLink className="h-3 w-3" /></a></div></label></Card>)}</div><Button className="mt-4 w-full" onClick={() => void synthesize()} loading={loading} disabled={!Object.values(selected).some(Boolean)}><Sparkles className="h-4 w-4" />Synthesize selected sources</Button></div><Card className="p-5 sm:p-6"><div className="mb-4 flex items-center gap-2 border-b border-white/[0.07] pb-4"><BrainCircuit className="h-4 w-4 text-violet-300" /><h2 className="text-sm font-semibold text-white">Research brief</h2></div>{answer ? <><Markdown content={answer} /><div className="mt-5 border-t border-white/[0.07] pt-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">References</p><ol className="mt-2 space-y-1.5">{sources.filter((source) => selected[source.url]).map((source, index) => <li key={source.url} className="text-[10px] text-slate-500">[{index + 1}] <a href={source.url} target="_blank" rel="noreferrer" className="text-cyan-300 hover:underline">{source.title}</a></li>)}</ol></div></> : <div className="flex min-h-72 flex-col items-center justify-center text-center"><FileSearch className="h-8 w-8 text-slate-700" /><p className="mt-4 text-sm text-slate-400">Select sources and synthesize</p><p className="mt-2 max-w-sm text-xs leading-5 text-slate-600">The brief will cite only the source pages you selected.</p></div>}</Card></div>}
      {!sources.length && !searching && <div className="mt-5"><EmptyState icon={Globe2} title="Start with a research question" description="Search real reference pages, inspect their summaries and turn the selected sources into a cited brief." /></div>}
    </div>
  );
}

export function DailyPlannerView({ tasks, apiSettings, onAddTask, onToggleTask, onDeleteTask, onAwardXp }: { tasks: DailyTask[]; apiSettings: ApiSettings; onAddTask: (title: string, time: string, priority: DailyTask['priority']) => void; onToggleTask: (id: string) => void; onDeleteTask: (id: string) => void; onAwardXp: () => void }) {
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('09:00');
  const [priority, setPriority] = useState<DailyTask['priority']>('medium');
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<'focus' | 'break'>('focus');
  const [plan, setPlan] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => setSeconds((value) => {
      if (value <= 1) {
        window.clearInterval(interval);
        setRunning(false);
        return 0;
      }
      return value - 1;
    }), 1000);
    return () => window.clearInterval(interval);
  }, [running]);
  useEffect(() => { document.title = running ? `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')} · LIFEGEN Focus` : 'LIFEGEN AI — Life, Business & Intelligence'; }, [running, seconds]);
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    onAddTask(title.trim(), time, priority);
    setTitle('');
  };
  const optimize = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await askAI({ messages: [{ role: 'user', content: `My tasks:\n${tasks.map((task) => `- ${task.title} at ${task.time}, ${task.priority} priority, ${task.completed ? 'completed' : 'pending'}`).join('\n') || 'No tasks yet'}\n\nCreate a realistic schedule, group deep work and breaks, highlight the top 3 priorities, and suggest what to defer. Do not pretend to modify my task list.` }], modelId: 'lifegen-core', language: 'auto', memory: apiSettings.customMemory, temperature: apiSettings.temperature, systemPrompt: 'You are a practical productivity coach. Make a humane schedule with buffers. Keep the advice concise and actionable.', liveSearchEnabled: false });
      setPlan(result.text);
      onAwardXp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not optimize your plan.');
    } finally {
      setLoading(false);
    }
  };
  const completed = tasks.filter((task) => task.completed).length;
  const resetTimer = (mode: 'focus' | 'break') => { setRunning(false); setTimerMode(mode); setSeconds(mode === 'focus' ? 25 * 60 : 5 * 60); };
  return (
    <div>
      <PageHeader eyebrow="Own your day" title="Daily Planner" description="Capture tasks, focus with a real timer and ask AI to organize your schedule." actions={<Button onClick={() => void optimize()} loading={loading}><Sparkles className="h-4 w-4" />Optimize my day</Button>} />
      <div className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]"><div className="space-y-5"><Card className="p-5"><form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_130px_130px_auto] sm:items-end"><Field label="New task"><Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What needs your attention?" /></Field><Field label="Time"><Input type="time" value={time} onChange={(event) => setTime(event.target.value)} /></Field><Field label="Priority"><Select value={priority} onChange={(event) => setPriority(event.target.value as DailyTask['priority'])}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select></Field><Button type="submit" disabled={!title.trim()}><Plus className="h-4 w-4" />Add</Button></form></Card><Card className="p-5"><div className="flex items-center justify-between"><div><h2 className="text-sm font-semibold text-white">Today's tasks</h2><p className="mt-1 text-[10px] text-slate-500">{completed} of {tasks.length} completed</p></div><Badge tone={tasks.length && completed === tasks.length ? 'green' : 'slate'}>{tasks.length ? Math.round((completed / tasks.length) * 100) : 0}%</Badge></div><ProgressBar value={tasks.length ? (completed / tasks.length) * 100 : 0} className="mt-4" />{tasks.length ? <div className="mt-4 space-y-2">{[...tasks].sort((a, b) => a.time.localeCompare(b.time)).map((task) => <div key={task.id} className="group flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"><button onClick={() => onToggleTask(task.id)} className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${task.completed ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-white/20 text-transparent hover:border-violet-400'}`}><Check className="h-3 w-3" /></button><div className="min-w-0 flex-1"><p className={`truncate text-xs ${task.completed ? 'text-slate-600 line-through' : 'text-slate-300'}`}>{task.title}</p><p className="mt-1 text-[10px] text-slate-600">{task.time}</p></div><Badge tone={task.priority === 'high' ? 'rose' : task.priority === 'medium' ? 'amber' : 'slate'}>{task.priority}</Badge><button onClick={() => onDeleteTask(task.id)} className="text-slate-700 opacity-0 transition hover:text-rose-400 group-hover:opacity-100"><Trash2 className="h-3.5 w-3.5" /></button></div>)}</div> : <EmptyState icon={CheckCircle2} title="Your day is clear" description="Add a task above and turn your intention into a concrete next step." />}</Card></div>
        <div className="space-y-5"><Card className="p-5 text-center"><div className="flex items-center justify-center gap-2"><Timer className="h-4 w-4 text-violet-300" /><h2 className="text-sm font-semibold text-white">Focus timer</h2></div><div className="mt-4 flex justify-center gap-2"><button onClick={() => resetTimer('focus')} className={`rounded-lg px-3 py-1.5 text-[10px] ${timerMode === 'focus' ? 'bg-violet-500/20 text-violet-200' : 'text-slate-600'}`}>Focus 25</button><button onClick={() => resetTimer('break')} className={`rounded-lg px-3 py-1.5 text-[10px] ${timerMode === 'break' ? 'bg-emerald-500/20 text-emerald-200' : 'text-slate-600'}`}>Break 5</button></div><div className="my-7 font-mono text-6xl font-light tracking-tight text-white">{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</div><ProgressBar value={((timerMode === 'focus' ? 1500 : 300) - seconds) / (timerMode === 'focus' ? 1500 : 300) * 100} /><div className="mt-6 flex justify-center gap-2"><Button onClick={() => setRunning((value) => !value)} disabled={seconds === 0}>{running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{running ? 'Pause' : seconds === (timerMode === 'focus' ? 1500 : 300) ? 'Start' : 'Resume'}</Button><Button variant="secondary" onClick={() => resetTimer(timerMode)}><RefreshCw className="h-4 w-4" />Reset</Button></div>{seconds === 0 && <p className="mt-4 text-xs text-emerald-300">Session complete. Take a breath before your next step.</p>}</Card><Card className="p-5"><h2 className="flex items-center gap-2 text-sm font-semibold text-white"><Sparkles className="h-4 w-4 text-violet-300" />AI schedule</h2>{plan ? <div className="mt-4"><Markdown content={plan} className="text-xs" /></div> : <p className="mt-3 text-xs leading-6 text-slate-600">Add tasks and select “Optimize my day” for a realistic schedule with priorities and breaks.</p>}</Card></div></div><ErrorBox message={error} />
    </div>
  );
}

export function SettingsView({ activeModel, apiSettings, onSelectModel, onSaveApiSettings, onResetAllData, onOpenServerDocs, onOpenApiModal, pwaInstalled, pwaOnline, pwaVersion, isOwner, aiStatus }: { activeModel: ModelId; apiSettings: ApiSettings; onSelectModel: (model: ModelId) => void; onSaveApiSettings: (settings: ApiSettings) => void; onResetAllData: () => void; onOpenServerDocs: () => void; onOpenApiModal: () => void; pwaInstalled: boolean; pwaOnline: boolean; pwaVersion: string; isOwner: boolean; aiStatus: AIStatus | null }) {
  const [memory, setMemory] = useState(apiSettings.customMemory);
  const [saved, setSaved] = useState(false);
  useEffect(() => setMemory(apiSettings.customMemory), [apiSettings.customMemory]);
  const saveMemory = () => { onSaveApiSettings({ ...apiSettings, customMemory: memory, temperature: apiSettings.temperature }); setSaved(true); window.setTimeout(() => setSaved(false), 1600); };
  const exportData = () => {
    const data: Record<string, unknown> = {};
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith('lifegen_') && key !== 'lifegen_users_v1') {
        try { data[key] = JSON.parse(localStorage.getItem(key) || 'null'); } catch { data[key] = localStorage.getItem(key); }
      }
    }
    downloadText(`lifegen-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');
  };
  const storageBytes = useMemo(() => { let size = 0; try { for (let index = 0; index < localStorage.length; index += 1) { const key = localStorage.key(index) || ''; size += key.length + (localStorage.getItem(key)?.length || 0); } } catch { return 0; } return size * 2; }, []);
  return (
    <div>
      <PageHeader eyebrow="Workspace controls" title="Settings" description="Manage your model, personal AI memory, API routing, local data and installation." />
      <div className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]"><div className="space-y-5"><Card className="p-5"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300"><BrainCircuit className="h-5 w-5" /></div><div><h2 className="text-sm font-semibold text-white">AI preferences</h2><p className="mt-1 text-[10px] text-slate-500">Used across chat and tool workspaces</p></div></div><div className="mt-5 grid gap-4"><Field label="Default model"><Select value={activeModel} onChange={(event) => onSelectModel(event.target.value as ModelId)}>{AI_MODELS.map((model) => <option key={model.id} value={model.id}>{model.name} · {model.provider}</option>)}</Select></Field><Field label="Personal AI memory" hint="Preferences and context you want included with AI requests. Avoid passwords, keys or sensitive data."><Textarea value={memory} onChange={(event) => setMemory(event.target.value)} rows={5} placeholder="Example: I run a small dairy business. Prefer practical answers in simple Hinglish…" /></Field><div className="flex justify-end"><Button onClick={saveMemory}>{saved ? <Check className="h-4 w-4" /> : <Settings className="h-4 w-4" />}{saved ? 'Saved' : 'Save preferences'}</Button></div></div></Card><Card className="p-5"><div className="flex items-start justify-between gap-4"><div><h2 className="text-sm font-semibold text-white">{isOwner ? 'API & provider routing' : 'AI connection'}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{isOwner ? 'Configure how LIFEGEN routes AI requests. Keys are stored server-side, encrypted at rest.' : 'AI features are routed through the secured backend. Provider keys are managed by the project owner.'}</p></div><Badge tone={aiStatus?.configured ? 'green' : 'cyan'}>{aiStatus?.configured ? `via ${aiStatus.mode}` : 'Free AI'}</Badge></div><div className="mt-4 flex flex-wrap gap-2"><Button onClick={onOpenApiModal}><Zap className="h-4 w-4" />{isOwner ? 'Open Admin Dashboard' : 'View AI status'}</Button>{isOwner && <Button variant="secondary" onClick={onOpenServerDocs}><ExternalLink className="h-4 w-4" />Backend setup guide</Button>}</div></Card></div><div className="space-y-5"><Card className="p-5"><h2 className="text-sm font-semibold text-white">Data & privacy</h2><div className="mt-4 space-y-3"><div className="flex items-center justify-between rounded-xl bg-white/[0.025] p-3"><span className="text-xs text-slate-500">Local workspace data</span><span className="text-xs text-slate-300">{formatBytes(storageBytes)}</span></div><div className="flex items-center justify-between rounded-xl bg-white/[0.025] p-3"><span className="text-xs text-slate-500">Account password backup</span><span className="text-xs text-emerald-300">Excluded</span></div><div className="flex items-center justify-between rounded-xl bg-white/[0.025] p-3"><span className="text-xs text-slate-500">PWA</span><span className="text-xs text-slate-300">{pwaInstalled ? 'Installed' : 'Browser'} · {pwaOnline ? 'Online' : 'Offline'} · v{pwaVersion}</span></div></div><div className="mt-4 flex flex-wrap gap-2"><Button variant="secondary" onClick={exportData}><Download className="h-4 w-4" />Export backup</Button><Button variant="danger" onClick={() => { if (window.confirm('Reset all LIFEGEN chats, tasks, business records, settings and local accounts? This cannot be undone.')) onResetAllData(); }}><Trash2 className="h-4 w-4" />Reset all data</Button></div></Card><Card className="border-violet-400/15 bg-gradient-to-br from-violet-500/[0.08] to-cyan-500/[0.03] p-5"><Sparkles className="h-5 w-5 text-violet-300" /><h2 className="mt-3 text-sm font-semibold text-white">Your workspace, your records</h2><p className="mt-2 text-xs leading-6 text-slate-500">Chats, tasks, history and business records are stored in this browser. Export a backup regularly. AI providers receive the prompts and context needed to answer your requests.</p></Card></div></div>
    </div>
  );
}

export function HistoryView({ entries, onDeleteEntry, onClearHistory, onNavigate }: { entries: HistoryEntry[]; onDeleteEntry: (id: string) => void; onClearHistory: () => void; onNavigate: (view: NavView) => void }) {
  const [query, setQuery] = useState('');
  const [tool, setTool] = useState('all');
  const tools = Array.from(new Set(entries.map((entry) => entry.tool)));
  const filtered = entries.filter((entry) => (tool === 'all' || entry.tool === tool) && `${entry.title} ${entry.preview} ${entry.toolLabel}`.toLowerCase().includes(query.toLowerCase()));
  const exportHistory = () => downloadText(`lifegen-history-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(entries, null, 2), 'application/json');
  return (
    <div>
      <PageHeader eyebrow="Your work" title="Activity History" description="Search, export and manage the AI sessions saved on this device." actions={entries.length > 0 && <><Button variant="secondary" onClick={exportHistory}><Download className="h-4 w-4" />Export</Button><Button variant="danger" onClick={() => { if (window.confirm('Clear all activity history?')) onClearHistory(); }}><Trash2 className="h-4 w-4" />Clear history</Button></>} />
      <Card className="overflow-hidden"><div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-600" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search activity…" className="pl-10" /></div><div className="flex items-center gap-2"><Filter className="h-4 w-4 text-slate-600" /><Select value={tool} onChange={(event) => setTool(event.target.value)} className="sm:w-48"><option value="all">All tools</option>{tools.map((item) => <option key={item} value={item}>{entries.find((entry) => entry.tool === item)?.toolLabel || item}</option>)}</Select></div></div>
        {filtered.length ? <div className="divide-y divide-white/[0.05]">{filtered.map((entry) => <div key={entry.id} className="group flex items-start gap-4 p-4 transition hover:bg-white/[0.02]"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300"><History className="h-4 w-4" /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-medium text-slate-200">{entry.title}</h3><Badge tone="slate">{entry.toolLabel}</Badge></div><p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{entry.preview}</p><div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-600"><span>{entry.modelName}</span><span>{entry.timestamp}</span></div></div><div className="flex shrink-0 gap-1"><Button size="sm" variant="ghost" onClick={() => onNavigate(entry.tool as NavView)}>Open</Button><Button size="icon" variant="ghost" onClick={() => onDeleteEntry(entry.id)}><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button></div></div>)}</div> : <div className="p-5"><EmptyState icon={History} title={entries.length ? 'No matching activity' : 'No activity yet'} description={entries.length ? 'Try another search or filter.' : 'Your completed AI chats and sessions will be recorded here automatically.'} action={!entries.length && <Button onClick={() => onNavigate('chat')}><Bot className="h-4 w-4" />Start a conversation</Button>} /></div>}
      </Card>
    </div>
  );
}
