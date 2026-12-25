'use client';

import { BrandLogo } from '@barakah/ui/brand';
import { Button } from '@barakah/ui/components/ui/button';
import { LanguageSwitcher } from '@barakah/ui/language-switcher';
import { useI18n } from '@barakah/ui/i18n/client';
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  BookOpen,
  Check,
  ChevronDown,
  ClipboardList,
  Cloud,
  Code2,
  Cpu,
  CreditCard,
  Heart,
  Landmark,
  ShieldAlert,
  TrendingUp,
  UsersRound,
} from '@barakah/ui/icons';
import Link from 'next/link';
import { useId, useState } from 'react';
import { LandingCalculator } from './landing-calculator';

const REPOSITORY = 'https://github.com/vendocker/barakah-budget';

const FAQ = {
  bn: [
    [
      '“আমার আয় তো কম, জমানো সম্ভব না”',
      'শুরু হয় ছোট থেকে। অ্যাপ দেখায় কোন খরচটা শখের, সেখান থেকে মাসে ৳৫০০ বাঁচানোও শুরু।',
    ],
    [
      '“হিসাব রাখা অনেক ঝামেলা”',
      'দিনে ২ মিনিট, খরচ লিখে দিলেই হলো। রোজ লেখা আর রাতের রিমাইন্ডার শিগগিরই আসছে।',
    ],
    [
      '“আমার টাকার তথ্য কার কাছে যাবে?”',
      'কারও কাছে বিক্রি হয় না, বিজ্ঞাপনে ব্যবহার হয় না। তবে সার্ভার যিনি চালান, তিনি চাইলে তথ্য পড়তে পারেন। তাই চাইলে নিজের সার্ভারে রাখুন, কোড সবার দেখার জন্য খোলা।',
    ],
    [
      '“এখানে কি সুদের কিছু আছে?”',
      'না। অ্যাপ আপনার টাকা রাখে না, শুধু হিসাব রাখে। কোনো সুদ, কোনো লুকানো চার্জ নেই।',
    ],
    [
      '“পরিবারের সবাই কি ব্যবহার করতে পারবে?”',
      'হ্যাঁ। সঙ্গীকে আমন্ত্রণ দিন, সংসারের হিসাব দুজনে একসাথে লিখুন।',
    ],
  ],
  en: [
    [
      '“My income is low. I cannot save.”',
      'Start small. The app helps you notice discretionary spending; even saving ৳500 a month is a start.',
    ],
    [
      '“Keeping accounts is too much work.”',
      'About two minutes a day to write down what you spent. Daily entries and an evening reminder are coming soon.',
    ],
    [
      '“Who can see my financial information?”',
      'It is not sold or used for advertising. Whoever runs the server can technically read the records, so you may prefer to run your own. The code is public.',
    ],
    [
      '“Is there interest in this app?”',
      'No. The app does not hold your money; it records your accounts. There is no interest or hidden charge.',
    ],
    [
      '“Can everyone in my family use it?”',
      'Yes. Invite your partner to record household finances together.',
    ],
  ],
} as const;

const JOURNEY = {
  bn: [
    ['সঞ্চয়ের অভ্যাস', 'প্রথম লক্ষ্য: ১ মাসের খরচ জমানো'],
    ['জরুরি তহবিল', '৩ থেকে ৬ মাসের খরচ আলাদা রাখা'],
    ['শেখা', 'ব্যাংকিং, অর্থনীতি, হালাল বিনিয়োগ, টাকা কোথায় নিরাপদ'],
    ['ছোট বিনিয়োগ আর ব্যবসা', 'সঞ্চয়ের অংশ দিয়ে হাতে-কলমে শেখা'],
    ['অর্থনৈতিক স্বাধীনতা', 'আয় বন্ধ হলেও ভয় নেই'],
  ],
  en: [
    ['Build a saving habit', 'First goal: save one month of expenses'],
    ['Build an emergency fund', 'Set aside three to six months of expenses'],
    ['Learn', 'Banking, economics, halal investing and keeping money safe'],
    ['Small investment and business', 'Learn through hands-on practice with part of your savings'],
    ['Financial independence', 'Feel more prepared if income stops'],
  ],
} as const;

