import type { L } from "@/config/site";
/**
 * Every claim here comes from Wayne's brief, the public pages of ucsdplans.com,
 * or the project's own README and source, read on December 27, 2026.
 */
export const caseStudy: { lead: L; numbers: { v: string; l: L }[]; sections: { h: L; p: L[]; list?: { h: L; p: L }[] }[] } = {
  lead: { en: "One place to see how a UC San Diego class has graded, who is teaching it, when it meets, and whether it fits your week.", zh: "把 UC San Diego 一门课的历史成绩、授课教师、上课时间，以及是否适合你的课表，放在同一个地方。" },
  numbers: [
    { v: "1,000+", l: { en: "users in the first month", zh: "上线首月用户" } },
    { v: "11,131", l: { en: "course and instructor grade records", zh: "条课程与教师成绩记录" } },
    { v: "8,377", l: { en: "catalog courses", zh: "门目录课程" } },
    { v: "30 min", l: { en: "between schedule checks", zh: "检查一次课表更新" } },
  ],
  sections: [
    { h: { en: "Why I built it", zh: "为什么做它" }, p: [
      { en: "I built UCSDPlans to make choosing classes a little easier. I like building products that solve problems I run into myself, and picking classes is one every student here has.", zh: "我做 UCSDPlans，是想让选课简单一点。我喜欢做能解决自己遇到的问题的产品，而选课是这里每个学生都会遇到的事。" } ] },
    { h: { en: "The problem", zh: "问题所在" }, p: [
      { en: "What a student needs to pick a class is public, but scattered. Sections and seats are in Class Planner. Descriptions and prerequisites are in the General Catalog. Past grades sit in the Associated Students archive. Requirements are on each college’s own pages.", zh: "选课需要的信息都是公开的，但很分散：课节与名额在 Class Planner，课程介绍与先修要求在 General Catalog，历史成绩在学生会档案，毕业要求则在各学院自己的页面。" },
      { en: "Comparing three classes can mean a dozen tabs, and none of those pages can tell you whether the three fit in one week.", zh: "比较三门课可能要开十几个标签页，而没有一个页面能告诉你它们能不能排进同一周。" } ] },
    { h: { en: "Product decisions", zh: "产品决策" }, p: [], list: [
      { h: { en: "Browse first, sign in later.", zh: "先浏览，后登录。" }, p: { en: "Course pages are open to anyone. The planner, academic history and housing ask you to sign in.", zh: "课程页面对所有人开放，课表规划、成绩记录和租房需要登录。" } },
      { h: { en: "Show the age of the data.", zh: "标明数据的时间。" }, p: { en: "Seat counts are never live, so each one carries the day it was taken, and old ones say so.", zh: "名额并非实时数据，因此每个数字都标注读取日期，过旧的会注明。" } },
      { h: { en: "A letter is history, not a promise.", zh: "字母等级是历史，不是承诺。" }, p: { en: "The grade on a course is its past average, and the page explains exactly how it is worked out.", zh: "课程上显示的等级是过去的平均成绩，页面会说明计算方法。" } },
      { h: { en: "Phones get their own layout.", zh: "手机有自己的布局。" }, p: { en: "Courses, week and map become three tabs, because three columns do not fit.", zh: "课程、周视图和地图变成三个标签页，因为三栏放不下。" } } ] },
    { h: { en: "How it is built", zh: "技术架构" }, p: [
      { en: "Next.js, React and TypeScript, deployed on Vercel, with Supabase for saved plans. The course data is not in the database. Scripts read UCSD’s public sources and write compact JSON files, so pages load from static files.", zh: "使用 Next.js、React 与 TypeScript，部署在 Vercel，用 Supabase 保存用户的课表。课程数据不在数据库里：脚本读取 UCSD 的公开来源，写成精简的 JSON 静态文件，页面直接加载。" },
      { en: "Every half hour a GitHub Action asks UCSD what changed. If a quarter’s schedule moved, it rebuilds that quarter, checks it, runs the tests, and only then publishes. A failed check publishes nothing.", zh: "每半小时，GitHub Action 会检查 UCSD 的更新。若某学期课表有变动，就重建该学期数据、校验并运行测试，全部通过才发布；任何一步失败都不会发布。" },
      { en: "Saved plans are filed under a salted hash of the student’s email, not the email itself.", zh: "保存的课表以加盐哈希后的邮箱为键，而不是邮箱本身。" } ] },
    { h: { en: "What it does", zh: "主要功能" }, p: [], list: [
      { h: { en: "Course planning.", zh: "课程规划。" }, p: { en: "A week view for this quarter and a four-year plan, saved to the student’s account and merged across devices.", zh: "提供本学期周视图和四年计划，保存在学生账号中，并可在多台设备间合并。" } },
      { h: { en: "Grade distributions.", zh: "成绩分布。" }, p: { en: "The share of each letter by course, instructor and term, from 2015 on.", zh: "按课程、教师与学期展示各等级占比，数据自 2015 年起。" } },
      { h: { en: "Professor information.", zh: "教师信息。" }, p: { en: "Who is teaching this quarter, what they have taught, and how those classes graded.", zh: "本学期由谁授课、教过哪些课，以及这些课的成绩情况。" } },
      { h: { en: "Schedule planning.", zh: "课表优化。" }, p: { en: "Sections that do not clash, walking times between back-to-back classes, and final exam times in view while choosing.", zh: "避开时间冲突，显示相邻课程间的步行时间，选课时就能看到期末考试时间。" } },
      { h: { en: "Plan with AI.", zh: "AI 辅助规划。" }, p: { en: "Describe the quarter you want in a sentence and it is turned into filters and sections, checked against the real schedule before anything is saved.", zh: "用一句话描述想要的学期，系统会转换为筛选条件与课节，并在保存前与真实课表核对。" } } ] },
    { h: { en: "Lessons from the data", zh: "数据给的教训" }, p: [
      { en: "Most of the hard problems were about what the data means, not how to show it. Three that are written into the code:", zh: "最难的问题大多在于理解数据的含义，而不是如何展示。以下三条已写进代码：" } ], list: [
      { h: { en: "“Waitlist only” does not mean cancelled.", zh: "“仅候补”不等于取消。" }, p: { en: "Reading it that way once hid 231 sections, all of CSE 11 among them.", zh: "曾经这样理解，导致 231 个课节被隐藏，其中包括 CSE 11 的全部课节。" } },
      { h: { en: "A dated meeting happens once.", zh: "带日期的安排只发生一次。" }, p: { en: "Two evening midterms used to appear as a lecture every Monday at 8 pm.", zh: "两场晚间期中考试曾被显示为每周一晚八点的讲座。" } },
      { h: { en: "One course can be listed many times.", zh: "一门课可能出现多次。" }, p: { en: "Topics courses arrive as one entry per topic. Keeping only the last one dropped 148 sections across 48 courses.", zh: "专题课每个主题各有一条记录。只保留最后一条，曾丢失 48 门课的 148 个课节。" } } ] },
  ],
};
