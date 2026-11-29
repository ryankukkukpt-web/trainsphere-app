# TrainSphere website

The public website for the TrainSphere app, served by GitHub Pages from the
`main` branch of this repository. Plain HTML and CSS, no build step.

- `index.html`: the one page: the app, the APK download, how to register,
  pricing and questions.
- `privacy.html`: the privacy policy (also the URL to give Google Play).
- `404.html`: shown for any missing page.
- `style.css`: colours and type follow `lib/theme/app_theme.dart` in the app.
- `site.js`: only fades sections in as they scroll; the site works without it.
- `img/`: screenshots, exercise cards and recipe photos, all WebP.
  - `img/gym/hero-team*.webp`: the app's `assets/images/gym setting.png`.
  - `img/cards/`: exercise cards from the app's `assets/exercises/`.

## Own domain

When the domain is bought, add a file `CNAME` holding just the domain (for
example `trainsphere.app`), set the same domain under Settings > Pages >
Custom domain, and tick Enforce HTTPS. At the registrar, point the domain at
GitHub Pages: `A` records for `185.199.108.153`, `185.199.109.153`,
`185.199.110.153` and `185.199.111.153`, and a `CNAME` record for `www` to
`ryankukkukpt-web.github.io`. Then update the privacy policy URL in the Play
Console.

## Releasing a new APK

The download button points at
`releases/latest/download/TrainSphere.apk`, so a new version only needs a new
release in this repository with the APK attached under exactly that name:

```sh
gh release create v1.0.2 TrainSphere.apk --repo ryankukkukpt-web/trainsphere-app \
  --title "TrainSphere 1.0.2" --notes "What changed"
```

Only ever upload APKs signed with the TrainSphere upload key. An APK signed
with any other key cannot be updated by the Google Play version later.

## Screenshots

The phone screenshots come from the app repository:
`flutter test tool/screenshots/app_screenshots_test.dart` writes them to
`build/screenshots/`; they are resized to 540px wide WebP for this site.

Recipe photos are CC0 or public domain; credits are in the app repository's
`assets/recipes/SOURCES.md`.
