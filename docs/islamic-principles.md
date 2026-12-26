---
title: "Islamic Principles \u0026 Content Policy"
---

# Islamic Principles & Content Policy

Barakah Budget helps people manage money in line with Islamic values. This policy sets the boundaries for product features, content and copy. Every contributor follows it. PRs that touch the areas below are reviewed against it.

## 1. Necessity / Need / Want is a mindful-spending tool

- The Necessity / Need / Want tags help users reflect on their spending and avoid **israf** (waste and excess).
- They are **not** a Halal/Haram ruling engine. The app never labels a purchase, merchant or category as halal or haram, and never presents automated output as a religious verdict.
- Tags are the user's own choice. Defaults and suggestions must be clearly presented as suggestions.

## 2. Privacy is an amanah (trust)

- Users' financial data is a trust. Collect only what a feature needs, never sell or share it, and never use it for advertising.
- Data handling follows `SECURITY.md`. Real user data never reaches staging, logs or analytics.

## 3. Payment and pricing transparency

- Prices, fees and what the user gets are shown plainly before any payment. There are no hidden charges, dark patterns or misleading urgency.
- Payment flows, including the manual bKash/Nagad order flow in Phase 2, show exactly what is being paid, to whom, and how to get help.

## 4. Religious content needs scholar review

- Any Qur'an or Hadith citation, and any fiqh-sensitive feature (e.g. zakat calculation, riba detection, inheritance), must be reviewed by a **qualified scholar** before release.
- Citations include their source reference. Translations name the translator.
- Until reviewed, such content stays behind a feature flag or out of the product. The flag is `RELIGIOUS_CONTENT_ENABLED` ([environments.md](environments.md#religious-content)), off by default.

## 5. In pull requests

PRs touching tags, religious content, payments, pricing or user data must state in the description which section of this policy applies and how the change follows it.
