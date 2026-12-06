// Default feeds. Each one is fetched through your relay when you tap Refresh.
// section: which part of the paper it lands in.
//   news   = launches, new features, industry moves
//   learn  = tutorials and explainers
//   retail = fashion / retail industry (only AI-related stories are kept)
//   video  = YouTube channels
// mustMatchAI: drop stories that don't mention AI (used for general retail feeds).

const gnews = (q) => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
const yt = (id) => `https://www.youtube.com/feeds/videos.xml?channel_id=${id}`;

export const DEFAULT_SOURCES = [
  // ---- AI labs & product news ----
  { id: 'anthropic', name: 'Anthropic', section: 'news', url: 'https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_news.xml' },
  { id: 'openai', name: 'OpenAI', section: 'news', url: 'https://openai.com/news/rss.xml' },
  { id: 'google-ai', name: 'Google AI', section: 'news', url: 'https://blog.google/technology/ai/rss/' },
  { id: 'deepmind', name: 'Google DeepMind', section: 'news', url: 'https://deepmind.google/blog/rss.xml' },
  { id: 'verge-ai', name: 'The Verge', section: 'news', url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml' },
  { id: 'mit-ai', name: 'MIT Technology Review', section: 'news', url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed' },
  { id: 'ars-ai', name: 'Ars Technica', section: 'news', url: 'https://arstechnica.com/ai/feed/' },
  { id: 'gn-agents', name: 'Google News: agents & MCP', section: 'news', url: gnews('("AI agent" OR "Model Context Protocol" OR "agent skills") launch when:7d') },

  // ---- Learning ----
  { id: 'willison', name: 'Simon Willison', section: 'learn', url: 'https://simonwillison.net/atom/everything/' },
  { id: 'hf-blog', name: 'Hugging Face', section: 'learn', url: 'https://huggingface.co/blog/feed.xml' },
  { id: 'latent-space', name: 'Latent Space', section: 'learn', url: 'https://www.latent.space/feed' },
  { id: 'aws-ml', name: 'AWS Machine Learning', section: 'learn', url: 'https://aws.amazon.com/blogs/machine-learning/feed/' },
  { id: 'marktechpost', name: 'MarkTechPost', section: 'learn', url: 'https://www.marktechpost.com/feed/' },
  { id: 'gn-tutorials', name: 'Google News: tutorials', section: 'learn', url: gnews('(tutorial OR "how to" OR guide) ("AI agents" OR MCP OR "generative AI" OR "Claude" OR "prompt engineering") when:14d') },

  // ---- Fashion & retail ----
  { id: 'retaildive', name: 'Retail Dive', section: 'retail', url: 'https://www.retaildive.com/feeds/news/', mustMatchAI: true },
  { id: 'modernretail', name: 'Modern Retail', section: 'retail', url: 'https://www.modernretail.co/feed/', mustMatchAI: true },
  { id: 'glossy', name: 'Glossy', section: 'retail', url: 'https://www.glossy.co/feed/', mustMatchAI: true },
  { id: 'wwd', name: 'WWD', section: 'retail', url: 'https://wwd.com/feed/', mustMatchAI: true },
  { id: 'gn-fashion-ai', name: 'Google News: fashion AI', section: 'retail', url: gnews('(fashion OR apparel OR luxury) (retailer OR brand) ("AI" OR "artificial intelligence" OR "generative AI" OR "AI agent") when:7d') },
  { id: 'gn-vogue-business', name: 'Vogue Business (via Google News)', section: 'retail', url: gnews('site:voguebusiness.com ("AI" OR "artificial intelligence") when:30d') },
  { id: 'gn-bof', name: 'Business of Fashion (via Google News)', section: 'retail', url: gnews('site:businessoffashion.com ("AI" OR "artificial intelligence") when:30d') },
  { id: 'gn-peers', name: 'Google News: peer brands', section: 'retail', url: gnews('("Ralph Lauren" OR Tapestry OR PVH OR LVMH OR Kering OR Nike OR "Levi Strauss" OR "Gap Inc" OR Inditex OR "H&M" OR Burberry OR Nordstrom OR Macy\'s) AI when:7d'), mustMatchAI: true },
  { id: 'gn-agentic-commerce', name: 'Google News: agentic commerce', section: 'retail', url: gnews('("agentic commerce" OR "AI shopping assistant" OR "AI shopping agent") retail when:14d') },
  { id: 'gn-retail-ops', name: 'Google News: retail tech ops', section: 'retail', url: gnews('(retailer OR retail OR fashion) ("AIOps" OR "IT operations" OR "digital operations" OR "store technology" OR "CIO") AI when:14d') },

  // ---- Video ----
  { id: 'yt-anthropic', name: 'Anthropic', section: 'video', url: yt('UCrDwWp7EBBv4NwvScIpBDOA') },
  { id: 'yt-openai', name: 'OpenAI', section: 'video', url: yt('UCXZCJLdBC09xxGZ6gcdrc6A') },
  { id: 'yt-deepmind', name: 'Google DeepMind', section: 'video', url: yt('UCP7jMXSY2xbc3KCAE0MHQ-A') },
  { id: 'yt-googledev', name: 'Google for Developers', section: 'video', url: yt('UC_x5XG1OV2P6uZZ5FSM9Ttw') },
  { id: 'yt-msdev', name: 'Microsoft Developer', section: 'video', url: yt('UCsMica-v34Irf9KVTh6xx-g') },
  { id: 'yt-ibm', name: 'IBM Technology', section: 'video', url: yt('UCKWaEZ-_VweaEx1j62do_vQ') },
  { id: 'yt-dlai', name: 'DeepLearning.AI', section: 'video', url: yt('UCcIXc5mJsHVYTZR1maL5l9w') },
  { id: 'yt-karpathy', name: 'Andrej Karpathy', section: 'video', url: yt('UCXUPKJO5MZQN11PqgIvyuvQ') },
  { id: 'yt-aiexplained', name: 'AI Explained', section: 'video', url: yt('UCNJ1Ymd5yFuUPtn21xtRbbw') },
  { id: 'yt-mattwolfe', name: 'Matt Wolfe', section: 'video', url: yt('UChpleBmo18P08aKCIgti38g') },
  { id: 'yt-fireship', name: 'Fireship', section: 'video', url: yt('UCsBjURrPoezykLs9EqgamOA') },
  { id: 'yt-2minpapers', name: 'Two Minute Papers', section: 'video', url: yt('UCbfYPyITQ-7l4upoX8nvctg') },
];

// Brands you want to track. Editable in Settings.
export const DEFAULT_COMPETITORS = [
  'Tapestry', 'Kate Spade', 'Capri', 'Michael Kors', 'PVH', 'Tommy Hilfiger', 'Calvin Klein',
  'LVMH', 'Louis Vuitton', 'Dior', 'Kering', 'Gucci', 'Prada', 'Burberry', 'Hermès', 'Chanel', 'Moncler',
  'Nike', 'Adidas', 'Lululemon', "Levi's", 'Levi Strauss', 'Gap Inc', 'Old Navy', 'Abercrombie', 'American Eagle', 'Inditex', 'Zara', 'H&M', 'Uniqlo',
  'Nordstrom', "Macy's", 'Saks', 'Neiman Marcus', 'Bloomingdale', 'Farfetch', 'Zalando', 'Shein', 'Walmart',
];

// Extra topics you care about. Each becomes a "Your topic" label when it shows up.
export const DEFAULT_TOPICS = ['Claude', 'Model Context Protocol', 'Agent Skills', 'Claude Code', 'Gemini', 'Copilot', 'ServiceNow', 'Salesforce Agentforce'];
