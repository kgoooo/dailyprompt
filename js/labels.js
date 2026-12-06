// Labels explain why a story is in your paper. Every rule has:
//   text   – the chip shown on the card
//   kind   – work (your job), topic (AI subject) or format (tutorial / video)
//   why    – the phrase used in the "Why it's here" line
//   weight – how much it pushes the story up the front page

const AI_WORDS = /\b(AI|A\.I\.|artificial intelligence|generative|GenAI|gen AI|machine learning|LLMs?|chatbots?|ChatGPT|OpenAI|Gemini|Claude|Anthropic|Copilot|agentic|AI agents?|large language models?)\b/;

export const mentionsAI = (text) => AI_WORDS.test(text);

const RULES = [
  // ---- Work ----
  { id: 'rl', text: 'Ralph Lauren', kind: 'work', weight: 16, why: 'it mentions Ralph Lauren', re: /\bRalph Lauren\b/i },
  { id: 'fashion', text: 'Fashion & luxury', kind: 'work', weight: 5, why: 'it is about AI at fashion, apparel or luxury companies', re: /\b(fashion|apparel|luxury|designer|clothing|footwear|handbags?|menswear|womenswear|runway|couture|accessories)\b/i, needsAI: true },
  { id: 'agentic-commerce', text: 'Agentic commerce', kind: 'work', weight: 4, why: 'AI agents that shop for customers are changing how brands sell', re: /\b(agentic commerce|agentic checkout|instant checkout|AI shopping (agent|assistant)s?|shopping agents?|buy (it )?for (you|me)|agent payments?)\b/i },
  { id: 'cx', text: 'Customer experience', kind: 'work', weight: 3, minHits: 2, why: 'it covers AI in the customer experience', re: /\b(personali[sz](ation|ed)|recommendations?|virtual try-?on|try-?on|stylists?|styling|customer (service|experience|support)|clienteling|conversational commerce|product search|visual search|concierge)\b/i },
  { id: 'supply', text: 'Supply chain & merch', kind: 'work', weight: 3, minHits: 2, why: 'it applies AI to supply chain, inventory or merchandising', re: /\b(supply chain|inventory|demand (forecast|planning)\w*|forecasting|logistics|merchandis(ing|ers?)|assortment|allocation|sourcing|fulfil?lment|pricing optimi[sz]ation|markdowns?)\b/i },
  { id: 'creative', text: 'Marketing & creative', kind: 'work', weight: 2, minHits: 2, why: 'it shows AI in marketing or creative production', re: /\b(campaigns?|marketing|content creation|product (imagery|photos?|images?)|photo ?shoots?|copywriting|digital twins?|avatars?|AI models? (in|for) (ads|campaigns)|influencers?)\b/i },
  { id: 'ops', text: 'Digital tech ops', kind: 'work', weight: 5, minHits: 2, why: 'it is relevant to running digital technology operations', re: /\b(AIOps|IT operations|IT ops|observability|incidents?|monitoring|on-?call|DevOps|SRE|site reliability|infrastructure|platform engineering|automation|ServiceNow|Datadog|Splunk|PagerDuty|Dynatrace|help ?desk|service desk|ticketing|runbooks?|uptime|outages?)\b/i },
  { id: 'strategy', text: 'AI strategy input', kind: 'work', weight: 4, minHits: 2, why: 'it is useful input for shaping an AI strategy', re: /\b(strategy|strategic|roadmap|ROI|return on investment|productivity|adoption|transformation|operating model|investment|invests?|budgets?|partnerships?|partners with|CIO|CTO|CDO|chief (digital|technology|information|AI) officer|enterprise|workforce|upskill\w*|use cases?|pilots?|at scale)\b/i },
  { id: 'risk', text: 'Risk & governance', kind: 'work', weight: 3, minHits: 2, why: 'it touches AI risk, policy or governance', re: /\b(regulations?|regulators?|EU AI Act|privacy|security|cyber\w*|risks?|compliance|governance|copyright|deepfakes?|lawsuits?|guardrails|responsible AI|data protection)\b/i },
  { id: 'retail', text: 'Fashion & retail AI', kind: 'work', weight: 3, why: 'it shows how retail and fashion companies use AI', re: /\b(retail(ers?)?|e-?commerce|shopping|shoppers?|fashion|apparel|luxury|department stores?|stores?|brands?|consumer goods)\b/i, needsAI: true },

  // ---- AI topics ----
  { id: 'launch', text: 'New feature', kind: 'topic', weight: 3, why: 'it is a new AI feature or launch', re: /\b(launch(es|ed|ing)?|introduc(es|ing|ed)|announc(es|ed|ing)|unveil(s|ed)?|releas(es|ed)|now available|rolls? out|rolling out|new features?|available today|generally available|general availability|in preview|public beta|debuts?)\b/i },
  { id: 'agents', text: 'Agents', kind: 'topic', weight: 3, why: 'it is about AI agents', re: /\b(AI agents?|agentic|multi-agent|agents? (that|which|can|will)|coding agents?|agent (builder|framework|platform|SDK|workflows?)|autonomous agents?|subagents?)\b/i },
  { id: 'mcp', text: 'MCP', kind: 'topic', weight: 4, why: 'it covers the Model Context Protocol (MCP)', re: /\b(MCP|Model Context Protocol)\b/ },
  { id: 'skills', text: 'Skills', kind: 'topic', weight: 4, why: 'it covers agent skills', re: /\b(Agent Skills|Claude Skills|SKILL\.md|skills? (for|in) (Claude|agents|Codex)|custom skills)\b/i },
  { id: 'coding', text: 'AI coding', kind: 'topic', weight: 2, why: 'it covers AI coding tools', re: /\b(Claude Code|Codex|GitHub Copilot|Cursor|Windsurf|vibe[- ]coding|coding (agent|assistant)s?|AI coding)\b/i },
  { id: 'genai', text: 'GenAI', kind: 'topic', weight: 1, why: 'it is about generative AI models', re: /\b(generative AI|GenAI|gen AI|LLMs?|large language models?|foundation models?|frontier models?|GPT-?\d[\w.]*|Claude|Gemini|Llama|Mistral|image generation|video generation|multimodal)\b/i },
  { id: 'research', text: 'Research', kind: 'topic', weight: 1, minHits: 2, why: 'it explains new AI research', re: /\b(paper|research(ers)?|benchmarks?|study (finds|shows)|arXiv|evals?)\b/i },

  // ---- Format ----
  { id: 'tutorial', text: 'Tutorial', kind: 'format', weight: 3, titleOnly: true, why: 'it teaches you something hands-on', re: /\b(tutorials?|how to|how-to|guide|walkthrough|step[- ]by[- ]step|getting started|hands-on|course|explained|explainer|deep dive|cookbook|beginner|crash course|build(ing)? (a|an|your)|learn(ing)? (to|how)|tips|best practices|workshop|101)\b/i },
];

