import type { L } from "@/config/site";
/** Note folders. A note joins one through `folder:` at the top of its Markdown file. Empty folders stay hidden. */
export const noteFolders: { id: string; name: L }[] = [
  { id: "ucsdplans", name: { en: "Building UCSDPlans", zh: "打造 UCSDPlans" } }, { id: "ai", name: { en: "Artificial Intelligence", zh: "人工智能" } }, { id: "business", name: { en: "Business & Economics", zh: "商业与经济" } },
  { id: "semis", name: { en: "Semiconductor Research", zh: "半导体研究" } }, { id: "learning", name: { en: "Things I’m Learning", zh: "正在学习" } }, { id: "personal", name: { en: "Personal Reflections", zh: "个人随想" } },
];
