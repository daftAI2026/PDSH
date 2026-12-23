/**
 * [INPUT]: 精确 Host、归档、同代 runtime 与 PNPM。临时 profile 不加载补丁或路径叠层。升级门使用官方访问策略和 Peer。Windows 验真实 ACL。
 * [OUTPUT]: 验官方 Manager/HMR 安装、JSON 快照、模板来源、身份配置与业务生命周期。不取像或下载媒体。
 * [POS]: 仓库根目录的集成验收入口；只操作调用方指定且 owner/权限验证的临时 profile，不改写 DSH 用户 profile 或替代官方解析器。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * +--- PNPM 命令 JSON ---+
 * command/args 指向目标安装件的 PNPM。
 * runtimeManifest 指向官方 primary-runtime/runtime.json。
 * 清单的 desktopVersion 须匹配 fixture；实际 PNPM 须匹配清单。
 * 启动此验收进程时传 --expose-internals；官方 HMR 自行使用 Loader 能力。
 */

import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import { validatePackedBundle } from './bundle-artifacts.ts'
import { createHostSettingsWireProbe } from './tools/host-settings-wire.ts'
import { resolveCaptureExportPreferences, DEFAULT_CAPTURE_EXPORT } from './src/shared/capture-export.ts'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { assertWindowsPrivateOwnership, protectWindowsOwnedDirectory } from './tools/windows-temp-ownership.ts'

const FEATURE_FIELDS = ['maskIdentity', 'maskTitles', 'captureEnabled'] as const
const UPGRADE_APPLICATIONS = ['applied', 'restart-required']
type AcceptanceIdentity = { name: '@daftai/pdsh' | '@daftai/pdsh-rc'; entryId: 'pdsh' | 'pdsh-rc' }
type PackageManagerCommand = {
  command: string
  args?: string[]
  env?: Record<string, string>
  runtimeManifest?: string
}

function usage(): never {
  throw new Error('用法: node --experimental-strip-types verify-host.ts <fixtureRoot> <consumerProfile> <rootTgz|PDSH-GitHub-source> <pmCommandJSON> [green|historical-pnpm-red|historical-host-red] [candidateRoot] [upgrade-from-0.5.9]')
}

// +--- 临时目录不等于私有目录；验证 owner 与写权限，不擅自 chmod 调用方内容 ---+
function assertPrivateOwnership(path: string): void {
  if (process.platform === 'win32') return assertWindowsPrivateOwnership(path);
  const entry = lstatSync(path);
  assert.ok((typeof process.geteuid !== 'function' || entry.uid === process.geteuid()) && !(entry.mode & 0o022),
    `必须属于当前用户且不可由其他用户写入: ${path}`);
}

function assertTemporaryProfilePath(profile: string): void {
  const tempRoots = new Set([realpathSync.native(tmpdir())])
  if (existsSync('/tmp')) tempRoots.add(realpathSync.native('/tmp'))
  let existing = resolve(profile)
  while (!existsSync(existing)) {
    const parent = dirname(existing)
    assert.notEqual(parent, existing, 'consumerProfile 没有可验证的临时目录祖先')
    existing = parent
  }
  const existingReal = realpathSync.native(existing)
  const withinTemp = (path: string) => [...tempRoots].some((root) => {
    const rel = relative(root, path)
    return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
  })
  assert.ok(withinTemp(existingReal), `拒绝非 OS 临时目录 consumerProfile: ${profile}`)
  let ancestor = existingReal;
  while (!tempRoots.has(ancestor)) {
    assertPrivateOwnership(ancestor);
    ancestor = dirname(ancestor);
  }
  if (existsSync(profile)) {
    const entry = lstatSync(profile)
    assert.ok(!entry.isSymbolicLink(), 'consumerProfile 本身不得是符号链接')
    assert.ok(entry.isDirectory(), 'consumerProfile 必须是目录')
    assert.ok(withinTemp(realpathSync.native(profile)), `拒绝指向临时目录外的 profile 符号链接: ${profile}`)
  }
}

function assertOwnedTempDirectory(directory: string): void {
  const tempRoots = [realpathSync.native(tmpdir()), ...(existsSync('/tmp') ? [realpathSync.native('/tmp')] : [])]
  const existed = existsSync(directory)
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  if (!existed && process.platform === 'win32') protectWindowsOwnedDirectory(directory)
  const entry = lstatSync(directory)
  assert.ok(entry.isDirectory() && !entry.isSymbolicLink(), `拒绝非目录或符号链接: ${directory}`)
  assertPrivateOwnership(directory)
  const actual = realpathSync.native(directory)
  assert.ok(tempRoots.some((root) => {
    const rel = relative(root, actual)
    return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
  }), `目录逃逸 OS 临时根: ${directory}`)
}

