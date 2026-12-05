# Starlight Cartographer — build summary

**Game:** Starlight Cartographer. Pilot the survey ship SS Wayfinder across a
seeded 3600×2400 star map of 8 star systems (16 planets + 4 anomalies = 20
survey sites). Fly with thrust/drift physics, scan sites for ore, survey data,
credits and fuel, spend credits in the outfitter (engine, scanner, cargo,
shields), dodge asteroid fields, refuel at depots, and keep the expedition log.
Built from scratch in this session (after the 19:00 +07 opening) in
`~/workspace/makefun/space/entry/` — no starter code reused except the kit's
unchanged `vendor/makefun-game.ts` and MIT `LICENSE`.

## Controls

- **WASD / arrows** — thrust. **Click map** — set a course (autopilot flies
  there). **Click a planet/anomaly** — select it, fly to it, see its info panel.
- **E** — scan a site in range (or fly to a selected site and the scan starts
  by itself). **U** — outfitter, **1–4** buy. **P / Esc** — pause.
  **Space / Enter / click** — start and restart.

## Win / lose

- **Win:** survey all 20 sites — all 8 systems fully charted.
- **Lose:** hull reaches 0 (asteroid fields drain 5 hull/s) or the tanks run
  dry far from a fuel depot and the ship is stranded (12 s grace).

## Verification (all done 2026-12-04 ~19:15 +07)

- **Playtest (real browser + keyboard):** launched from title, flew with
  WASD, scanned Vela II (Ice World): +11 ore, +20 data, +12 cr, surveyed 1/20;
  bought Ion Engine Mk II (60 cr) + Long-Range Scanner (50 cr) in the
  outfitter; pause/resume and click-to-course all work. **Console errors: 0.**
- **Lose paths (Node sim):** parked in an asteroid field → hull 0, lost after
  20 s ("Hull torn apart in an asteroid field."); fuel 0 far from depots →
  lost after 12 s ("Stranded with empty tanks…").
- **Win path:** the staged-victory autopilot surveys 20/20 in 4 sols, fuel
  and hull 100 — a real win through the real rules.
- **Screenshots (1280×720 JPEG, all ≤256 KiB):** 1-title.jpg 92.2 KiB,
  2-explore.jpg 67.2 KiB, 3-discover.jpg 80.0 KiB, 4-victory.jpg 87.0 KiB.
  Each shows the ship, planets/sites, resource figures (HUD) and the
  expedition log; all four visually inspected. Determinism: byte-identical
  sha256 across two separate browser runs (see hashes below).
- **Hand-in (`main.ts`) run twice:** both exit 0, outputs byte-identical,
  `dossier.json` sha256
  `52ea7709f7afbe19673a096a81643f406628cd1496457b0d92e954070b1ef60d`
  (508,280 bytes, under the 1.5 MiB cap). `game/index.html` 857 bytes.
- **Kit CLI check** (`node cli/makefun.mjs check --kit . --repo <entry> --worktree`):
  PASS competition_open, snapshot (18 files, 465,922 bytes), license_osi (MIT),
  entrypoint (main.ts → node22). FAIL transcripts_present — expected: no
  transcripts bundle exists yet; bundling is the submit run's job. The five
  "at submission" items (repo public/owner/created-after-open/commit/duplicate)
  are deferred to submission, when the repo exists.

## Screenshot hashes (deterministic, two runs identical)

- 1-title.jpg `26f32b1ef5449405f182b516cdd441ebb4fb09a64b5ea60814186eddb562c831`
- 2-explore.jpg `68da22b173ee4327ff4b67fc23a56f53985e20753f775842aca08c3c395c99f6`
- 3-discover.jpg `2629d861576222add6d8643980b45013d8e133b041162f6b68a57008b24c1a2c`
- 4-victory.jpg `3d2308199c710f9674b1a1e03749545c0f95eb949e984aad9f71deb0bb29cf30`

## For the Dec 5 submit run

- **Do NOT submit from this directory directly.** Create a NEW GitHub repo
  (after the opening — any time now) named e.g. `starlight-cartographer`,
  copy the whole `entry/` in as the repo root, add
  `.makefun/owner.json` with `{"wallet": "<Lam's account wallet>"}` (GitHub
  owner waloaq is linked, so the claim file is only needed if the checks ask
  for it), set the repo About (website on make.fun + topic `makefun`) and the
  README badges per RULES.txt Enter step 4 — note the repo README is currently
  the game README; the submit run must add the three make.fun badge images
  and a link to make.fun before submitting.
- **Transcripts:** bundle this build session AND its parent session
  (top-level agent runs `bundle` once subagents finish; this subagent's rows
  still need attaching by the top level). Then re-run the kit `check` with
  `--transcripts` — it must pass before `submit`.
- **Submit as Dec 5 slot 1** before the round-1 cutoff 13:00 +07 Dec 5
  (2026-12-05T06:00:00Z). Title: "Starlight Cartographer".
- No repo was created and nothing was submitted in this build run, by design.
