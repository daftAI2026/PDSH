<!--
[INPUT]: 依赖唯一版本、元信息、发布门和官方管理器。依赖中文发布合同的现行事实。
[OUTPUT]: 提供英文使用边界、交付、升级兼容与验收说明。历史原文指向中文权威归档。
[POS]: 根发布契约的英文入口；与中文版共享边界，不翻译或复制不可改写的原文区块
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
-->
# PDSH Distribution and Acceptance

English · [简体中文](PUBLISHING.md) · [README](README.en.md)

PDSH is installed from its GitHub repository or the npm package `@daftai/pdsh` as one Harness Bundle.
Users enter the repository URL or npm package name on the official Plugins page.
GitHub sources install from the default branch; npm sources install a public version from the npm registry.
Users do not need Git commands, an npm account, or a separate screenshot helper.
Stable tags anchor in-plugin updates.
Publishing to npm requires separate explicit authorization for each release.
GitHub Releases are disabled by default.
A request to publish authorizes `main` and a stable tag only.
Creating a GitHub Release requires separate explicit authorization.

[update-source.ts](src/client/update-source.ts) reads the GitHub tags API, not the releases API.
[updater.ts](src/client/updater.ts) compares stable SemVer versions and installs the fixed SHA resolved from the selected tag.
Release pages and attachments are not update dependencies.
`package.json.version` is the only hand-maintained version.
Generated runtime artifacts are committed before installation.
User installation does not compile the project.

When a DSH host upgrade changes APIs or layout, use the project-local [pdsh-host-compatibility skill](.agents/skills/pdsh-host-compatibility/SKILL.md) to assess the change before adapting the source.
`pnpm compat:assess` lists source touchpoints without operating DSH or certifying compatibility.
Neither the skill nor the tool installs PDSH updates or replaces the gates below.

Use the project-local [pdsh-release-lifecycle skill](.agents/skills/pdsh-release-lifecycle/SKILL.md) for RC testing and stable publication.
It coordinates existing tools and binds candidate bytes to actual runtime evidence.
It grants no installation, restart, or publication permissions and stores no session progress.

## Host Update Reminders

A public workflow checks official tags daily at 01:23 UTC.
It monitors stable releases and RCs after the fixed RC3 baseline.
A new version creates an issue requesting manual compatibility review.
Deduplicate each tag against issues authored by the workflow bot.
Closed issues from that bot also participate in deduplication.
Manual runs default to dry-run; scheduled runs create actual reminders.
It does not test Desktop rendering or prove the absence of breaking changes.
It does not change dependencies, install the Host, or publish PDSH.
Workflow success is not compatibility acceptance.

## Public Metadata and Tag Gate

`PUBLIC_METADATA` in `tools/release-metadata.ts` is the sole source for public descriptions and Topics.
The tool synchronizes only the marked one-line description in each README.
Keep product behavior, installation, compatibility, and unverified gates aligned in both languages.
Review body text and preview images manually.
Machine comparisons do not prove feature or privacy claims.

```sh
pnpm metadata:sync          # Sync both README descriptions, package and locale metadata; not versions
pnpm metadata:check         # Read-only local check
pnpm metadata:sync-github   # Explicitly sync About, homepage and Topics; verify the response
pnpm metadata:check-github  # Read-only remote check; network or authentication failure fails the gate
pnpm test
pnpm run bundle
# After review and commit, run on clean main:
pnpm release:check
```

Before enabling repository hooks, inspect `git config --get core.hooksPath` and active hooks in `.git/hooks/`.
Run `git config --local core.hooksPath .githooks` only when no custom hooks exist, or when the setting already points to `.githooks`.
Do not replace another hook setup.
The versioned pre-push hook runs `release:check` before pushing a new stable tag.
Unsynchronized local descriptions, About, or Topics fail the gate.
Existing stable tags cannot be rewritten or deleted.
Ordinary branch and RC pushes are outside this stable-tag gate.

This is local protection, not a GitHub server rule.
Other clones without the hook, or `--no-verify`, can bypass it.
The check does not repair files, commit, publish, or operate DSH.
If an omitted description is discovered after publication, deliver its correction with a later version; do not move the published tag.
The release gate checks the version-independent `Release` section in AGENTS.
The manifest and both READMEs declare the current version.
The guide does not use per-version section titles.

## Single Bundle and Native Artifacts

Keep one `@daftai/pdsh` Bundle, one `pdsh` Host, and one root Client.
Identity, title masking, and capture remain internal features, not dependency packages.
Host starts the packaged macOS or Windows helper only after an explicit capture action; the helper then exits.
Do not add an installer, persistent service, local server, or Main debugging bridge.

`native/build.sh` builds a macOS 14+ arm64/x86_64 universal helper.
`pnpm run bundle` uses npm to select members and checks mode 0755 in the actual archive.
On POSIX, check source and installed executable bits separately.
Check the actual archive mode on every platform.
Windows stat does not establish POSIX permissions.
Do not repair packaging errors with install hooks or runtime `chmod`.

`native/windows/build.ps1` builds the Windows helper with Windows SDK/MSVC.
`native-windows.yml` runs real Windows save-directory contracts and uploads short-lived x64 artifacts; it does not capture pixels or publish automatically.
Bind CI results and download digests to the build commit before committing the actual PE to `native/windows/window-capture-x64.exe`.
The release gate checks x64, console PE, and the `asInvoker` manifest.
Missing or fabricated artifacts cannot be distributed.
Compilation, directory contracts, and PE checks do not prove Windows Desktop behavior.

Windows can build a stable bundle or an RC.
The local SDK rebuilds the Windows helper.
The Mac helper and every native compilation input must match the pinned baseline.
Changed inputs require a rebuild with the macOS SDK.
Reuse does not establish a new Mac build or Desktop test.
Windows invokes the npm CLI through Node.
Stable archives remain in a private temporary directory with a verified ACL.
The Windows build workspace is not treated as a private directory.
Its tar implementation writes helper mode 0755 during packaging.
The archive gate independently checks members, bytes, architecture, and mode.
Windows stat does not establish POSIX permissions.
No installation hook or runtime chmod repairs the package.

## npm Distribution

