import type { L } from "./site";
/**
 * News sources: public RSS feeds the publishers themselves offer. The News app
 * shows their headline, date and short summary, and links to the original.
 * Add or remove lines freely; a feed that fails is skipped and reported.
 */
export type Topic = "ai" | "chips" | "memory" | "tech" | "business" | "macro";
export const topics: { id: Topic | "top" | "saved"; name: L }[] = [
  { id: "top", name: { en: "Today", zh: "今日" } }, { id: "chips", name: { en: "Semiconductors", zh: "半导体" } }, { id: "memory", name: { en: "DRAM & HBM", zh: "DRAM 与 HBM" } }, { id: "ai", name: { en: "AI", zh: "人工智能" } },
  { id: "business", name: { en: "Business", zh: "商业" } }, { id: "macro", name: { en: "Economy", zh: "宏观经济" } }, { id: "tech", name: { en: "Technology", zh: "科技" } }, { id: "saved", name: { en: "Saved", zh: "已收藏" } },
];
export const feeds: { source: string; url: string; topic: Topic; company?: boolean }[] = [
  { source: "Semiconductor Engineering", url: "https://semiengineering.com/feed/", topic: "chips" },
  { source: "SK hynix Newsroom", url: "https://news.skhynix.com/feed/", topic: "memory", company: true },
  { source: "Samsung Newsroom", url: "https://news.samsung.com/global/feed", topic: "tech", company: true },
  { source: "NVIDIA", url: "https://nvidianews.nvidia.com/releases.xml", topic: "ai", company: true },
  { source: "TechCrunch", url: "https://techcrunch.com/category/artificial-intelligence/feed/", topic: "ai" },
  { source: "NPR Business", url: "https://feeds.npr.org/1006/rss.xml", topic: "business" },
  { source: "BBC Business", url: "https://feeds.bbci.co.uk/news/business/rss.xml", topic: "business" },
  { source: "BBC Technology", url: "https://feeds.bbci.co.uk/news/technology/rss.xml", topic: "tech" },
  { source: "Federal Reserve", url: "https://www.federalreserve.gov/feeds/press_monetary.xml", topic: "macro" },
  { source: "European Central Bank", url: "https://www.ecb.europa.eu/rss/press.html", topic: "macro" },
];
/** A story can belong to more than its feed's own topic. */
export const keywords: Partial<Record<Topic, RegExp>> = {
  memory: /\b(DRAM|HBM\d?E?|NAND|hynix|Micron|memory chips?|high.bandwidth memory|DDR\d)\b/i,
  chips: /\b(semiconductors?|chip(s|maker|makers)?|wafers?|foundry|TSMC|ASML|lithography|NVIDIA|GPU|AMD|Intel)\b/i,
  ai: /\b(AI|artificial intelligence|OpenAI|Anthropic|Gemini|machine learning|LLMs?|chatbots?)\b/,
  macro: /\b(inflation|interest rates?|Fed(eral Reserve)?|GDP|central bank|tariffs?|recession|unemployment|jobs report)\b/i,
};
