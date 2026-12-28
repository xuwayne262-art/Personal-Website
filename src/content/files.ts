import { site, type L } from "@/config/site";
/**
 * What the Files app shows. Everything listed here is public. `src` is a file in
 * /public; `note` opens a Markdown note; `app` opens an app. A folder with no items is hidden.
 */
export interface FileItem { id: string; name: L; kind: "image" | "pdf" | "note" | "app" | "text"; src?: string; preview?: string; note?: string; app?: { id: "safari" | "about"; params?: Record<string, string> }; text?: L; size?: string }
export interface Folder { id: string; name: L; items: FileItem[] }
const all: Folder[] = [
  { id: "resume", name: { en: "Resume", zh: "简历" }, items: site.links.resume ? [{ id: "resume-pdf", name: { en: "Wayne Xu, Resume.pdf", zh: "Wayne Xu 简历.pdf" }, kind: "pdf", src: site.links.resume, preview: "/files/wayne-xu-resume.webp" }] : [] },
  { id: "projects", name: { en: "Projects", zh: "项目" }, items: [{ id: "case", name: { en: "UCSDPlans case study", zh: "UCSDPlans 案例介绍" }, kind: "app", app: { id: "safari", params: { tab: "case" } } }, { id: "demo", name: { en: "UCSDPlans demo", zh: "UCSDPlans 演示" }, kind: "app", app: { id: "safari", params: { tab: "demo" } } }] },
  { id: "research", name: { en: "Research", zh: "研究" }, items: [{ id: "dram", name: { en: "The DRAM market.md", zh: "DRAM 市场.md" }, kind: "note", note: "understanding-dram" }, { id: "hbm", name: { en: "High-bandwidth memory.md", zh: "高带宽内存.md" }, kind: "note", note: "why-hbm" }, { id: "four", name: { en: "Four questions.md", zh: "四个问题.md" }, kind: "note", note: "reading-a-market" }] },
  { id: "ucsdplans", name: { en: "UCSDPlans", zh: "UCSDPlans" }, items: [{ id: "s1", name: { en: "Home page.webp", zh: "首页.webp" }, kind: "image", src: "/files/ucsdplans-home.webp" }, { id: "s2", name: { en: "Course page.webp", zh: "课程页.webp" }, kind: "image", src: "/files/ucsdplans-course.webp" }, { id: "s3", name: { en: "Departments.webp", zh: "院系列表.webp" }, kind: "image", src: "/files/ucsdplans-courses.webp" }] },
  { id: "experiments", name: { en: "Experiments", zh: "实验" }, items: [{ id: "colophon", name: { en: "How this site is made.txt", zh: "本站是怎么做的.txt" }, kind: "text", text: {
    en: "This site is one page.\n\nThe devices are original 3D models built to Apple’s published dimensions. Their shadows were path-traced once in Blender and saved as a small image, so the desk stays light enough for a phone.\n\nThe iPad and iPhone screens are not pictures. They are ordinary HTML, projected onto the glass with the same perspective as the camera. That is why the text stays sharp, and why you can select it.\n\nThe floating panels are real refracting glass, drawn behind the text. The music was written in code.\n\nMade with Next.js, React, three.js and Blender. I directed it; AI wrote most of the code and shaped the models.",
    zh: "整个网站只有一个页面。\n\n设备是按照 Apple 公布的尺寸制作的原创 3D 模型。阴影在 Blender 中通过光线追踪计算一次，存成一张小图，因此手机也能流畅显示。\n\niPad 和 iPhone 的屏幕不是图片，而是普通的 HTML，按照镜头的透视投影到玻璃上。所以文字始终清晰，也可以选中。\n\n悬浮面板是真正会折射的玻璃，绘制在文字后面。音乐由代码生成。\n\n使用 Next.js、React、three.js 与 Blender 制作。由我提出想法并把关，AI 写了大部分代码并制作了模型。" } }] },
];
export const fileTree = () => all.filter((f) => f.items.length);
