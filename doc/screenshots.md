# Product screenshots

Pictures of the apps carry numbers: a gauge reading, a share price, a filing quarter. They go stale without
anyone noticing. In December 2026 the Buffett Indicator page still showed a Shiller PE of 42.7 and a Buffett
Indicator of 228.3, both captured in June, while the real readings were 37.6 and 219.7; a tool that read the
page reused those pictures in social cards.

## The rule

- `scripts/screenshots.json` lists every picture on the site that shows a reading, a price or a date: where it
  is used, what it shows, the day it was captured, how long it may stay (`maxAgeDays`), and its sha256.
- `npm run check:screenshots` fails when a picture is older than its limit, when a page uses a picture from
  `public/images/app` or `public/images/buffett-indicator` that is not listed, or when a file changed and its
  entry did not. `npm run build` runs the same check; there an old picture is a warning, the other two stop
  the build.
- Screens with a live reading get 90 days. A picture that cannot be retaken on a simulator may carry a dated
  `exception` with the reason; when the date passes, the check fails again.
- Every number in a picture is what the product showed on `capturedOn`. Never edit a number into a picture.

The daily cron guard (`~/Projects-LULU/ops/cron-guard`) should run the check from the main checkout so an old
picture is reported without anyone opening this repo. Entry for `commands` in its `config.json`:

```json
"landing-screenshots": {
  "name": "Landing page screenshots are current",
  "cmd": ["/opt/homebrew/bin/node", "~/Projects-LULU/Luluventures-web-app/scripts/check-screenshots.mjs"],
  "timeout_s": 30,
  "broken_means": "a product screenshot on deepvalues.ai is older than its limit in scripts/screenshots.json",
  "fixable": true
}
```

## Retaking them

One simulator or emulator at a time; shut it down afterwards. Nothing below needs the Mac's screen.

**DeepValues iPhone screens** (`public/images/app/*.webp`, 560x1215, dark, no frame). Build `deepvalues-ios`
main for the `DV-Demo-Capture` simulator (derived data on the internal disk, deleted afterwards), set dark
appearance and the 9:41 status bar (`xcrun simctl status_bar ... override`), and drive the app with a
throwaway UI test that launches with `--dev-seed` and only reads: Macro tab; Guru > Warren Buffett scrolled
until the stat strip is at the top; Values > NVDA scrolled to Intrinsic Value. `UITests/StoreScreenshotTests`
shows the launch, scroll and save helpers. Scale the 1206x2622 captures to 560 wide, crop to 1215 high,
`cwebp -q 82 -m 6`.

**Buffett Indicator iPhone screens** (`ios-01_indicator`, `ios-05_shiller`, 560x1214, light, App Store
frame). Build `iOS_buffett_UI` main, install on `DV-Demo-Capture`, light appearance, 9:41 status bar. The app
opens on the Buffett Indicator; `xcrun simctl launch <udid> LuLu-Ventures-LLC.ios-buffett-ui -startTab
shillerPE` opens the Shiller PE. Take `xcrun simctl io <udid> screenshot`, then place the capture in the
screen area of `iOS_buffett_UI/AppStore/screenshots/final/01_indicator.png` / `05_shiller.png` (1290x2796;
screen starts at x 167, y 849, 971 wide, corner radius 120; redraw the Dynamic Island on top) and scale down.

**Buffett Indicator Android screens** (`android-02_buffett_dark`, `android-03_widget_home`, 560x996, Play
frame). Build `buffett-indicator-android` main (`:app:assembleDebug`), start the `dv_pixel8` emulator with
`-no-window`, `adb install -r`, `adb shell cmd uimode night yes`, status bar demo mode, `adb exec-out
screencap -p`. The emulator's home screen already carries the gauge widget. Place the captures in
`buffett-indicator-android/store/screenshots/framed/02_buffett_dark_framed.png` /
`03_widget_home_framed.png` (1080x1920; screen starts at x 152, y 166, 775 wide, corner radius 48).

**Social card** (`og-1200x630.jpg`). Rebuilt from the framed iPhone and Android Buffett Indicator screens;
rebuild it whenever either changes.

**Needs a real iPhone**: `ios-02_history` (a finger on the chart), `ios-03_alerts` (lock screen with a real
alert), `ios-04_widget` (widget gallery). Retake them on a phone, or drop them from the page.

After replacing a picture, update its entry (`capturedOn`, `shows`, `source`, `sha256`; the check prints the
new sha256), check the `alt` text still describes it, and put the capture date in the commit message.
