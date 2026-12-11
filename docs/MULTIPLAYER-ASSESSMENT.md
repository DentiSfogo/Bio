# Two-player training: engineering assessment (lead, 2026-12-11)

Scope (owner, 2026-12-10): after P0, assess the simulation for authoritative multiplayer state, persistent player profiles, shared
campaign checkpoints and reconnection; evaluate Colyseus; reuse existing infrastructure; coordinate with the Experience team; no engine
rewrite, nothing that endangers stability. Counterpart: `docs/COOP-CONTRACT.md` on `bio/experience` (a067b0d, Experience owns it).
Status: **assessment only, nothing built, nothing deployed.** No claim that multiplayer works.

## 1. What the code already gives us (verified in `bio/professional-v5.1`, b5dd64a)

| Need | Existing piece | Fit |
|---|---|---|
| Authoritative mission state | `sim/wb101.js`: pure controller, `apply(command)`, `step(n)` in ticks of virtual time, `snapshot()`, `batchRecord()`, `save()` / `restore` (27 kB, no `Date.now` / `Math.random` / timers: 0 hits) | runs unchanged in Node; one instance per room |
| Commands from views | `sim/wb101-run.js` `wbCmd(intent)` → `WBR.s.apply(...)`, views render `wbSnap()` / `wbTags()` | the single seam to redirect: in a team run `wbCmd` sends the intent through the transport instead of applying it locally |
| Team rules | `sim/px-coop.js` (Experience): `pxcApply`, `pxcServer`, `pxcViewFor`, `pxcAttach(transport, uid)`, 54 Node checks | pure, loads in Node; server applies it, page consumes views |
| Checkpoints | `wb101.save()` (JSON) + the room object (plain JSON, Experience checked round-trip) | a checkpoint = `{room, wb: save(), tick}` written after accepted actions |
| Persistence today | browser `localStorage` only (`SK3` game save, `GTA`, `PGU` academy, `bio-px-v1` profile, mixer, perf tier) | stays local; the server stores rooms, not people |
| Hosting | `tools/preview/serve.js`: plain Node `http`, fixed routes, no dependency, CSP `connect-src 'self'`, atomic publish with rollback | a same-origin `/team` endpoint fits here without a new service |

Not shared today and **not needed for a first team slice**: the 3D world, collisions, NPCs and the plant model run per client.
Two players see each other as an avatar driven by relayed poses (below); physics between players is out of scope.

## 2. Gaps (Engineering)

1. **Second-person actor in `sim/wb101.js`.** `secondCheck` / `secondVisum` accept only `simulated_second_operator` (lines 163, 181).
   Add `second_operator`, set **by the server** from the authenticated member, refused when that member executed the step
   (four-eyes rule). Regression in `sim/test/regression-wb101.js`. Small, isolated; the single-player path stays unchanged.
2. **Clock ownership in a team run.** Solo: the frame loop advances `step(n)`. Team: the server advances ticks at a fixed rate
   (e.g. 10 Hz) and pauses when a member is offline (contract §4 `tick`). The page renders snapshots and never steps the controller.
3. **Transport** implementing contract §3 (`send`, `close`, `onstatus`, `onmessage` with `state` / `event` / `reject`, `seq` dedup,
   server-replaced `uid`).
