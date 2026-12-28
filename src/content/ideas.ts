import type { L } from "@/config/site";

/** The Ideas app. Two topics make one question; every pair has its own. Change them freely. */
export type TopicId = "ai" | "chips" | "markets" | "bio" | "piano" | "campus";
export const topics: { id: TopicId; name: L; c: string }[] = [
  { id: "ai", name: { en: "AI", zh: "AI" }, c: "#a98bff" }, { id: "chips", name: { en: "Chips", zh: "芯片" }, c: "#57b6ff" }, { id: "markets", name: { en: "Markets", zh: "市场" }, c: "#4fcf8a" },
  { id: "bio", name: { en: "Biology", zh: "生物" }, c: "#ff8f7a" }, { id: "piano", name: { en: "Piano", zh: "钢琴" }, c: "#ffcb45" }, { id: "campus", name: { en: "College", zh: "大学" }, c: "#ff9bd0" },
];
const asks: Record<string, L> = {
  "ai+chips": { en: "Memory is what AI chips wait for. What would a model look like if it were designed to forget well?", zh: "AI 芯片总在等内存。如果一个模型从设计之初就擅长遗忘，它会是什么样？" },
  "ai+markets": { en: "If everyone reads the same earnings call with the same model, where does a different opinion come from?", zh: "如果所有人都用同一个模型读同一场财报会，不同的观点从哪里来？" },
  "ai+bio": { en: "Evolution never wrote a plan. What could we make with AI if we didn’t write one either?", zh: "进化从来没有写过计划。如果我们也不写，能和 AI 一起做出什么？" },
  "ai+piano": { en: "A machine can play every note right the first time. So what is practice for?", zh: "机器第一次就能弹对每个音。那练习是为了什么？" },
  "ai+campus": { en: "If AI can explain any lecture, what should the hour in the room be for?", zh: "如果 AI 能讲明白任何一堂课，那坐在教室里的一小时该用来做什么？" },
  "chips+markets": { en: "Memory makers tend to expand at the same moment. What would it take to be the one that waits?", zh: "存储厂商常常同时扩产。要成为那个愿意等的人，需要什么？" },
  "chips+bio": { en: "A cell proofreads its DNA while copying it. What would a chip factory look like if it healed its own mistakes?", zh: "细胞一边复制 DNA 一边校对。如果芯片工厂也能自己修复错误，它会是什么样？" },
  "chips+piano": { en: "Fast memory adds lanes. A pianist has ten fingers. What do you do when you can’t add more lanes?", zh: "高速内存可以加宽通道，钢琴家只有十根手指。不能再加通道的时候，你会怎么办？" },
  "chips+campus": { en: "A popular class is like a chip factory: fixed seats, slow to expand, sudden demand. Who should get the last seat?", zh: "热门课就像芯片工厂：名额固定、扩张很慢、需求突然到来。最后一个名额该给谁？" },
  "markets+bio": { en: "A forest is sturdier when its species live differently. Does a market need people who disagree in the same way?", zh: "物种各有活法，森林才更稳固。市场是不是也同样需要意见不同的人？" },
  "markets+piano": { en: "If practice paid interest, would you still skip a day?", zh: "如果练琴有利息，你还会偷懒一天吗？" },
  "markets+campus": { en: "If seats in a class were traded, what would the most expensive one tell you about students?", zh: "如果课程名额可以交易，最贵的那一个会告诉你学生的什么？" },
  "bio+piano": { en: "Sleep helps your hands remember a piece. What else do we get better at by stopping?", zh: "睡眠能帮双手记住曲子。还有什么事，是停下来反而会进步的？" },
  "bio+campus": { en: "Your body rebuilds itself a little every day. What if a degree did too?", zh: "身体每天都在更新一点点。如果学位也这样呢？" },
  "piano+campus": { en: "Which would you prepare harder for: an exam nobody grades, or a recital nobody hears?", zh: "你会更认真准备哪一个：没人批改的考试，还是没人听的演奏会？" },
};
export const ask = (a: TopicId, b: TopicId) => asks[`${a}+${b}`] ?? asks[`${b}+${a}`];
export const pairs = Object.keys(asks).map((k) => k.split("+") as [TopicId, TopicId]);

export const aiLead: L = {
  en: "I bring the idea and decide what stays. AI helps me get from the idea to something I can touch. This website is the example: I described it, AI wrote most of the code and shaped the models, and I kept sending it back.",
  zh: "想法由我提出，去留由我决定，AI 帮我把想法变成摸得到的东西。这个网站就是例子：我来描述，AI 写了大部分代码并制作了模型，我再一遍遍提出修改。",
};
export const aiHabits: { h: L; p: L }[] = [
  { h: { en: "Start with a feeling", zh: "从感觉开始" }, p: { en: "The first request for this site was a white desk seen as if through a headset, with an iPad that really works.", zh: "这个网站最初的要求，是一张像戴着头显看到的白色书桌，上面有一台真正能用的 iPad。" } },
  { h: { en: "Say what is off", zh: "指出哪里不对" }, p: { en: "The playlist and the AirPods looked like two things, so they became one. The car crowded its neighbors, so the desk was rearranged.", zh: "歌单和 AirPods 看起来像两样东西，于是合成了一个。小车和旁边的东西太挤，于是重新布置了桌面。" } },
  { h: { en: "Leave room for its ideas", zh: "给它留出想象的空间" }, p: { en: "I asked for a rocket and a car you can drive. I also asked it to use its own imagination, and it came back with lights you can turn off and a pencil that draws on the desk.", zh: "我要了火箭和能开的小车，也请它发挥自己的想象力，于是有了可以关掉的灯，和能在桌上画画的笔。" } },
  { h: { en: "Check it against something real", zh: "用真实的东西来核对" }, p: { en: "On UCSDPlans, AI only helps read what a student asks for. The classes come from UCSD’s published schedule, and every change is checked against it before it is saved.", zh: "在 UCSDPlans 里，AI 只帮忙读懂学生的需求。课程来自 UCSD 公布的课表，每次改动都先核对，再保存。" } },
];
/** Things on the desk that came out of it, with a button that goes there. */
export const aiMade: { to: "rocket" | "car" | "pencil"; ask: L; go: L }[] = [
  { to: "rocket", ask: { en: "A rocket that launches, then comes back down", zh: "一枚能发射、再飞回来的火箭" }, go: { en: "See the launch", zh: "看发射" } },
  { to: "car", ask: { en: "A car you can drive, with doors that open", zh: "一辆能开、车门能打开的小车" }, go: { en: "Look at the car", zh: "看小车" } },
  { to: "pencil", ask: { en: "Something nobody expects a desk to do", zh: "一件没人想到书桌能做的事" }, go: { en: "Draw on the desk", zh: "在桌上画画" } },
];