`@daftai/pdsh` is also public on the official npm registry.
The root manifest sets `private` to false and `publishConfig.access` to public.
The npm package reuses the root manifest, version, file list, and built artifacts; it is not a second package identity.
Publish the validated archive with `npm publish <validated archive> --access public`.
After publishing, read the registry version and integrity, then verify the installed copy.
The npm channel does not change plugin config addresses, update contracts, or acceptance gates.

## Upgrade Compatibility

Versions `0.3.2` and earlier need one normal load during their first upgrade.
An existing v1 business shell can replace capture, save, and added business payloads through the same in-plugin tag path.
Changes to root Config, the base Remote protocol, or the fixed shell remain separate load boundaries.

Version `0.5.2` preserves the v1 capture/save contract and assembles a separate wallpaper interface with the current business implementation.
Entry points must check the actual Host version and capability.
The existing gallery remains available offline.
Same-process official tag upgrades must verify capture and wallpaper separately; successful installation does not prove either feature is ready.

The repair tag is not a no-restart migration for a running `0.5.0` v2 shell.
That shell rejects the restored v1 payload; do not describe its upgrade as compatible.
A normal Host load and replacement of an older capture business payload are different boundaries.

## Temporary RC Packages

RC packages use the same platform build and archive gates described above.

`pnpm bundle:rc 1` creates isolated temporary staging from the current public source.
The same builder produces `@daftai/pdsh-rc` / `pdsh-rc` and a numbered candidate version based on the stable manifest.
The stable package name, version, and existing archives remain unchanged.
UI metadata identifies the RC; settings and browser editing preferences are isolated.
The RC does not offer stable update installation.
Archives go to `output/rc/`; an existing candidate cannot be overwritten.
Receipts record source dirtiness and its digest; uncommitted code is not a stable tag.

Installation still uses the official plugin manager.
Disable the stable package, then install and enable the RC.
After testing, uninstall only the RC and re-enable stable; do not uninstall stable.
The two packages cannot be enabled together: their Remote service and visual adapters own the same capabilities.
Successful packaging does not prove coexistence, removal, or Desktop UI acceptance.
The tool does not install into the user profile, restart Host, or publish either channel.

Merging requires no reverse rename or backup restoration.
The stable manifest, locale, and patch keep their stable identity; RC transformation occurs only in staging.
Commit the shared feature source and packaging tools, not `output/rc/` archives.
`pnpm test` checks stable identity compatibility; `pnpm build` still generates stable runtime artifacts.
Never copy RC manifests, entries, or generated files back into the stable source tree.

## Usage Details

- The screenshot helper ships with the plugin. Do not launch it separately or double-click its EXE.
- Account avatars require signing in. Signing out temporarily shows a generated avatar; signing in restores the selected source without changing its setting.
- Switching to manual drawing hides detected regions but keeps existing redactions. Drawing beyond the image commits only the intersection. Losing focus or cancelling does not add an unfinished redaction.
- macOS detection uses the studied full-window layout. Windows uses native client-area offsets bound to the screenshot. Manual drawing remains available when geometry is unknown or inconsistent.

