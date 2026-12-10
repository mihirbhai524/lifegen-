import { useState } from 'react';
import { AlertTriangle, ArrowRight, BarChart3, CheckCircle2, Circle, Compass, FlaskConical, Globe2, Hammer, Lightbulb, Loader2, Palette, RotateCcw, Search, ShieldAlert, Sparkles, Target, Users, XCircle, Zap } from 'lucide-react';
import type { ApiSettings } from '../types/lifegen';
import { askAI } from '../services/aiService';
import { extractJson } from '../utils/storage';
import { Badge, Button, Card, EmptyState, Field, Input, Markdown, PageHeader, ProgressBar, Select, Textarea } from './Primitives';

function useAIResult() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  return { loading, setLoading, error, setError };
}

const TEAM_AGENTS = [
  { id: 'strategist', name: 'Strategist', role: 'Goals, positioning and priorities', icon: Target, color: 'text-violet-300 bg-violet-500/10' },
  { id: 'researcher', name: 'Researcher', role: 'Facts, context and assumptions', icon: Search, color: 'text-cyan-300 bg-cyan-500/10' },
  { id: 'builder', name: 'Builder', role: 'Implementation and execution', icon: Hammer, color: 'text-amber-300 bg-amber-500/10' },
  { id: 'designer', name: 'Designer', role: 'Experience, clarity and adoption', icon: Palette, color: 'text-pink-300 bg-pink-500/10' },
  { id: 'analyst', name: 'Analyst', role: 'Numbers, trade-offs and metrics', icon: BarChart3, color: 'text-emerald-300 bg-emerald-500/10' },
  { id: 'critic', name: 'Critic', role: 'Risks, edge cases and blind spots', icon: ShieldAlert, color: 'text-rose-300 bg-rose-500/10' },
] as const;

