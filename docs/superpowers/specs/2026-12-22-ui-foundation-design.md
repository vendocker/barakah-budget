# UI foundation: components that match the design canvas

Short design for issue #1. It keeps the four tasks of
`docs/superpowers/plans/app-parity/01-ui-foundation.md` and changes one thing: Button, Input,
ConfirmDialog and Skeleton take their look from the
[design canvas](https://claude.ai/artifact/VyecRAw587EjQrKvBNZeHR), not from dev-taki's classes.

## Why

Every later screen (#2 to #10) is built from these parts. If they carry dev-taki's sizes, every
screen would have to override them to look like the canvas.

## Goals

- `@barakah/ui` as the plan describes: i18n, today's shared look, shadcn foundation, dark and light.
- The four components match the canvas in size, radius, colour, type and motion.
- Existing pages look as before, except for the planned Bangla font change.

## Non-goals

- No screens and no further components (cards, bottom tabs, switches, chips): those belong to the
  issues that build them.
- No theme switch in the app. Both palettes exist; dark is the default.
- The landing page (#16).

## Approaches

1. **Foundation only, measured from the canvas (chosen).** Small PR, inside the issue's scope.
2. Foundation plus every component on the canvas. More to see early, but it overlaps #2 and needs
   the owner's agreement.
3. All screens in #1. Rejected: their data and sign-in do not exist yet, and it breaks "one plan,
   one PR".

## Theme

The tokens in `docs/superpowers/design/mobile-ui/README.md` stay as they are. The canvas also uses
these, so they are added (`--ui-*`):

| Token             | Dark      | Light       | Used for                           |
| ----------------- | --------- | ----------- | ---------------------------------- |
| `border-strong`   | `#2d463e` | `#dcd3c0` ¹ | inputs, outline buttons, sheet     |
| `heading`         | `#f4ecda` | `#14231d` ¹ | large titles                       |
| `placeholder`     | `#8f9689` | `#5b6458` ¹ | input placeholder                  |
| `skeleton`        | `#16241f` | `#e9e2d2` ¹ | skeleton base                      |
| `skeleton-bright` | `#1f322b` | `#f6f1e6` ¹ | skeleton moving light              |
| `radius`          | `12px`    | `12px`      | buttons, inputs (plan: `0.625rem`) |

¹ The canvas has no light screen showing it, so it reuses the closest light colour of the token table.

## Components

| Part          | Look                                                                                                                                                                                                              |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button        | At least 52px high, 12px radius, 16px text, 8px gap, 20px icons. `default`: primary, weight 600. `outline`: transparent, 1px `border-strong`, weight 500. `ghost`: no border, weight 500.                         |
| Input         | At least 52px high, 12px radius, 14px side padding, 16px text, 1px `border-strong`, `background` fill. On a bare page, screens pass `bg-card`, as sign-in does on the canvas.                                     |
| ConfirmDialog | The canvas has no confirm dialog, so it follows the "think before buying" sheet: bottom sheet, `card` fill, 24px top corners, `border-strong` top line, 20px title, two equal buttons. A centred card from 640px. |
| Skeleton      | 10px radius, light sweeping across in 1.4s, still when reduced motion is on. Decorative (`aria-hidden`).                                                                                                          |

Props stay as the plan names them, so later plans are unaffected. Cancel comes from
`t.common.cancel`.

## Constraints

- Tailwind loads without preflight, so the package resets the browser's own look on these controls.
- New variables are `--ui-*` only; no existing variable changes.
- While today's pages still share `packages/ui/src/styles/base.css`, two of its rules beat Tailwind
  classes. In Bangla every element has line height 1.7 (headings 1.35), so write `leading-…!` where
  a screen needs another. Links and other elements that are not `Button` or `Input` get the gold
  focus ring with 6px corners.
- Bangla text is not clipped (`কৃষ্ণচূড়া` in an input and a button).

## Proof for the PR

- Computed styles of the existing pages compared with `develop`, both languages, 390 and 1280px.
- Canvas and real components side by side, on a scratch page that is not committed: the sign-in
  form, the onboarding card, the confirm sheet and the loading screen. Dark and light, both
  languages.
- Before and after screenshots in বাংলা, and the checks in the PR template.

## Left to the builder

File layout, test names and how the resets are written.