Windows preview/export proportions were verified for a representative region.
Complete pixel alignment and cancellation during active capture remain unverified.
Native candidate-to-final-PNG alignment in the final stable macOS installation remains unverified.
Pixel consistency across warm switches, dark and opposite Host/OS themes, and English Desktop remain unverified.
See [this version's acceptance status](#0510-release-decision-recent-avatars) for recent-avatar checks and other unverified gates.

## Separate Verification Gates

Isolated Host acceptance reads the matching official runtime manifest.
The PNPM command JSON passed to `verify-host.ts` must include `runtimeManifest`.
It points to the official `primary-runtime/runtime.json`.
Its desktop version must match the fixture, and the executed PNPM version must match the manifest.
The verifier records both digests instead of pinning a historical PNPM minor.
Start the verifier with `--expose-internals` so it can mount the official HMR service.
A queue stub does not replace official profile reconciliation.

### System Wallpapers and Local Gallery

Version 0.5.5 adds local Windows x64 retrieval of system wallpapers.
It selects up to five installed default and theme wallpapers.
If fewer than five items are available, it shows the actual count. It does not read the user's current wallpaper or download from the network.
It does not download historical XP or Windows 7 materials.
The released `v0.5.5` macOS catalog is capped at four items.
Version 0.5.6 keeps the complete original four and takes the first five candidates.
If later groups are absent, return only the original four; ambiguous selected associations reject additions.

The macOS adapter chooses representative materials from Apple's local catalog.
The active catalog holds at most five items, not a fixed set of names.
Apple metadata has no per-material OS release field.
Traverse Landscape groups by unique `preferredOrder`.
For each group, choose its unique dynamic or extension material before its Landscape representative.
Stop at five items; the first two groups must remain complete.
Use `representativeAssetID` to associate a dynamic subgroup or root-owned extension.
This catalog association is not a general system-version API.
Reject additions from unknown or ambiguous formats; keep the existing cache.
UUIDs or source digests identify materials; do not reuse system-generation role slots as IDs.

Prefer valid local cache or root-owned HEIC files.
Only explicit fetch or refresh actions read sources and download missing media.
Mounting, tab re-entry, and ordinary selection read only the local gallery.
Fetching does not select a background or show download placeholders or progress rows.
Publish thumbnails once the operation settles; failures retain saved materials and fixed codes.
Fixed codes do not prove a TLS, proxy, or material-source diagnosis.
Never expose raw exceptions, paths, or pixels.

Keep five presets, system wallpapers, and personal images in separate groups.
The personal gallery keeps a thumbnail-sized plus at its end.
An empty personal gallery contains only that plus, without a duplicate heading action.
The system empty tile and heading action share one batch-fetch command.
Existing system materials remove the empty tile and show Refresh System Wallpapers.
Refreshing does not delete cached images or the current background.
The Image tab reuses ready or in-flight inventory instead of rebuilding cached DOM.
Read failures retain an alert; empty inventory retains feedback.
Store selected system stills and uploaded images in IndexedDB.
Stable and RC use separate namespaces; preferences store only valid material IDs.
Do not store screenshots, source videos, original filenames, paths, or credentials.
Preserve transparency in uploaded PNGs; reject imports when capacity is full.
Delete only on an explicit action; never silently evict user images.
Verify browser persistence and Desktop restart persistence separately.

Apple video retrieval permits only three strict 206 Range responses.
Read a 64-byte header, at most 2 MiB of trailing `moov`, and at most 16 MiB for the first sync sample.
Bind all three ranges to the same strong ETag and `If-Match`.
Reject compression and redirects; source logical size is at most 1 GiB.
Actual media transfer is at most 18 MiB + 64 bytes.
Reconstruct a complete single-sample MOV before native decoding.
Do not decode truncated movies or fall back to full downloads.
Transport is `/usr/bin/curl` with `--disable` and `shell:false`.
Use system-default TLS without changing the Host dispatcher, CA, or proxy.
Cancellation waits for child close before removing owned temporary files.

The current implementation registers new business interfaces through the official internal capability surface.
The reflection package and root Bundle ship in the same archive.
Derive internal name and version from the root manifest; do not add an installation dependency.
The base shell retains the capture/save contract.
The initial thenable waits for the official child Fiber without replacing the instance identity.
After the base version reply, Client independently checks the capability version.
Wallpaper also requires a pure registration handshake; a local proxy does not prove Host readiness.
Compatible replacement waits for old operations to settle.
Verify actual materials, preview, export, cancellation, and restoration separately.
Source, archive, or isolated Host success does not prove Desktop behavior.

### Standard Layered Gates

1. Run `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm build`, and `pnpm run bundle`. Check the current version's actual tgz members, bytes, permissions, version, and dependency licenses. Do not substitute an older package. Include only the manifest allowlist and npm's fixed package metadata and README files; exclude node_modules, profiles, credentials, logs, and private research.
2. Use `verify-host.ts` with the target DSH's actual PluginManager, Typert Loader, and bundled PNPM in a fresh temporary profile owned by the current user. Bind installed version, runtime bytes, and source digests. Check one root row/Client, eight feature combinations, revision writes and restoration, disable, and re-enable. Do not disable `blockExoticSubdeps`, replace the resolver, or fabricate active state. This gate takes no pixels and does not replace Desktop UI testing.
3. Record actual Desktop acceptance separately: the target artifact's theme, entries, search expansion/collapse, three feature switches, capture coverage/scale, retake, copy, directory selection/direct save, cancellation, and disable. Verify official-manager upgrades separately; experimental reinstall is not upgrade evidence. Ordinary feature switches need no restart. Package replacement follows the Host's explicit load/restart result and preserves unsaved work.

## 0.5.25 Release Decision: Public npm Distribution

The user explicitly authorized publishing `@daftai/pdsh` to the @daftai organization on npm.
0.5.24 keeps its existing tag and Git archive; the npm channel starts with this version.
The root manifest sets `private` to false and `publishConfig.access` to public.
Publish only the validated 0.5.25 archive to the official npm registry. Do not create a GitHub Release.
Read the registry version and integrity, then verify the installed copy of the same version.
Isolated Host 0.3.0-rc.5 passed runtime loading, settings writes, the eight feature combinations, and disable/re-enable.
Desktop interaction, native pixels, and physical Windows testing remain unverified.

## 0.5.24 Release Decision: Unbounded Host Protocol Peers

Set the `@deepseek-ai/cordis` and `@deepseek-ai/dsh-typert-protocol` host peers to `*`.
Keep the peer names so the same Host supplies the protocols. Remove the version ranges so the Host no longer skips PDSH by version.
These ranges came from the 0.3 adaptation, not the original design.
Keep runtime capability handshakes, Typert signature checks, and failure fallback.
Fix actual API breakage after a run exposes it.
The 0.5.23 Typert peer range ended at 0.3.0-rc.2.
0.3.0-rc.3 treated that version as incompatible and skipped the whole Bundle at startup.
Isolated Host 0.3.0-rc.3 passed fresh installation, runtime loading, the eight feature combinations, disable, and re-enable.
This release is authorized for main and v0.5.24 only. Do not create a GitHub Release or publish to npm.
Desktop interaction, native pixels, and physical Windows testing remain unverified.

## 0.5.23 Update Checks and Manual Recovery

Use the live Typert descriptor for `listBundles` before updating.
Pass no arguments for the old signature and `{ names: ['@daftai/pdsh'] }` for the new one.
Stop on an unknown signature or inventory mismatch. Never try an install to probe a signature.
Offer manual recovery on rate limiting, inventory failure, two consecutive source failures, or installation failure.
This action only displays and copies an address, pinned to the commit when known.
An older Client cannot display the new action. Use the official **Add Plugin** dialog.
A failed hot activation can still change the installed version. Check it before restarting.
This repair is authorized for main and v0.5.23 only.
On Harness 0.3.0-rc.2, the 0.5.9 service is unavailable before the upgrade.
Restart normally after replacing 0.5.20 in place. Hot activation is not guaranteed.
Desktop interaction, native pixels, and physical Windows testing remain unverified.
Isolated Host checks do not cover Desktop, native pixels, or a physical Windows machine.

## 0.5.21 Release Decision: Harness 0.3 Sidebar and Capture Service

Address fixed-width strokes, clipped controls in the collapsed sidebar, and scrolling title masking tracked under [#8](https://github.com/daftAI2026/PDSH/issues/8).
Keep the generator and protocol inputs pinned at build time.
At runtime, use Cordis and the Typert protocol supplied by the same host.
Rebuild the universal helper with the macOS 27.2 SDK, retaining macOS 14 as the minimum.
The Windows reuse check pins that binary and all unchanged build inputs.

On Desktop 0.3.0-rc.2, the 0.5.9 capture service is unavailable before the upgrade starts.
The old-shell same-process upgrade gate failed. A restart-free upgrade is not guaranteed.
If the controls do not return, save your work and restart normally as directed by the host.
The user authorized publishing this repair tag first and will perform the actual upgrade.
Desktop interaction, native pixel alignment and Windows machine acceptance remain pending.
Isolated installation, actual runtime loading, disable and re-enable must pass.
Push only main and v0.5.21. Do not create a GitHub Release or publish to npm.

## 0.5.20 Release Decision: Settings Snapshots and Template Provenance

Remove schema callbacks that fail official form projection and JSON transport.
Host and Client share data-only schemas and the same template resolver.
Preserve legacy values; Use default records a snapshot bound to the stored template.
Save custom templates and their source atomically; respect old-Client single-field edits.
The user chose tag-first publication and subsequently reported successful upgrade acceptance.
Windows live tests and native pixel alignment remain independent acceptance gates.
Real JSON, official Client validation, and isolated upgrades must pass.
Publish only main and v0.5.20; do not create a GitHub Release or publish to npm.

## 0.5.19 Release Decision: Shorter Default Filename

Use `PDSH-{date}-{time}` as the default template.
Normalize exact matches for both legacy defaults with Schemastery transform.
Preserve raw overrides; do not nest settings writes inside Host loading transactions.
Preserve custom templates; never replace the screenshot substring globally.
Keep directories, formats, collision numbering, and atomic save contracts unchanged.
This change only updates defaults and configuration normalization; do not install into live Desktop.
Contract tests do not replace live upgrade or native pixel-alignment acceptance.
The user authorized direct publication after the change: push only main and v0.5.19.
Do not create a GitHub Release or publish to npm.

## 0.5.18 Release Gate: Host Settings Compatibility

Fix settings render failure after the Host removed its positioning hook.
Use browser CSS anchors for avatar history without Host version gates.
Preserve frame clearance, keyboard behavior, outside dismissal, and focus return.
Keep a bounded centered panel when anchor capabilities are unavailable.
Add no dependencies and change neither config addresses nor capture protocols.
The isolated upgrade gate uses official access policies and a lifecycle-owned Peer.
It preserves the Manager result and checks actual root and implementation replacement.
The same-source Mac RC passed Desktop settings and avatar-history acceptance.
Nickname, avatar selection, and capture-switch writes were restored after testing.
Tab, Escape, outside dismissal, and focus return passed.
Full-window capture, suggestion selection, and selection retention after retake passed.
The official Plugins page removed the RC and re-enabled the retained stable bundle.
The user authorized Windows acceptance after the stable tag is available.
Stable-tag upgrades and final pixel-by-pixel alignment require separate acceptance.
Publish only main and v0.5.18; do not create a GitHub Release or publish to npm.

### 0.5.18 Post-release Acceptance

The user reported normal functionality after updating on Windows and then on Mac.
Both results are user-reported acceptance, not agent-run cross-platform measurements.
Final pixel-by-pixel alignment, permission withdrawal, and other boundary cases remain separate acceptance gates.

## 0.5.17 Release Decision: Automatic Region Detection

Automatic suggestions no longer read Host or engine versions.
Validate the viewport, native scale, PNG dimensions, and before/after geometry on every capture.
Keep Mac full-window mapping and Windows same-image client-area offsets unchanged.
Unknown or changing geometry preserves the photo and manual redaction.
Add no dependencies, observers, polling, or capture permissions.
The same-source RC completed official installation and user manual testing on Mac.
The agent checked native AX selection, selection retention after retake, and stable-bundle restoration.
The stable archive and exact Host lifecycle still require independent verification.
Windows Desktop acceptance for this change and final pixel-by-pixel alignment remain unverified.
The stable-tag upgrade remains unverified; RC installation is not upgrade evidence.
The user accepted these unverified gates and authorized this repair tag.
Publish only main and v0.5.17; do not create a GitHub Release or publish to npm.

### 0.5.17 Post-release Acceptance

The user reported successful functional testing on Windows.
This is user-reported acceptance, not agent-run measurements.
Final pixel-by-pixel alignment and stable-tag upgrade gates still lack additional evidence.

## 0.5.16 Release Decision: Follow Prompt

Add “或者关注” after the project link and before the author link in Chinese.
Use “or follow” in English, with one ordinary space on each side.
Keep the original sentence, destinations, Host-generated icons, and default layout.
Keep features, protocols, native helpers, and the update path unchanged.
Publish main and v0.5.16 directly as requested by the user.
Do not create an RC, install the bundle, or restart Desktop.
Check the full contracts, stable archive, and exact Host independently.
Keep unverified Desktop gates separate; do not create a GitHub Release or publish to npm.

## 0.5.15 Release Decision: Support Message Order

Restore the original plain-text sentence without linking words inside it.
Place the project link, then the author link, after the pointing finger.
Keep one ASCII space on each side of the finger and between the two links.
Let the Host generate site icons; do not add a separate X symbol or custom icon.
Keep the default text size, spacing, and left alignment; do not change CSS.
Keep the summary, features, protocols, native helpers, and update path unchanged.
The user requested a direct stable release; push main and v0.5.15 for this correction.
Do not create an RC, install the bundle, or restart Desktop.
Check the full contracts, stable archive, and exact Host independently.
Keep unverified Desktop gates separate; do not create a GitHub Release or publish to npm.

## 0.5.14 Release Decision: Support Entry Placement

Keep the summary; localized details contain the Star message and author link.
The GitHub link opens the project; the fixed author label keeps its original X address.
Remove the React footer, unused copy, styles, and source records.
The official Markdown renderer owns the sole support entry, without new buttons or settings.
Do not change identity, title masking, capture, save, wallpaper, or the update path.
The user authorized publishing main and v0.5.14 directly for this presentation change.
Do not create an RC, install the bundle, or restart Desktop for this release.
Check the full contracts, stable archive, and exact Host independently.
Do not report earlier Desktop results as this version's acceptance; keep unverified gates separate.
Do not create a GitHub Release or publish to npm.

## 0.5.13 Release Decision: Usage Guide Entry

Keep the existing summary; each localized detail contains only a usage guide link.
The Chinese link opens the repository README; the English link opens the English README.
Keep meta.detail so the full README does not return above the settings.
Do not change features, Config, Remote protocols, native helpers, or the update path.
The user authorized publishing main and v0.5.13 directly for this documentation change.
Do not create an RC, install the bundle, or restart Desktop for this release.
Check the full contracts, stable archive, and exact Host independently.
Do not report earlier Desktop results as this version's Desktop acceptance.
Keep existing unverified boundaries; do not create a GitHub Release or publish to npm.

## 0.5.12 Repair-Tag Validation: Host Upgrade Adaptation

Restore entry integration with DeepSeek Harness Desktop 0.2.2-rc.1.
Read live artwork and stroke data after native search icons move to same-document symbols.
Resolve the search label from the Host dictionary instead of embedding native translations.
Read sidebar state from its unique layout owner instead of fixed wrapper depths.
Use one-line Chinese and English Markdown details with Host locale fallback.
Unknown or ambiguous structures still hide the entry; do not guess future hosts.

The same-source Mac RC passed both workspace entries, the title toggle, and short details.
The collapsed-sidebar session camera, initial capture, retake, and close passed.
The RC was uninstalled; the stable bundle and its original settings were restored.
Desktop was not quit or restarted during these actions.
The stable archive and exact Host must still pass their independent gates.
The user authorized pushing main and v0.5.12 before testing the green update entry.
That upgrade must confirm the fixed SHA, actual features, and unchanged processes.
An RC first installation does not prove the stable-tag upgrade.

The user will arrange Windows Desktop verification after the tag is available.
Final pixel-by-pixel native PNG alignment and restart persistence remain unverified.
This version does not change the native helpers, capture, save, or wallpaper contracts.
Existing unverified gates remain separate; do not report them as passed.
Do not create a GitHub Release or publish to npm for this version.

## 0.5.11 Repair-Tag Validation: Root Config Hot Reload

Keep one Bundle, one root Entry, and the existing settings address.
The new business payload imports the root from the current installation using a standard versioned URL.
Replacement uses the official Cordis Registry and serialized HMR queue.
Settle the old root before starting the new root and its lazy business services.
Restore the old root on load failure; do not modify module caches or the resolver.
Preserve the official Manager's `restart-required` installation result.
Record capability activation separately from installation.

Upgrade from the pinned `0.5.9` baseline to this candidate in the same process.
Check the new root Config, history entry point, and actual avatar changes.
Verify disable/re-enable, failure recovery, and user settings independently.
Source and isolated Host checks do not replace a Desktop upgrade through the official tag path.
This authorization publishes `main` and remote `v0.5.11` first.
Then verify the in-plugin upgrade from `0.5.9`.
Installing a local archive does not replace that path.
The Mac in-plugin upgrade from pinned `0.5.9` passed.
The user performed the upgrade and manually tested avatar history.
Main/Host processes remained unchanged; installed bytes matched the tag.
History writes, deduplication, exclusion of the current image, and preservation of other settings passed.
The original avatar was restored; only owned test history was cleared.
The user waived a Windows retest for this shared repair.
This result does not cover other unverified gates or arbitrary dependency hot replacement.
Do not create a GitHub Release or publish to npm.
Do not reuse unrelated native results as evidence for this change.

## 0.5.10 Release Decision: Recent Avatars

Local avatars keep the current image and two previous uploads.
Reusing an image updates the most-recently-used order; duplicates use no extra slot.
Clearing history preserves the current avatar.
Account and generated avatars are not added to history.
Avatar, source, and history commit through one Settings revision.
An older Host without the history field retains basic avatar changes without writes to the new field.
The added Config field requires a normal load; no no-restart activation of history is promised.
Settings and history images share circular cropping, size, and a thin semantic border.
A single history image is centered; normal reads add no visible status row.

Before publication, run all contracts, the final stable archive gate, and isolated Host checks.
Mac Desktop evidence belongs to a same-source RC, not the final stable installation.
The RC covered imports, two-item rotation, reuse, clear, cancellation, and keyboard focus.
It also covered light-theme borders, rectangular cropping, one-item centering, and small-window layout.
The RC was removed and the previous stable package restored.

The user authorized main and v0.5.10, followed by an upgrade and normal reopening.
Windows Desktop and the same official tag upgrade await the user's report.
Final stable restart persistence, dark theme, and English Desktop remain unverified.
This is a version-specific publication exception, not permission to skip future checks.
Native helpers, capture, saving, and wallpaper contracts are unchanged.
Earlier unverified gates for those areas remain separate; they are not reported as passed.
Do not create a GitHub Release, publish to npm, or automatically install stable.

## 0.5.9 Release Decision: Update Cancellation

The details page uses concise bilingual copy and the official StateDot while updating.
Cancellation calls the official manager with the installation requestId. No new installer or inferred download progress is added.
Only confirmed termination is shown as cancelled. Applying and too-late outcomes wait for the actual installation result.
A registration race permits at most one additional cancellation call. Cancellation intent prevents automatic reinstallation.
Request ownership fences late replies, and disposal releases the progress subscription.
Config, Remote contracts, native helpers, capture, and saving are unchanged.

The user authorized main and v0.5.9 publication before targeted Windows acceptance, with no repeated verification outside the changed scope.
This release runs targeted update, copy, assembly, and guide contracts, plus type, build, real archive, and clean-main release gates.
The full test suite and isolated Host eight-combination feature acceptance are not rerun. They remain NOT_RUN for this release; historical results do not fill them in.
No GitHub Release, npm publication, or automatic live Desktop installation is authorized.

The already-running old Client owns the upgrade into 0.5.9. It cannot display copy or cancellation code that has not loaded yet.
After 0.5.9 is actually loaded, a later stable target is needed to verify the complete new flow.
The user plans to verify this path with 0.5.10 after the next actual issue is completed. Do not fabricate a target, inject progress, or publish an empty version just for acceptance.
Actual Desktop upgrade and cancellation remain pending targeted acceptance. Earlier independent capture, gallery, theme, and persistence gaps remain separate.

## 0.5.8 Release Decision: Continuous Manual Drawing

Asynchronous gallery notifications update only the inspector, preserving the gesture stage.
A zero-button capture loss preserves the draft until the matching pointerup.
Blur, cancellation, mode changes, and a new pointerdown still discard incomplete strokes.
Pointerup commits only the intersection with the source image, once.
Retaking preserves existing redactions and undo history.
This version does not change Config, Remote, native helpers, or export formats.

The current 0.5.8-rc.1 completed 60 strokes on the Chinese light-theme Mac Desktop.
This covered ten strokes per style and thirty strokes with interleaved style changes.
Undo, redo, retake preservation, and the next stroke were also checked.
All three file formats were saved and their redacted images inspected.
The independent PNG copy was read and its image inspected.
Cancelling the official directory picker returned to editing; the next stroke worked.
These results belong to the current RC, not the final archive or its upgrade path.
The RC was uninstalled; the original stable package's bytes, configuration, and capture were verified after restoration.
A pure DOM baseline identified early capture loss triggered by zero-button movement.
The source of the button state remains unknown; no platform is assigned blame.

The user requested additional local regression checks before merging and tagging.
Windows 10 installation and upgrade acceptance follows the tag at the user's request.
Source, archive, and exact isolated Host gates must still pass.
Publish only main and v0.5.8, without a GitHub Release, npm publication, or automatic Desktop upgrade.

Final stable installation and fixed-SHA upgrade remain unverified.
The user reported that losing focus during a held drag discarded the incomplete stroke and the next stroke worked.
This is a user-reported physical test, not agent-generated physical input.
The current fix still requires Windows 10 Desktop acceptance.
The source of zero-button automated input and complete pixel alignment remain unverified.
This drawing regression does not establish dark/inverted themes, English, high DPI,
normal-restart persistence, permission withdrawal, or abnormal-exit behavior.
Do not turn unverified gates into passes or inherit previous release exceptions.

## 0.5.7 Release Decision: Solid Color Tool Sync

Show the color picker only in solid redaction mode.
The tool square, color dot and subsequent regions use the selected color.
Existing regions and undo history retain their individual colors.
Close the color popover before changing tools, leaving no orphaned popover.
Copy/save formats, settings and permissions remain unchanged.

The same-source RC.24 passed physical macOS testing in Chinese and light mode.
Visibility, two colors, undo/redo and mode switching were verified.
Switching to blur with the keyboard closes the popover and retains existing regions.
Native capture and selected colors in a real saved PNG were verified.
RC was uninstalled; the original stable package, configuration and capture function were restored.
These results do not establish final stable installation or fixed-SHA upgrade acceptance.

The user explicitly requested a push and tag, followed by Windows upgrade testing.
This authorization publishes main and v0.5.7 with the disclosed limits.
Do not create a GitHub Release, publish to npm, or automatically upgrade Desktop.
Final stable source, archive and exact isolated Host gates run independently.

Keep these gates unverified for this release:
live installation of the final stable package and the official fixed-SHA upgrade;
actual Windows upgrade and solid-color interactions with the current installation;
Mac dark/inverse themes, English Desktop and high DPI;
normal Desktop restart persistence, permission revocation and abnormal exit;
full-image pixel alignment, JPEG/WebP, copying and active-capture cancellation.
Limited results from earlier versions do not substitute for this candidate's physical testing.
This authorization neither reuses older exceptions nor authorizes later versions.

## 0.5.6 Release Decision: Workbench Settlement and Gallery

Fix drawing settlement after pointer capture or focus is lost.
Clear gesture and draft ownership before releasing capture or committing.
Cancellation does not commit a partial stroke; out-of-bounds drawing commits only the image intersection.
Update editor spacing, themed icons and padding ticks.
macOS takes up to five items in the existing candidate order.
The personal gallery uses a trailing plus; the system gallery supports refresh.

Local independent source review found no confirmed merge blocker.
The GitHub review bot reached its usage limit; do not claim external review approval.
After the unverified gates were disclosed, the user again requested merge and tagging.
This authorization publishes main and v0.5.6 with those disclosed limits.
Do not create a GitHub Release, publish to npm, or automatically upgrade Desktop.

Windows RC23 verified native capture, retake and detected regions.
It verified out-of-bounds drawing, Alt+Tab, PNG copy/save and directory cancellation.
Five wallpapers, personal import, editor close/reopen and stable restoration passed.
Those results do not substitute for the final stable archive or Mac physical testing.
Final source, archive, native and exact isolated Host gates remain required.

Keep these gates unverified for this release:
current Mac Desktop, high DPI, inverse themes and English Desktop;
direct visual glyph/icon acceptance and visible draft removal;
tool switching or pan cancellation during a held gesture and full-image pixel alignment;
normal Desktop restart persistence, live permission revocation and abnormal exit;
v0.5.6 Desktop JPEG/WebP saves and active-capture cancellation;
live installation of the final stable archive and the official fixed-SHA upgrade.
This authorization neither reuses older exceptions nor authorizes later versions.

## 0.5.5 Release Decision: Identity and the Windows Workbench

Signed-out users can explicitly replace the sidebar display identity.
The native menu remains available; account avatars require signing in.
Signing out temporarily uses a generated avatar without changing the selected source.
The avatar and identity row use the host's signed-in layout.
The detail heading trims font whitespace and keeps the version badge typography.

The workbench title is “Edit screenshot”.
The system group and fetch action both use “System wallpapers”.
“Private titles” redacts sidebar session titles.
“Private identity” redacts the sidebar avatar and nickname.
The switches are independent; failure retains the original image and state.
The identity override does not write permanent identity settings.

Windows selects up to five installed default and theme wallpapers.
macOS retains four items; its native inputs and helper bytes are unchanged.
Windows suggestions reuse the shared sidebar recognizer.
Native client-area offsets bound to the image determine PNG coordinates.
Canvas dimensions are read explicitly instead of copying prototype accessors.
Unknown geometry keeps manual drawing; the client-area origin is never guessed.
Suggestions, removal buttons, and the editor title retain distinct accessibility semantics.
The color area and HEX input share a width; endpoints retain hue.

RC11 passed this round's Windows feature acceptance.
It covers short copy, detected regions, both masks, and retaking.
Color controls, five wallpapers, PNG copying, and all three save formats also passed.
Native directory cancellation and stable-package restoration passed.
Export proportions passed for a representative redaction; complete pixel alignment remains unverified.
RC results do not replace the stable archive or the same-tag upgrade gate.

The user requested main and a stable tag after physical testing passes.
The tag is v0.5.5; no GitHub Release or npm publication is planned.
Every added capability requires verification through the same official tag upgrade.
Restarting or toggling features cannot fill missing interfaces after upgrade.
Mac physical testing, high DPI, and cancellation during capture remain unverified.
Permission withdrawal, Desktop abnormal exit, and restart persistence remain unverified.
Complete pixel alignment, dark themes, and English Desktop remain unverified.
After disclosure of these unverified gates, the user explicitly requested the tag.
This authorization covers main and v0.5.5 with those limits.
Unverified gates retain their status; historical 0.5.4 exceptions do not carry forward.

## 0.5.4 Release Decision: Windows Capture Repair

Frame content can be smaller than the capture buffer.
Remove the incorrect equality requirement.
Keep ownership, stable-window, texture-boundary and budget checks.
Config, Remote contracts and media identities remain unchanged.

The user authorized main and v0.5.4 publication.
Then test the official fixed-SHA update from 0.5.3.
Do not create a GitHub Release or publish to npm.
Mac inputs and helper bytes match the frozen baseline.
The user waived this round's Mac machine test.

RC machine checks cover capture, retake and PNG copy.
They also cover PNG, JPEG and WebP file completion.
Other checks cover picker cancellation and duplicate names.
Plugin disable releases the camera and helper processes.
Native fixtures cover target closure and startup termination.
Cancellation during active capture and full pixel alignment remain unverified.
The user accepted these two gaps for this repair-tag validation.
Bind formal archive, native and isolated Host results separately.
Run the stable update test after publishing its tag.
Do not count RC installation as the stable update test.
Respect an official restart-required result.
Restarting requires separate authorization.

## 0.5.3 Release Decision: Session Camera with a Collapsed Sidebar

When the sidebar is collapsed, the session has a camera in its top-right corner.
Both entries share capture, retake, and disposal lifecycles.
Config, the base Remote contract, and media-store identities remain unchanged.
Before publication, verify actual visibility, capture, retake, and stable-package restoration.
Verify same-process official tag upgrades separately; initial RC installation does not replace that gate.
This publication pushes only `main` and `v0.5.3`, without a GitHub Release.
After RC acceptance, the user will click the stable upgrade.
The agent does not install the new stable version or mark the upgrade gate as passed.
Windows real-machine behavior, export alignment, and permission revocation remain unverified.
Dark themes and the English Desktop UI also remain unverified.

## 0.5.2 Release Decision: Added Capabilities on the Same Upgrade Path

This version registers official generated capability surfaces with the versioned business implementation.
Root Config, base Remote identity, and the installation path remain unchanged.
Verify capture and wallpaper through the same tag upgrade; restoring the base does not prove the whole upgrade.
The measured same-process target is a still-running v1 shell.
The immutable published `v0.5.0` v2 shell still rejects v1; do not call it compatible.
The user explicitly authorized stable patch tags such as `0.5.1` and `0.5.2` for incremental verification.
Push only `main` and `v0.5.2`, without GitHub Release or npm publication.
Do not restart or toggle switches; preserve the user's unsaved workbench.
Source, strict assembly contracts, the current archive, and exact Host gates remain required.
After the tag is available, verify the actual official Git upgrade and each new business action.
Final pixel alignment, export, Windows real-machine behavior, and restart persistence remain unverified.
Original requests, red/green results, and Desktop receipts belong only in private documents.

## 0.5.1 Release Decision: Stable Repair Tag Verification

This version retains the v1 capture/save compatibility surface.
The wallpaper extension has its own contract and Host registration handshake.
It restores the upgrade path for still-running v1 shells, not every published shell.
The published `v0.5.0` v2 shell still rejects this v1 payload.
Both older shells read the same path and compare mutually exclusive strings.
This known mismatch is not a compatibility pass.
After disclosure, the user required incremental testing with stable patch tags.
Publish `v0.5.1`, then use the official Git installation path; local archive installation is not tag-upgrade evidence.
Publish only main and tag, not GitHub Release or npm.
Do not restart Desktop or substitute a version increment for a repair.
Final rendering, export, and Windows behavior remain unverified.
Do not turn the gallery timeout under default concurrent tests into a pass.
Bounded full tests, artifacts, and exact Host gates remain required.
Keep the old `v0.5.0` tag unchanged.
Store authorization, upgrade, and failure evidence privately; local success does not prove all older shells compatible.

## 0.5.0 Release Decision

This version delivers macOS system wallpaper retrieval and the local background gallery.
After disclosure, the user explicitly requested publication with these gates still unverified:

- The exact final Desktop artifact and current dark theme.
- Warm-switch selection rings, preview, and state consistency.
- Native candidate-to-final-PNG alignment, copy, save, and cancellation.
- Desktop restart persistence for all four system materials and user images.
- Windows real-machine behavior, permission revocation, and abrupt exit.
- Final RC removal and stable-package re-enablement.

Source, types, all contracts, generated artifacts, and the real archive still must pass.
The exact rc.2 Host installation gate needs a fresh temporary profile.
Check actual business versions on initial load and re-enable.
After `release:check` passes on clean main, push main and `v0.5.0`.
Do not move old tags, publish npm, or modify live Desktop.
The new v2 Remote ABI requires a normal load; do not promise a no-restart upgrade.
This authorization applies only to `0.5.0`, not a later version.
Original requests, experiments, and publication receipts remain private.

## 0.4.0 Stable Tag Decision

Feature branches were merged and obsolete merged branches/worktrees removed after preserving evidence.
The user explicitly requested `v0.4.0` with remaining gates disclosed, so plugin details could discover the update.
Do not locally click update, install, or restart DSH.
Retain `0.3.5` fixed-SHA updates, limited retry, configuration readiness, and actual backend-version checks.
RC identity transformations affect only staging, not stable manifests or settings.

RC9 has macOS light-theme evidence for candidate selection, manual drawing, retained masks, undo/redo, tool highlights, and consistent padding.
Separate DPR 1/2 browser checks cover the production mapping, state, compositor, and PNG encoder: selected padded regions are masked, unselected pixels remain unchanged, manual drawing retains masks, and decoded PNG pixels match the preview.
Neither proves the content origin in a native whole-window PNG.
The exact final Desktop artifact, native redaction placement, Windows behavior, and dark theme remain unverified.

Source, types, the current archive, and exact isolated Host gates remain required.
After `release:check` on clean main, push the reviewed commit and `v0.4.0`, then verify remote refs and the official tags API.
This version-specific authorization does not waive later gates or authorize changes to user installation/settings.

## 0.3.5 First-Attempt Update Repair

Exact rc.2 Manager source and Desktop logs showed a five-second GitHub Git preflight before PNPM; both measured failures occurred there.
The old updater discarded `kind`/`failedAt` and presented a known failure as unknown.
The user chose at most one automatic retry.
Keep the fixed Git SHA and retry only when the official result confirms `changed=false`, `application=failed`, `failedAt=spec-host`, and `packageResult.kind=timeout`.
Recheck the installed version before retrying and stop on Client disposal.
A second failure stops; unknown results, PNPM failures, advanced disk state, and cancellation never trigger automatic reinstall.
Show first-time retry and final-timeout states; classify known failures with the official whitelist, never raw paths/output.
Keep a local Client version mismatch distinct from an unknown connection; preserve work and use normal loading rather than guessing recording permission or changing Host wire contracts.

A fixed-commit archive alternative passed an exact official Manager/PNPM online experiment, but it is not added to the chosen retry path or used to change global Host timeouts.
New contracts must fail on the old updater.
Publish after current full type/tests/archive and exact Remote failure/retry checks.
The old update button still runs old logic; the update that installs the patch does not prove the new retry ran.

## 0.3.4 Backend Implementation Acceptance

The user required testing through a remote version and the plugin's own update button.
Version `0.3.4` adds an instance-version check inside the actual versioned capture method, not only the manifest or Client.
Config, Remote, fixed-shell source, helpers, and runtime dependencies retain the `0.3.3` boundary.
The regression failed on the old closure; source/full tests/archive/exact Host gates precede publication and real remote upgrade/capture measurement.

The remote `0.3.2 → 0.3.3` installation verified the fixed SHA and three runtime files, but the older backend needed one normal restart to load the bridge.
That preparation is not a `0.3.3 → 0.3.4` no-restart pass.
The latter measurement keeps Main/Host PIDs and start times unchanged, avoids Bundle/camera toggles, and captures directly after the update.
Successful installation does not replace runtime or workbench acceptance.

The real remote `0.3.3 → 0.3.4` update passed with unchanged process identities and settings bytes, no enable/capture toggles, native capture, and an actual JPEG commit.
Before both operations, the new Client required Host `implementationVersion` to be `0.3.4`.
The user's independent capture check also succeeded.
This is not Windows, complete redaction, or PNG-alignment acceptance.

## 0.3.3 Remote Upgrade Experiment

The user required remote-tag installation through the in-plugin update button.
This version adds a stable Remote shell, versioned business closure, and actual backend-version confirmation.
Source, archive, and exact Host gates precede the stable tag; local tgz replacement is not remote-upgrade evidence.
Adopting the shell for the first time needs one normal load.
Later measurements must keep Main/Host PIDs and start times unchanged, confirm new business methods loaded, preserve settings, avoid enable/camera toggles, and capture directly after update.
Compatible business replacement is separate from Config/Remote/shell changes; this is not arbitrary Host hot replacement or full Desktop/Windows acceptance.

## 0.3.2 Re-Enable Repair Verification

The user authorized the official `0.3.2` update and further Desktop checks.
This patch rechecks accepted Settings at capture/save entry so an empty projection while the Config owner is not ACTIVE does not lock the child service off.
It adds no loader, revives no disposed service, and changes no helper or runtime dependency.
The new regression must fail before the repair and pass after it.
Full tests, the current archive, and exact isolated Host installation precede the clean-main tag.
After a normal restart loads the changed Host, independently verify disable/re-enable plus capture without another restart and with retained settings.
Record installed manifest, loaded code, and process identity separately; this is not arbitrary Host hot replacement or full Desktop/Windows acceptance.

## 0.3.1 Upgrade Verification Patch

The user authorized a main/tag patch to test the official update path.
Only Client readiness, old-configuration reminders, and installation-result presentation change.
Host source, helpers, and runtime dependencies remain unchanged.
Source, archive, and exact isolated Host checks remain required; this authorization does not prove full Desktop/Windows acceptance or Host hot replacement.
On clean main, synchronize the sole version and generated artifacts, verify `v0.3.1` and the commit, then push main and the new tag without moving older tags.
Record installed manifest, running Client, Host process, and settings separately.
“Enable now” or a new version number does not prove new Host code loaded.
Use only the official manager and preserve settings and unsaved work.

## 0.3.0 Release Decision

The user approved shipping compiled Windows integration before a Windows Desktop test.
Recording-permission rejection/revocation and abrupt exit during save were excluded from this version's gate, not marked passed or known failures.
Normal cancellation, valid commit receipts, and no-overwrite semantics remain required.
Existing macOS candidate capture/workbench evidence does not prove the exact final installation package.
The user scoped delivery to merge/tag; the update indicator and actual `0.2.1 → 0.3.0` upgrade remain for the user to check, with limitations disclosed in README.
This approval and the earlier `0.2.1` exception do not waive later gates or helper/source/archive/exact Host checks.
The archived instruction to synchronize README/AGENTS versions describes the guide at that time; the current guide uses a version-independent Release section.
Review and commit artifacts, run `release:check` on clean main, and push `v0.3.0` without moving older tags.
RC branches do not generate stable update notifications; stable publication needs current authorization.

Plugin details check stable tags only when the plugin's own page opens.
Opening source details still requires a separate installation confirmation, using the official Manager and a fixed SHA.
Do not automatically restart, poll, or persist update state.
Git push does not update an installed plugin; external CLI tools cannot mutate a Desktop-owned profile.
npm is not a publication channel.
Official `application/error`, Fiber/Client state, and the actual page determine loading state; source/tag/archive success does not prove installation completed.

## Historical Contracts

The [authoritative original archive](PUBLISHING.md#历史发布合同原文) preserves nine per-version contracts and adjacent product/upgrade boundaries from the old AGENTS guide.
Their version, channel, and implementation details describe the state at that time.
Historical contracts do not authorize current publication or installation, and do not replace current verification gates.
The original mixed-language block remains byte-for-byte unchanged; this English guide does not duplicate or rewrite it.
The block SHA256 is `ec54f919761a79bd2be1323f216de27aa56d6a757a8d9a29e0a9bd34db0ea784`.
