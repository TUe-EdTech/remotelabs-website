# TODO - Remote Labs Website

Open items only. Completed work is not tracked here - the commit history
and `README.md` / `AGENTS.md` are the record; close an item by removing
it from this file in the same commit that finishes it.

1. **Server-config redirects (hygiene, not blocking)** - the server
   answers plain `http://remote-labs.eu` with 200 (no 301 to https) and
   serves `www.remote-labs.eu` as a duplicate instead of redirecting to
   the apex. HSTS protects returning visitors, but a 301
   `http -> https` and `www -> apex` would concentrate SEO signals on
   the canonical host. Server-side change; nothing to do in this repo.

Note: the 8.9 MB hero video is NOT a TODO - re-encoding/trimming it was
evaluated and declined (commit `5d785a50`); the original stays and the
Lighthouse performance budget stays at 0.7. See DEVELOPMENT.md.

## Design follow-ups 2026-11 (after the v2.1.37 pass) - PROPOSED, awaiting approval

2. **Focus ring on dark surfaces** - `--accent` #BE0000 on the black CTA
   band is ~3.2:1 (passes 3:1, but marginal) and weak on video controls.
   Use a white focus outline inside `.cta-section` and on
   `.video-control-btn`; keep scarlet on light surfaces.

3. **`npm run test:render` fails on privacy.html (pre-existing)** - the
   check reports `body margin 8px` / `Times New Roman` at first paint for
   `privacy.html` (the external stylesheet has not applied yet, so the page
   paints unstyled), while `index.html` passes. Reproduced locally on both
   v2.2.2 and v2.2.3, so it predates the analytics removal, and CI runs this
   check (`.github/workflows/ci.yml`), so main is likely red. It is
   intermittent, not deterministic: the same `site/` tree fails and passes
   the same check on consecutive runs, so the first-paint detection in
   `check-render.js` is the likely culprit rather than `privacy.html`
   missing the inline critical CSS that keeps `index.html` styled.

4. **Video download deterrents vs. the CC BY-SA 4.0 content license** -
   v2.2.4 adds casual-copy deterrents to the videos (no right-click save,
   `controlsList="nodownload"`, no picture-in-picture) while
   `CONTENT-LICENSE.md` still licenses the videos under CC BY-SA 4.0,
   which expressly permits downloading and sharing. The deterrents are
   cosmetic only (the .mp4 URLs stay directly fetchable). Open question:
   exclude the videos from the CC license, or drop the deterrents.
