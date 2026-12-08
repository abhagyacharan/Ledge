/**
 * Copy, links and demo data for the public site: /welcome (signed-out visitors see it at /) and
 * /install. Kept in one place so wording can change without touching the layout. Every product
 * fact here must stay true to the app; the briefs that list them are
 * docs/design/prompts/site-redesign.md and docs/design/prompts/site-install.md.
 */
import type { IconName } from "./components/icons";

export const SITE_LINKS = {
  signIn: "/sign-in",
  start: "/sign-up",
  install: "/install",
  /** The pages below come with feat/going-public (Sprint 2); until it is merged they answer 404. */
  pricing: "/pricing",
  terms: "/terms",
  privacy: "/privacy",
  refunds: "/refunds",
  contact: "/contact",
  /** Premium is bought from Settings once signed in (feat/going-public). */
  upgrade: "/settings/billing",
  /** "Open Ledge" for people who already have an account: Home when signed in. */
  app: "/",
  github: "https://github.com/abhagyacharan/Ledge",
  portfolio: "https://abhagyacharan.xyz",
  builtBy: "Bhagya Charan Aela",
} as const;

/**
 * The prices and limits. They must match src/config/legal.ts on feat/going-public (PREMIUM_PRICE,
 * FREE_PLANS_PER_MONTH, FREE_VOICE_PER_MONTH). The yearly price is O's (2026-12-03);
 * billing on that branch has no yearly plan yet and needs one to match.
 */
/** Premium in whole rupees; the pricing cards roll between these with NumberFlow. */
const PREMIUM_RS = 89;
/** Yearly Premium (O, 2026-12-03): ₹799 a year, about ₹67 a month. */
const YEARLY_RS = 799;

export const PRICING = {
  premiumRs: PREMIUM_RS,
  yearlyRs: YEARLY_RS,
  premium: `₹${PREMIUM_RS}`,
  yearly: `₹${YEARLY_RS}`,
  yearlyPerMonth: `₹${Math.round(YEARLY_RS / 12)}`,
  freePlans: 3,
  freeVoice: 30,
} as const;

/** The nav's links. On /install the section links point back to the home page. */
export const NAV_SECTIONS = [
  { id: "tour", label: "Product" },
  { id: "capture", label: "Capture" },
  { id: "pricing", label: "Pricing" },
  { id: "faq", label: "FAQ" },
] as const;

/* ---------------- Hero ---------------- */

/**
 * The hero callouts. They repeat the demo data in the hero screenshot (public/site/phone-home.png,
 * taken 2026-12-03 with a ₹35,000 cycle budget); update them whenever the screenshots are retaken.
 */
export const HERO_CALLOUTS = {
  reminder: { title: "Pay electricity bill", actions: ["Done", "Snooze"] },
  safeToSpend: { perDay: "₹750", left: "₹20,258" },
} as const;

/* ---------------- Product tour ---------------- */

export type TourShot = { src: string; alt: string };
export type TourTab = {
  label: string;
  heading: [before: string, italic: string, after: string];
  line: string;
  points: { icon: IconName; text: string }[];
  url: string;
  laptop: TourShot;
  phone: TourShot;
};

