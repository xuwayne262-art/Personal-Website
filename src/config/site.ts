/**
 * Everything personal on the site lives in this file.
 *
 * Text is written twice, { en, zh }. A link left as an empty string hides every
 * button, icon and menu item that would have used it, so nothing on the site
 * can point at something that does not exist yet.
 */
export type L = { en: string; zh: string };

export const site = {
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",

  person: {
    name: "Wayne Xu",
    monogram: "WX",
    /** Photo for the name card, 3:4 upright. Empty shows the WX monogram. */
    headshot: "/img/wayne.jpg",
    /** The same photo cropped square, for the small round pictures. */
    avatar: "/img/wayne-square.jpg",
    location: { en: "San Diego, California", zh: "加利福尼亚州 圣迭戈" } as L,
    timeZone: "America/Los_Angeles",
    school: { en: "UC San Diego", zh: "加州大学圣迭戈分校" } as L,
    schoolLong: { en: "University of California San Diego", zh: "加州大学圣迭戈分校" } as L,
    major: { en: "Business Economics", zh: "商业经济学" } as L,
    minor: { en: "General Biology", zh: "普通生物学" } as L,
    role: { en: "Founder and developer of UCSDPlans", zh: "UCSDPlans 创始人与开发者" } as L,
  },

  intro: {
    en: [
      "hey, i’m wayne.",
      "i study business economics and biology at uc san diego.",
      "i built ucsdplans to make choosing classes a little easier. more than 1,000 students used it within its first month.",
      "i’m interested in artificial intelligence, financial markets, and building products that solve problems i experience myself.",
      "i like to brainstorm, and i work with ai the whole way through. this website started as a conversation with it.",
      "lately, i’ve been following the semiconductor industry and learning piano.",
    ],
    zh: [
      "你好，我是 Wayne。",
      "我在加州大学圣迭戈分校读商业经济学，辅修生物学。",
      "我做了 UCSDPlans，想让选课这件事简单一点。上线第一个月，就有 1,000 多名学生用过它。",
      "我对人工智能和金融市场感兴趣，也喜欢做产品，去解决自己真实遇到的问题。",
      "我喜欢头脑风暴，也习惯全程和 AI 一起工作。这个网站就是从和它的一次对话开始的。",
      "最近在关注半导体行业，也在学钢琴。",
    ],
  },

  links: {
    ucsdplans: "https://ucsdplans.com",
    github: "https://github.com/xuwayne262-art",
    /** e.g. "https://www.linkedin.com/in/…". Empty hides the LinkedIn app and buttons. */
    linkedin: "https://www.linkedin.com/in/junwei-xu-364695339",
    /** Empty hides the Spotify app, its panel and its links. */
    spotify: "https://open.spotify.com/user/31oqnraozwmqz7uc4dhtvsbxahre",
    /** Empty hides the Instagram app. */
    instagram: "https://www.instagram.com/hereswaynex/",
    /** The contact address already published on ucsdplans.com/about. */
    email: "xuwayne262@gmail.com",
    /** Printed from the /resume page by tools/resume.mjs. Run it again after changing anything it shows, or put your own PDF here. */
    resume: "/files/wayne-xu-resume.pdf",
  },

  /** The playlist in the Spotify panel: the id is the part of its link after /playlist/. */
  playlist: { id: "33T72PHj2Zqp0lQVQX5LcF", name: "Party Hits Cust0m M1x" },

  /** The Photos app. Put each picture in /public/photos with a square "-thumb" copy beside it. */
  photos: [
    { id: "snowboard", name: { en: "Snowboarding", zh: "单板滑雪" }, alt: { en: "Standing on a ski slope in black gear and a helmet, holding a snowboard upright", zh: "身穿黑色雪服、戴着头盔，在雪道上扶着一块单板" } },
    { id: "fog", name: { en: "Fog over the slopes", zh: "雪道上的雾" }, alt: { en: "Low cloud over a pine-covered mountain with a ski run below", zh: "低云笼罩着长满松树的山，下方是一条雪道" } },
  ] as { id: string; name: L; alt: L }[],

  github: {
    user: "xuwayne262-art",
    /** Repositories the GitHub app leaves out. They stay as visible on github.com as they were. */
    hidden: ["AIArchive", "triton-path-ai"],
  },

  /** Newest first. Shown in About Me, LinkedIn, Quick View and the résumé. An empty `to` reads "Present". */
  experience: [
    { role: { en: "Founder and developer", zh: "创始人与开发者" }, org: { en: "UCSDPlans", zh: "UCSDPlans" }, kind: { en: "Self-employed", zh: "自主创业" }, from: "2025-05", to: "", place: { en: "San Diego, remote", zh: "圣迭戈，远程" },
      did: { en: "Created a course planning platform for UC San Diego students. More than 1,000 people used it in its first month.", zh: "为 UC San Diego 学生打造选课规划平台，上线首月用户超过 1,000 人。" }, skill: { en: "Forward deployed engineering", zh: "前线部署工程（FDE）" } },
    { role: { en: "Assistant", zh: "助理" }, org: { en: "Guotai Haitong Securities", zh: "国泰海通证券" }, kind: { en: "Internship", zh: "实习" }, from: "2026-08", to: "2026-10", place: { en: "Shanghai", zh: "上海" },
      did: { en: "Supported company screening and due diligence in the semiconductor sector.", zh: "协助半导体行业的公司筛选与尽职调查。" }, skill: { en: "Information and industry research", zh: "信息研究与行业研究" } },
    { role: { en: "Research assistant", zh: "研究助理" }, org: { en: "ZheShang Securities", zh: "浙商证券" }, kind: { en: "Internship", zh: "实习" }, from: "2025-08", to: "2025-10", place: { en: "Shenzhen", zh: "深圳" },
      did: { en: "Helped keep track of clients.", zh: "协助跟进客户。" } },
    { role: { en: "Member", zh: "队员" }, org: { en: "iGEM", zh: "iGEM 国际基因工程机器大赛" }, kind: { en: "Part-time", zh: "兼职" }, from: "2022-09", to: "2023-11", place: { en: "Paris, hybrid", zh: "巴黎，混合办公" },
      did: { en: "Gold medalist.", zh: "获得金牌。" } },
  ] as { role: L; org: L; kind: L; from: string; to: string; place: L; did: L; skill?: L }[],

  interests: [
    { en: "Entrepreneurship", zh: "创业" }, { en: "Artificial intelligence", zh: "人工智能" },
    { en: "Software development", zh: "软件开发" }, { en: "Financial markets", zh: "金融市场" },
    { en: "Equity research", zh: "股票研究" }, { en: "Semiconductor manufacturing", zh: "半导体制造" },
    { en: "DRAM and HBM", zh: "DRAM 与 HBM" }, { en: "Economics", zh: "经济学" },
    { en: "Product development", zh: "产品开发" }, { en: "Photography", zh: "摄影" },
    { en: "Traveling", zh: "旅行" }, { en: "Skiing", zh: "滑雪" }, { en: "Piano", zh: "钢琴" }, { en: "Fitness", zh: "健身" },
  ] as L[],

  skills: ["Python", "SQL", "Excel", "TypeScript", "React", "Next.js", "Supabase"],
  skillsNote: { en: "AI-assisted development", zh: "AI 辅助开发" } as L,

  ucsdplans: {
    tagline: { en: "A course planner for UC San Diego students.", zh: "为 UC San Diego 学生做的选课规划工具。" } as L,
    reach: { en: "More than 1,000 users in its first month", zh: "上线首月用户超过 1,000 人" } as L,
    independence: {
      en: "UCSDPlans is an independent, student-created website and is not affiliated with UC San Diego.",
      zh: "UCSDPlans 是学生独立制作的网站，与 UC San Diego 无隶属关系。",
    } as L,
  },

  disclaimer: {
    en: "An independent personal portfolio. Not affiliated with or endorsed by Apple Inc. or UC San Diego. Product names and marks belong to their owners.",
    zh: "这是独立的个人作品集，与 Apple Inc. 及 UC San Diego 没有隶属或背书关系。相关产品名称与商标归各自所有者所有。",
  } as L,
};

