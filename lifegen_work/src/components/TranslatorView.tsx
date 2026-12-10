import { useState } from 'react';
import { ArrowRightLeft, Check, Copy, Download, Languages, Sparkles, Volume2, Zap } from 'lucide-react';
import type { ApiSettings } from '../types/lifegen';
import { askAI } from '../services/aiService';
import { copyText, downloadText } from '../utils/storage';
import { Badge, Button, Card, Field, PageHeader, Select, Textarea } from './Primitives';

const languages = ['Auto detect', 'English', 'Hindi', 'Hinglish', 'Spanish', 'French', 'German', 'Arabic', 'Bengali', 'Tamil', 'Telugu', 'Marathi', 'Gujarati', 'Punjabi', 'Urdu', 'Portuguese', 'Russian', 'Japanese', 'Korean', 'Chinese'];

export function AITranslatorView({ apiSettings, onAwardXp, onOpenApiModal }: { apiSettings: ApiSettings; onAwardXp: () => void; onOpenApiModal: () => void }) {
  const [source, setSource] = useState('Auto detect');
  const [target, setTarget] = useState('Hindi');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const translate = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setError('');
    try {
      const result = await askAI({
        messages: [{ role: 'user', content: `Translate the following text${source === 'Auto detect' ? '' : ` from ${source}`} to ${target}. Preserve meaning, tone, formatting, numbers and names. Return only the translation.\n\n${input}` }],
        modelId: 'lifegen-core',
        language: 'auto',
        memory: apiSettings.customMemory,
        systemPrompt: 'You are a professional translator. Produce natural, accurate translations without commentary or added content.',
        liveSearchEnabled: false,
        temperature: 0.2,
      });
      setOutput(result.text.trim());
      onAwardXp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setLoading(false);
    }
  };
  const speak = (text: string, language: string) => {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const langMap: Record<string, string> = { Hindi: 'hi-IN', English: 'en-US', Spanish: 'es-ES', French: 'fr-FR', German: 'de-DE', Bengali: 'bn-IN', Tamil: 'ta-IN', Telugu: 'te-IN', Marathi: 'mr-IN', Gujarati: 'gu-IN', Punjabi: 'pa-IN', Urdu: 'ur-PK', Japanese: 'ja-JP', Korean: 'ko-KR', Chinese: 'zh-CN' };
    utterance.lang = langMap[language] || 'en-US';
    window.speechSynthesis.speak(utterance);
  };
  const copy = async () => {
    if (await copyText(output)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };
  return (
    <div>
      <PageHeader eyebrow="Break language barriers" title="AI Translator" description="Translate real text with your configured AI, then copy, download or listen using your browser's speech engine." actions={<Button variant="secondary" onClick={onOpenApiModal}><Zap className="h-4 w-4" />API settings</Button>} />
      <Card className="p-4 sm:p-5"><div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]"><Field label="From"><Select value={source} onChange={(event) => setSource(event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</Select></Field><Button variant="secondary" size="icon" className="mb-0.5" disabled={source === 'Auto detect'} onClick={() => { setSource(target); setTarget(source); setInput(output); setOutput(input); }} title="Swap languages"><ArrowRightLeft className="h-4 w-4" /></Button><Field label="To"><Select value={target} onChange={(event) => setTarget(event.target.value)}>{languages.filter((language) => language !== 'Auto detect').map((language) => <option key={language}>{language}</option>)}</Select></Field></div><div className="mt-4 grid gap-4 lg:grid-cols-2"><div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-slate-950/30"><div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5"><span className="text-[10px] text-slate-500">Source text</span><span className="text-[10px] text-slate-600">{input.length.toLocaleString()} characters</span></div><Textarea value={input} onChange={(event) => setInput(event.target.value)} rows={11} className="min-h-[280px] rounded-none border-0 bg-transparent focus:ring-0" placeholder="Type or paste text to translate…" /><div className="flex justify-between border-t border-white/[0.06] px-3 py-2"><Button variant="ghost" size="sm" onClick={() => speak(input, source === 'Auto detect' ? 'English' : source)} disabled={!input}><Volume2 className="h-3.5 w-3.5" />Listen</Button><Button variant="ghost" size="sm" onClick={() => setInput('')}>Clear</Button></div></div><div className="overflow-hidden rounded-2xl border border-violet-400/15 bg-violet-500/[0.035]"><div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5"><span className="text-[10px] text-violet-300">Translation</span>{output && <Badge tone="green">Ready</Badge>}</div>{output ? <div className="min-h-[280px] whitespace-pre-wrap p-4 text-sm leading-7 text-slate-200">{output}</div> : <div className="flex min-h-[280px] flex-col items-center justify-center p-6 text-center"><Languages className="h-7 w-7 text-slate-700" /><p className="mt-3 text-xs text-slate-600">Your translation will appear here.</p></div>}<div className="flex justify-end gap-1 border-t border-white/[0.06] px-3 py-2"><Button variant="ghost" size="sm" onClick={() => speak(output, target)} disabled={!output}><Volume2 className="h-3.5 w-3.5" />Listen</Button><Button variant="ghost" size="sm" onClick={() => void copy()} disabled={!output}>{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied ? 'Copied' : 'Copy'}</Button><Button variant="ghost" size="sm" onClick={() => downloadText(`translation-${target.toLowerCase()}.txt`, output)} disabled={!output}><Download className="h-3.5 w-3.5" />Save</Button></div></div></div>{error && <div className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] p-3 text-xs text-rose-200">{error}</div>}<div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-[10px] text-slate-600">AI translation may require review for legal, medical or other high-stakes content.</p><Button size="lg" onClick={() => void translate()} loading={loading} disabled={!input.trim()}><Sparkles className="h-4 w-4" />Translate to {target}</Button></div></Card>
    </div>
  );
}
