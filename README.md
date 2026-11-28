# TrainSphere website

The public website for the TrainSphere app, served by GitHub Pages from the
`main` branch of this repository. Plain HTML and CSS, no build step.

- `index.html`: the landing page with the APK download.
- `privacy.html`: the privacy policy (also the URL to give Google Play).
- `style.css`: colours and type follow `lib/theme/app_theme.dart` in the app.
- `img/`: screenshots, exercise cards and recipe photos, all WebP.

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