export const TOUR: readonly TourTab[] = [
  {
    label: "Tasks & Plans",
    heading: ["Write it once. Ledge ", "keeps", " track."],
    line: "Quick add, clear views, repeats and reminders, and plans for the bigger goals.",
    points: [
      { icon: "zap", text: "“pay rent tomorrow 5pm #home p1” fills itself in" },
      { icon: "listChecks", text: "Today with overdue first, Upcoming, lists with progress" },
      { icon: "repeat", text: "Repeats and routines, with an end date if you want one" },
      { icon: "bell", text: "Reminders on your phone, with Done and Snooze" },
      { icon: "target", text: "Plans: describe a goal and get the steps, checked by you first" },
      { icon: "search", text: "Ctrl K finds any task or payment" },
    ],
    url: "Ledge · Tasks",
    laptop: {
      src: "/site/laptop-tasks.png",
      alt: "Ledge on a laptop: the Tasks overview with what's due today, overdue, the next 7 days, the plan and the lists with their progress",
    },
    phone: {
      src: "/site/phone-plans.png",
      alt: "Ledge on a phone: Plans, with the Start freelancing plan, its progress and what's next",
    },
  },
  {
    label: "Money",
    heading: ["Know what's ", "safe", " to spend."],
    line: "One tracker shaped like a real budgeting sheet, with the daily number on top.",
    points: [
      {
        icon: "calendar",
        text: "Count by calendar month or by salary cycle, whichever fits your pay",
      },
      {
        icon: "pie",
        text: "Income, EMIs and loans, expenses and investments, by month or year",
      },
      {
        icon: "repeat",
        text: "Rent, salary and subscriptions come back each month for you to confirm",
      },
      { icon: "search", text: "Spots your subscriptions and their yearly total" },
      { icon: "bell", text: "Bill and EMI reminders with Paid and Snooze" },
      { icon: "rupee", text: "“₹750 a day until salary”, after EMIs and bills still due" },
    ],
    url: "Ledge · Money",
    laptop: {
      src: "/site/laptop-money.png",
      alt: "Ledge on a laptop: the money summary for the salary cycle, with safe to spend, the cash-flow chart and where the money went",
    },
    phone: {
      src: "/site/phone-money.png",
      alt: "Ledge on a phone: the money summary for the salary cycle, with net savings and a repeating expense it spotted",
    },
  },
  {
    label: "Journal",
    heading: ["The day writes ", "half", " of it."],
    line: "One private page per day, with what you did and spent already there.",
    points: [
      { icon: "circleCheck", text: "Tasks done and money spent, filled in for you" },
      { icon: "zap", text: "A streak for the days you write, with the last two weeks at a glance" },
      { icon: "smile", text: "An optional mood, from Rough to Great" },
      { icon: "calendar", text: "A day picker to go back to any page" },
      { icon: "lock", text: "A PIN lock for the journal, if you want one" },
    ],
    url: "Ledge · Journal",
    laptop: {
      src: "/site/laptop-journal.png",
      alt: "Ledge on a laptop: today's journal page with the day's facts, the mood and a few lines written",
    },
    phone: {
      src: "/site/phone-journal.png",
      alt: "Ledge on a phone: today's journal page with the day's facts, the mood and a few lines written",
    },
  },
];

/* ---------------- Capture demo ---------------- */

export type VoiceCardType = "expense" | "emi" | "list" | "task";

export type VoiceExample = {
  short: string;
  said: string;
  addLabel: string;
  toast: string;
  cards: {
    kind: string;
    title: string;
    type: VoiceCardType;
    /** Fields; `guessed` marks the ones Ledge filled in by itself, `repeat` a repeat rule. */
    fields: { value: string; guessed?: boolean; repeat?: boolean }[];
  }[];
};

export const VOICE_EXAMPLES: readonly VoiceExample[] = [
  {
    short: "Petrol + EMI",
    said: "Spent 500 on petrol today and paid the bike loan EMI",
    addLabel: "Add 2",
    toast: "Added 1 expense and marked 1 EMI paid",
    cards: [
      {
        kind: "Expense",
        title: "Petrol",
        type: "expense",
        fields: [
          { value: "₹500" },
          { value: "Transportation", guessed: true },
          { value: "UPI", guessed: true },
          { value: "Today" },
        ],
      },
      {
        kind: "EMI paid",
        title: "Bike loan",
        type: "emi",
        fields: [{ value: "₹7,000", guessed: true }, { value: "Mark paid today" }],
      },
    ],
  },
  {
    short: "Photography list",
    said: "Create a list called Photography and add two tasks: take 5 photos of the sun, and click 10 photos of the moon today.",
    addLabel: "Add 3",
    toast: "Added 1 list and 2 tasks",
    cards: [
      { kind: "New list", title: "Photography", type: "list", fields: [{ value: "2 tasks" }] },
      {
        kind: "New task",
        title: "Take 5 photos of the sun",
        type: "task",
        fields: [{ value: "Photography" }, { value: "No date", guessed: true }],
      },
      {
        kind: "New task",
        title: "Click 10 photos of the moon",
        type: "task",
        fields: [{ value: "Photography" }, { value: "Today" }],
      },
    ],
  },
  {
    short: "Vitamin D3",
    said: "Take vitamin D3 every day from today",
    addLabel: "Add 1",
    toast: "Added 1 task",
    cards: [
      {
        kind: "New task",
        title: "Take vitamin D3",
        type: "task",
        fields: [{ value: "General" }, { value: "Today" }, { value: "Every day", repeat: true }],
      },
    ],
  },
];

/** The demo's pretend "today" (Fri, 13 Nov 2026) and lists, fed to the real quick-add parser. */
export const DEMO_TODAY = "2026-11-13";
export const DEMO_LISTS = [
  { id: "general", name: "General" },
  { id: "home", name: "Home" },
  { id: "freelance", name: "Freelance" },
  { id: "health", name: "Health" },
  { id: "open-source", name: "Open source" },
];
export const TYPE_EXAMPLES = [
  { short: "Call mom", text: "call mom sunday 7pm" },
  { short: "Bike insurance", text: "renew bike insurance monday #home p2" },
  { short: "Send invoice", text: "send invoice friday #freelance p1" },
] as const;

