# Design rules

The look of the app is decided on the owner's canvas:
https://claude.ai/artifact/VyecRAw587EjQrKvBNZeHR. The repository keeps a copy in
[the design reference](https://github.com/vendocker/barakah-budget/blob/develop/docs/superpowers/design/mobile-ui/README.md): one HTML file per
screen (the landing page too), the colour tokens, the fonts, the icons and the logo. Build screens to match it; do not
design your own. A screen or state with no file there reuses the parts of the closest one. If that is
not enough, ask the repository owner in the issue before building.

## What CI checks

The `Design rules` check runs on every pull request. Run it yourself with `pnpm check:design`. It
fails when:

- a screen uses a colour that is in neither the token table nor any of the design's screens (also Tailwind's own colours such as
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

Only the repository owner does: change the canvas, then copy the changed screens into
`docs/superpowers/design/mobile-ui/` before anyone builds them. CI reads the copy, not the canvas.
