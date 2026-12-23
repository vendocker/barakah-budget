# টিম গাইড: তিনজনে মিলে অ্যাপ বানানো

এই গাইড তিনজনের জন্য: দুজন Claude Code দিয়ে কাজ করবেন, একজন ChatGPT Pro (Codex) দিয়ে। কাজগুলো লেখা আছে
`docs/superpowers/plans/`-এ, প্রতিটা প্ল্যান একটা PR। GitHub Issue #1–#13 এই প্ল্যানগুলোরই। #14 ডোমেইন ভাগ, আর #16 ল্যান্ডিং পেজ বানানো (ডিজাইন ক্যানভাসে)।

এখানে তিনজনকে বলা হয়েছে:

- **ক:** Claude, মূল কাঠামো বানাবেন
- **খ:** Claude, ট্যাবগুলো বানাবেন
- **গ:** ChatGPT Pro

## প্রথম দিন: এক কমান্ডে শুরু

নিজের AI টুলে নিচের লেখাটা paste করুন, শেষে নিজের GitHub username বসিয়ে। AI repo-র
[`ONBOARDING.md`](../ONBOARDING.md) পড়ে ধাপে ধাপে সব করাবে: কী কী টুল লাগবে, কোড নামানো, সেটআপ, প্রজেক্টটা ঘুরিয়ে দেখানো,
আর আপনার প্রথম Issue। প্রতিটা ধাপে কী হচ্ছে আর কেন, তাও বুঝিয়ে বলবে। আপনি বাংলায় লিখলে বাংলায় উত্তর দেবে।

**Claude Code** (একটা খালি ফোল্ডারে নতুন session খুলে):

```text
https://github.com/vendocker/barakah-budget
আমি এই প্রজেক্টে নতুন যোগ দিয়েছি, আমার GitHub username: <username>।
repo-টা clone করো, তারপর ONBOARDING.md পড়ে আমাকে ধাপে ধাপে শুরু করাও।
```

**ChatGPT Pro: Codex-এ** (repo যুক্ত করার পর):

```text
আমি এই প্রজেক্টে নতুন যোগ দিয়েছি, আমার GitHub username: <username>।
ONBOARDING.md পড়ে আমাকে ধাপে ধাপে শুরু করাও।
```

**ChatGPT সাধারণ chat-এ** (Codex চালু হওয়ার আগে, শুধু পথ দেখানোর জন্য):

```text
https://raw.githubusercontent.com/vendocker/barakah-budget/develop/ONBOARDING.md
এটা আমার নতুন প্রজেক্টের onboarding গাইড, আমার GitHub username: <username>।
এটা পড়ে আমাকে ধাপে ধাপে শুরু করাও। কমান্ডগুলো আমি নিজে চালিয়ে ফলাফল তোমাকে দেখাব।
```

পরে যেকোনো সময় আটকে গেলে একই session-এ জিজ্ঞেস করুন। নতুন session-এ "ONBOARDING.md পড়ো" বলে শুরু করলেও হবে।

## কে কোনটা করবেন

প্রথম পাঁচটা প্ল্যান (০১–০৫) একটার উপর আরেকটা দাঁড়িয়ে, তাই একসাথে একজনই করতে পারেন। ০৫-এর পরে তিনজন একসাথে কাজ
করতে পারবেন।