function readPackageManagerCommand(input: string, profile: string): PackageManagerCommand {
  const raw = input.startsWith('{') ? input : readFileSync(resolve(input), 'utf8')
  const value: unknown = JSON.parse(raw)
  assert.ok(value && typeof value === 'object', 'PNPM 命令必须是 JSON 对象')
  const command = value as Partial<PackageManagerCommand>
  assert.equal(typeof command.command, 'string', 'PNPM 命令缺少 command')
  assert.ok(isAbsolute(command.command!) && existsSync(command.command!), 'PNPM command 必须是可验证的绝对路径')
  assert.ok(command.args === undefined || (Array.isArray(command.args) && command.args.every((arg) => typeof arg === 'string')), 'PNPM args 必须全为字符串')
  assert.ok(command.env === undefined || (typeof command.env === 'object' && Object.values(command.env).every((item) => typeof item === 'string')), 'PNPM env 必须是字符串键值')
  const safeEnv = Object.fromEntries(Object.entries(command.env ?? {}).filter(([key]) => ['ELECTRON_RUN_AS_NODE', 'ELECTRON_NO_ATTACH_CONSOLE'].includes(key)))
  assert.ok(Object.keys(command.env ?? {}).every((key) => ['ELECTRON_RUN_AS_NODE', 'ELECTRON_NO_ATTACH_CONSOLE'].includes(key)), 'PNPM env 只允许 Electron as-Node 参数，隔离 token 与任意执行变量')
  const managerDir = join(profile, '.plugin-manager')
  assertOwnedTempDirectory(managerDir)
  const isolatedGlobalConfig = join(managerDir, 'global.npmrc')
  if (!existsSync(isolatedGlobalConfig)) writeFileSync(isolatedGlobalConfig, '', { mode: 0o600, flag: 'wx' })
  assertOwnedTempDirectory(join(managerDir, 'pnpm-store'))
  return {
    command: command.command!,
    runtimeManifest: command.runtimeManifest,
    args: [...(command.args ?? []), `--store-dir=${join(managerDir, 'pnpm-store')}`],
    env: {
      ...safeEnv,
      ELECTRON_RUN_AS_NODE: '1',
      npm_config_userconfig: join(profile, '.npmrc'),
      npm_config_globalconfig: isolatedGlobalConfig,
    },
  }
}

function managerRegistry(profile: string): string {
  const npmrc = join(profile, '.npmrc')
  if (!existsSync(npmrc)) return 'https://registry.npmjs.org/'
  const configured = readFileSync(npmrc, 'utf8').split(/\r?\n/)
    .map((line) => /^\s*registry\s*=\s*(\S+)/.exec(line)?.[1])
    .find(Boolean)
  return configured ?? 'https://registry.npmjs.org/'
}

function assertEmptyConsumer(profile: string): void {
  const existed = existsSync(profile)
  mkdirSync(profile, { recursive: true, mode: 0o700 })
  if (!existed && process.platform === 'win32') protectWindowsOwnedDirectory(profile)
  assertTemporaryProfilePath(profile)
  const allowedInitialFiles = new Set(['.npmrc', 'pnpm-workspace.yaml'])
  const existing = readdirSync(profile)
  assert.ok(!existing.includes('node_modules'), '初始 consumer 必须没有 node_modules')
  for (const name of existing) {
    assert.ok(allowedInitialFiles.has(name), `初始 consumer 只能有常规 .npmrc/pnpm-workspace.yaml；拒绝复用 ${name}`)
    const entry = lstatSync(join(profile, name))
    assert.ok(entry.isFile() && !entry.isSymbolicLink(), `初始文件必须是普通文件: ${name}`)
    assertPrivateOwnership(join(profile, name))
  }

  const npmrcPath = join(profile, '.npmrc')
  const npmrcText = existsSync(npmrcPath) ? readFileSync(npmrcPath, 'utf8') : ''
  for (const line of npmrcText.split(/\r?\n/)) {
    const value = line.trim()
    if (!value || value.startsWith('#')) continue
    const match = /^(registry|@daftai:registry)\s*=\s*(\S+)$/i.exec(value)
    assert.ok(match, 'isolated .npmrc 仅允许默认或 @daftai registry，不得注入认证、脚本或其他 PNPM 配置')
    const url = new URL(match[2])
    assert.ok(['http:', 'https:'].includes(url.protocol) && !url.username && !url.password, '.npmrc registry 必须是无凭据的 HTTP(S) URL')
  }

  const workspace = join(profile, 'pnpm-workspace.yaml')
  const workspacePolicy = 'packages:\n  - .\nnodeLinker: hoisted\nblockExoticSubdeps: true\nautoInstallPeers: false\n'
  const workspaceText = existsSync(workspace) ? readFileSync(workspace, 'utf8').replace(/\r\n/g, '\n') : workspacePolicy
  assert.equal(workspaceText.trimEnd(), workspacePolicy.trimEnd(), 'workspace 仅允许隔离 root、hoisted 与 blockExoticSubdeps:true 配置')

  if (!existsSync(npmrcPath)) writeFileSync(npmrcPath, '', { mode: 0o600, flag: 'wx' })
  if (!existsSync(workspace)) writeFileSync(workspace, workspacePolicy, { mode: 0o600, flag: 'wx' })
  const manifestPath = join(profile, 'package.json')
  writeFileSync(manifestPath, JSON.stringify({
    name: `pdsh-host-acceptance-${basename(profile)}`,
    private: true,
    type: 'module',
    dependencies: {},
    dsh: { profile: { bundles: [] } },
  }, null, 2) + '\n')
  const cordisPath = join(profile, 'cordis.yml')
  writeFileSync(cordisPath, '[]\n')
  const patchPath = join(profile, 'cordis.patch.yml')
  writeFileSync(patchPath, '[]\n')
  assertOwnedTempDirectory(join(profile, 'home'))
}

async function importHostModule(requireFromHost: NodeRequire, name: string): Promise<Record<string, any>> {
  const entry = requireFromHost.resolve(name)
  return await import(pathToFileURL(entry).href) as Record<string, any>
}

function activePdshRows(ctx: any, entryId: string): any[] {
  return [...ctx.loader.entries()].filter((entry: any) => entry.options.id === entryId)
}

function assertSingleBundle(ctx: any, identity: AcceptanceIdentity): void {
  const entries = activePdshRows(ctx, identity.entryId)
  assert.equal(entries.length, 1, 'Host 必须有且仅有一个 pdsh entry')
  assert.equal(entries[0].options.name, identity.name, '必须保持 root 包名和配置地址')
  assert.equal(entries[0].fiber?.state, 2, 'root Host 未活动')
  const clientIds = ctx.clientModules.graph().entries.map((row: any) => row.id).filter((id: unknown) => typeof id === 'string' && id.startsWith('@daftai/pdsh'))
  assert.deepEqual(clientIds, [identity.name], 'Client graph 必须只有 root Client')
  assert.ok(ctx.clientModules.clientPath(identity.name), 'root Client 缺失')
}