/* ---------------- What's next (no dates, ever) ---------------- */

export const NEXT_UP = [
  {
    title: "Bank SMS to Ledge",
    text: "Forward bank and UPI messages. Ledge reads the amount, payee and date into a To review pile. Nothing is saved until you confirm, and a payment never counts twice.",
  },
  { title: "Share into Ledge", text: "On Android, share any message or text straight into Ledge." },
  {
    title: "Statement import",
    text: "Drop a bank statement (CSV or Excel). Ledge maps the columns and skips what's already there.",
  },
] as const;

export const AFTER_THAT = [
  {
    title: "Net worth",
    text: "Investments and balances minus what's left on loans, month by month.",
  },
  { title: "Daily plan", text: "“Plan today” in the morning, “Close the day” at night." },
  { title: "Habits", text: "Streaks, “4 of 7 this week” and a heatmap of your year." },
  { title: "On This Day", text: "Your journal page from a month and a year ago." },
  {
    title: "Weekly review",
    text: "Every Sunday: tasks, routines, money and moods, with space to write.",
  },
] as const;

/* ---------------- Private by design ---------------- */

export const TRUST: readonly { icon: IconName; text: string }[] = [
  { icon: "shield", text: "Your data is yours. Never sold or shown to anyone." },
  { icon: "download", text: "Export everything: JSON, CSV and PDF." },
  { icon: "trash", text: "Delete your account and everything goes." },
  { icon: "database", text: "Backed up every night." },
  { icon: "circleCheck", text: "AI only when you use it. Nothing is saved until you check it." },
];

/* ---------------- FAQ ---------------- */

export type Faq = { q: string; a: string; link?: { href: string; label: string } };

export const FAQS: readonly Faq[] = [
  {
    q: "Who is Ledge for?",
    a: "Anyone who wants their tasks, money and journal in one private place and opens it many times a day. It's built for one person, not a team.",
  },
  {
    q: "Is it free?",
    a: `Yes. Everything in Ledge is free. The two AI features have monthly limits on Free (${PRICING.freePlans} plans, ${PRICING.freeVoice} voice captures). Premium removes them for ${PRICING.premium} a month or ${PRICING.yearly} a year.`,
  },
  {
    q: "Who can see my data?",
    a: "Your tasks, money and journal are private to your account. They're never sold or shown to anyone. See the Privacy page for exactly what is stored and where.",
  },
  {
    q: "Does the AI see my words?",
    a: "Only when you use voice capture or Plans. Then what you say or type, with a little context, goes to Groq, the AI service Ledge uses, to be understood. Ledge saves only what you choose to add.",
  },
  {
    q: "Does voice capture listen all the time?",
    a: "No. It listens only while you hold the + button, and Ledge never stores the audio.",
  },
  {
    q: "Will it remind me on my phone?",
    a: "Yes, with notifications even when Ledge is closed, on Android and on desktop. On iPhone, add Ledge to your Home Screen first.",
    link: { href: SITE_LINKS.install, label: "How to install" },
  },
  {
    q: "What if I delete something by mistake?",
    a: "Every delete shows Undo for 6 seconds, and Trash keeps things for 30 days.",
  },
  {
    q: "Can I get my data out?",
    a: "All of it: JSON, CSV and PDF reports. You can also delete your account and everything with it.",
  },
  {
    q: "Can I cancel Premium?",
    a: "Any time, from Settings. Premium stays on until the end of the month or year you paid for. See Refunds for the details.",
  },
];

/* ---------------- Install page ---------------- */

export type Platform = "android" | "ios";

export type InstallStep = {
  title: string;
  /** "{url}" is replaced by the site's address. */
  detail: string;
  /** What the step's picture shows; the alt text and the empty slot's caption. */
  shot: string;
  /** The placeholder's icon until a real screenshot is in. */
  icon: IconName | "app";
  /** Where to tap, as a percentage of the screenshot (x from the left, y from the top). */
  tap: { x: number; y: number };
  /**
   * O's real screenshot (taken 2026-12-09 on his iPhone and Android phone, dark mode, resized to
   * 738 px wide), in public/site/install/. Without one the frame shows a labelled empty slot and
   * no tap ring.
   */
  src?: string;
};

export const INSTALL: Record<
  Platform,
  { label: string; note: string; steps: readonly InstallStep[] }