| ধাপ | ক (Claude)                  | খ (Claude)                     | গ (ChatGPT Pro)                                   |
| --- | --------------------------- | ------------------------------ | ------------------------------------------------- |
| ১   | ০১ UI-র ভিত                 | (০৫ merge হওয়া পর্যন্ত অপেক্ষা)   | (০১ merge হওয়া পর্যন্ত অপেক্ষা, repo পড়ে নেওয়া)      |
| ২   | ০২ মূল ডেটা আর অ্যাপের কাঠামো | (০৫ merge হওয়া পর্যন্ত অপেক্ষা)   | ডোমেইন ভাগের প্ল্যান, Task 3: `apps/site` (ল্যান্ডিং) |
| ৩   | ০৩ সাইন-ইন                  | (০৫ merge হওয়া পর্যন্ত অপেক্ষা)   | ডোমেইন ভাগ, Task 4 আর 5                           |
| ৪   | ০৪ সংসার আর আমন্ত্রণ          | (০৫ merge হওয়া পর্যন্ত অপেক্ষা)   | ডোমেইন ভাগ, Task 6: `apps/docs` (Fumadocs)        |
| ৫   | ০৫ মাস, আয়, হিসাবের কার্ড    | (০৫ merge হওয়া পর্যন্ত অপেক্ষা)   | ডোমেইন ভাগ, Task 7 আর 8: deploy, CI, docs         |
| ৬   | ০৮ সঞ্চয়ের খাত               | ০৬ পরিকল্পনা আর কেনার আগে যাচাই | #১৬ ল্যান্ডিং পেজ, তারপর ০৭ খরচ আর টাকা সরানো       |
| ৭   | ০৯ মাস বন্ধ করা              | ১০ রিমাইন্ডার                   | ১১ PWA                                            |
| ৮   | ১২ Supabase থেকে ডেটা আনা   | —                              | —                                                 |
| ৯   | —                           | ১৩ গ্রাফ (নতুন অ্যাপ চালুর পরে)    | —                                                 |

কেন এভাবে ভাগ করা হলো:

- **ক পাচ্ছেন ০১–০৫, ০৮, ০৯, ১২:** এগুলো সবচেয়ে বড় আর সবকিছু ছুঁয়ে যায় (ডাটাবেস, ঢোকার অনুমতি, টাকার হিসাব)।
  প্ল্যানগুলো Claude Code-এর "superpowers" skill ধরে লেখা, তাই Claude-এ সবচেয়ে ভালো ফল আসবে। একজনের হাতে থাকলে নাম আর
  কাঠামো এক থাকে।
