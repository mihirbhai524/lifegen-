import type { AIModel, DailyTask } from '../types/lifegen';

export const AI_MODELS: AIModel[] = [
  {
    id: 'lifegen-core',
    name: 'LIFEGEN Core',
    provider: 'Smart Auto Router',
    description: 'Automatically uses your best configured provider, then a real free AI fallback.',
    badge: 'Recommended',
    speed: 'Adaptive',
    context: 'Up to 128K',
    capabilities: ['Chat', 'Reasoning', 'Live context', 'All tools'],
    gradient: 'from-violet-500 to-cyan-400',
  },
  {
    id: 'gemini-flash',
    name: 'Gemini Flash',
    provider: 'Google Gemini',
    description: 'Fast, capable responses for everyday chat, study, coding and business work.',
    badge: 'Fast',
    speed: 'Very fast',
    context: 'Up to 1M',
    capabilities: ['Multilingual', 'Coding', 'Documents', 'Live context'],
    gradient: 'from-blue-500 to-cyan-400',
  },
  {
    id: 'gemini-pro',
    name: 'Gemini Pro',
    provider: 'Google Gemini',
    description: 'Deeper reasoning for complex plans, analysis, simulations and difficult problems.',
    badge: 'Advanced',
    speed: 'Balanced',
    context: 'Up to 1M',
    capabilities: ['Deep reasoning', 'Planning', 'Research', 'Analysis'],
    gradient: 'from-fuchsia-500 to-violet-500',
  },
  {
    id: 'openrouter-auto',
    name: 'OpenRouter Auto',
    provider: 'OpenRouter',
    description: 'Use your OpenRouter key and choose any compatible model from API settings.',
    badge: 'Flexible',
    speed: 'Provider based',
    context: 'Model based',
    capabilities: ['Many models', 'Custom routing', 'Coding', 'Chat'],
    gradient: 'from-amber-400 to-rose-500',
  },
];

export const INITIAL_TASKS: DailyTask[] = [];

export const QUICK_PROMPTS = [
  'Create a practical growth plan for my small business',
  'Explain a difficult topic with a simple example',
  'Build a responsive landing page in HTML and CSS',
  'Research a topic and give me source-backed notes',
];