const PRACTICES = {
  bn: [
    ['ভেবে খরচ', 'কেনার আগে জরুরি, প্রয়োজনীয় না শখের? অপচয় চোখে পড়ে।'],
    ['হালাল আয়ের হিসাব', 'সব আয় এক জায়গায়। কোনো সুদ বা লুকানো খরচ নেই।'],
    ['সাদাকা', 'সঞ্চয়ের একটা অংশ আলাদা খাতে, যাতে দেওয়াটাও অভ্যাস হয়।'],
    ['সংসারের হিসাব একসাথে', 'স্বামী-স্ত্রী একই হিসাবে। নিজের আলাদা হিসাবও থাকে।'],
  ],
  en: [
    ['Spend with intention', 'Pause before buying: a need, a necessity or a want? Notice waste.'],
    [
      'Track halal income',
      'Bring income into one clear picture, without interest-based projections.',
    ],
    ['Sadaqah', 'Set aside a part of your savings so giving can become a habit.'],
    [
      'Household finances together',
      'Partners can share a household ledger and keep personal accounts too.',
    ],
  ],
} as const;

const RISKS = {
  bn: [
    {
      title: 'ব্যাংকের খেলাপি ঋণ',
      value: '৳৬,২৭,৪০৪ কোটি',
      detail: 'সেপ্টেম্বর ২০২৬-এ খেলাপি ঋণ মোট ঋণের ৩৩.৮% ছিল।',
      source: 'The Business Standard · নভেম্বর ২০২৬',
      href: 'https://www.tbsnews.net/economy/banking/defaulted-loans-rise-tk627-lakh-crore-nearly-34-total-loans-1611196',
      icon: Landmark,
      tone: 'risk',
    },
    {
      title: 'টাকা রেখেও তুলতে না পারা',
      value: '৳৫,০০০ কোটি',
      detail:
        'পাঁচটি ব্যাংক একীভূত হওয়ার পর আমানত ফেরাতে বাংলাদেশ ব্যাংক এই টাকা বরাদ্দ করে। এক গ্রাহক জানান, দুই বছর চেষ্টা করে তিনি অর্ধেক টাকা ফেরত পেয়েছেন।',
      source: 'প্রথম আলো · সেপ্টেম্বর ২০২৬',
      href: 'https://en.prothomalo.com/business/local/za8rk7jfh7',
      icon: CreditCard,
      tone: 'risk',
    },
    {
      title: 'ব্যাংকের অনলাইন সেবায় সাইবার ঝুঁকি',
      value: '২৫টি ব্যাংক',
      detail:
        'অন্তত ২৫টি ব্যাংক কিছু অনলাইন সেবা বন্ধ বা সীমিত করে। কৃষি ব্যাংকের এক কর্মকর্তার মতে, সাইবার হামলায় ৩,৬০০টি অ্যাকাউন্ট আক্রান্ত হয় এবং প্রায় ৳৩ কোটি চুরি হয়।',
      source: 'The Daily Star · ডিসেম্বর ২০২৬ · অনলাইন সেবা',
      href: 'https://www.thedailystar.net/business/news/customers-lose-digital-access-25-banks-curb-services-precaution-4365911',
      additionalSource: {
        source: 'The Daily Star · ডিসেম্বর ২০২৬ · কৃষি ব্যাংক',
        href: 'https://www.thedailystar.net/business/news/krishi-bank-customers-lose-about-tk-3cr-cyberattack-4366411',
      },
      icon: ShieldAlert,
      tone: 'risk',
    },
    {
      title: 'মূল্যস্ফীতি আর বাজারদর',
      value: '৭.৯৭%',
      detail: 'নভেম্বর ২০২৬-এ বছরওয়ারি মূল্যস্ফীতি ৭.৯৭%। ১২ মাসের গড় ৮.৬৩%; মজুরি বৃদ্ধির হার ৭.৭১%।',
      source: 'Dhaka Tribune · ডিসেম্বর ২০২৬',
      href: 'https://www.dhakatribune.com/business/426955/inflation-eases-further-in-november-to-7.97%25',
      icon: TrendingUp,
      tone: 'gold',
    },
    {
      title: 'AI আর অফিসের চাকরি',
      value: 'তরুণ কর্মীরা ঝুঁকিতে',
      detail:
        'বিশ্বব্যাংক বলছে, ব্যবসায়িক সেবা ও তথ্যপ্রযুক্তির মতো খাতে মাঝারি-শিক্ষিত তরুণ কর্মীরা ঝুঁকির মুখে।',
      source: 'The Daily Star · অক্টোবর ২০২৫ · বিশ্বব্যাংক',
      href: 'https://www.thedailystar.net/business/news/bangladeshs-low-ai-readiness-puts-young-workforce-risk-wb-4004421',
      icon: Cpu,
      tone: 'blue',
    },
  ],
  en: [
    {
      title: 'Defaulted bank loans',
      value: 'Tk 627,404 crore',
      detail: 'Classified loans were 33.8% of total loans in September 2026.',
      source: 'The Business Standard · November 2026',
      href: 'https://www.tbsnews.net/economy/banking/defaulted-loans-rise-tk627-lakh-crore-nearly-34-total-loans-1611196',
      icon: Landmark,
      tone: 'risk',
    },
    {
      title: 'Deposits hard to withdraw',
      value: 'Tk 5,000 crore',
      detail:
        'Bangladesh Bank allocated this amount to repay depositors after five banks merged. One customer said he recovered half his money after two years of trying.',
      source: 'Prothom Alo · September 2026',
      href: 'https://en.prothomalo.com/business/local/za8rk7jfh7',
      icon: CreditCard,
      tone: 'risk',
    },
    {
      title: 'Cyber risk to online banking',
      value: '25 banks',
      detail:
        'At least 25 banks restricted or suspended some online services. A Krishi Bank official said a cyberattack affected 3,600 accounts and about Tk 3 crore was stolen.',
      source: 'The Daily Star · December 2026 · Digital services',
      href: 'https://www.thedailystar.net/business/news/customers-lose-digital-access-25-banks-curb-services-precaution-4365911',
      additionalSource: {
        source: 'The Daily Star · December 2026 · Krishi Bank',
        href: 'https://www.thedailystar.net/business/news/krishi-bank-customers-lose-about-tk-3cr-cyberattack-4366411',
      },
      icon: ShieldAlert,
      tone: 'risk',
    },
    {
      title: 'Inflation and rising prices',
      value: '7.97%',
      detail:
        'November 2026 year-over-year inflation was 7.97%. The 12-month average was 8.63%; wage growth was 7.71%.',
      source: 'Dhaka Tribune · December 2026',
      href: 'https://www.dhakatribune.com/business/426955/inflation-eases-further-in-november-to-7.97%25',
      icon: TrendingUp,
      tone: 'gold',
    },
    {
      title: 'AI and office jobs',
      value: 'Young workers exposed',
      detail:
        'The World Bank says moderately educated young workers in business services and IT are vulnerable.',
      source: 'The Daily Star · October 2025 · World Bank',
      href: 'https://www.thedailystar.net/business/news/bangladeshs-low-ai-readiness-puts-young-workforce-risk-wb-4004421',
      icon: Cpu,
      tone: 'blue',
    },
  ],
} as const;