/**
 * Wallpapers. "Black" is the default. To use your own photograph, put it in
 * /public/wallpapers and add a line such as
 *   { id: "sunset", name: { en: "Sunset", zh: "日落" }, css: "url(/wallpapers/sunset.jpg) center/cover" }
 */
export const wallpapers: { id: string; name: L; css: string }[] = [
  { id: "black", name: { en: "Black", zh: "纯黑" }, css: "#000000" },
  { id: "graphite", name: { en: "Graphite", zh: "石墨" }, css: "#17181a" },
  { id: "navy", name: { en: "Deep Navy", zh: "深海蓝" }, css: "#0b1524" },
  { id: "fog", name: { en: "Fog", zh: "雾" }, css: "linear-gradient(rgba(10,18,32,.34),rgba(10,18,32,.12) 45%,rgba(6,10,18,.4)), url(/wallpapers/fog.jpg) center 72%/cover" },
  { id: "paper", name: { en: "Paper", zh: "纸白" }, css: "#d9d9dc" },
];

/** Shown in the Stocks app and on the desk monitor. `rotate` puts a company on the monitor. */
export const watchlist: { symbol: string; name: string; zh: string; exchange: "NASDAQ" | "NYSE" | "KRX"; currency: "USD" | "KRW"; rotate?: boolean; about: L }[] = [
  { symbol: "NVDA", name: "NVIDIA", zh: "英伟达", exchange: "NASDAQ", currency: "USD", rotate: true, about: { en: "Designs GPUs and the systems around them, and is the largest buyer of high-bandwidth memory.", zh: "设计 GPU 及其配套系统，也是高带宽内存最大的买家。" } },
  { symbol: "MU", name: "Micron Technology", zh: "美光科技", exchange: "NASDAQ", currency: "USD", rotate: true, about: { en: "Makes DRAM, NAND and HBM. The only one of the three large DRAM makers based in the United States.", zh: "生产 DRAM、NAND 与 HBM，是三大 DRAM 厂商中唯一的美国公司。" } },
  { symbol: "000660.KS", name: "SK hynix", zh: "SK 海力士", exchange: "KRX", currency: "KRW", rotate: true, about: { en: "Korean memory maker. Built the first HBM with AMD in 2013 and supplies it to AI accelerator makers.", zh: "韩国存储厂商。2013 年与 AMD 一起做出首款 HBM，现为 AI 加速器厂商供货。" } },
  { symbol: "005930.KS", name: "Samsung Electronics", zh: "三星电子", exchange: "KRX", currency: "KRW", rotate: true, about: { en: "Makes memory, logic chips, displays and phones, and runs a contract chip foundry.", zh: "业务涵盖存储、逻辑芯片、显示屏与手机，并经营晶圆代工。" } },
  { symbol: "AMD", name: "AMD", zh: "超威半导体", exchange: "NASDAQ", currency: "USD", rotate: true, about: { en: "Designs CPUs, GPUs and data-center accelerators, manufactured mainly by TSMC.", zh: "设计 CPU、GPU 与数据中心加速器，主要由台积电代工。" } },
  { symbol: "AAPL", name: "Apple", zh: "苹果", exchange: "NASDAQ", currency: "USD", about: { en: "Designs the iPhone, iPad, Mac and the chips inside them.", zh: "设计 iPhone、iPad、Mac 以及其中的芯片。" } },
  { symbol: "MSFT", name: "Microsoft", zh: "微软", exchange: "NASDAQ", currency: "USD", about: { en: "Software, the Azure cloud, and one of the largest builders of AI data centers.", zh: "软件、Azure 云服务，也是 AI 数据中心最大的建设者之一。" } },
  { symbol: "TSLA", name: "Tesla", zh: "特斯拉", exchange: "NASDAQ", currency: "USD", about: { en: "Electric vehicles, batteries and energy storage.", zh: "电动汽车、电池与储能。" } },
  { symbol: "TSM", name: "TSMC", zh: "台积电", exchange: "NYSE", currency: "USD", rotate: true, about: { en: "The largest contract chip manufacturer. TSM is its New York listed depositary receipt.", zh: "全球最大的晶圆代工厂。TSM 为其在纽约上市的存托凭证。" } },
];