/** 只等官方注册/撤回；不调用任何 product capture/save/wallpaper method。 */
async function waitWindowCapability(ctx: any, present: boolean, identity: AcceptanceIdentity): Promise<void> {
  const deadline = Date.now() + 5000
  while (Date.now() < deadline) {
    const states = [Boolean(ctx.get('pdshWindowCapture')), Boolean(ctx.typert.getPackage(identity.name, 'host')),
      ...['capture', 'save', 'wallpaper'].map(method => Boolean(ctx.typert.local.get(`pdshNativeWindowCapture/${method}`)))]
    if (!present) states.push(Boolean(ctx.get('pdshRuntimeCapabilities')),
      Boolean(ctx.typert.getPackage(`${identity.name}-capabilities`, 'host')),
      ...['implementationVersion', 'wallpaperRegistered', 'wallpaper', 'captureGeometryRegistered', 'captureGeometry'].map(method => Boolean(ctx.typert.local.get(`pdshRuntimeCapabilities/${method}`))))
    if (states.every(value => value === present)) return
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  throw new Error(`Host service/Typert descriptors did not become ${present ? 'ready' : 'withdrawn'}`)
}

/** 基础版本回复之后，内部能力还须有真实严格注册和独立版本；不读取媒体。 */
async function assertRuntimeCapabilities(ctx: any, identity: AcceptanceIdentity, version: string): Promise<void> {
  const bootstrap = ctx.get('pdshRuntimeCapabilities')
  assert.ok(bootstrap, '当前业务未装配内部能力 service')
  assert.equal(await bootstrap.implementationVersion(), version, '内部能力不是当前安装版本')
  // +--- 握手可撤销旧根；后续断言必须绑定新注册实例，不能复用已撤销的对象。 ---+
  const service = ctx.get('pdshRuntimeCapabilities')
  assert.ok(service, '根换载后能力未重新注册')
  assert.equal(await service.implementationVersion(), version)
  assert.equal(service.wallpaperRegistered(), true, '内部能力未授权壁纸接口')
  assert.equal(service.captureGeometryRegistered(), true, '内部能力未注册当前几何接口')
  assert.equal(await service.captureGeometry('0'.repeat(64)), null, '未取像时不得伪造几何记录')
  const owner = `${identity.name}-capabilities`
  assert.ok(ctx.typert.getPackage(owner, 'host'), '缺少真实内部包反射 owner')
  for (const method of ['implementationVersion', 'wallpaperRegistered', 'wallpaper', 'captureGeometryRegistered', 'captureGeometry']) {
    const descriptor = ctx.typert.local.get(`pdshRuntimeCapabilities/${method}`)
    assert.ok(descriptor, `内部能力缺少 ${method} descriptor`)
    assert.equal(descriptor.service, 'pdshRuntimeCapabilities')
    assert.ok(descriptor.id.startsWith(`${owner}#`))
    assert.equal(descriptor.result.mode, 'strict', '禁止退化为 SRC JSON')
  }
  console.log(`PASS runtime-capabilities: implementationVersion=${version}; real owner, strict descriptors, wallpaper/geometry handshakes and empty record (no media requested)`)
}

function assertHostPackageManager(manager: PackageManagerCommand, profile: string, fixtureRoot: string): void {
  // +--- 精确版本来自目标安装件；不能用历史 minor 或任意全局 PNPM 冒充 ---+
  const manifest = manager.runtimeManifest
  assert.ok(typeof manifest === 'string' && isAbsolute(manifest) && existsSync(manifest),
    'PNPM runtimeManifest 必须指向官方 runtime 清单的绝对路径')
  const entry = lstatSync(manifest)
  assert.ok(entry.isFile() && !entry.isSymbolicLink(), 'runtime 清单必须是普通文件')
  const runtime = JSON.parse(readFileSync(manifest, 'utf8'))
  const host = JSON.parse(readFileSync(join(fixtureRoot, 'package.json'), 'utf8'))
  assert.ok(typeof host.version === 'string' && runtime.desktopVersion === host.version, 'runtime 清单与宿主版本不一致')
  assert.ok(typeof runtime.pnpm === 'string' && /^\d+\.\d+\.\d+$/.test(runtime.pnpm), 'runtime 清单缺少精确 PNPM 版本')
  const hostEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(?:npm|pnpm)_config_/i.test(key)))
  const output = execFileSync(manager.command, [...manager.args!, '--version'], {
    cwd: profile,
    encoding: 'utf8',
    env: { ...hostEnv, ...manager.env },
    timeout: 10_000,
  }).trim()
  assert.equal(output, runtime.pnpm, `验收必须运行目标 runtime 随附 PNPM ${runtime.pnpm}，实际为 ${output}`)
  const fingerprint = (path: string) => ({ path: realpathSync.native(path), sha256: createHash('sha256').update(readFileSync(path)).digest('hex') })
  const entrypoint = manager.args?.find(arg => isAbsolute(arg) && existsSync(arg) && lstatSync(arg).isFile())
  console.log(`Host package manager: pnpm ${output}; tool proof=${JSON.stringify({command:fingerprint(manager.command), entrypoint:entrypoint ? fingerprint(entrypoint) : undefined, runtimeManifest:fingerprint(manifest)})}`)
}

