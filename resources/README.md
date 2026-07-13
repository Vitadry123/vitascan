# resources

Images **sources** générées depuis `img/logo.svg` par `npm run icons`
(voir `scripts/gen-icons.mjs`). `npm run assets` les décline en tailles iOS.

- `icon.png` — 1024×1024, fond crème opaque (aucune transparence : exigence App Store).
- `splash.png` — 2732×2732, écran de lancement.

Remplace ces fichiers par une version validée par le propriétaire si besoin, puis
relance `npm run assets`.
