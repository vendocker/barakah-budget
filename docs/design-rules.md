# Design rules

The look of the app is decided. It lives in
[docs/superpowers/design/mobile-ui](superpowers/design/mobile-ui/README.md): one HTML file per
screen, the colour tokens, the fonts, the icons and the logo. Build screens to match it; do not
design your own. A screen or state with no file there reuses the parts of the closest one. If that is
not enough, ask the repository owner in the issue before building.

## What CI checks

The `Design rules` check runs on every pull request. Run it yourself with `pnpm check:design`. It
fails when:

- a screen uses a colour that is not in the design's token table (also Tailwind's own colours such as
  `bg-red-500`, and names such as `red`);
- a variable in `packages/ui/src/styles/theme.css` differs from the token table, in either theme;
- a font other than the design's is loaded;
- another component or icon library is added (use `@barakah/ui` and `lucide-react`);
- someone other than the repository owner changes the design files or this check in a pull request to
  `develop`.

The old pages' extra colours are listed in `scripts/lib/design.mjs` so that they keep passing. The
list does not grow.

## What CI cannot check

Layout, spacing and which part goes where. Before merging, open the screen's design file and the built
screen side by side at 390×844, in both themes, fix every difference, and put both screenshots in the
pull request.

## Changing the design

Only the repository owner does, by updating the files in `docs/superpowers/design/mobile-ui/` first.
