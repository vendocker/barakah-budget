# Mobile UI design

Static mockups of every screen in the app, at phone size (390×844). Open
`Main.html` in a browser and click through: the bottom tabs, the menu and the
main buttons link to each other.

They are a copy of the owner's canvas, https://claude.ai/artifact/VyecRAw587EjQrKvBNZeHR. After a
change there, copy the changed screens here.

They show the look we move to. The features and copy follow the live app
(dev-taki/barakah-budget) exactly, per the parity rule in
`../../specs/2026-12-22-domain-split-and-docs-design.md`. Nothing here adds a
feature.

| File              | Screen                                                       |
| ----------------- | ------------------------------------------------------------ |
| `Main.html`       | Sign in (email link, Google, phone). New users sign up here. |
| `Otp.html`        | Phone code                                                   |
| `Onboarding.html` | New household, join by invite, or personal ledger only       |
| `Plan.html`       | Plan tab: month status and need groups                       |
| `Classify.html`   | "Think before buying" question sheet                         |
| `Expenses.html`   | Expenses tab                                                 |
| `AddExpense.html` | Add expense form                                             |
| `Savings.html`    | Savings sectors                                              |
| `Income.html`     | Income and savings goal                                      |
| `Menu.html`       | Side menu: ledger switch, language, theme, sign out          |
| `Household.html`  | Members, roles and invite link                               |
| `Reminders.html`  | Daily reminder: time, push, email                            |
| `Loading.html`    | Skeleton loading, no visible "Loading" text                  |
| `PlanLight.html`  | Plan tab in the light theme                                  |
| `Landing.html`    | Landing page, full length (issue #16, not part of parity)    |

Charts, the first improvement after the migration (plan 13, not part of parity):

| File                    | Screen                                                     |
| ----------------------- | ---------------------------------------------------------- |
| `Trends.html`           | Summary: income, spent and saved per month, 6 or 12 months |
| `TrendsLight.html`      | The same in the light theme                                |
| `PlanTiers.html`        | Plan tab with the split by tier                            |
| `SavingsBars.html`      | Savings tab with a bar and target per sector               |
| `SavingsBarsLight.html` | The same in the light theme                                |

## Rules the screens follow

- Dark theme is the default; light is the option. Tokens:

  | Token           | Dark      | Light     |
  | --------------- | --------- | --------- |
  | background      | `#090f0d` | `#f6f1e6` |
  | card            | `#111b17` | `#fffdf8` |
  | muted           | `#1b2b25` | `#e9e2d2` |
  | border          | `#213530` | `#dcd3c0` |
  | text            | `#eee8da` | `#14231d` |
  | muted text      | `#a9ae9f` | `#5b6458` |
  | primary         | `#4cc495` | `#177a54` |
  | text on primary | `#090f0d` | `#f4ecda` |
  | savings         | `#d9ad5b` | `#9a6d1e` |
  | spending        | `#e8866b` | `#b4532f` |
  | heading         | `#f4ecda` | `#14231d` |
  | placeholder     | `#8f9689` | `#5b6458` |
  | strong border   | `#2d463e` | `#c9bda4` |
  | skeleton        | `#16241f` | `#e9e2d2` |
  | skeleton bright | `#1f322b` | `#f3eee1` |
  | radius          | `12px`    | `12px`    |
  | chart: need     | `#7fa8c9` | `#3f6f93` |
  | chart: neutral  | `#6b7a72` | `#6b7a72` |

- While today's pages still share the CSS (`packages/ui/src/styles/base.css`), two of its rules beat Tailwind classes: in Bangla every element has line height 1.7 (headings 1.35), so write `leading-…!` where a screen needs another; and links and other elements that are not `Button` or `Input` get the gold focus ring with 6px corners.
- Fonts: Noto Sans Bengali for Bangla (its digits are clear; Hind Siliguri's ১ reads like ৯),
  Instrument Sans for Latin text and numbers.
- Icons: lucide only (lucide-react in the app), stroke 2, no emoji.
- Logo: the live app's logo (arch, crescent, rising arrows, handshake), recoloured to the theme
  and kept in `logo/`. Draw it in the theme colours only; do not redraw its shape.

  | File                                        | Use                                                            |
  | ------------------------------------------- | -------------------------------------------------------------- |
  | `icon-512.png`, `icon-192.png`              | PWA icons (mint `#4cc495` mark on `#090f0d`)                   |
  | `icon-maskable-512.png`                     | PWA maskable icon (the mark sits inside the safe zone)         |
  | `apple-touch-icon.png`                      | iOS home screen icon, 180px                                    |
  | `icon-light-512.png`                        | The same icon on the light background (`#177a54` on `#f6f1e6`) |
  | `logo-mark-dark.png`, `logo-mark-light.png` | Transparent mark, cropped square, for headers and sign-in      |

  The PWA manifest's `background_color` and `theme_color` become `#090f0d`.

- Touch targets are at least 44px; icon-only buttons carry an `aria-label`.
- Loading uses the shadcn `Skeleton`, with a screen-reader-only status.
- Names and amounts are sample data. The invite link lifetime text on
  `Household.html` is a placeholder: use the live app's real rule.