4. **Avatar presence in 3D.** The teammate's pose (x, z, floor, heading, stair state) at 5–10 Hz, client-authoritative for movement
   (each client keeps its own collision), interpolated on the other side; the server only relays and rate-limits. Uses the existing
   character system (`csMake` clone, Fable's idle/walk clips) as a remote avatar; no new assets.
5. **Session tokens and room storage** (contract §6–7): 128-bit token per member at create/join, rooms as JSON files under the preview
   data dir, retention 30 days (proposal), never in logs with player data.

## 3. Transport choice

| | SSE + POST on `serve.js` | `ws` 8.23.2 room server | Colyseus 0.18.12 / `@colyseus/sdk` 0.18.10 |
|---|---|---|---|
| New dependencies | none | `ws` on the server only | server framework + client SDK in the page |
| Offline single-file build | unaffected (team mode simply "not connected") | unaffected | SDK must be embedded or lazily loaded; size not measured |
| CSP / same origin | same origin by construction | same origin via the same Node process or a path proxy | same |
| Latency for 2 players | POST per action (lobby, mission commands: a few per minute) fine; pose relay 10 Hz = 20 small POSTs/s per room, acceptable for 2 players | lowest | low |
| Reconnection | ours (token, `hello`, fresh `state`) — contract already specifies it | ours | built-in window, still needs our token/place mapping |
| State model | `pxcViewFor` JSON per player (already written) | same | schema delta sync = a second state model next to `pxcViewFor`, unless used only as transport |
| Fit with "no generic abstraction without measured need" | best | good | weakest for 2 players |

Versions read from the npm registry on 2026-12-11 (`npm view`). Nothing installed.

**Recommendation:** first slice on **SSE (server → client) + POST (client → server)** inside the existing preview server process,
same origin, zero new dependencies — the same shape as the Experience team's dev reference server under `tools/px/`, so their lobby
tests and our server share one contract. Move the pose relay to `ws` only if measured latency/overhead with two real clients requires
it. **Colyseus is not recommended now**: its value (matchmaking, schema delta sync, many rooms/players) does not match two-person
rooms with JSON views a few kB in size, and it adds a client SDK to an offline single-file product. Re-evaluate if rooms grow beyond
two players or the pose relay needs interest management.

## 4. Profiles, checkpoints, reconnection

- **Profiles stay local** (no accounts, privacy): the page sends only name, Kürzel, companion look, language when joining (contract §6).
  The server knows members by session token, not by identity. Optional later: export/import of the local profile file.
- **Shared campaign checkpoints:** the server writes `{room, wb: wbController.save(), tick, rev}` after each accepted mission action
  and at mission milestones; `start` of the same unfinished mission restores it. Individual academy stamps are never written from a
  team run (Experience §5; owner decision pending).
- **Reconnection:** token → same place; server marks the member offline after 20 s without a message, pauses the mission clock, frees
  held objects; on `hello` it sends a fresh `state` and the current WB-101 snapshot; the mission resumes when both are back.
- **Server restart:** rooms loaded from disk, all members offline, mission paused until both reconnect.

## 5. Plan (each step gated, nothing affects the solo product)

| Step | Content | Proof |
|---|---|---|
| MP-0 | `second_operator` actor in `sim/wb101.js` (server-set, four-eyes) | Node regression, solo path unchanged (gate) |
| MP-1 | Node room service module (pure: `pxcApply` + one `wb101` controller per room + checkpoint JSON + token map) | Node tests: two fake clients, lobby → mission → second Visum → disconnect/reconnect → restart from disk |
| MP-2 | SSE + POST endpoints `/team/*` in `tools/preview/serve.js`, rate limits, no player data in the access log | local loopback test with two browser contexts; **owner approval** before installing on :8088 (server restart) |
| MP-3 | Page side: `wbCmd` → transport in team runs, snapshots render as today; remote avatar from relayed poses | browser run with two contexts, real input in both |
| MP-4 | Owner Mac playtest with two machines | owner |

Risks: the preview server is shared with releases (a crash takes the site down → the team endpoints run in the same process but behind
try/catch with their own rate limits, or as a second process behind a path route); browser time on the VPS (two contexts = two
SwiftShader pages: run MP-3 checks only at milestones).

## 6. Coordination

Interfaces fixed by `docs/COOP-CONTRACT.md` §3–4 (transport and actions) — Engineering implements the server side against it
unchanged; changes need both teams. Sent to Experience 2026-12-11: their SSE reference server is welcome as a dev tool; MP-0 and
MP-1 are Engineering's next steps after the owner confirms P0 on the Mac.