async function main(): Promise<void> {
  const [fixtureArg, profileArg, tgzArg, pmArg, expectedResult = 'green', candidateArg, upgradeMode] = process.argv.slice(2)
  if (!fixtureArg || !profileArg || !tgzArg || !pmArg) usage()
  assert.ok(['green', 'historical-pnpm-red', 'historical-host-red'].includes(expectedResult), 'expectation 必須是 green、historical-pnpm-red 或 historical-host-red')
  assert.ok(upgradeMode === undefined || (upgradeMode === 'upgrade-from-0.5.9' && expectedResult === 'green'), '升级门只接受固定 0.5.9 基线与 green 模式')

  const fixtureRoot = resolve(fixtureArg)
  const consumerProfile = resolve(profileArg)
  const isGithub = /^(?:https:\/\/github\.com\/daftAI2026\/PDSH(?:#[\w./-]+)?|github:daftAI2026\/PDSH#[\w./-]+)$/.test(tgzArg)
  const installSource = isGithub ? tgzArg : resolve(tgzArg)
  assertTemporaryProfilePath(consumerProfile)
  const installAnchor = join(fixtureRoot, 'package.json')
  assert.ok(existsSync(installAnchor), `fixtureRoot 缺少 package.json: ${fixtureRoot}`)
  assert.ok(isGithub || existsSync(installSource), `root tarball 不存在: ${installSource}`)
  const candidateRoot = candidateArg ? resolve(candidateArg) : fileURLToPath(new URL('.', import.meta.url))
  const candidate = JSON.parse(readFileSync(join(candidateRoot, 'package.json'), 'utf8'))
  assert.ok(['@daftai/pdsh', '@daftai/pdsh-rc'].includes(candidate.name), 'unsupported acceptance candidate identity')
  assert.equal(candidate.private, candidate.name === '@daftai/pdsh-rc', 'stable acceptance candidate must be public; RC must remain private')
  const identity: AcceptanceIdentity = { name: candidate.name, entryId: candidate.name === '@daftai/pdsh-rc' ? 'pdsh-rc' : 'pdsh' }
  const ROOT_BUNDLE = identity.name
  const rootEntry = identity.entryId
  assertEmptyConsumer(consumerProfile)
  const registry = managerRegistry(consumerProfile)
  const packageManager = readPackageManagerCommand(pmArg, consumerProfile)
  assertHostPackageManager(packageManager, consumerProfile, fixtureRoot)
  const packedProof = expectedResult === 'green' && !isGithub ? validatePackedBundle(candidateRoot, installSource) : undefined
  if (packedProof) console.log(`Artifact proof: ${JSON.stringify(packedProof)}`)
  const requireFromHost = createRequire(installAnchor)

  // 使用 Host 安装树中的模块，不从当前项目 node_modules 偷渡 Host 版本。
  const [cordis, loaderModule, settingsModule, editorModule, boot, clientModules, registryModule, typertLoaderModule, managerModule, hmrModule, timerModule] = await Promise.all([
    importHostModule(requireFromHost, '@deepseek-ai/cordis'),
    importHostModule(requireFromHost, '@deepseek-ai/cordis-plugin-loader'),
    importHostModule(requireFromHost, '@deepseek-ai/dsh-settings'),
    importHostModule(requireFromHost, '@deepseek-ai/dsh-config-editor'),
    importHostModule(requireFromHost, '@deepseek-ai/dsh-app-boot'),
    importHostModule(requireFromHost, '@deepseek-ai/dsh-client-modules'),
    importHostModule(requireFromHost, '@deepseek-ai/dsh-typert-registry'),
    importHostModule(requireFromHost, '@deepseek-ai/dsh-typert-loader'),
    importHostModule(requireFromHost, '@deepseek-ai/dsh-plugin-manager'),
    importHostModule(requireFromHost, '@deepseek-ai/dsh-hmr'),
    importHostModule(requireFromHost, '@deepseek-ai/cordis-plugin-timer'),
  ])

  const Context = cordis.Context ?? cordis.default?.Context
  const Loader = loaderModule.default ?? loaderModule.Loader
  const Settings = settingsModule.default ?? settingsModule.SettingsForms
  const ConfigEditor = editorModule.default ?? editorModule.ConfigEditor
  const PluginPackages = boot.PluginPackages
  const ClientModuleRegistry = clientModules.ClientModuleRegistry
  const TypertRegistry = registryModule.default ?? registryModule.TypertRegistry
  const PluginManager = managerModule.PluginManager ?? managerModule.default
  const Hmr = hmrModule.default
  const Timer = timerModule.default
  assert.ok(Context && Loader && Settings && ConfigEditor && PluginPackages && ClientModuleRegistry && TypertRegistry && typertLoaderModule.apply && PluginManager && Hmr && Timer,
    '精确 DSH fixture 缺少验收所需官方模块')

  const profileName = basename(consumerProfile)
  const profileContext = {
    dir: consumerProfile,
    name: profileName,
    // +--- 旧 Host 读取补丁列表，新 HMR 监听路径。两者均不得继承用户叠层。 ---+
    overlays: [],
    overlayPaths: [],
    home: join(consumerProfile, 'home'),
    installAnchor,
    patchPath: join(consumerProfile, 'cordis.patch.yml'),
    startedBundles: [],
    telemetryDisabledEnv: undefined,
    packageManager,
  }
  const baseUrl = pathToFileURL(join(consumerProfile, 'package.json')).href
  const ctx = new Context()
  ctx.baseUrl = baseUrl

  try {
    await ctx.plugin(TypertRegistry).await()
    ctx.provide('profileContext', profileContext)

    const empty = boot.loadProfileDirectory('dsh', consumerProfile, installAnchor)
    assert.deepEqual(empty.layers, [], '起始 profile 意外加载了 Bundle layer')
    assert.deepEqual(empty.skippedBundles, [], '起始 profile 出现被跳过的 Bundle')
    const resolution = await boot.createRuntimeResolution({ installAnchor, home: profileContext.home, profile: empty })
    await ctx.plugin(PluginPackages, { resolution }).await()
    await ctx.plugin(Loader, { baseUrl }).await()
    await ctx.plugin(typertLoaderModule).await()
    await ctx.plugin(ConfigEditor).await()
    await ctx.plugin(Settings).await()
    await ctx.plugin(ClientModuleRegistry).await()
    await boot.mountRootInclude(ctx, join(consumerProfile, 'cordis.yml'), [], baseUrl)
    await ctx.loader.await()
    assert.equal(activePdshRows(ctx, rootEntry).length, 0, '安装前必须没有 PDSH Host 行')

    // +--- 临时 Host 已完成真实 Loader 装配；readiness 只属于此无 UI 夹具 ---+
    assert.equal(ctx.fiber.state, 2, '临时 Host 尚未活动')
    ctx.provide('appReady', { onReady(listener: () => void) { listener(); return () => {} } })
    await ctx.plugin(Timer).await()
    await ctx.plugin(Hmr, { base: pathToFileURL(`${consumerProfile}${sep}`).href, root: [], ignored: ['**/node_modules'] }).await()

    await ctx.plugin(PluginManager, {
      registry,
      fallbackRegistries: [],
      pnpmCommand: packageManager.command,
      idleTimeoutMs: 120_000,
      inspectTimeoutMs: 30_000,
    }).await()
    const manager = ctx.get('pluginManager')
    assert.ok(manager?.installBundle && manager?.listPlugins, '官方 PluginManager service 未注册')
    const gatewayModule = upgradeMode ? await importHostModule(requireFromHost, '@deepseek-ai/dsh-api-gateway') : undefined
    const Gateway = gatewayModule?.default ?? gatewayModule?.TypertGatewayService
    let gatewayPeer: unknown
    // +--- 按官方注入合同装配；不按版本猜测，不用允许一切的策略桩。 ---+
    if (Gateway && Gateway.inject?.includes('remoteAccess')) {
      const accessModule = await importHostModule(requireFromHost, '@deepseek-ai/dsh-api-remote-access')
      const connectionModule = await importHostModule(requireFromHost, '@deepseek-ai/dsh-client-connection')
      const RemoteAccess = accessModule.default ?? accessModule.RemoteAccessService
      assert.ok(RemoteAccess && connectionModule.Peer, '官方 Gateway 缺少访问策略或 Peer')
      await ctx.plugin(RemoteAccess).await()
      gatewayPeer = new connectionModule.Peer(ctx, { principal: { kind: 'owner' } })
    }
    const gateway = Gateway ? ctx.plugin(Gateway) : undefined
    await gateway?.await()
    const gatewayService = upgradeMode ? ctx.get('typertGateway') : undefined
    if (upgradeMode) assert.equal(typeof gatewayService?.invoke, 'function', '官方 Gateway 未就绪；不能开始升级验收')
    const versionOf = (namespace: string) => gatewayService.invoke({ namespace, method: 'implementationVersion', args: {},
      ...(gatewayPeer ? { peer: gatewayPeer } : {}) })
    const baselineSource = 'github:daftAI2026/PDSH#69d578592da6fba545c841cdca60d8a02e20aebc'
    let installed = await manager.installBundle(upgradeMode ? baselineSource : installSource, { enabled: true })
    if (upgradeMode) {
      assert.equal(identity.name, '@daftai/pdsh', '真实升级门不接受 RC 身份')
      assert.equal(installed.application, 'applied', '固定旧版本首装未生效')
      await ctx.loader.await()
      const before = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
      assert.ok(before && !Object.hasOwn(before.value, 'avatarHistory'), '必须运行缺历史字段的真实旧 Config')
      await ctx.settings.mutate(rootEntry, [
        { op: 'set', path: ['nickname'], value: 'pdsh-upgrade-fixture' },
        { op: 'set', path: ['avatar'], value: 'data:image/png;base64,YQ==' },
        { op: 'set', path: ['useAccountAvatar'], value: false },
        { op: 'set', path: ['maskIdentity'], value: true },
        { op: 'set', path: ['fileNamePattern'], value: 'PDSH-screenshot-{date}-{time}' },
      ], before.revision)
      const preserved = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
      assert.equal(await versionOf('pdshNativeWindowCapture'), '0.5.9')
      const previousFiber = activePdshRows(ctx, rootEntry)[0].fiber
      installed = await manager.installBundle(installSource, { enabled: true })
      assert.ok(UPGRADE_APPLICATIONS.includes(installed.application), '官方升级未接受；拒绝跳过实际换代验收')
      console.log(`Official upgrade application: ${installed.application}`)
      assert.equal(installed.error, undefined)
      assert.equal(await versionOf('pdshNativeWindowCapture'), candidate.version)
      assert.equal(await versionOf('pdshRuntimeCapabilities'), candidate.version)
      await ctx.loader.await()
      const after = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
      assert.ok(after && Object.hasOwn(after.value, 'avatarHistory'), '截图 payload 更新不能代替根 Config 热加载')
      assert.notEqual(activePdshRows(ctx, rootEntry)[0].fiber, previousFiber, '根 Host 必须真正换代')
      for (const key of Object.keys(preserved.value)) {
        const expected = preserved.value[key]
        assert.deepEqual(after.value[key], expected, `换根不得重写未知旧配置: ${key}`)
      }
      assert.deepEqual(after.user, preserved.user, '默认模板归一化不得改写用户 override')
      assert.equal(after.value.fileNamePatternSource, 'legacy', '旧配置不能冒充有人工来源记录')
      console.log('PASS export provenance: legacy template and raw overrides retained without guessing intent')
      console.log(`PASS same-process upgrade: fixed 0.5.9 → ${candidate.version}; real root Config and payload replaced through official Gateway; no restart or bundle toggle`)
    }
    if (expectedResult === 'historical-pnpm-red') {
      assert.equal(installed.application, 'failed', '预期 PNPM 拒绝，但官方 Manager 报告未失败')
      assert.ok(installed.packageResult && installed.packageResult.exitCode !== 0, `预期在 PNPM 安装阶段失败: ${JSON.stringify(installed)}`)
      assert.match(installed.error?.diagnostic ?? '', /ERR_PNPM_EXOTIC_SUBDEP/, 'PNPM-red 必须由 blockExoticSubdeps 拒绝 Git 子依赖，不接受网络等其他失败')
      assert.equal(activePdshRows(ctx, rootEntry).length, 0, 'PNPM 拒绝后不应有 PDSH Host 行')
      console.log(`EXPECTED RED [PNPM install]: exit=${installed.packageResult.exitCode}; ${JSON.stringify(installed.error)}`)
      return
    }
    if (expectedResult === 'historical-host-red') {
      assert.equal(installed.application, 'failed', '预期 Host 激活失败，但官方 Manager 没有失败')
      assert.equal(installed.packageResult?.exitCode, 0, `预期 PNPM 成功后才在 Host 激活失败: ${JSON.stringify(installed)}`)
      assert.ok(installed.error, 'Host 激活拒绝必须由官方 Manager 观察到')
      const diagnostic = installed.error?.diagnostic ?? ''
      assert.match(diagnostic, /3 entries did not activate/, 'Host-red 必须恰是三条 PDSH entry 未激活')
      for (const id of ['pdsh', 'pdsh-titles', 'pdsh-capture']) assert.ok(diagnostic.includes(`${id} (@daftai/pdsh-${id === 'pdsh' ? 'identity' : id.slice(5)}): failed to import`), `Host-red 缺少 ${id} failed-to-import`)
      assert.equal(activePdshRows(ctx, rootEntry).filter((entry) => entry.fiber?.state === 2).length, 0, 'Host 激活失败的负例不得留下活动 PDSH entry')
      console.log(`EXPECTED RED [Host activation after PNPM success]: pnpm=${installed.packageResult.exitCode}; ${JSON.stringify(installed.error)}`)
      return
    }
    assert.ok((upgradeMode ? UPGRADE_APPLICATIONS : ['applied']).includes(installed.application), `官方 Manager 未接受 Bundle: ${JSON.stringify(installed)}`)
    assert.equal(installed.error, undefined, `官方 Manager 安装报告错误: ${JSON.stringify(installed.error)}`)
    assert.equal(installed.bundle, ROOT_BUNDLE, '官方 Manager 安装的不是目标 root Bundle')
    assert.equal(installed.packageResult?.exitCode, 0, '官方 Manager 内部 PNPM 未成功')
    await ctx.loader.await()
    assertSingleBundle(ctx, identity)
    await waitWindowCapability(ctx, true, identity)
    const installedRoot = join(consumerProfile, 'node_modules', ROOT_BUNDLE)
    const installedMacHelper = lstatSync(join(installedRoot, 'native/window-capture'))
    assert.ok(installedMacHelper.isFile(), '官方安装必须提供普通 Mac helper 文件')
    if (process.platform !== 'win32') assert.equal(installedMacHelper.mode & 0o777, 0o755, 'POSIX 安装必须保留 helper 执行位')
    const installedManifest = JSON.parse(readFileSync(join(installedRoot, 'package.json'), 'utf8'))
    assert.equal(installedManifest.version, candidate.version, '被测包版本不是当前候选')
    // +--- 注册和字节相等不证明业务可载入；只调用无像素副作用的版本方法。 ---+
    const service = ctx.get('pdshWindowCapture')[cordis.symbols.original]
    const implementationVersion = await service.implementationVersion()
    assert.equal(implementationVersion, installedManifest.version, '实际载入的业务版本不是当前安装版本')
    assert.equal(service.wallpaperRegistered(), true, '正常加载的 Host 未声明壁纸 Remote')
    await assertRuntimeCapabilities(ctx, identity, installedManifest.version)
    console.log(`PASS runtime-load: implementationVersion=${implementationVersion}; base/optional-extension contracts accepted (no pixels requested)`)
    const runtimeHashes: Record<string, string> = {}
    // +--- manifest glob 是分发规则，不是磁盘文件；只展开已校验的两个固定成员模式。 ---+
    for (const file of candidate.files.flatMap((file: string) => {
      if (file === 'locale/*.json') return ['locale/zh.json', 'locale/en.json'];
      if (file === 'lib/capture-runtime/*.js') return [`lib/capture-runtime/${candidate.version}.js`];
      return [file];
    })) {
      const installedBytes = readFileSync(join(installedRoot, file))
      assert.deepEqual(installedBytes, readFileSync(join(candidateRoot, file)), `被测包 ${file} 不是当前候选字节`)
      runtimeHashes[file] = createHash('sha256').update(installedBytes).digest('hex')
    }
    let resolvedSha: string | undefined
    if (isGithub) {
      const lock = readFileSync(join(consumerProfile, 'pnpm-lock.yaml'), 'utf8')
      const shas = [...new Set([...lock.matchAll(/https:\/\/codeload\.github\.com\/daftAI2026\/PDSH\/tar\.gz\/([a-f0-9]{40})/g)].map(match => match[1]))]
      assert.equal(shas.length, 1, 'GitHub 安装必须只有一个可复核的解析 SHA')
      resolvedSha = shas[0]
      const requested = /#([a-f0-9]{40})$/.exec(installSource)?.[1]
      if (requested) assert.equal(resolvedSha, requested, '实际安装提交与请求 SHA 不同')
    }
    const proof = { source: installSource, version: installedManifest.version, implementationVersion, resolvedSha, packedProof, runtimeHashes }
    writeFileSync(join(consumerProfile, '.plugin-manager', 'pdsh-acceptance-proof.json'), JSON.stringify(proof, null, 2) + '\n')
    console.log(`PASS source binding: ${JSON.stringify(proof)}`)
    const manifest = JSON.parse(readFileSync(join(consumerProfile, 'package.json'), 'utf8'))
    assert.deepEqual(Object.keys(manifest.dependencies ?? {}), [ROOT_BUNDLE], 'Profile 直接依赖只能有 root Bundle')
    assert.deepEqual(manifest.dsh?.profile?.bundles, [ROOT_BUNDLE], '只选择一个 Bundle')
    const rootBundles = (await manager.listBundles()).filter((bundle: any) => bundle.name === ROOT_BUNDLE)
    assert.equal(rootBundles.length, 1)
    assert.equal(rootBundles[0].installed, true)
    assert.equal(rootBundles[0].enabled, true)
    assert.deepEqual(rootBundles[0].rows.map((row: any) => row.moduleName), [ROOT_BUNDLE])
    const meta = ctx.pluginPackages.metaOf(ROOT_BUNDLE, baseUrl)
    const expectedTitle = JSON.parse(readFileSync(join(candidateRoot, 'locale/zh.json'), 'utf8')).meta.title
    assert.equal(meta?.title?.zh, expectedTitle)
    assert.ok(meta?.description?.zh?.trim())
    assert.equal(rootBundles[0].rows[0]?.meta?.title?.zh, expectedTitle)
    console.log('PASS official-install: single root Bundle/Host/Client/metadata')

    let refreshCount = 0
    const refresh = service.refreshCaptureEnabled.bind(service)
    service.refreshCaptureEnabled = () => { refreshCount++; refresh() }
    const defaults = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
    assert.ok(defaults, 'root settings missing')
    assert.equal(defaults.value.fileNamePattern, upgradeMode ? 'PDSH-screenshot-{date}-{time}' : DEFAULT_CAPTURE_EXPORT.fileNamePattern, '实际 Host 初始模板不符')
    const wireProbe = createHostSettingsWireProbe(requireFromHost)
    try {
      wireProbe.verify(defaults)
      const oldTemplate = 'PDSH-screenshot-{date}-{time}'
      await ctx.settings.mutate(rootEntry, [
        { op: 'set', path: ['fileNamePattern'], value: oldTemplate },
        { op: 'set', path: ['fileNamePatternSource'], value: 'custom' },
      ], defaults.revision)
      const custom = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
      wireProbe.verify(custom)
      assert.equal(resolveCaptureExportPreferences(custom.value).fileNamePattern, oldTemplate)
      await ctx.settings.mutate(rootEntry, [
        { op: 'set', path: ['fileNamePattern'], value: DEFAULT_CAPTURE_EXPORT.fileNamePattern },
        { op: 'set', path: ['fileNamePatternSource'], value: { defaultPattern: DEFAULT_CAPTURE_EXPORT.fileNamePattern } },
      ], custom.revision)
      const reset = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
      wireProbe.verify(reset)
      assert.equal(resolveCaptureExportPreferences(reset.value).fileNamePattern, DEFAULT_CAPTURE_EXPORT.fileNamePattern)
      await ctx.settings.mutate(rootEntry, [
        { op: 'set', path: ['fileNamePattern'], value: 'old-client-{title}' },
      ], reset.revision)
      const legacyEdit = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
      assert.equal(resolveCaptureExportPreferences(legacyEdit.value).fileNamePattern, 'old-client-{title}')
      await ctx.settings.mutate(rootEntry, ['fileNamePattern', 'fileNamePatternSource'].map(key =>
        Object.hasOwn(defaults.user ?? {}, key) ? { op: 'set', path: [key], value: defaults.user[key] } : { op: 'unset', path: [key] }), legacyEdit.revision)
      const restored = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
      assert.deepEqual(restored.user, defaults.user)
      wireProbe.verify(restored)
      console.log('PASS settings-wire: official Client accepted real JSON; same-value custom, default snapshot, old-Client edit and raw restoration')
    } finally { await wireProbe.dispose() }
    const originalFields = FEATURE_FIELDS.map(key => ({key, own:Object.hasOwn(defaults.user ?? {}, key), value:defaults.user?.[key]}))
    for (let mask = 0; mask < 8; mask++) {
      const enabled = FEATURE_FIELDS.map((_field, index) => Boolean(mask & (1 << index)))
      const section = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
      const priorEnabled = section.value.captureEnabled
      const priorRefresh = refreshCount
      await ctx.settings.mutate(rootEntry, FEATURE_FIELDS.map((key, index) => ({op:'set', path:[key], value:enabled[index]})), section.revision)
      await ctx.loader.await()
      assertSingleBundle(ctx, identity)
      const accepted = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
      assert.deepEqual(FEATURE_FIELDS.map(key => accepted.value[key]), enabled)
      await waitWindowCapability(ctx, true, identity)
      assert.equal(ctx.get('pdshWindowCapture')[cordis.symbols.original], service, 'volatile settings must retain the same service')
      if (priorEnabled !== enabled[2]) assert.ok(refreshCount > priorRefresh, 'Config owner did not refresh capture lifetime')
      console.log(`PASS functional-toggle ${mask.toString(2).padStart(3, '0')}: service/descriptors retained; owner refresh=${refreshCount}`)
    }
    const last = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
    await ctx.settings.mutate(rootEntry, originalFields.map(({key,own,value}) => own ? {op:'set',path:[key],value} : {op:'unset',path:[key]}), last.revision)
    await ctx.loader.await()
    assertSingleBundle(ctx, identity)

    // 真实 SettingsForms → ConfigEditor 写入；按 revision fence 更改昵称，再还原用户层原值。
    const nicknameSnapshot = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
    assert.ok(nicknameSnapshot, 'Settings 未展示 identity 配置')
    const priorHadNickname = Object.hasOwn(nicknameSnapshot.user ?? {}, 'nickname')
    const priorUserNickname = nicknameSnapshot.user?.nickname
    const priorValueNickname = nicknameSnapshot.value?.nickname
    const changedNickname = 'PDSH Host acceptance'
    await ctx.settings.mutate(rootEntry, [{ op: 'set', path: ['nickname'], value: changedNickname }], nicknameSnapshot.revision)
    const changed = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
    assert.ok(changed && changed.revision > nicknameSnapshot.revision, '昵称写入没有推进 Settings revision')
    assert.equal(changed.value?.nickname, changedNickname, 'Settings/ConfigEditor 没有写入测试昵称')
    if (priorHadNickname) {
      await ctx.settings.mutate(rootEntry, [{ op: 'set', path: ['nickname'], value: priorUserNickname }], changed.revision)
    } else {
      await ctx.settings.mutate(rootEntry, [{ op: 'unset', path: ['nickname'] }], changed.revision)
    }
    const restored = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
    assert.ok(restored && restored.revision > changed.revision, '恢复昵称没有推进 Settings revision')
    assert.equal(restored.value?.nickname, priorValueNickname, '昵称恢复后与修改前不一致')
    assert.equal(Object.hasOwn(restored.user ?? {}, 'nickname'), priorHadNickname, '昵称恢复改变了原有 profile override 层')
    console.log(`PASS settings: ConfigEditor nickname write/revision/restore (${nicknameSnapshot.revision} → ${changed.revision} → ${restored.revision})`)

    // +--- 新身份合同经真实 Settings/ConfigEditor 落盘；不接触用户 profile ---+
    if (Object.hasOwn(restored.value, 'avatarHistory')) {
      const keys = ['avatar', 'useAccountAvatar', 'avatarHistory']
      const prior = keys.map(key => ({ key, own: Object.hasOwn(restored.user ?? {}, key), value: restored.user?.[key] }))
      const avatar = 'data:image/png;base64,YQ=='
      const older = 'data:image/png;base64,Yg=='
      await ctx.settings.mutate(rootEntry, [
        { op: 'set', path: ['avatar'], value: avatar },
        { op: 'set', path: ['useAccountAvatar'], value: false },
        { op: 'set', path: ['avatarHistory'], value: [older] },
      ], restored.revision)
      const applied = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
      assert.equal(applied.value.avatar, avatar)
      assert.equal(applied.value.useAccountAvatar, false)
      assert.deepEqual(applied.value.avatarHistory, [older])
      assert.equal(applied.value.nickname, priorValueNickname)
      await assert.rejects(ctx.settings.mutate(rootEntry, [{ op: 'set', path: ['avatarHistory'], value: [] }], restored.revision))
      await assert.rejects(ctx.settings.mutate(rootEntry, [
        { op: 'set', path: ['avatar'], value: older },
        { op: 'set', path: ['avatarHistory'], value: [avatar, older, avatar] },
      ], applied.revision))
      const rejected = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
      assert.equal(rejected.value.avatar, avatar, '无效历史不得留下部分头像写入')
      assert.deepEqual(rejected.value.avatarHistory, [older])
      await ctx.settings.mutate(rootEntry, prior.map(({ key, own, value }) => own
        ? { op: 'set', path: [key], value } : { op: 'unset', path: [key] }), rejected.revision)
      const final = ctx.settings.describe().find((row: any) => row.ns === rootEntry)
      for (const key of keys) assert.deepEqual(final.value[key], restored.value[key])
      console.log('PASS avatar-history: atomic fields, stale revision, invalid-batch rollback and restore')
    }

    const disabledBundle = await manager.setBundleEnabled(ROOT_BUNDLE, false)
    assert.equal(disabledBundle.application, 'applied', '官方 Manager 未应用 Bundle disable')
    assert.equal(disabledBundle.error, undefined)
    await ctx.loader.await()
    assert.equal(activePdshRows(ctx, rootEntry).length, 0, 'Bundle disable 后仍有 PDSH Host entry')
    await waitWindowCapability(ctx, false, identity)
    assert.equal(ctx.clientModules.graph().entries.filter((row: any) => row.id.startsWith('@daftai/pdsh')).length, 0, 'Bundle disable 后 PDSH Client registry 未清理')
    const reenabledBundle = await manager.setBundleEnabled(ROOT_BUNDLE, true)
    assert.equal(reenabledBundle.application, 'applied', '官方 Manager 未应用 Bundle re-enable')
    assert.equal(reenabledBundle.error, undefined)
    await ctx.loader.await()
    assertSingleBundle(ctx, identity)
    await waitWindowCapability(ctx, true, identity)
    const reenabledVersion = await ctx.get('pdshWindowCapture')[cordis.symbols.original].implementationVersion()
    assert.equal(reenabledVersion, installedManifest.version, '重新启用后业务版本未正确载入')
    await assertRuntimeCapabilities(ctx, identity, installedManifest.version)
    console.log(`PASS runtime-reenable: implementationVersion=${reenabledVersion}; fresh service accepted current runtime`)
    console.log('PASS bundle lifecycle: official disable removed Host/Client/service/descriptors; re-enable restored single root capability (no pixels requested)')
    console.log(`PASS fixture: ${fixtureRoot}`)
    console.log(`PASS isolated profile: ${consumerProfile}`)
  } finally {
    await ctx.fiber.dispose()
  }
}

await main()
