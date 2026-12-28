import type { L } from "@/config/site";
import type { AppId } from "@/store/ui";
/** An illustrative week, not a real schedule. day: 0 = Monday. Times are hours, 24h. */
export interface Ev { id: string; day: number[]; from: number; to: number; name: L; about: L; color: string; app?: { id: AppId; params?: Record<string, string>; label: L } }
export const week: Ev[] = [
  { id: "econ", day: [0, 2], from: 10, to: 10.84, color: "#3f8cff", name: { en: "Economics lecture", zh: "经济学讲座" }, about: { en: "Business Economics is my major.", zh: "我的专业是商业经济学。" }, app: { id: "notes", params: { note: "reading-a-market" }, label: { en: "Four questions about any company", zh: "了解一家公司的四个问题" } } },
  { id: "bio", day: [1, 3], from: 11, to: 12.34, color: "#35b46a", name: { en: "Biology coursework", zh: "生物学课程" }, about: { en: "General Biology is my minor.", zh: "我辅修普通生物学。" }, app: { id: "about", label: { en: "About me", zh: "关于我" } } },
  { id: "plans", day: [0, 1, 3], from: 14, to: 17, color: "#f5a524", name: { en: "Developing UCSDPlans", zh: "开发 UCSDPlans" }, about: { en: "The course planner I built for UC San Diego students.", zh: "我为 UC San Diego 学生做的选课工具。" }, app: { id: "safari", params: { tab: "case" }, label: { en: "Read the case study", zh: "阅读案例介绍" } } },
  { id: "semi", day: [2], from: 14, to: 16, color: "#9b6cf0", name: { en: "Semiconductor research", zh: "半导体研究" }, about: { en: "Mostly memory: DRAM, HBM and the companies that make them.", zh: "主要关注存储：DRAM、HBM 以及相关公司。" }, app: { id: "notes", params: { note: "why-hbm" }, label: { en: "Why high-bandwidth memory matters", zh: "高带宽内存为什么重要" } } },
  { id: "markets", day: [4], from: 9, to: 10, color: "#9b6cf0", name: { en: "Markets and news", zh: "行情与新闻" }, about: { en: "The companies on the desk monitor, and what is being written about them.", zh: "桌面显示器上的公司，以及相关报道。" }, app: { id: "stocks", label: { en: "Open Stocks", zh: "打开股市" } } },
  { id: "gym", day: [0, 2, 4], from: 18, to: 19.25, color: "#ff6a5e", name: { en: "Gym", zh: "健身" }, about: { en: "Fitness is a regular part of the week.", zh: "健身是每周的固定安排。" } },
  { id: "piano", day: [1, 4], from: 20, to: 21, color: "#e86aa6", name: { en: "Piano practice", zh: "练琴" }, about: { en: "Something I am learning.", zh: "正在学习中。" }, app: { id: "notes", params: { note: "currently-learning" }, label: { en: "What I’m currently learning", zh: "我正在学的东西" } } },
  { id: "travel", day: [5, 6], from: 9, to: 17, color: "#2bb3c0", name: { en: "Weekend travel", zh: "周末出行" }, about: { en: "Traveling, photography, and skiing in season.", zh: "旅行、摄影，雪季会去滑雪。" } },
];