function Soon({ bn }: { bn: boolean }) {
  return <span className="landing-soon">{bn ? 'শিগগিরই আসছে' : 'Coming soon'}</span>;
}

function Accordion({
  items,
  locale,
}: {
  items: readonly (readonly [string, string])[];
  locale: 'bn' | 'en';
}) {
  const [open, setOpen] = useState<number | null>(0);
  const id = useId();
  return (
    <div
      className="landing-faq-card"
      role="region"
      aria-label={locale === 'bn' ? 'সাধারণ প্রশ্ন' : 'Frequently asked questions'}
    >
      {items.map(([question, answer], index) => {
        const panelId = `${id}-panel-${index}`;
        const triggerId = `${id}-trigger-${index}`;
        const expanded = open === index;
        return (
          <div className="landing-faq-item" key={question}>
            <h3>
              <Button
                className="landing-faq-trigger"
                id={triggerId}
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpen(expanded ? null : index)}
                variant="ghost"
              >
                <span>{question}</span>
                <ChevronDown aria-hidden="true" className={expanded ? 'is-open' : ''} size={18} />
              </Button>
            </h3>
            <div
              className="landing-faq-panel"
              id={panelId}
              role="region"
              aria-labelledby={triggerId}
              hidden={!expanded}
            >
              <p>{answer}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Checks({ items }: { items: readonly string[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>
          <Check size={17} aria-hidden="true" />
          {item}
        </li>
      ))}
    </ul>
  );
}

export function LandingPage({ appUrl, docsUrl }: { appUrl: string; docsUrl: string }) {
  const { locale } = useI18n();
  const bn = locale === 'bn';
  const startUrl = `${appUrl}/signin`;
  const number = (value: number) => value.toLocaleString(bn ? 'bn-BD' : 'en-US');
  const copy = {
    nav: bn ? 'অ্যাপ খুলুন' : 'Open app',
    heroEyebrow: bn ? '৩০ সেকেন্ডের হিসাব' : 'A 30-second estimate',
    heroTitle: bn ? (
      <>
        আজ আয় বন্ধ হলে,
        <br />
        কত দিন চলতে পারবেন?
      </>
    ) : (
      <>
        If your income stopped today,
        <br />
        how long could you manage?
      </>
    ),
    heroBody: bn
      ? 'চাকরি চলে যাওয়া, ব্যবসা বন্ধ, অসুখ। চারটা সংখ্যা দিন, এখনই দেখুন।'
      : 'A job loss, a business closing, an illness. Enter four figures and see an estimate now.',
    risksEyebrow: bn ? 'কেন এখনই' : 'Why plan now',
    risksTitle: bn ? 'ঝুঁকিটা শুধু আপনার চাকরিতে না, চারপাশেই' : 'Financial risks are all around us',
    risksLead: bn
      ? 'যা আপনার হাতে নেই, তা জেনে রাখা দরকার।'
      : 'It helps to understand the risks outside your control.',
    youHave: bn ? (
      <>
        এগুলো আপনার হাতে নেই।
        <br />
        আপনার হাতে আছে নিজের হিসাব।
      </>
    ) : (
      <>
        These are outside your control.
        <br />
        Your own finances are in your hands.
      </>
    ),
    practicesEyebrow: bn ? 'উপায়' : 'A way forward',
    practicesTitle: bn ? 'বাঁচার উপায় একটা অভ্যাস' : 'Resilience begins with a habit',
    practicesLead: bn
      ? 'বারাকাহ বাজেট প্রতি মাসে আপনাকে চারটা কাজের অভ্যাস করায়।'
      : 'Barakah Budget helps you build four steady monthly habits.',
    month: bn ? 'ডিসেম্বর ২০২৬' : 'December 2026',
    spendable: bn ? 'এখন খরচ করা যাবে' : 'Available to spend',
    income: bn ? 'আয়' : 'Income',
    expense: bn ? 'খরচ' : 'Spent',
    saved: bn ? 'জমা' : 'Saved',
    categories: bn ? 'জরুরি ৬৮% · প্রয়োজনীয় ২৪% · শখের ৮%' : 'Essential 68% · Needed 24% · Wants 8%',
    phone: bn
      ? 'নমুনা ছবি। ফোন, ট্যাব বা কম্পিউটারের ব্রাউজারে চলে, ইনস্টল করতে হয় না'
      : 'Sample view. Works in the browser of your phone, tablet or computer. Nothing to install.',
    openSource: bn ? 'ওপেন সোর্স, নিজের সার্ভারে ফ্রি' : 'Open source, free to self-host',
    openSourceBody: bn
      ? 'পুরো কোড সবার জন্য খোলা। নিজের সার্ভারে বসান, তথ্য থাকে শুধু আপনার কাছে।'
      : 'The code is public. Run it on your own server and keep your data there.',
    cloud: bn ? 'অথবা আমাদের ক্লাউডে' : 'Or use our cloud',
    cloudBody: bn ? 'সার্ভারের ঝামেলা নেই, আমরা চালাই।' : 'No server to manage; we run it for you.',
    journeyEyebrow: bn ? 'লাভ কী?' : 'What can it lead to?',
    journeyTitle: bn ? 'সঞ্চয় থেকে শেখা, শেখা থেকে স্বাধীনতা' : 'Save, learn and build independence',
    journeyLead: bn
      ? 'জমানো টাকা বসিয়ে রাখার জন্য না। কোথায় নিরাপদ, কীভাবে বাড়ে, তা শেখার শুরু এখান থেকেই।'
      : 'Savings can be a starting point. Learn how to keep money safe and grow your skills.',
    biniyog: bn ? 'ব্যবসায় হালাল বিনিয়োগ শিখতে' : 'Learn about halal investing in business',
    biniyogBy: bn
      ? 'বিনিয়োগ বৃদ্ধি · মোহাইমিন পাটোয়ারী, CFA'
      : 'Biniyog Briddhi · Mohaimin Patwary, CFA',
    biniyogDisclaimer: bn
      ? 'আলাদা প্রতিষ্ঠান, আমাদের সাথে কোনো চুক্তি নেই। বিনিয়োগে টাকা হারানোর ঝুঁকি আছে, নিজে যাচাই করে সিদ্ধান্ত নিন।'
      : 'A separate organization with no affiliation to us. Investing involves a risk of loss; verify for yourself before deciding.',
    faqEyebrow: bn ? 'আসলেই আপনি পারবেন?' : 'Can you really do it?',
    faqTitle: bn ? 'হ্যাঁ। মনের প্রশ্নগুলোর উত্তর' : 'Yes. Answers to common questions',
    steps: bn
      ? ['আয় লিখুন', 'মাসের পরিকল্পনা', 'প্রতিদিন খরচ লিখুন']
      : ['Record income', 'Plan the month', 'Record spending daily'],
    priceEyebrow: bn ? 'দাম' : 'Pricing',
    priceTitle: bn ? 'যেভাবে সুবিধা, সেভাবে নিন' : 'Choose what works for you',
    priceLead: bn
      ? 'অ্যাপটা এখন ফ্রি। কিছুর জন্য টাকা নিলে তার আগেই দাম এখানে লেখা থাকবে, লুকানো খরচ ছাড়া।'
      : 'The app is free today. If anything costs money later, the price will be here first, with nothing hidden.',
    cloudPlan: bn ? 'ক্লাউড' : 'Cloud',
    cloudDesc: bn ? 'আমরা চালাই, আপনি শুধু ব্যবহার করেন' : 'We run it; you just use it',
    cloudChecks: bn
      ? ['সংসারের সবাই একসাথে', 'নিয়মিত ব্যাকআপ আর আপডেট']
      : ['Your whole household together', 'Regular backups and updates'],
    setupTitle: bn ? 'নিজের সার্ভারে, আমরা বসিয়ে দেব' : 'We can set it up on your server',
    setupDesc: bn ? 'সার্ভারের ভাড়া আপনার নিজের' : 'You pay your server provider directly',
    setupChecks: bn
      ? ['আপনার ক্লাউডে আমরা সেটআপ করে দেব', 'তথ্য শুধু আপনার সার্ভারে']
      : ['We will set it up on your cloud server', 'Your data stays on your server'],
    selfHost: bn ? 'নিজে বসান' : 'Self-host it',
    selfHostBody: bn ? 'যাঁরা সার্ভার চালাতে জানেন' : 'For people comfortable running a server',
    selfHostCheck: bn ? 'কোড আর বসানোর নির্দেশিকা খোলা' : 'Public code and a setup guide',
    today: bn ? 'এখন' : 'today',
    forever: bn ? 'চিরকাল' : 'forever',
    github: bn ? 'GitHub-এ দেখুন' : 'View on GitHub',
    finalTitle: bn ? (
      <>
        আজ থেকে ৬ মাস পর
        <br />
        আপনি কোথায় থাকতে চান?
      </>
    ) : (
      <>
        Where would you like to be
        <br />
        six months from today?
      </>
    ),
    finalBody: bn
      ? 'প্রথম মাসের হিসাব শুরু করতে ২ মিনিট লাগে।'
      : 'It takes two minutes to start tracking your first month.',
    freeStart: bn ? 'ফ্রি শুরু করুন' : 'Start for free',
    documentation: bn ? 'ডকুমেন্টেশন' : 'Documentation',
    privacy: bn ? 'গোপনীয়তা' : 'Privacy',
    contact: bn ? 'GitHub-এ জানান' : 'Report on GitHub',
    disclaimer: bn
      ? 'বারাকাহ বাজেট একটা হিসাবের অ্যাপ। এটা কোনো ব্যাংক না, টাকা রাখে না, আর বিনিয়োগের পরামর্শ দেয় না।'
      : 'Barakah Budget is a budgeting app. It is not a bank, does not hold money and does not provide investment advice.',
  };

  return (
    <div className="landing-page">
      <a className="landing-skip" href="#landing-main">
        {bn ? 'মূল বিষয়বস্তুতে যান' : 'Skip to content'}
      </a>
      <header className="landing-header">
        <Link
          href="/"
          className="landing-brand"
          aria-label={bn ? 'বারাকাহ বাজেট হোম' : 'Barakah Budget home'}
        >
          <BrandLogo size={34} decorative priority unoptimized />
          <span>{bn ? 'বারাকাহ বাজেট' : 'Barakah Budget'}</span>
        </Link>
        <nav className="landing-nav" aria-label={bn ? 'প্রধান নেভিগেশন' : 'Main navigation'}>
          <LanguageSwitcher />
          <Link href={startUrl} className="landing-header-cta">
            {copy.nav}
          </Link>
        </nav>
      </header>

      <main id="landing-main">
        <section className="landing-section landing-hero" aria-labelledby="landing-hero-title">
          <p className="landing-eyebrow">{copy.heroEyebrow}</p>
          <h1 id="landing-hero-title">{copy.heroTitle}</h1>
          <p className="landing-lead">{copy.heroBody}</p>
          <LandingCalculator startUrl={startUrl} />
        </section>
        <div className="landing-divider" />

        <section className="landing-section" aria-labelledby="landing-risks-title">
          <p className="landing-eyebrow">{copy.risksEyebrow}</p>
          <h2 id="landing-risks-title">{copy.risksTitle}</h2>
          <p className="landing-lead">{copy.risksLead}</p>
          <div className="landing-risk-list">
            {RISKS[locale].map((risk) => {
              const Icon = risk.icon;
              return (
                <article className={`landing-card landing-risk tone-${risk.tone}`} key={risk.title}>
                  <span className="landing-icon">
                    <Icon size={20} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <div className="landing-risk-copy">
                    <h3>{risk.title}</h3>
                    <strong>{risk.value}</strong>
                    <p>{risk.detail}</p>
                    <a href={risk.href} target="_blank" rel="noopener noreferrer">
                      {risk.source}
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                    {'additionalSource' in risk && risk.additionalSource && (
                      <div>
                        <a
                          href={risk.additionalSource.href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {risk.additionalSource.source}
                          <ArrowUpRight size={13} aria-hidden="true" />
                        </a>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <div className="landing-card landing-callout">{copy.youHave}</div>
        </section>
        <div className="landing-divider" />

        <section className="landing-section" aria-labelledby="landing-practices-title">
          <p className="landing-eyebrow">{copy.practicesEyebrow}</p>
          <h2 id="landing-practices-title">{copy.practicesTitle}</h2>
          <p className="landing-lead">{copy.practicesLead}</p>
          <div className="landing-practice-body">
            <div className="landing-practice-grid">
              {PRACTICES[locale].map(([title, body], index) => (
                <article className="landing-card landing-practice" key={title}>
                  <span className={`landing-icon practice-icon-${index}`} aria-hidden="true">
                    {index === 0 ? (
                      <ClipboardList size={20} />
                    ) : index === 1 ? (
                      <Banknote size={20} />
                    ) : index === 2 ? (
                      <Heart size={20} />
                    ) : (
                      <UsersRound size={20} />
                    )}
                  </span>
                  <h3>{title}</h3>
                  <p>{body}</p>
                  {/* Savings sectors come with plan 08. */}
                  {index === 2 && <Soon bn={bn} />}
                </article>
              ))}
            </div>
            <div className="landing-preview">
              <div
                className="landing-phone"
                role="group"
                aria-label={bn ? 'বারাকাহ বাজেট অ্যাপের নমুনা' : 'Barakah Budget app preview'}
              >
                <div className="phone-date">{copy.month}</div>
                <div className="phone-balance">
                  <span>{copy.spendable}</span>
                  <strong>৳{number(12_450)}</strong>
                  <div className="phone-stats">
                    <span>
                      {copy.income}
                      <b>৳{number(45_000)}</b>
                    </span>
                    <span>
                      {copy.expense}
                      <b>৳{number(19_350)}</b>
                    </span>
                    <span>
                      {copy.saved}
                      <b>৳{number(3_000)}</b>
                    </span>
                  </div>
                  <div className="phone-saving-bar">
                    <i />
                  </div>
                </div>
                <div className="phone-categories">
                  <i />
                  <i />
                  <i />
                </div>
                <p>{copy.categories}</p>
              </div>
              <p className="landing-phone-caption">{copy.phone}</p>
            </div>
          </div>
          <div className="landing-models">
            <article className="landing-card landing-model">
              <Code2 size={22} aria-hidden="true" />
              <div>
                <h3>{copy.openSource}</h3>
                <p>{copy.openSourceBody}</p>
              </div>
            </article>
            <article className="landing-card landing-model">
              <Cloud size={22} aria-hidden="true" />
              <div>
                <h3>{copy.cloud}</h3>
                <p>{copy.cloudBody}</p>
              </div>
            </article>
          </div>
        </section>
        <div className="landing-divider" />

        <section className="landing-section" aria-labelledby="landing-journey-title">
          <p className="landing-eyebrow">{copy.journeyEyebrow}</p>
          <h2 id="landing-journey-title">{copy.journeyTitle}</h2>
          <p className="landing-lead">{copy.journeyLead}</p>
          <ol className="landing-journey">
            {JOURNEY[locale].map(([title, body], index) => (
              <li key={title} className={index === 4 ? 'journey-final' : ''}>
                <span>{(index + 1).toLocaleString(bn ? 'bn-BD' : 'en-US')}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              </li>
            ))}
          </ol>
          <a
            className="landing-card landing-biniyog"
            href="https://biniyogbriddhi.com/"
            target="_blank"
            rel="noopener"
          >
            <BookOpen size={22} aria-hidden="true" />
            <span>
              <strong>{copy.biniyog}</strong>
              <small>{copy.biniyogBy}</small>
              <small className="biniyog-disclaimer">{copy.biniyogDisclaimer}</small>
            </span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        </section>
        <div className="landing-divider" />

        <section className="landing-section landing-faq" aria-labelledby="landing-faq-title">
          <p className="landing-eyebrow">{copy.faqEyebrow}</p>
          <h2 id="landing-faq-title">{copy.faqTitle}</h2>
          <Accordion items={FAQ[locale]} locale={locale} />
          <ol className="landing-onboarding">
            {copy.steps.map((step, index) => (
              <li key={step}>
                <strong>{(index + 1).toLocaleString(bn ? 'bn-BD' : 'en-US')}</strong>
                <span>{step}</span>
                {/* The Expenses tab comes with plan 07. */}
                {index === 2 && <Soon bn={bn} />}
              </li>
            ))}
          </ol>
        </section>
        <div className="landing-divider" />

        <section className="landing-section landing-pricing" aria-labelledby="landing-price-title">
          <p className="landing-eyebrow">{copy.priceEyebrow}</p>
          <h2 id="landing-price-title">{copy.priceTitle}</h2>
          <p className="landing-lead">{copy.priceLead}</p>
          <div className="landing-plans">
            <article className="landing-card landing-plan landing-plan-ready">
              <h3>{copy.cloudPlan}</h3>
              <p>{copy.cloudDesc}</p>
              <div className="landing-price">
                <strong>{bn ? 'ফ্রি' : 'Free'}</strong>
                <span>{copy.today}</span>
              </div>
              <Checks items={copy.cloudChecks} />
              <Link href={startUrl} className="landing-button">
                {copy.freeStart}
              </Link>
            </article>
            <article className="landing-card landing-plan">
              <h3>{copy.setupTitle}</h3>
              <p>{copy.setupDesc}</p>
              <Checks items={copy.setupChecks} />
              <Soon bn={bn} />
            </article>
            <article className="landing-card landing-plan">
              <h3>{copy.selfHost}</h3>
              <p>{copy.selfHostBody}</p>
              <div className="landing-price">
                <strong>{bn ? 'ফ্রি' : 'Free'}</strong>
                <span>{copy.forever}</span>
              </div>
              <Checks items={[copy.selfHostCheck]} />
              <a
                href={REPOSITORY}
                target="_blank"
                rel="noopener noreferrer"
                className="landing-button landing-button-secondary"
              >
                {copy.github}
              </a>
            </article>
          </div>
        </section>

        <section className="landing-final" aria-labelledby="landing-final-title">
          <h2 id="landing-final-title">{copy.finalTitle}</h2>
          <p>{copy.finalBody}</p>
          <Link href={startUrl} className="landing-button">
            {copy.freeStart}
            <ArrowDownRight size={18} aria-hidden="true" />
          </Link>
        </section>
      </main>
      <footer className="landing-footer">
        <nav aria-label={bn ? 'প্রয়োজনীয় লিংক' : 'Helpful links'}>
          <Link href={docsUrl}>{copy.documentation}</Link>
          <a href={REPOSITORY} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <Link href={`${appUrl}/privacy`}>{copy.privacy}</Link>
          <a href={`${REPOSITORY}/issues/new/choose`} target="_blank" rel="noopener noreferrer">
            {copy.contact}
          </a>
        </nav>
        <p>{copy.disclaimer}</p>
      </footer>
    </div>
  );
}