- **খ পাচ্ছেন ০৬, ১০, ১৩:** এগুলো ০৫-এর উপর দাঁড়িয়ে। তার আগে নিজের প্ল্যান আর ডিজাইনের ফাইলগুলো পড়ে রাখবেন।
- **গ পাচ্ছেন আলাদা আর সীমিত কাজ:** ল্যান্ডিং (ডোমেইন ভাগ আর পেজটা বানানো, #14 আর #16), docs সাইট আর deploy নতুন ফোল্ডারে হয়, অ্যাপের কাঠামোর সাথে কম জড়ায়।
  তাই গ প্রথম দিন থেকেই কাজ করতে পারবেন, কারও জন্য বসে থাকতে হবে না। পরে ০৭ আর ১১ পরিষ্কারভাবে সীমিত কাজ, অন্য ধরনের AI
  দিয়ে করলেও ঝুঁকি কম।
- **যার কাজ, তিনিই review আর merge করবেন:** অন্য কারও অনুমোদন লাগবে না। নিয়ম নিচে ৮ নম্বরে।

## কাজের নিয়ম (তিনজনের জন্যই)

1. **Issue নিজের নামে নিন:** কাজ শুরুর আগে GitHub-এ নিজের Issue নিজের নামে assign করুন।
2. **এক প্ল্যান = এক ব্রাঞ্চ = এক PR:** ব্রাঞ্চের নাম আর PR-এর শিরোনাম প্ল্যানে আর Issue-তে লেখা আছে। ব্রাঞ্চ খুলবেন
   সর্বশেষ `develop` থেকে।
3. **আগের প্ল্যান merge না হলে শুরু নয়:** প্রতিটা Issue-তে "Depends on" লেখা আছে। ব্যতিক্রম শুধু ধাপ ৬: ০৭ আর ০৮ শুরু
   করা যায় ০৬ review-এ থাকা অবস্থায়। তবে merge হবে ক্রমানুসারে: ০৬, তারপর ০৭, তারপর ০৮।
4. **প্রতিদিন `develop` টানুন:** কাজের মাঝে অন্য কারও PR merge হলে নিজের ব্রাঞ্চ `develop`-এর উপর rebase করুন।
5. **PR খোলার আগে সব চেক:** `pnpm lint`, `pnpm typecheck`, `pnpm test:changed`, `pnpm test:e2e:changed`, `pnpm check:design`। এরপর
   `pnpm dev` চালিয়ে ৩৯০×৮৪৪ মাপে স্ক্রিনগুলো নিজের চোখে দেখুন, বাংলা আর ইংরেজি দুই ভাষায়, গাঢ় আর হালকা দুই থিমে।
6. **PR-এর বিবরণ:** PR template পূরণ করুন, আর বিবরণে `Closes #<Issue নম্বর>` লিখুন।
7. **AI-এর কাজ নিজে পড়ুন:** AI কী লিখল, PR খোলার আগে নিজে একবার পড়ুন। কোনো টেস্ট বাদ দেওয়া, টেস্ট দুর্বল করা বা
   `skip` করা চলবে না।
8. **নিজের PR নিজে review আর merge করবেন:** superpowers দিয়ে code review করান, যা ভুল পাওয়া যায় ঠিক করান। CI-এর সব চেক
   সবুজ হলে নিজেই `develop`-এ squash-merge করবেন। একটা চেকও লাল বা চলমান থাকলে merge নয়। `main`-এ merge করবেন শুধু
   repo-র মালিক।
   - **merge-এর আগে:** সর্বশেষ `develop` নিজের ব্রাঞ্চে আনুন, CI আবার সবুজ হোক। না আনলে GitHub merge করতে দেবে না।
     প্ল্যানগুলো merge হবে নম্বরের ক্রমে।
   - **merge-এর পরে:** নিজের Issue বন্ধ করুন (GitHub নিজে থেকে করে না)। `develop`-এর CI লাল হলে, যাঁর merge-এ লাল হয়েছে
     তিনি অন্য কাজের আগে সেটা ঠিক করবেন।
9. **আটকে গেলে জানান:** প্ল্যানে কোনো কিছু ভুল বা অস্পষ্ট মনে হলে AI-কে আন্দাজে চালাতে দেবেন না। Issue-তে লিখে
   জানান।
10. **ডিজাইনের বাইরে যাওয়া যাবে না:** স্ক্রিন হবে `docs/superpowers/design/mobile-ui/`-এর হুবহু। নিজে বা AI দিয়ে নতুন রং,
    ফন্ট, আইকন বা সাজ বানাবেন না। বাইরে গেলে CI-এর `Design rules` চেক লাল হবে। বিস্তারিত: [design-rules.md](design-rules.md)।

## শুরু করার আগে একবার

```bash
git clone https://github.com/vendocker/barakah-budget.git
cd barakah-budget
pnpm run setup
git clone https://github.com/dev-taki/barakah-budget ../dev-taki-ref
git -C ../dev-taki-ref checkout 4b1ed85
```

দ্বিতীয় clone-টা পুরোনো লাইভ অ্যাপের কোড। প্ল্যানগুলো এখান থেকে বৈশিষ্ট্য আর টেস্ট নিতে বলে। এটা শুধু পড়ার জন্য, এখানে
কিছু বদলাবেন না।

## ক আর খ: Claude Code দিয়ে

1. repo-র ফোল্ডারে নতুন Claude Code session খুলুন। প্রতিটা প্ল্যানের জন্য আলাদা নতুন session নিন, আগের session চালিয়ে
   যাবেন না।
2. superpowers plugin চালু আছে কিনা দেখে নিন।
3. Issue-তে দেওয়া prompt-টা paste করুন। যেমন ০২-এর জন্য:

   ```text
   Implement docs/superpowers/plans/app-parity/02-core-data-and-shell.md.
   Read docs/superpowers/plans/app-parity/README.md first: its Global Constraints apply to every task.
   Branch from an up-to-date origin/develop as the plan says, work task by task with the tests first,
   run the PR template's checks, then open the PR with the title the plan gives.
   ```

4. Claude জিজ্ঞেস করলে "Native" (একই session-এ নিজে করা) বেছে নিন, এতে token সবচেয়ে কম লাগে। "Subagent-driven" প্রতিটা ধাপে
   নতুন করে সব পড়ে, তাই কয়েক গুণ বেশি খরচ হয়।
5. **PR খোলার পর:** নতুন session-এ superpowers-এর code review চালান (বা `/code-review medium <PR নম্বর>`), সত্যিকারের ভুলগুলো
   ঠিক করান, CI সবুজ হলে squash-merge করুন।

**একটা অ্যাকাউন্ট দুজনে ব্যবহার করলে:** দুজনের কাজ একই usage সীমা থেকে খরচ হয়। দুজন একসাথে বড় session চালালে সীমা
তাড়াতাড়ি ফুরিয়ে যেতে পারে, তখন কাজ মাঝপথে থেমে যাবে। তাই একজনের বড় কাজের সময় অন্যজন হালকা কাজ রাখুন। দুজনে একসাথে দুটো বড় প্ল্যান চালানো এড়িয়ে চলুন।

## গ: ChatGPT Pro (Codex) দিয়ে

Codex-এ Claude-এর superpowers skill নেই, তাই প্ল্যানের নিয়মগুলো prompt-এ নিজে বলে দিতে হয়।

1. Codex-এ GitHub-এর `vendocker/barakah-budget` repo যুক্ত করুন।
2. environment-এর setup script-এ উপরের "শুরু করার আগে একবার" অংশের কমান্ডগুলো দিন, যাতে `../dev-taki-ref`-ও থাকে।
   এর জন্য internet access চালু রাখতে হবে।
3. এই prompt দিন, প্ল্যানের নাম বদলে:

   ```text
   You are implementing one plan in this repository. Read these files fully before writing code:
   - docs/superpowers/plans/app-parity/README.md (Global Constraints apply to every task)
   - docs/superpowers/plans/app-parity/07-expenses-transfers.md (the plan to implement)
   - apps/web/AGENTS.md (Next.js in this repo is newer than your training data: read
     node_modules/next/dist/docs/ before writing Next.js code)

   Rules:
   - Create the branch the plan names from the latest origin/develop.
   - Do the tasks in order. For each step: write the failing test, run it and see it fail,
     write the code, run it and see it pass, then commit with the message the plan gives.
   - Never skip, weaken or delete a test to make it pass. If a step cannot be done as written,
     stop and explain why instead of guessing.
   - Behaviour, copy and test cases come from ../dev-taki-ref at the files the plan names.
   - Work economically: read only the files the plan names (and what they import), run only the
     test command each step gives, and run the full checks once, before the PR.
   - Before opening the PR run: pnpm lint, pnpm typecheck, pnpm test:changed, pnpm test:e2e:changed,
     pnpm check:design.
   - Build screens exactly as in docs/superpowers/design/mobile-ui/ and follow docs/design-rules.md.
     Never invent a look, colour, font or icon set.
   - Open the PR against develop with the title the plan gives, fill in
     .github/pull_request_template.md, and add "Closes #<issue>".
   ```

4. ডোমেইন ভাগের কাজের জন্য প্ল্যান ফাইল হবে `docs/superpowers/plans/2026-12-22-domain-split-and-docs.md`। prompt-এ লিখে
   দিন, এবার কোন Task-গুলো করতে হবে (যেমন "Do only Task 3")। ডোমেইন ভাগের ডিজাইন স্পেকও পড়তে বলুন:
   `docs/superpowers/specs/2026-12-22-domain-split-and-docs-design.md`।
5. **PR খোলার পর:** নতুন session-এ Codex-কে PR-এর লিংক দিয়ে বলুন, প্ল্যানের সাথে মিলিয়ে ভুল খুঁজতে। সত্যিকারের ভুলগুলো ঠিক
   করান, CI সবুজ হলে squash-merge করুন।

## token খরচ কম রাখতে

AI প্রতিটা উত্তর দেওয়ার সময় session-এর পুরো আগের কথাবার্তা আবার পড়ে। তাই session যত লম্বা, প্রতিটা বার্তার খরচ তত বেশি।
নিচের অভ্যাসগুলো মানলে একই কাজ অনেক কম token-এ হয়, আর দুজনে ভাগ করা Claude অ্যাকাউন্টের সীমাও দেরিতে ফুরায়।

- **এক কাজ, এক session:** প্রতিটা প্ল্যান, প্রতিটা review, আর onboarding আলাদা নতুন session-এ। কাজ শেষ হলে Claude Code-এ
  `/clear`। একটা প্ল্যানের মাঝে session খুব লম্বা হয়ে গেলে commit করে `/compact` দিন, অথবা নতুন session-এ "Task 3 থেকে
  চালিয়ে যাও" বলুন।
- **মডেল বুঝে বাছুন:** Claude Code-এ `/model` দিয়ে সাধারণ কাজে (বেশিরভাগ প্ল্যান, review, onboarding) Sonnet রাখুন। Opus
  শুধু কঠিন জায়গায়: ০২, ০৩, ০৮, অথবা AI একই ভুলে বারবার আটকে গেলে। Codex-এ reasoning effort সাধারণত medium রাখুন।
- **AI-কে পুরো repo ঘাঁটতে দেবেন না:** প্ল্যানে কোন ফাইল পড়তে আর বদলাতে হবে লেখা আছে। "পুরো প্রজেক্ট বুঝে নাও" ধরনের
  নির্দেশ দেবেন না। `../dev-taki-ref`-এর শুধু প্ল্যানে বলা ফাইলগুলো।
- **ছোট টেস্ট আগে, সব টেস্ট শেষে:** প্রতিটা ধাপে শুধু প্ল্যানে দেওয়া নির্দিষ্ট টেস্টের কমান্ড। পুরো চেক (`pnpm lint`,
  `typecheck`, `test:changed`, `test:e2e:changed`) PR খোলার আগে একবার।
- **লম্বা লেখা paste করবেন না:** পুরো log বা পুরো ফাইল না দিয়ে শুধু ভুলের অংশটুকু দিন।
- **চোখের কাজ নিজে করুন:** স্ক্রিন mockup-এর মতো হয়েছে কিনা নিজে ব্রাউজারে দেখুন। AI-কে বারবার screenshot নিয়ে মেলাতে
  বললে অনেক token যায়।
- **আন্দাজে ঘুরতে দেবেন না:** AI একই সমস্যায় দুই-তিনবার ব্যর্থ হলে থামিয়ে দিন, আর Issue-তে লিখে অন্যদের জিজ্ঞেস করুন।
  ঘুরপাক খাওয়া session সবচেয়ে বেশি খরচ করে।
- **শেখার প্রশ্ন আলাদা রাখুন:** কোনো ধারণা বুঝতে চাইলে কাজের session-এ না জিজ্ঞেস করে আলাদা ছোট session-এ জিজ্ঞেস করুন।
  এতে কাজের session ছোট থাকে।

## সবচেয়ে ভালো ফল পেতে

- **আগে টেস্ট:** প্ল্যানের প্রতিটা ধাপে আগে টেস্ট লেখা আছে। AI এটা এড়িয়ে গেলে থামিয়ে মনে করিয়ে দিন।
- **চোখে দেখুন:** টেস্ট পাস মানেই স্ক্রিন ঠিক নয়। mockup (`docs/superpowers/design/mobile-ui/*.html`) পাশে খুলে মিলিয়ে
  দেখুন।
- **লাইভ অ্যাপ জেতে:** mockup আর পুরোনো অ্যাপের আচরণ বা লেখায় অমিল হলে পুরোনো অ্যাপ (dev-taki) যা করে, সেটাই ঠিক।
  ব্যতিক্রম শুধু রং, ফন্ট আর চেহারা।
- **নিজে বদলাবেন না:** প্ল্যানের বাইরে "উন্নতি" যোগ করবেন না। নতুন অ্যাপ চালুর আগে সবকিছু পুরোনো অ্যাপের হুবহু থাকবে।