// A rule counts if the headline matches, or (unless titleOnly) the summary mentions
// at least minHits different matching terms. Keeps one passing word from labelling a story.
function matches(rule, title, text) {
  if (rule.re.test(title)) return true;
  if (rule.titleOnly) return false;
  const need = rule.minHits || 1;
  if (need === 1) return rule.re.test(text);
  const g = new RegExp(rule.re.source, rule.re.flags.includes('g') ? rule.re.flags : rule.re.flags + 'g');
  const found = new Set((text.match(g) || []).map((m) => m.toLowerCase()));
  return found.size >= need;
}

// Publishers whose reporting is worth a nudge up, and aggregators worth a nudge down.
const TRUSTED = /^(Reuters|Bloomberg|CNBC|The Wall Street Journal|WSJ|Financial Times|The New York Times|Axios|The Verge|TechCrunch|Wired|WIRED|Fast Company|Forbes|Business Insider|Vogue Business|The Business of Fashion|Business of Fashion|BoF|WWD|Retail Dive|Modern Retail|Glossy|Chain Store Age|Retail TouchPoints|Sourcing Journal|Footwear News|Fashionista|Digiday|Retail Brew|Ad Age|MIT Technology Review|Ars Technica|VentureBeat|ZDNet|ZDNET|CIO Dive|CIO|InformationWeek|Harvard Business Review|McKinsey & Company|Morning Brew|Anthropic|OpenAI|Google|Google DeepMind|Simon Willison|Hugging Face|Latent Space|AWS Machine Learning)$/i;
export function publisherBoost(source, hidden = []) {
  if (hidden.some((h) => h && source.toLowerCase().includes(h.toLowerCase()))) return -100;
  return TRUSTED.test(source.trim()) ? 2 : 0;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Builds the labeller from your Settings (peer brands + your own topics).
export function makeLabeller({ competitors = [], topics = [] } = {}) {
  const brandRules = competitors.filter(Boolean).map((name) => ({
    id: `brand:${name}`, text: name, kind: 'work', weight: 7, isBrand: true,
    why: `${name} is a peer brand`,
    // Brand names are proper nouns: case-sensitive keeps "Gap" from matching "the gap".
    re: new RegExp(`(^|[^\\w])${escapeRe(name)}('s)?(?![\\w])`),
  }));
  const topicRules = topics.filter(Boolean).map((t) => ({
    id: `topic:${t}`, text: t, kind: 'mine', weight: 4,
    why: `it mentions ${t}, one of your topics`,
    re: new RegExp(`(^|[^\\w])${escapeRe(t)}(?![\\w])`, 'i'),
  }));

  return function label(item) {
    const text = `${item.title}\n${item.summary || ''}`;
    const titleText = item.title;
    const hasAI = mentionsAI(text) || item.section === 'video';
    const hits = [];

    for (const r of [...brandRules, ...topicRules, ...RULES]) {
      if (r.needsAI && !hasAI) continue;
      if (r.id === 'retail' && item.section !== 'retail' && !r.re.test(titleText)) continue; // only call it retail if the headline says so
      if (matches(r, titleText, text)) hits.push(r);
    }
    if (item.section === 'learn' && !hits.some((h) => h.id === 'tutorial') && /\b(how|why|what|guide|learn)/i.test(titleText)) hits.push(RULES.find((r) => r.id === 'tutorial'));

    // A brand hit makes the generic retail label redundant.
    let labels = hits;
    if (hits.some((h) => h.isBrand || h.id === 'rl' || h.id === 'fashion')) labels = hits.filter((h) => h.id !== 'retail');
    // GenAI is the weakest signal; drop it when something more specific matched.
    if (labels.filter((h) => h.kind === 'topic').length > 1) labels = labels.filter((h) => h.id !== 'genai');
    labels.sort((a, b) => b.weight - a.weight);

    const top = labels.slice(0, 4);
    const whyParts = top.slice(0, 3).map((h) => h.why);
    if (item.section === 'video') whyParts.push('it is a video you can watch');
    let why = whyParts.length ? joinWhy(whyParts) : fallbackWhy(item);

    const score = labels.reduce((s, h) => s + h.weight, 0);
    // Broad retail searches catch some off-topic stories; only keep ones that are really about retail.
    const offTopic = item.section === 'retail' && !hits.some((h) => h.isBrand || ['rl', 'retail', 'fashion', 'agentic-commerce', 'cx', 'supply'].includes(h.id));
    return {
      offTopic,
      labels: top.map(({ id, text, kind }) => ({ id, text, kind })),
      why,
      relevance: score,
    };
  };
}

function joinWhy(parts) {
  const uniq = [...new Set(parts)];
  const s = uniq.length === 1 ? uniq[0] : `${uniq.slice(0, -1).join(', ')} and ${uniq.at(-1)}`;
  return s.charAt(0).toUpperCase() + s.slice(1) + '.';
}

function fallbackWhy(item) {
  return {
    news: 'From a source you follow for AI news.',
    learn: 'From a source you follow for learning AI.',
    retail: 'From a fashion & retail source, and it mentions AI.',
    video: 'A new video from a channel you follow.',
  }[item.section] || 'From a source you follow.';
}
