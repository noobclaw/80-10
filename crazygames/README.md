# 1/80: Life Simulator

Run from the worktree root with Node 24. The scripts use the shared
esbuild, Acorn and Playwright Core installation. Paths can be changed with
`CG_MODULES`, `CHROME`, `CG_PYTHON` (NumPy), `FFMPEG` and `FFPROBE`.
The image checks use Pillow with /usr/bin/python3.

```sh
export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
node --test tests/crazygames.test.mjs
node tools/check-engine.cjs
node tools/build_crazygames.mjs
node tools/verify_crazygames.mjs
node tools/gen_crazygames_media.mjs
node tools/soak_crazygames.mjs
```

The negative controls `RED=host node --test tests/crazygames.test.mjs`
and `RED=zip node tools/verify_crazygames.mjs` must exit 1. Build before
the ZIP control. Recheck without RED to produce passing evidence.
The soak takes at least 1,800 real seconds. Keep the build unchanged
until it finishes. Each browser run checks the archive against the build
manifest. Verification adds the observed blocked init count to that manifest.

## Inputs and channel changes

- The simulation comes from `assets/scripts/Engine.js`. Its original
  Data.js dependency is ignored in this checkout. The build verifies
  `delivery/Data.js` against the runtime hash in `data/provenance.json`.
- The formatter and English tables come from `origin/feat/ios-global-i18n`
  via local Git. The compiler records the resolved commit, checks the engine
  and translation slots, selects the English column and replaces internal
  Han keys with fixed-width ASCII tokens. Generated modules live under
  `crazygames/generated/`. The unit suite compares seeded runs with the
  original engine, excluding the per-run random identifier.
- The book, illustrations, navigation, platform adapter and build tools
  belong to this channel. The original audio generator writes to a temporary
  build directory. The game keeps a current run, milestone stamps, the 50
  most recent completed lives and preferences under `atlas.1`.

## Outputs and verification boundaries

| Folder | Host policy | Ads | Read-only state |
| --- | --- | --- | --- |
| dist/crazygames-basic | CrazyGames domains | Off | No |
| dist/crazygames-qa | Also localhost and 127.0.0.1 | Off | Yes |
| dist/crazygames-full-qa | Also localhost and 127.0.0.1 | Test paths | No |

Use the Basic folder for Portal file selection. The ZIP is a local archive.
Store assets have their own folder at `dist/crazygames-media/`. Local
verification serves files on loopback and intercepts the SDK for repeatable
tests. Portal Preview, Progress Save configuration, real account sync and
live ads require separate platform verification.