> = {
  android: {
    label: "Android",
    note: "Chrome may also offer Install at the bottom of the screen. That works too.",
    steps: [
      {
        title: "Open Ledge in Chrome, tap ⋮",
        detail: "Go to {url} in Chrome, then tap the ⋮ menu at the top right.",
        shot: "Chrome with Ledge loaded and the menu button",
        icon: "dotsVertical",
        tap: { x: 94.8, y: 7.5 },
        src: "/site/install/android-1.jpg",
      },
      {
        title: "Scroll the menu down",
        detail: "Install and create shortcut is near the bottom.",
        shot: "Chrome's menu, open",
        icon: "globe",
        tap: { x: 64.4, y: 89 },
        src: "/site/install/android-2.jpg",
      },
      {
        title: "Tap Install and create shortcut",
        detail: "On some phones it says Install app or Add to home screen.",
        shot: "Chrome's menu with Install and create shortcut",
        icon: "squarePlus",
        tap: { x: 67.6, y: 72.9 },
        src: "/site/install/android-3.jpg",
      },
      {
        title: "Tap Install",
        detail: "Not Create shortcut: Install gives Ledge its own window, without Chrome's bars.",
        shot: "The Install and create shortcut box",
        icon: "check",
        tap: { x: 50, y: 82.7 },
        src: "/site/install/android-4.jpg",
      },
      {
        title: "Find it on your home screen",
        detail: "Ledge is on your home screen and in your app drawer.",
        shot: "The home screen with the Ledge icon",
        icon: "app",
        tap: { x: 50, y: 49 },
        src: "/site/install/android-5.jpg",
      },
    ],
  },
  ios: {
    label: "iPhone",
    note: "Using Chrome on iPhone? Tap Share in the address bar, then Add to Home Screen.",
    steps: [
      {
        title: "Open Ledge in Safari, tap ≡",
        detail: "Go to {url} in Safari, then tap the ≡ button at the left of the address bar.",
        shot: "Safari with Ledge loaded and the page menu button",
        icon: "globe",
        tap: { x: 29, y: 93 },
        src: "/site/install/ios-1.jpg",
      },
      {
        title: "Tap Share",
        detail:
          "At the top of the menu. On older iOS, Share is the square with an arrow in the toolbar.",
        shot: "Safari's menu with Share",
        icon: "share",
        tap: { x: 32.5, y: 38.6 },
        src: "/site/install/ios-2.jpg",
      },
      {
        title: "Tap Add to Home Screen",
        detail: "Scroll down, or tap View More, if you don't see it straight away.",
        shot: "The Share sheet with Add to Home Screen",
        icon: "squarePlus",
        tap: { x: 39, y: 85.2 },
        src: "/site/install/ios-3.jpg",
      },
      {
        title: "Keep the name, tap Add",
        detail: "Leave the name as Ledge. If Open as Web App is shown, leave it on.",
        shot: "The Add to Home Screen sheet",
        icon: "check",
        tap: { x: 87.7, y: 11.5 },
        src: "/site/install/ios-4.jpg",
      },
      {
        title: "Open it from your Home Screen",
        detail: "The Ledge icon is there now. Tap it and Ledge opens full screen.",
        shot: "The Home Screen with the Ledge icon",
        icon: "app",
        tap: { x: 15.2, y: 13.1 },
        src: "/site/install/ios-5.jpg",
      },
    ],
  },
};

export const INSTALL_AFTER: readonly { icon: IconName; title: string; text: string }[] = [
  {
    icon: "bell",
    title: "Turn on reminders",
    text: "In Settings › Notifications. Then tick off or snooze tasks right from the notification.",
  },
  {
    icon: "phone",
    title: "Opens full screen",
    text: "No browser bars, and its own place in the app switcher.",
  },
  {
    icon: "laptop",
    title: "Same account everywhere",
    text: "Your laptop and phone show the same tasks, money and journal.",
  },
];

export const INSTALL_TROUBLE: readonly Faq[] = [
  {
    q: "I don't see Add to Home Screen.",
    a: "On iPhone, make sure you're in Safari (or Chrome on iOS 16.4 or later), not inside another app's browser such as Instagram or Gmail. Open the link in Safari first.",
  },
  {
    q: "I don't see Install app.",
    a: "Update Chrome, and make sure the page has fully loaded. You can always use Add to home screen from the ⋮ menu.",
  },
  {
    q: "Reminders don't arrive on iPhone.",
    a: "Open Ledge from the Home Screen icon, not from Safari, then turn reminders on in Settings › Notifications.",
  },
  {
    q: "How do I remove it?",
    a: "Long-press the icon and remove it, like any app. Your account and data stay safe.",
  },
];