export function TeamModeView({ apiSettings, chatLanguage, onOpenApiModal, onAwardXp }: { apiSettings: ApiSettings; chatLanguage: 'auto' | 'en' | 'hi' | 'hinglish'; onOpenApiModal: () => void; onAwardXp: () => void }) {
  const [goal, setGoal] = useState('');
  const [running, setRunning] = useState(false);
  const [statuses, setStatuses] = useState<Record<string, 'idle' | 'working' | 'done' | 'error'>>({});
  const [results, setResults] = useState<Record<string, string>>({});
  const [finalAnswer, setFinalAnswer] = useState('');
  const [error, setError] = useState('');

  const runTeam = async () => {
    if (!goal.trim() || running) return;
    setRunning(true);
    setError('');
    setResults({});
    setFinalAnswer('');
    setStatuses({ ...Object.fromEntries(TEAM_AGENTS.map((agent) => [agent.id, 'working'])), synthesizer: 'idle' });
    const specialistResults: Record<string, string> = {};
    await Promise.all(TEAM_AGENTS.map(async (agent) => {
      try {
        const result = await askAI({
          messages: [{ role: 'user', content: `Team goal:\n${goal}\n\nContribute your specialist perspective in 250-400 words. Be concrete, identify important assumptions, and end with 3 actionable recommendations.` }],
          modelId: 'lifegen-core',
          language: chatLanguage,
          memory: apiSettings.customMemory, temperature: apiSettings.temperature,
          systemPrompt: `You are the ${agent.name} in a seven-agent expert team. Your responsibility: ${agent.role}. Do not repeat generic advice. Analyze only through your specialty and be candid about uncertainty.`,
          liveSearchEnabled: true,
        });
        specialistResults[agent.id] = result.text;
        setResults((previous) => ({ ...previous, [agent.id]: result.text }));
        setStatuses((previous) => ({ ...previous, [agent.id]: 'done' }));
      } catch (err) {
        specialistResults[agent.id] = `Unavailable: ${err instanceof Error ? err.message : 'Request failed'}`;
        setStatuses((previous) => ({ ...previous, [agent.id]: 'error' }));
      }
    }));
    setStatuses((previous) => ({ ...previous, synthesizer: 'working' }));
    try {
      const contributions = TEAM_AGENTS.map((agent) => `## ${agent.name}\n${specialistResults[agent.id]}`).join('\n\n');
      const synthesis = await askAI({
        messages: [{ role: 'user', content: `Original goal:\n${goal}\n\nSpecialist contributions:\n${contributions}\n\nSynthesize one coherent final response. Resolve disagreements, remove repetition, and provide an executive summary, prioritized action plan, key risks and success metrics.` }],
        modelId: 'gemini-pro',
        language: chatLanguage,
        memory: apiSettings.customMemory, temperature: apiSettings.temperature,
        systemPrompt: 'You are LIFEGEN Synthesizer, the seventh member and lead of an expert agent team. Produce one clear, practical answer that is stronger than any individual contribution. Never claim work that is not present.',
        liveSearchEnabled: false,
      });
      setFinalAnswer(synthesis.text);
      setStatuses((previous) => ({ ...previous, synthesizer: 'done' }));
      onAwardXp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The final synthesis failed. Specialist responses are still available.');
      setStatuses((previous) => ({ ...previous, synthesizer: 'error' }));
    }
    setRunning(false);
  };

  return (
    <div>
      <PageHeader eyebrow="Multi-agent intelligence" title="Team Mode" description="Six specialists work in parallel. A seventh synthesizes their perspectives into one practical answer." actions={<Button variant="secondary" onClick={onOpenApiModal}><Zap className="h-4 w-4" />API settings</Button>} />
      <Card className="p-5 sm:p-6"><Field label="What should your AI team accomplish?" hint="Complex goals work best. Each run makes real AI requests to your configured provider."><Textarea value={goal} onChange={(event) => setGoal(event.target.value)} rows={4} placeholder="Example: Create a 90-day launch plan for a low-cost organic food brand in Jaipur, including budget, risks and weekly actions." /></Field><div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-[11px] text-slate-600">7 agents · 7 real model calls · Results saved on this screen</p><Button onClick={() => void runTeam()} disabled={!goal.trim()} loading={running}><Users className="h-4 w-4" />{running ? 'Team is working…' : 'Run AI team'}</Button></div></Card>
      {(running || Object.keys(statuses).length > 0) && <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[...TEAM_AGENTS, { id: 'synthesizer', name: 'Synthesizer', role: 'Final integrated answer', icon: Sparkles, color: 'text-indigo-300 bg-indigo-500/10' }].map((agent) => {
          const Icon = agent.icon;
          const status = statuses[agent.id] || 'idle';
          return <Card key={agent.id} className={`p-4 transition ${status === 'working' ? 'border-violet-400/30' : ''}`}><div className="flex items-start gap-3"><div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${agent.color}`}><Icon className="h-5 w-5" /></div><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-white">{agent.name}</p>{status === 'working' && <Loader2 className="h-4 w-4 animate-spin text-violet-300" />}{status === 'done' && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}{status === 'error' && <XCircle className="h-4 w-4 text-rose-400" />}{status === 'idle' && <Circle className="h-4 w-4 text-slate-700" />}</div><p className="mt-1 text-[10px] text-slate-500">{agent.role}</p></div></div>{results[agent.id] && <details className="mt-3 border-t border-white/[0.06] pt-3"><summary className="cursor-pointer text-[11px] text-violet-300">Read contribution</summary><div className="mt-3 max-h-80 overflow-y-auto pr-1"><Markdown content={results[agent.id]} className="text-xs" /></div></details>}</Card>;
        })}
      </div>}
      {error && <div className="mt-5 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] p-4 text-sm text-rose-200">{error}</div>}
      {finalAnswer && <Card className="mt-5 border-violet-400/20 p-5 sm:p-7"><div className="mb-5 flex items-center gap-3 border-b border-white/[0.07] pb-4"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-400"><Sparkles className="h-5 w-5 text-white" /></div><div><h2 className="text-base font-semibold text-white">Synthesized team answer</h2><p className="mt-0.5 text-[10px] text-slate-500">Integrated from all available specialist contributions</p></div></div><Markdown content={finalAnswer} /></Card>}
      {!running && !Object.keys(statuses).length && <div className="mt-5"><EmptyState icon={Users} title="Your expert team is ready" description="Enter a meaningful goal above. Each specialist will make an independent AI request before the final synthesis." /></div>}
    </div>
  );
}

interface QuizQuestion {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export function SelfTestLabView({ apiSettings, onAwardXp }: { apiSettings: ApiSettings; onAwardXp: () => void }) {
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [count, setCount] = useState(5);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const { loading, setLoading, error, setError } = useAIResult();

  const generate = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    setError('');
    setQuestions([]);
    setAnswers({});
    setSubmitted(false);
    try {
      const result = await askAI({
        messages: [{ role: 'user', content: `Create ${count} ${difficulty} multiple-choice questions about "${topic}". Return ONLY valid JSON as an array. Each object must have: question (string), options (array of exactly 4 strings), answer (zero-based correct option index), explanation (string). Cover distinct concepts and avoid ambiguous questions.` }],
        modelId: 'gemini-pro',
        language: 'en',
        memory: apiSettings.customMemory, temperature: apiSettings.temperature,
        systemPrompt: 'You are an expert assessment designer. Return only parseable JSON without Markdown.',
        liveSearchEnabled: true,
      });
      const parsed = extractJson<QuizQuestion[]>(result.text);
      const valid = Array.isArray(parsed) ? parsed.filter((question) => question.question && Array.isArray(question.options) && question.options.length === 4 && Number.isInteger(question.answer) && question.answer >= 0 && question.answer < 4) : [];
      if (!valid.length) throw new Error('The AI response could not be converted into a valid quiz. Please generate it again.');
      setQuestions(valid.slice(0, count));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quiz generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const score = questions.reduce((sum, question, index) => sum + (answers[index] === question.answer ? 1 : 0), 0);
  const answered = Object.keys(answers).length;
  return (
    <div>
      <PageHeader eyebrow="Active recall" title="Self-Test Lab" description="Generate a fresh quiz on any subject, answer it, and get instant scoring with explanations." />
      <Card className="p-5"><div className="grid gap-4 md:grid-cols-[1fr_160px_120px_auto] md:items-end"><Field label="Subject or topic"><Input value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="e.g. Photosynthesis, JavaScript closures…" /></Field><Field label="Difficulty"><Select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></Select></Field><Field label="Questions"><Select value={count} onChange={(event) => setCount(Number(event.target.value))}>{[3, 5, 8, 10].map((value) => <option key={value} value={value}>{value}</option>)}</Select></Field><Button onClick={() => void generate()} loading={loading} disabled={!topic.trim()}><FlaskConical className="h-4 w-4" />Generate</Button></div></Card>
      {error && <div className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] p-4 text-sm text-rose-200">{error}</div>}
      {questions.length > 0 && <div className="mt-6"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-white">{topic}</h2><p className="mt-1 text-xs text-slate-500">{answered} of {questions.length} answered</p></div>{submitted && <Badge tone={score / questions.length >= 0.7 ? 'green' : 'amber'}>Score: {score}/{questions.length} · {Math.round((score / questions.length) * 100)}%</Badge>}</div><ProgressBar value={(answered / questions.length) * 100} className="mb-5" /><div className="space-y-4">{questions.map((question, questionIndex) => <Card key={questionIndex} className="p-5"><div className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-xs font-medium text-violet-300">{questionIndex + 1}</span><div className="flex-1"><h3 className="text-sm font-medium leading-6 text-slate-100">{question.question}</h3><div className="mt-4 grid gap-2 sm:grid-cols-2">{question.options.map((option, optionIndex) => { const selected = answers[questionIndex] === optionIndex; const correct = submitted && optionIndex === question.answer; const wrong = submitted && selected && optionIndex !== question.answer; return <button key={optionIndex} disabled={submitted} onClick={() => setAnswers((previous) => ({ ...previous, [questionIndex]: optionIndex }))} className={`flex items-start gap-2 rounded-xl border p-3 text-left text-xs leading-5 transition ${correct ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-100' : wrong ? 'border-rose-400/40 bg-rose-400/10 text-rose-100' : selected ? 'border-violet-400/40 bg-violet-500/15 text-violet-100' : 'border-white/[0.07] bg-white/[0.025] text-slate-400 hover:bg-white/[0.05]'}`}><span className="font-semibold">{String.fromCharCode(65 + optionIndex)}.</span><span>{option}</span></button>; })}</div>{submitted && <div className="mt-4 rounded-xl bg-white/[0.03] p-3 text-xs leading-6 text-slate-400"><span className="font-medium text-slate-200">Explanation: </span>{question.explanation}</div>}</div></div></Card>)}</div><div className="mt-5 flex flex-wrap gap-2">{!submitted ? <Button disabled={answered < questions.length} onClick={() => { setSubmitted(true); if (score >= Math.ceil(questions.length * 0.6)) onAwardXp(); }}><CheckCircle2 className="h-4 w-4" />Submit answers</Button> : <Button onClick={() => void generate()}><RotateCcw className="h-4 w-4" />New quiz</Button>}<Button variant="secondary" onClick={() => { setQuestions([]); setAnswers({}); setSubmitted(false); }}>Clear</Button></div></div>}
      {!questions.length && !loading && <div className="mt-6"><EmptyState icon={FlaskConical} title="No quiz generated yet" description="Choose a topic, difficulty and question count. Every quiz is generated fresh by AI." /></div>}
    </div>
  );
}

interface Simulation {
  title: string;
  summary: string;
  assumptions: string[];
  timeline: Array<{ period: string; event: string; impact: string }>;
  risks: string[];
  opportunities: string[];
  recommendation: string;
}

export function WorldSimulatorView({ apiSettings, onAwardXp }: { apiSettings: ApiSettings; onAwardXp: () => void }) {
  const [scenario, setScenario] = useState('');
  const [domain, setDomain] = useState('business');
  const [horizon, setHorizon] = useState('1 year');
  const [simulation, setSimulation] = useState<Simulation | null>(null);
  const [raw, setRaw] = useState('');
  const { loading, setLoading, error, setError } = useAIResult();

  const simulate = async () => {
    if (!scenario.trim()) return;
    setLoading(true);
    setError('');
    setSimulation(null);
    setRaw('');
    try {
      const result = await askAI({
        messages: [{ role: 'user', content: `Simulate this ${domain} scenario over ${horizon}:\n${scenario}\n\nReturn ONLY valid JSON with this shape: {"title":string,"summary":string,"assumptions":string[],"timeline":[{"period":string,"event":string,"impact":string}],"risks":string[],"opportunities":string[],"recommendation":string}. Include 4-6 timeline stages. Clearly frame this as a scenario, not a certain prediction.` }],
        modelId: 'gemini-pro',
        language: 'auto',
        memory: apiSettings.customMemory, temperature: apiSettings.temperature,
        systemPrompt: 'You are a careful scenario planner. Explore plausible second-order effects, distinguish assumptions from facts, and never present speculation as certainty. Return only valid JSON.',
        liveSearchEnabled: true,
      });
      const parsed = extractJson<Simulation>(result.text);
      if (parsed?.title && Array.isArray(parsed.timeline)) setSimulation(parsed);
      else setRaw(result.text);
      onAwardXp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Scenario intelligence" title="World Simulator" description="Explore how a decision or trend could unfold across multiple time horizons. Outputs are informed scenarios, not guarantees." />
      <Card className="p-5"><div className="grid gap-4 md:grid-cols-[1fr_170px_150px]"><Field label="Scenario or decision" className="md:col-span-1"><Input value={scenario} onChange={(event) => setScenario(event.target.value)} placeholder="e.g. I open a second store in a smaller town…" /></Field><Field label="Domain"><Select value={domain} onChange={(event) => setDomain(event.target.value)}><option value="business">Business</option><option value="career">Career</option><option value="technology">Technology</option><option value="agriculture">Agriculture</option><option value="personal finance">Personal finance</option><option value="society">Society</option></Select></Field><Field label="Time horizon"><Select value={horizon} onChange={(event) => setHorizon(event.target.value)}><option>6 months</option><option>1 year</option><option>3 years</option><option>5 years</option><option>10 years</option></Select></Field></div><div className="mt-4 flex justify-end"><Button onClick={() => void simulate()} loading={loading} disabled={!scenario.trim()}><Globe2 className="h-4 w-4" />Run simulation</Button></div></Card>
      {error && <div className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] p-4 text-sm text-rose-200">{error}</div>}
      {raw && <Card className="mt-5 p-5"><Markdown content={raw} /></Card>}
      {simulation && <div className="mt-6 space-y-5"><Card className="relative overflow-hidden p-6"><div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-violet-500/10 blur-[60px]" /><Badge tone="violet">Scenario projection · {horizon}</Badge><h2 className="mt-4 text-2xl font-semibold text-white">{simulation.title}</h2><p className="mt-3 max-w-4xl text-sm leading-7 text-slate-400">{simulation.summary}</p><div className="mt-5 flex flex-wrap gap-2">{simulation.assumptions?.map((assumption, index) => <Badge key={index} tone="slate">Assumption: {assumption}</Badge>)}</div></Card><div className="grid gap-5 lg:grid-cols-[1.25fr_.75fr]"><Card className="p-5"><h3 className="flex items-center gap-2 text-sm font-semibold text-white"><Compass className="h-4 w-4 text-violet-300" />Possible timeline</h3><div className="mt-5 space-y-0">{simulation.timeline.map((stage, index) => <div key={index} className="relative flex gap-4 pb-6 last:pb-0"><div className="flex flex-col items-center"><div className="flex h-8 w-8 items-center justify-center rounded-full border border-violet-400/30 bg-violet-500/10 text-xs text-violet-300">{index + 1}</div>{index < simulation.timeline.length - 1 && <div className="mt-2 w-px flex-1 bg-white/10" />}</div><div className="pb-1"><Badge tone="cyan">{stage.period}</Badge><h4 className="mt-2 text-sm font-medium text-slate-200">{stage.event}</h4><p className="mt-1 text-xs leading-6 text-slate-500">{stage.impact}</p></div></div>)}</div></Card><div className="space-y-5"><Card className="p-5"><h3 className="flex items-center gap-2 text-sm font-semibold text-white"><AlertTriangle className="h-4 w-4 text-rose-300" />Key risks</h3><ul className="mt-4 space-y-3">{simulation.risks?.map((risk, index) => <li key={index} className="flex gap-2 text-xs leading-5 text-slate-400"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-rose-400" />{risk}</li>)}</ul></Card><Card className="p-5"><h3 className="flex items-center gap-2 text-sm font-semibold text-white"><Lightbulb className="h-4 w-4 text-emerald-300" />Opportunities</h3><ul className="mt-4 space-y-3">{simulation.opportunities?.map((item, index) => <li key={index} className="flex gap-2 text-xs leading-5 text-slate-400"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-emerald-400" />{item}</li>)}</ul></Card></div></div><Card className="border-emerald-400/20 bg-emerald-400/[0.04] p-5"><h3 className="flex items-center gap-2 text-sm font-semibold text-white"><ArrowRight className="h-4 w-4 text-emerald-300" />Recommended next move</h3><p className="mt-3 text-sm leading-7 text-slate-300">{simulation.recommendation}</p></Card></div>}
      {!simulation && !raw && !loading && <div className="mt-6"><EmptyState icon={Globe2} title="Explore a possible future" description="Describe a real decision, choose a domain and time horizon, and receive a structured scenario with risks and opportunities." /></div>}
    </div>
  );
}
