<!--
[INPUT]: 依赖唯一版本、元信息、发布门和官方管理器。依赖双语说明与旧指南合同。
[OUTPUT]: 规定中文使用边界、交付、升级兼容与独立验收门。互链英文版，保存历史合同原文。
[POS]: 根发布契约；区分源码、归档、实际安装和桌面行为，不将构建成功冒充实机通过
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
-->
# PDSH 分发与验收

[English](PUBLISHING.en.md) · 简体中文 · [README](README.md)

PDSH 通过 GitHub 仓库或 npm 包 `@daftai/pdsh` 作为一个 Harness Bundle 安装。
普通用户在官方插件页填写项目链接或 npm 包名。
GitHub 来源从默认分支安装，npm 来源安装 npm registry 的公开版本。
用户不需 Git 命令、npm 账号或另装截图助手。
稳定 tag 是插件内升级的版本锚点。
npm 发布按版本另行明确授权。
GitHub Release 默认关闭。
“发版”只授权 main 与稳定 tag。
只有另行明确授权才创建 GitHub Release。

更新来源见 [update-source.ts](src/client/update-source.ts)。
它只读 GitHub tags API，不读 releases API。
更新决策见 [updater.ts](src/client/updater.ts)。
它比较稳定 SemVer，并安装 tag 对应的固定 SHA。
Release 页面与附件不是升级依赖。
`package.json.version` 是唯一手写版本。
运行产物预构建后提交，不在用户安装时编译。

DSH 宿主升级引发接口或布局变化时，使用项目内 [pdsh-host-compatibility skill](.agents/skills/pdsh-host-compatibility/SKILL.md) 先评估再适配。`pnpm compat:assess` 提供只读源码触点盘点，不操作 DSH、不认证兼容；skill 和工具都不是 PDSH 自身更新安装器，也不替代下列发布与实机验收门。

RC 测试与正式发布使用项目内 [pdsh-release-lifecycle skill](.agents/skills/pdsh-release-lifecycle/SKILL.md)。
它编排现有工具，绑定候选字节与实际运行证据。
它不授予安装、重启或发布权限，也不保存逐次进度。

## 宿主更新提醒

公开工作流每日北京时间 09:23 检查官方 tags。
它从固定 RC3 基线监控后续稳定版与 RC。
发现新版本时创建人工兼容审查 issue。
同一标签按工作流机器人作者去重。
该机器人的已关闭 issue 也参与去重。
手动运行默认 dry-run；定时运行创建真实提醒。
它不检测桌面渲染，不证明不存在破坏性变化。
它不改依赖、不安装宿主、不发布插件。
工作流成功不等于兼容验收通过。

## 公开元信息与 tag 守门

公开简介和 Topics 的唯一源是 `tools/release-metadata.ts` 的 `PUBLIC_METADATA`。
工具只同步两份 README 标记内的单行简介。
产品、安装、兼容和未验门须双语同步。
正文与展示图仍由人工审查。
机器比对不能证明功能或隐私承诺属实。

```sh
pnpm metadata:sync          # 同步双语 README、包简介和插件元信息；不改版本
pnpm metadata:check         # 本地只读校验
pnpm metadata:sync-github   # 显式同步 About、主页和 Topics，并读回核对
pnpm metadata:check-github  # 远端只读校验，网络/鉴权失败即失败
pnpm test
pnpm run bundle
# 审查并提交后，在干净 main 执行：
pnpm release:check
```

首次使用本仓时先检查 `git config --get core.hooksPath` 与默认 `.git/hooks/` 中的有效 hooks。未配置且没有用户自建 hooks，或已指向 `.githooks` 时，才执行 `git config --local core.hooksPath .githooks`；已有其他 hook 不覆盖。版本化 pre-push 会在创建稳定 tag 的推送前运行对应 `release:check`，About/Topics 或本地简介未同步即拒绝；旧稳定 tag 不允许改写或删除。普通分支/RC 推送不受稳定门影响。

这是本地保护，可被 `--no-verify` 或未启用 hook 的其他克隆绕过，不是 GitHub 服务器规则。校验只读，不自动修补、提交、发布或操作 DSH。发布之后才发现插件简介漏改，需随下一版本交付，不移动已发布的旧 tag。

发布门核对 AGENTS 的固定 `Release` 章节。
当前版本由 manifest 与两份 README 核对。
指南不绑定逐版本标题。

## 单包和原生产物

保留一个 `@daftai/pdsh` Bundle、一个 `pdsh` Host 和一个 root Client。身份、标题遮挡、截图是内部功能，不拆成依赖包。包内 macOS 和 Windows 助手仅由 Host 在用户点击截图后启动，完成后退出；不增加安装器、常驻服务、本地服务器或 Main 调试桥。

macOS helper 经 `native/build.sh` 构建为最低 macOS 14 的 arm64/x86_64 universal 文件。`pnpm run bundle` 用 npm 选择成员并验真实 tar 0755；POSIX 源文件与归档独立核对执行位，Windows 的 stat 不证明 POSIX 模式。不用安装 hook 或运行时 chmod 修补包装错误。

Windows 可构建稳定包或 RC。
本机 SDK 重建 Windows 助手。
Mac 助手及全部编译输入须匹配固定基线。
任一输入变化时，要求 macOS SDK 重建。
复用不代表本次运行了 Mac 编译或实机验收。
Windows 打包器用 Node 调用 npm CLI。
正式归档留在已验 ACL 的私有临时目录。
Windows 构建工作区不视为私有目录。
其 tar 在打包期写入助手 0755。
归档门独立验成员、字节、架构和模式。

Windows helper 经 `native/windows/build.ps1` 在 Windows SDK/MSVC 上编译。`native-windows.yml` 运行真实 Windows 保存目录合同，上传短期 x64 构建物，不执行截图或自动发布。按构建提交核对 CI 与下载摘要，再将真实 PE 提交到 `native/windows/window-capture-x64.exe`。发布门校验 x64、控制台 PE 与 `asInvoker` manifest；缺失或伪造产物不得发包。编译、目录合同和 PE 检查都不是 Windows Desktop 实机验收。

## npm 分发

`@daftai/pdsh` 同时在 npm 官方 registry 公开。
`package.json` 的 `private` 为 false，`publishConfig.access` 为 public。
npm 包复用根 manifest、版本、文件清单和构建产物，不另建包身份。
首次发布用 `npm publish <已验归档> --access public`。
发布后从 registry 读回版本与完整性并安装核对。
npm 渠道不改变插件配置地址、更新合同或验收门。

## 升级兼容

0.3.2 及更早版本首次升级需正常加载一次。已有 v1 业务壳可沿插件内同一 tag 路径换载截图、保存及新增业务接口；根 Config、基础 Remote 协议或固定壳变更仍是独立加载边界。

0.5.2 保留 v1 截图/保存合同，并随当前业务装配独立壁纸接口。入口须核对实际后台版本与能力；旧图库仍可离线浏览。同进程官方 tag 升级须分别验证截图和壁纸，不以安装成功代替功能就绪。

此修复 tag 不是已运行 0.5.0 v2 壳的免重启迁移包。该壳不接受恢复的 v1 payload；不要把这一代壳的升级写成已兼容。官方正常加载与旧截图业务换载是不同边界。

## 临时 RC 共存测试包

RC 复用上述平台构建和归档门。

`pnpm bundle:rc 1` 从当前公开源码建立独立临时 staging，以同一构建器生成 `@daftai/pdsh-rc` / `pdsh-rc` 和编号候选版本（基础版本取正式 manifest）；正式包名、版本及已有发布归档不改。界面元数据标明 RC，配置和浏览器编辑偏好隔离，不提供正式更新安装。输出放在 `output/rc/`，同一候选不覆盖；收据记录源码脏状态与摘要，不把未提交代码冒充稳定 tag。

安装仍走官方插件管理器：先停用正式包，再安装并启用 RC；通过后卸载 RC、重新启用正式包，不卸载正式包。两个包不能同时启用，Remote 服务和视觉适配器仍是同一能力；包准备成功不等于实际共存、卸载或 Desktop UI 已验收。此工具不安装到用户 profile、不重启 Host，也不自动发布 RC 或稳定版。

合并时不做反向改名或恢复备份：正式 manifest/locale/patch 始终保留正式身份，RC 转换只作用于临时 staging。只提交同源功能和打包工具，`output/rc/` 归档不入 Git；正常 `pnpm test` 验证正式身份兼容，`pnpm build` 仍生成正式运行产物。不得把 staging 中的 RC manifest、入口或生成文件复制回正式源码树。

## 使用细节

- 截图助手随插件提供，不要单独启动或双击 EXE。
- 账号头像需登录后选择。退出登录暂用生成头像，登录后恢复原来源，不修改来源设置。
- 切到手绘只隐藏检测区域，保留已有打码。越界只提交原图交集；失焦或取消不添加未完成的画框。
- macOS 检测区域使用已研究的满窗布局；Windows 使用与截图绑定的原生客户区偏移。几何未知或不一致时保留手绘。

Windows 代表区域的预览与导出比例已验。
完整像素对位及采集中途取消仍未验。
macOS 最终正式安装件的原生 PNG 候选对位仍未验。
暖切换的像素一致性、深色与反向主题、英文 Desktop 仍未验。
当前范围见[本版验收状态](#0510-发布决定历史头像)。
此前手绘结果保留在0.5.8章节，不代表当前升级已验。

## 必须分开的检查

隔离 Host 验收读取同代官方 runtime 清单。
`verify-host.ts` 的 PNPM 命令 JSON 须含 `runtimeManifest`。
该字段指向官方 `primary-runtime/runtime.json`。
清单宿主版本须匹配 fixture，实际 PNPM 须匹配清单。
工具记录两者摘要，不固定历史 PNPM minor。
验收进程传 `--expose-internals`，装配官方 HMR。
不再用排队桩代替官方 profile reconciliation。

### 系统壁纸与本地图库

0.5.5 增加 Windows x64 本机系统壁纸获取。
它从已安装的默认与主题壁纸中选择，最多五张。
不足五项时显示实际数量，不读取用户当前壁纸，也不联网下载。
不下载 XP、Windows 7 等历史版本素材。
已发布 `v0.5.5` 的 macOS 目录最多四项。
0.5.6 保留完整原四项，按候选流取前五项。
后续组缺失时只返回原四项；选中关联歧义时拒绝新增。

macOS 适配器从 Apple 本机目录选择代表材料。
活动目录最多五项，不固定材料名称。
Apple metadata 没有逐材料 OS release 字段。
按唯一 preferredOrder 遍历 Landscape 组。
每组先取唯一动态或扩展，再取景观代表。
达到五项即截断；前两组必须完整。
以 representativeAssetID 关联动态组或 root-owned 扩展。
陈列关联不是通用系统版本 API。
未知或歧义格式拒绝新增，保留旧缓存。
UUID 或源摘要是材料身份，不复用版本角色槽。

本地有效缓存或 root-owned HEIC 优先。
只有显式获取或刷新动作才读来源并补缺下载。
挂载、Tab 重入和普通选择只读取本地图库。
获取不自动选择背景，不显示下载占位或进度行。
结算后一次发布缩略图；失败保留已存材料与固定码。
固定码不证明 TLS、代理或素材根因。
不反射异常原文、路径或像素。

五张预设、系统壁纸和我的图片独立分组。
个人图库末尾保留缩略图加号。
空个人图库只显示加号，不重复标题行入口。
系统空图库加号与标题按钮共用批获取动作。
有系统素材时标题显示刷新，移除系统空态加号。
刷新不删除缓存或当前背景。
图片 Tab 复用就绪或在途库存，不重复重建缓存 DOM。
读取失败保留 alert，空库存保留反馈。
所选系统静帧和上传图片存入 IndexedDB 媒体仓。
稳定与 RC 分域，偏好只保存有效材料 ID。
不保存截图、源视频、原文件名、路径或凭据。
上传 PNG 保留透明度；容量满时拒绝导入。
只允许显式删除，不静默淘汰用户图片。
浏览器持久化与 Desktop 重启分别验收。

Apple 视频只允许三段严格 206 Range。
头部为 64B，尾 moov 至多 2MiB，首 sync sample 至多 16MiB。
同一 strong ETag 与 If-Match 绑定三段。
拒绝压缩和跳转，源逻辑长度至多 1GiB。
实际传输至多 18MiB + 64B。
先重建完整单 sample MOV，再交原生助手解码。
不使用截断电影或整段下载回退。
transport 固定为 /usr/bin/curl，使用 --disable 和 shell:false。
使用系统默认 TLS，不改变 Host dispatcher、CA 或代理。
取消等待 child close，再清理自有临时文件。

新增业务接口由当前实现注册官方内部能力面。
内部反射包与根 Bundle 使用同一归档。
包名和版本由根 manifest 派生，不增加安装依赖。
基础壳继续保留截图/保存合同。
初始 thenable 等官方子 Fiber，不改变原实例身份。
Client 在基础版本回复后独立核对能力版本。
壁纸还须纯注册握手，不用本地代理证明 Host 就绪。
同合同业务换载仍须等旧操作实际结算。
真实材料、预览、导出、取消和恢复分别验收。
源码、归档或隔离 Host 通过不等于 Desktop 通过。

### 常规分层门

1. 运行 `pnpm install --frozen-lockfile`、`pnpm test`、`pnpm build` 和 `pnpm run bundle`。检查当前版本真实 tgz 的成员、字节、权限、版本与依赖许可，不复用旧包冒充当前结果。归档包含 manifest allowlist、package.json 和两份 README，不包含 node_modules、profile、凭据、日志或私有研究。
2. 通过 `verify-host.ts` 在当前用户拥有的全新临时 profile 中运行目标 DSH 的实际 PluginManager、Typert Loader 和自带 PNPM。绑定被装版本、运行字节和来源摘要，检查单 root 行/Client、八组合功能设置、revision 写入与恢复、停用与重新启用。不得关闭 `blockExoticSubdeps`、替换解析器或伪造活动状态。此检查不拍摄像素，也不代替 Desktop UI。
3. 实际 Desktop 验收独立记录：目标安装件的主题、入口、搜索展开/折叠、三个开关、截图覆盖/比例、重拍、复制、选目录/直接保存及取消/停用。旧版到新版的官方管理器升级也单独验证；实验重装不是升级证据。普通功能开关无需重启，替换包仅遵从宿主明确的加载/重启提示并保护未保存工作。

## 0.5.25 发布决定：npm 公开分发

用户明确授权将 `@daftai/pdsh` 发布到 npm 的 @daftai 组织。
0.5.24 保留原 tag 与 Git 归档；npm 渠道从本版开始。
根 manifest 的 `private` 设为 false，`publishConfig.access` 设为 public。
本次只发布已验的 0.5.25 归档到 npm 官方 registry，不创建 GitHub Release。
npm registry 回读版本与完整性，随后在同一版本上安装核对。
隔离 Host 0.3.0-rc.5 的实际载入、设置写入、八组合与停用恢复通过。
Desktop 操作、原生像素和 Windows 实机仍未验。

## 0.5.24 发布决定：宿主协议不设版本上限

`@deepseek-ai/cordis` 与 `@deepseek-ai/dsh-typert-protocol` 的宿主 peer 均为 `*`。
保留 peer 名称，由同一宿主提供协议。移除版本范围，宿主不再按版本跳过 PDSH。
这些范围来自 0.3 适配，并非最初设计。
保留运行期能力握手、Typert 签名检查和失败退让。
实际 API 破坏在运行暴露后修复。
0.5.23 的 Typert peer 范围止于 0.3.0-rc.2。
0.3.0-rc.3 判定该版不兼容，并在启动时跳过整个 Bundle。
隔离 Host 0.3.0-rc.3 的首装、业务载入、八种功能组合、停用和重新启用通过。
本次授权发布 main 与 v0.5.24，不创建 GitHub Release，不发布 npm。
Desktop 操作、原生像素和 Windows 实机仍未验。

## 0.5.23 更新检查与手动恢复

更新前按 Typert 实时描述符调用 `listBundles`。
旧签名传零参。新版传 `{ names: ['@daftai/pdsh'] }`。
未知签名或清单失配时停止。不得用安装请求探测签名。
限流、清单失败、连续两次版本源失败或安装失败时提供手动更新。
手动入口只展示和复制地址，不安装。已知目标固定到提交。
旧 Client 无法自行获得新入口。请使用官方「添加插件」。
旧壳热加载失败不代表磁盘未改变。先核对版本再重启。
本次授权发布修复版 main 与 v0.5.23。
在 Harness 0.3.0-rc.2 上，0.5.9 的旧服务在升级前不可用。
0.5.20 原地覆盖后须正常重启，不承诺热加载。
Desktop 操作、原生像素和 Windows 实机仍待验。
隔离宿主验证不代替 Desktop、原生像素或 Windows 实机验收。

## 0.5.21 发布决定：Harness 0.3 侧栏与截图服务

修复 [#8](https://github.com/daftAI2026/PDSH/issues/8) 涉及的固定描边、窄栏入口裁切和滚动标题遮挡。
构建期保留固定生成器与协议输入。
运行时由宿主提供同代 Cordis 和 Typert 协议。
Mac 助手改用 27.2 SDK 重建，最低系统仍为 macOS 14。
Windows 复用门绑定本次双架构助手与原有全部编译输入。

在 Desktop 0.3.0-rc.2 上，0.5.9 的截图服务在升级前已不可用。
旧壳同进程升级门失败，不承诺免重启。
若入口未恢复，请保存工作，再按宿主提示正常重启。
本次授权先发布修复 tag，再由用户执行实际升级。
Desktop 操作、原生像素与 Windows 实机仍待验收。
隔离首装、实际业务载入与停用恢复必须通过。
只推 main 与 v0.5.21，不创建 GitHub Release，不发布 npm。

## 0.5.20 发布决定：设置快照与模板来源

移除无法经官方表单双重序列化的 schema callback。
Host 与 Client 复用纯数据 schema 和共享模板解析。
旧配置保留原值。恢复默认写入绑定模板的来源快照。
手动保存与 custom 来源原子提交，兼容旧 Client 单字段改值。
用户选择先发 tag，并已反馈升级验收成功。
Windows 实机与原生像素仍独立验收。
真实 JSON、官方 Client 校验及隔离升级门须通过。
仅发布 main 与 v0.5.20，不创建 Release 或发布 npm。

## 0.5.19 发布决定：精简默认文件名

默认模板改为 `PDSH-{date}-{time}`。
两代旧默认模板由 Schemastery transform 精确归一化。
保留原始 override，不在宿主加载事务中嵌套写设置。
保留自定义模板，不按 screenshot 子串替换。
目录、格式、重名编号与原子保存合同不变。
本次仅改默认值与配置归一化，不安装 live Desktop。
实机升级与原生逐像素门不由本次合同测试替代。
用户授权改好直接发布，仅推 main 与 v0.5.19。
不创建 Release，不发布 npm。

## 0.5.18 发布门：宿主设置兼容

修复宿主删除定位 hook 后设置组件退出渲染。
历史浮层改用浏览器 CSS 锚点，不锁宿主版本。
保留窗框安全区、键盘、外点关闭与焦点归还。
缺少锚点能力时保留有界居中面板。
不增加依赖，不改变配置地址或截图协议。
隔离升级门使用官方访问策略与有生命周期的 Peer。
它保留 Manager 原值，并核对真实根与业务换代。
同源 Mac RC 已通过设置与历史浮层实机验收。
昵称、头像选择和截图开关回写后还原。
Tab、Escape、外点关闭与焦点归还通过。
整窗截图、候选点选与重拍保留通过。
官方插件页已卸载 RC 并重新启用稳定包。
用户授权 Windows 在稳定 tag 上线后验收。
正式 tag 升级与最终逐像素对位仍须独立验收。
仅推 main 与 v0.5.18，不创建 Release 或发布 npm。

### 0.5.18 发布后验收补充

用户先后报告 Windows 与 Mac 更新后功能正常。
两项结论来自用户反馈，不是代理跨平台测量。
最终逐像素对位与权限撤回等边界仍单独验收。

## 0.5.17 发布决定：自动区域识别

自动候选不再读取宿主或引擎版本。
逐次核对视口、原生比例、PNG 尺寸及前后几何。
Mac 满窗与 Windows 同图客户区映射保持不变。
未知或变化几何仍保留照片与手绘。
不增加依赖、监听器、轮询或取像权限。
同源 RC 完成 Mac 官方安装及用户手测。
代理核对原生 AX 点选、重拍保留及稳定包恢复。
正式归档与精确 Host 生命周期仍须独立验真。
Windows 本次实机和最终逐像素对位仍未验。
正式 tag 升级未验，不以 RC 安装冒充升级。
用户接受上述未验门，授权本次修复 tag。
仅推 main 与 v0.5.17，不创建 Release 或发布 npm。

### 0.5.17 发布后验收补充

用户确认 Windows 功能手测通过。
该结论来自用户反馈，不是代理实机测量。
逐像素对位与正式 tag 升级门仍未补证。

## 0.5.16 发布决定：关注提示

项目链接后增加“或者关注”，再显示作者链接。
英文使用 or follow，提示前后各一个普通空格。
原句、链接地址、宿主自动图标及默认排版不变。
功能、协议、原生助手和升级链路不变。
按用户要求直接推送 main 与 v0.5.16。
不制作 RC，不安装或重启 Desktop。
全量合同、正式归档与精确 Host 门独立核验。
既有实机未验门保留，不创建 Release 或发布 npm。

## 0.5.15 发布决定：支持提示语序

恢复原提示整句，不把句中词语设为链接。
手指后依次显示项目链接与作者链接。
手指前后、两个链接之间各保留一个 ASCII 空格。
图标由宿主生成，不额外写入 𝕏 或定制图标。
正文沿用默认字号、间距和居左，不改 CSS。
简介、功能、协议、原生助手和升级链路不变。
用户要求直接正式发布；本次推 main 与 v0.5.15。
不制作 RC，不安装或重启 Desktop。
全量合同、正式归档与精确 Host 门独立核验。
既有实机未验门保留，不创建 Release 或发布 npm。

## 0.5.14 发布决定：支持入口移位

简介保持原文，双语短详情显示 Star 提示与作者链接。
GitHub 链接指向项目，固定作者名链接到原 X 地址。
移除底部 React 页脚、闲置文案、样式和来源记录。
官方 Markdown 独占支持入口，不新增按钮或设置。
不改身份、标题、截图、保存、壁纸或升级链路。
用户授权本次展示调整直接发布 main 与 v0.5.14。
本次不制作 RC，不安装或重启 Desktop。
全量合同、正式归档与精确 Host 门独立核验。
不把旧版实机结果记为本版通过；既有未验门保留。
不创建 Release，不发布 npm。

## 0.5.13 发布决定：使用说明入口

简介保持原文，双语短详情只显示使用说明链接。
中文链接指向仓库 README，英文链接指向英文 README。
保留 meta.detail，避免完整 README 回到设置上方。
不改功能、Config、Remote 协议、原生助手或升级链路。
用户授权本次说明改动直接发布 main 与 v0.5.13。
本次不制作 RC，不安装或重启 Desktop。
全量合同、正式归档与精确 Host 门独立核验。
不把旧版本实机结果记为本版实机通过。
既有未验边界继续保留，不创建 Release 或发布 npm。

## 0.5.12 修复 tag 验证：宿主升级适配

修复 DeepSeek Harness Desktop 0.2.2-rc.1 的入口适配。
搜索图标改为同页 symbol 后，实时读取图稿与描边。
搜索标签跟随 Host 字典，不内置原生翻译。
侧栏状态沿唯一布局归属读取，不固定包装层数。
详情使用中英单行 Markdown，跟随 Host 语言回退。
未知或歧义结构仍隐藏入口，不猜测未来宿主。

同源 Mac RC 已验两个工作区入口、标题开关与短详情。
收起侧栏后的会话相机、初拍、重拍与关闭通过。
RC 已卸载，稳定包及原设置已恢复。
这些操作未退出或重启 Desktop。
正式归档与精确 Host 的独立门仍须通过。
用户授权先推送 main 与 v0.5.12，再验绿色入口升级。
该升级须确认固定 SHA、实际功能及进程未重启。
RC 首装不代替正式 tag 升级证据。

Windows 实机由用户在 tag 上线后安排验证。
原生 PNG 最终逐像素对位及重启持久化仍未验。
本版不改原生助手、取像、保存或壁纸合同。
既有未验门继续分账，不写成通过。
本次不创建 Release，不发布 npm。

## 0.5.11 修复 tag 验证：根 Config 热加载

保持唯一 Bundle、根 Entry 与原配置地址。
新业务从当前安装件的标准版本 URL 加载新根。
换载使用官方 Cordis Registry 与 HMR 串行队列。
先结算旧根，再启动新根与惰性业务。
加载失败恢复旧根，不修改模块缓存或 resolver。
不伪造官方 Manager 的 `restart-required` 安装结果。
能力确认与安装结果分别记账。

固定 0.5.9 基线须同进程升级至本候选。
核对新根 Config、历史入口与实际换头像。
停用再启用、失败恢复与用户配置须独立验证。
源码及隔离 Host 不能替代 Desktop 官方 tag 升级。
本次授权先推送 main 与远端 `v0.5.11`。
随后从 0.5.9 经插件内升级验收。
本地归档安装不代替这条升级路径。
本次 Mac 从固定 0.5.9 经插件内升级通过。
用户完成升级与历史头像手测。
核对 Main/Host 进程未变，安装字节匹配 tag。
历史写入、去重、当前图排除和其他设置通过。
原头像已恢复，仅清除自有测试历史。
不要求 Windows 重测本次共享修复。
此结论不覆盖其他未验门或任意依赖热替换。
本次不创建 Release，不发布 npm。
不重复充作通过与本次修改无关的原生门。

## 0.5.10 发布决定：历史头像

本地头像保留当前图片和两个旧上传头像。
重用旧图后按最近使用顺序轮换，重复图片不占位置。
清除历史不删除当前头像，不收录账号或生成头像。
头像、来源和历史通过同一 Settings revision 提交。
旧 Host 缺少历史字段时保留基础换头像，不写新字段。
新增 Config 字段须正常加载，不承诺免重启启用历史。
设置预览与历史图复用同一圆形裁切、尺寸和细描边。
单张历史居中；正常读取不增加提示行。

发布前运行全量合同、正式归档和隔离 Host 门。
Mac 实机证据属于同源 RC，不冒充正式安装件。
RC 已验导入、两项轮换、重用、清除、取消和键盘焦点。
也已验浅色描边、矩形裁切、单项居中和小窗布局。
RC 已卸载，原稳定包已恢复。

用户授权 main 与 v0.5.10，先发布，再升级并正常打开。
Windows 实机与同一官方 tag 升级仍待用户回交。
正式安装件的重启持久化、深色及英文 Desktop 仍未验。
这是本版发布例外，不授权后续版本跳过验收。
本版不改变原生助手、截图、保存或壁纸合同。
此前这些范围的未验门继续分账，不重复充作通过。
不创建 GitHub Release，不发布 npm，不自动安装稳定包。

## 0.5.9 发布决定：更新取消

详情更新使用简洁双语文案及官方StateDot等待状态。
通过官方requestId取消安装，不新增安装器或进度猜测。
仅Host确认停止后显示取消；应用阶段等待真实终态。
注册抢跑最多补发一次取消；取消意图禁止自动重装。
迟到回包受请求所有权围栏约束，卸载释放阶段订阅。
不改变Config、Remote、原生助手或截图/保存行为。

用户授权main与v0.5.9，先发布后交Windows专项验收。
用户要求不重复修改范围外的验证。
本次运行更新、文案、装配与指南定向合同。
运行类型、构建、真实归档与清洁main发布门。
本次不重跑全量测试或隔离Host的八组合功能验收。
这些门保持未运行，不以旧版本结果填入通过。
不创建Release、发布npm或自动安装到live Desktop。

当前安装的旧Client负责进入0.5.9的这次升级。
它不能提前显示0.5.9才加入的文案与取消入口。
0.5.9实际载入后，后续稳定版本才可验证完整新流程。
用户计划下一项修复完成后用0.5.10验证该路径。
不为凑验收伪造目标、事件或空发版本。
当前实机升级及真实取消仍待专项回交。
此前截图、图库、主题、持久化等独立未验门继续分账。

## 0.5.8 发布决定：手绘连续输入

图库异步通知只更新检查器，不重建手势舞台。
已松键的失捕获保留草稿，等待匹配指针松开。
失焦、取消、模式切换及新按下仍取消半笔。
松开只提交原图交集，不重复提交。
重拍保留已有打码与撤销历史。
本版不改变 Config、Remote、原生助手或导出格式。

当前 0.5.8-rc.1 在 Mac 中文浅色 Desktop 完成60笔回归。
覆盖三种样式各10笔和交错切换30笔。
还验证撤销、重做、重拍保留及下一笔。
三种文件格式已实际落盘，并检查了遮挡图像。
独立 PNG 复制已读取并检查图像。
官方目录选择器取消后回到编辑态，下一笔正常。
这些结果只属于当前 RC，不冒充正式归档或升级。
RC 已卸载，原稳定包的字节、配置与取像已恢复核对。
纯 DOM 对照已定位零按钮移动触发的提前失捕获。
输入按钮状态的来源仍未知，不归罪特定平台。

用户要求先完成本机补充回归，再合并并打 tag。
Windows 10 实机升级按用户安排在 tag 后验收。
正式源码、归档与精确隔离 Host 门仍须通过。
本次只发布 main 与 v0.5.8。
不创建 Release，不发布 npm，不自动升级 Desktop。

本版正式安装与固定 SHA 升级仍待验证。
用户报告已测：按住拖拽中失焦不提交半笔，下一笔正常。
该项按用户实测报告记录，不冒充代理物理输入。
Windows 10 当前修复仍待实机验收。
自动输入的零按钮来源、完整像素对位仍未验证。
深色、反向主题、英文、高 DPI、重启持久化、
撤权及异常退出不由本次手绘回归推出。
未验状态不得写成通过，旧版例外不自动沿用。

## 0.5.7 发布决定：纯色工具联动

设色器只在纯色打码模式显示。
工具方块、色点和后续区域共用所选颜色。
已有区域和撤销历史保留各自的颜色。
切换工具前关闭选色浮层，不残留孤立浮层。
不改变复制或保存格式，不新增设置或权限。

同源 RC.24 已在 macOS 中文浅色 Desktop 实测。
已验显隐、两种颜色、撤销重做和模式切换。
键盘切到模糊时，浮层关闭，已有区域保留。
已验原生截图和真实 PNG 导出中的所选颜色。
已卸载 RC，并恢复原稳定包、配置和截图功能。
这些结果不冒充正式安装件或固定 SHA 升级结果。

用户明确要求推送并打 tag，再到 Windows 升级验证。
本次按已披露边界发布 main 与 v0.5.7。
不创建 Release，不发布 npm，不自动升级 Desktop。
正式源码、归档和精确隔离 Host 门仍独立执行。

本次保留以下未验门，不将它们写成通过：
最终正式包的 live 安装及固定 SHA 官方升级；
Windows 当前安装件的实际升级与纯色工具操作；
Mac 深色、反向主题、英文 Desktop 及高 DPI；
正常 Desktop 重启持久化、撤权与异常退出；
完整像素对位、JPEG/WebP、复制及采集中途取消。
先前版本的限定结果不代替本次候选实测。
本次授权不沿用旧版例外，也不授权以后版本。

## 0.5.6 发布决定：工作台终态与图库

修复失捕获与失焦后的手绘终态。
先清空手势和草稿，再释放捕获并提交。
取消不提交半笔；越界只提交原图交集。
同步工作台留白、图标主题与边距刻度。
macOS 按已有候选顺序取最多五项。
个人图库使用末尾加号，系统图库支持刷新。

源码已做本地独立审查，未确认合并阻塞。
GitHub 审查机器人额度不足，不声称外部审查通过。
用户在披露未验门后再次要求合并、打 tag。
本次按已披露边界发布 main 与 v0.5.6。
不创建 Release，不发布 npm，不自动升级 Desktop。

Windows RC23 已验原生截图、重拍和检测区域。
已验越界拖拽、Alt+Tab、PNG 复制保存及目录取消。
已验五壁纸、个人导入、关闭重开及稳定恢复。
这些结果不代替正式归档或 Mac 实机。
正式源码、归档、原生与精确隔离 Host 门仍须完成。

本次保留以下未验门，不将它们写成通过：
Mac 当前实机，高 DPI，反向主题与英文 Desktop；
字形及图标的直接视觉验收，可见草稿消失；
按住时切工具与平移取消，整幅像素对位；
正常 Desktop 重启持久化，live 撤权与异常退出；
v0.5.6 Desktop JPEG/WebP 保存，采集中途取消；
最终正式包的 live 安装及固定 SHA 官方升级。
本次授权不沿用旧版例外，也不授权以后版本。

## 0.5.5 发布决定：身份与 Windows 工作台

未登录时允许主动替换侧栏显示身份。
保留原生菜单；账号头像选项仅登录后可用。
退出登录临时使用生成头像，不改来源配置。
头像与身份行使用官方登录布局。
详情大标题裁去字体留白，保留版本胶囊排版。

工作台标题为“编辑截图”。
系统分组与获取动作统一为“系统壁纸”。
“私密标题”对侧边栏会话标题打码。
“私密身份”对侧边栏头像与昵称打码。
两开关独立；失败保留原图和原状态。
身份覆盖不写常驻身份设置。

Windows 默认与主题壁纸最多五项。
macOS 仍四项，其原生输入与助手未变。
Windows 候选复用共享侧栏识别器。
同图原生客户区偏移决定 PNG 坐标。
Canvas 尺寸显式读取，不复制其原型访问器。
未知几何保留手绘，不猜测客户区原点。
候选、移除按钮与编辑器标题保留独立语义。
选色区与 HEX 输入框共宽，端点保留色相。

RC11 Windows 本轮功能实机验收通过。
它覆盖短文案、检测区域、两遮罩和重拍。
另验选色、五壁纸、PNG 复制与三格式保存。
原生目录选择取消和稳定包恢复通过。
代表打码区域导出比例通过，完整像素对位未验。
RC 结果不能代替正式归档或同一 tag 升级。

用户要求实机通过后推 main 与稳定 tag。
本版使用 v0.5.5，不创建 Release 或发布 npm。
同一官方 tag 的升级须逐项验新增能力。
不以重启或切开关补齐升级后的接口。
Mac 实机、高 DPI 和采集中途取消仍未验。
权限撤回、Desktop 异常退出与重启持久化未验。
完整像素对位、深色与英文 Desktop 未验。
用户在上述未验门披露后明确要求打 tag。
本次授权按该边界推 main 与 v0.5.5。
未验状态保持，不沿用 0.5.4 的历史例外。

## 0.5.4 发布决定：修复 Windows 截图

帧内容允许小于采集缓冲区。
移除错误的尺寸相等约束。
保留归属、窗口稳定、纹理边界和预算校验。
Config、Remote 合同和媒体身份不变。

用户授权推送 main 与 v0.5.4。
随后通过官方固定 SHA 更新测试 0.5.3 升级。
不创建 GitHub Release，不发布 npm。
Mac 输入与助手字节均匹配冻结基线。
用户免做本轮 Mac 实机测试。

RC 实机检查覆盖初拍、重拍和 PNG 复制。
它们也覆盖 PNG、JPEG、WebP 文件提交。
另验目录选择取消和重名编号。
插件停用后归还相机入口和助手进程。
原生夹具覆盖目标关闭和启动异常终止。
采集中途取消与完整像素对位仍未验。
用户允许保留这两项未验，先推修复 tag 验证。
正式归档、原生和隔离 Host 结果分别绑定。
稳定升级检查在 tag 发布后执行。
RC 首装不能代替稳定升级检查。
遵守官方 restart-required 结果。
重启须另获授权。

## 0.5.3 发布决定：收起侧栏的会话相机

侧栏收起时，会话右上角提供相机入口。
两个入口复用同一截图、重拍与卸载生命周期。
不改 Config、基础 Remote 合同或媒体仓身份。
发布前须验实际显示、取像、重拍和稳定包恢复。
同进程官方 tag 升级另验，不由 RC 首装代替。
本次仅推 main 与 v0.5.3，不创建 Release。
RC 验收后，正式升级由用户自行点击。
代理不安装正式新版，不把升级门记为通过。
Windows 实机、导出对位与撤权仍分别未验。
深色主题及英文 Desktop 仍分别未验。

## 0.5.2 发布决定：同路径新增业务能力修复

本版让官方生成能力面随版本化业务装配。
不改根 Config、基础 Remote 身份或安装路径。
同一 tag 升级须验证截图和壁纸，不以基础恢复代替整体升级。
仍运行 v1 壳的同进程链路是本次实测目标。
已发布 v0.5.0 immutable v2 壳仍拒绝 v1，不能声称已兼容。
用户明确授权以 0.5.1、0.5.2 等正式 patch tag 逐版验证。
本次仅推 main 与 v0.5.2，不创建 Release 或 npm 包。
不重启，不切开关；保护用户未保存的工作台。
源码、严格装配合同、当前归档和精确 Host 门仍须通过。
正式 tag 上线后再验实际官方 Git 升级及新增业务动作。
最终像素对位、导出、Windows 实机与重启持久化仍分别未验。
原话、红绿结果和实机回执只进入私人文档。

## 0.5.1 发布决定：正式修复 tag 验证

本版保留 v1 截图/保存兼容面。
壁纸扩展使用独立合同和 Host 注册握手。
该包用于恢复仍运行 v1 壳的升级链路。
它不是所有已发布壳的免重启迁移包。

已发布 v0.5.0 v2 壳仍拒绝此 v1 payload。
两代旧壳读取同一路径并比较互斥字符串。
该失配是已知代码限制，不标为兼容通过。
用户在披露后明确要求用正式 patch tag 逐版验证。
本次发布 v0.5.1，再走官方 Git 安装链路。
本地归档安装不冒充 tag 升级。
仅发布 main 与 tag，不创建 Release 或 npm 包。
本次不重启 Desktop，不以递增版本号代替修复。
最终绘制、导出和 Windows 实机仍未验。
默认并发测试的图库超时不改写为通过。
有界全量、产物和精确 Host 门仍须通过。
旧 v0.5.0 tag 保留，不移动或删除。
本次授权、升级与失败证据归入私人文档。
不以本机成功声称全量旧壳兼容。

## 0.5.0 发布决定

本版交付 macOS 系统壁纸获取与本地背景图库。
用户在知悉未验门后，本次明确要求直接发版。
本次允许保留以下未验门，不将它们写成已通过：

- 精确最终 Desktop 安装件与当前深色主题。
- 暖切换的选中环、预览与状态一致性。
- 原生候选到最终 PNG 的对位、复制、保存与取消。
- 完整四项与用户图片的 Desktop 重启持久化。
- Windows 实机、撤权与异常退出。
- 最终 RC 卸载与稳定包重新启用。

源码、类型、全部合同、生成物与真实归档仍须通过。
精确 rc.2 Host 的新临时 profile 安装门仍须通过。
首次载入与重新启用都须核对实际业务版本。
在清洁 main 通过 release:check 后，推送 main 与 v0.5.0。
不移动旧 tag，不发布 npm，不修改 live Desktop。
新增 v2 Remote ABI 必须正常加载，不能承诺免重启升级。
本次授权只适用于 0.5.0，不延伸至下一版本。
原话、逐次实验与发布回执仍存入私人文档。

## 0.4.0 稳定 tag 发布决定

功能分支已合并，过期的已合并分支与工作树在证据归档后已清理。用户在知悉未验项目后明确要求发布 `v0.4.0`，使插件详情能够发现升级；不在本地点击更新、不安装或重启 DSH。0.4.0 保留 0.3.5 的固定 SHA 更新、有限重试、配置就绪与后台实际版本围栏。RC 转换仅作用于临时 staging，不把独立 RC 身份写回正式 manifest 或设置。

RC9 已有 macOS 明亮主题的候选点击、手绘切换、遮罩保留、撤销/重做、工具高亮和统一内边距证据。当前生产映射、状态、合成与 PNG 编码已另做 DPR 1/2 浏览器像素检查：选中区域按含边距坐标遮挡，未选区域不变，切手绘保留遮挡，解码 PNG 与预览逐像素相同。两者都不能证明原生整窗 PNG 的内容原点。精确最终 Desktop 安装件、原生打码落点、Windows 实机和当前深色主题仍待验收；不得写成已通过。

源码、类型、当前归档和精确 Host 隔离检查仍需通过；同步当前发布说明，在清洁 main 运行 `pnpm release:check` 后，将提交与 `v0.4.0` 一并推送，核对远端 tag 和官方 tags API。此次明确授权只适用于 0.4.0，不把原生对位、最终安装件或 Windows 实机写成已验，也不免除后续版本的独立验收。本次不触碰用户的 DSH 安装或设置。

## 0.3.5 首次更新失败修复

精确 rc.2 Manager 源码和实机日志确认：Git 来源在 PNPM 前另做一次 5 秒 GitHub 连接检查，本轮两次失败都发生在这里；插件此前丢掉 kind/failedAt，把已知失败显示成“未确认”。用户选择最多一次自动重试。0.3.5 保留固定 Git SHA 来源，只有官方明确 changed=false、application=failed、failedAt=spec-host、kind=timeout 时才再试同一 SHA；重试前复核当前安装自身并尊重 Client 卸载。第二次失败即停止，未知结果、PNPM 阶段、磁盘前移、取消不得自动重装。提示明确首次超时正在重试与再次超时停止；已知失败不再误报“结果未确认”。安装完整性、磁盘、权限和脚本阻止等只用官方白名单结果，不展示原始路径/输出。Client 本地版本不匹配与连接未知分开，取像/保存提示保留工作后正常加载；不改变 Host wire 或强行推断录屏授权。

固定提交归档的替代路径已通过精确官方 Manager/PNPM 线上下载实验，但用户选择的重试方案不同时叠加它，不改变宿主全局超时。新增合同先在旧 updater 失败；当前全量类型/测试/归档与精确 Remote 失败封套、受控重试通过后发布。旧版更新按钮仍是旧行为，不能用采用补丁那一轮直接宣称新版重试钩子已执行。

## 0.3.4 后台实现更新验收

用户要求通过远端版本与插件自己的更新按钮测试。0.3.4 在实际版本化截图方法内增加实例版本一致性围栏；不是只改版本号或前端。Config、Remote、固定壳源码、原生助手与运行依赖保持 0.3.3 边界。新增回归已在旧闭包失败；当前源码/全量测试/归档/exact Host 门通过后发布，再记录真实远端升级与截图。

实机已完成远端 0.3.2 → 0.3.3 的插件内安装并核对固定 SHA 与三份运行文件，但旧后台无新桥仍需正常重启一次。此次准备不计入 0.3.3 → 0.3.4 的免重启测量。后者必须保持 Main/Host PID 和启动时间、未点 Bundle/相机开关、更新后直接截图；成功安装不能替代实际后台和工作台验收。

0.3.3 → 0.3.4 的真实远端插件内更新已通过：相同 Main/Host PID 与启动时间、无启用/拍照开关操作、设置字节不变；更新后原生截图工作台和实际 JPEG 保存均成功。新版 Client 在两项操作前都要求实际 Host implementationVersion 为 0.3.4，因此不是仅清单或前端换新。用户独立手测也确认直接截图成功；Windows 实机与完整打码/PNG 对位验收不由此推出。

## 0.3.3 远端升级实验

用户明确要求使用远端版本与插件内更新按钮进行真实升级测试。本版引入稳定 Remote 外壳、版本业务闭包与实际后台版本确认；先通过源码、归档和精确 Host 检查，再发布稳定 tag 供官方更新入口验收。不把本地 tgz 覆盖安装替代远端更新证据。

从旧版首次采用新外壳需要正常加载一次；后续测试必须记录更新前后相同 Main/Host PID 与启动时间、确认新版业务方法实际载入、设置未变、未点启用/相机开关，并在更新后直接截图。兼容的业务实现变化和 Config/Remote/外壳变化必须分账；不承诺任意 Host 热替换。Windows 实机与完整工作台验收不由此次更新实验推出。

## 0.3.2 重新启用修复验证

用户明确允许通过官方更新入口安装 0.3.2 并继续验证 DSH。此小版本修改 Host 在截图/保存调用开始时的 accepted 设置核对，修复 Config owner 尚未 ACTIVE 时空 Settings 投影把新服务锁为关闭；不添加加载器，不复活已卸载服务，原生助手与运行依赖不变。

新截图/保存回归必须在未修复版本实际失败、修复后通过；完成全量测试、当前归档与精确 Host 隔离官方安装后，在清洁 main 发布 `v0.3.2`。实机升级后先正常重启以加载改变的 Host，再单独验证插件关闭/重新启用后无需再次重启即可截图，并保留设置。安装清单版本、运行代码与进程 PID 分别记录；不将此实验宣称为任意 Host 热替换或完整 Desktop/Windows 验收。

## 0.3.1 升级验证补丁

用户明确允许在 main 发布小版本，用官方更新入口验证升级。0.3.1 只改变 Client 的完整截图配置就绪门、旧配置提示及安装结果展示；Host 源码、原生助手和运行依赖不变。仍需完成上述源码、归档和精确 Host 隔离安装检查；此测试授权不代表完整 Desktop/Windows 验收或 Host 热替换已经通过。

在清洁 main 上同步唯一版本与生成物，核对 `v0.3.1` 和当前提交，再推送 main 与新 tag；不移动旧 tag。实机测试必须分别记录安装清单、运行 Client、Host 进程与设置状态，不将“立即启用”或新版本号直接当成新 Host 代码的证明。正常升级只用官方管理器，保留用户设置与未保存工作。

## 0.3.0 发布决定

用户明确批准先交付 Windows 接入及编译好的包，Windows DSH 实机留待后续验收；拒绝/撤销 macOS 录屏授权与保存中异常退出不作为本版本发布阻碍。它们必须标为未实测，不描述为已发现故障或已经通过。正常取消、真实提交回执和不覆盖已有文件仍需保留。

已有 macOS 候选的常规截图与工作台交互证据，不等于精确最终安装件完整验收。用户将本次交付明确收口为合并发版，更新标及 `0.2.1 → 0.3.0` 实际升级由用户后续检查，README 保留未验边界。本版本批准不延伸至以后版本，也不免除真实 helper、源码测试、归档或精确 Host 安装检查。历史 0.2.1 的例外不是当前版本的依据。

同步 README/AGENTS 当前版本、审查并提交所有分发产物，在清洁的 `main` 上运行 `pnpm release:check`，再创建并推送 `v0.3.0`。旧 tag 不移动。RC 分支仅用于候选构建，不触发稳定更新提示；稳定发布需本次明确授权。

插件详情只在打开自身页面时查稳定 tag，展开来源说明后还需一次明确安装确认，经官方 Manager 固定 SHA，不自动重启、不轮询或写入更新偏好。Git 推送不会更新已安装插件；不能通过外部 CLI 修改被 Desktop 独占的用户 profile。

npm 不是当前发布渠道。升级或加载状态以官方 `application/error`、Fiber/Client 和实际页面为准，不因源码、tag 或归档成功而宣称安装完成。

## 历史发布合同原文

本节保存旧 AGENTS 中九份逐版本发布合同。
它也保留相邻的产品边界和升级边界。
原文取自本次指南重写前的工作树。
版本、渠道和技术路线以当时状态为准。
历史合同不授予当前发布或安装权限。
本节不替代本文件的现行验收门。
后续合同另行追加，不改写以下原文。

旧指南 SHA256：`91ba6c5732dd8d58757cf4da626c391a188a6c1479b19b7dfa495229b6443ed0`。
原文区块 SHA256：`ec54f919761a79bd2be1323f216de27aa56d6a757a8d9a29e0a9bd34db0ea784`。

<!-- pdsh:legacy-release-contracts:start -->
## 0.4.0 release contract

The feature work is merged and obsolete merged branches/worktrees are removed after preserving ignored evidence. The user explicitly requested the stable v0.4.0 tag, after native alignment and final Desktop gaps were disclosed, because the own detail badge discovers stable tags rather than main commits. Publish this version with those gaps visible; do not locally install, click update or restart DSH. This is a 0.4.0-only exception, not evidence of passed Desktop or Windows acceptance and not a waiver for future releases.

Preserve 0.3.5 fixed-SHA updater/limited retry, accepted-Settings readiness and versioned Host fences. RC identity transforms only temporary staging; stable Config/Remote addresses remain compatible. Source/type tests, generated entries, the current archive and exact Host isolated installation/versioned runtime checks remain required. Existing RC9 UI and browser production-compositor PNG checks are separate evidence; native candidate-to-final-PNG alignment, exact final Desktop artifact, current dark theme and Windows real-machine acceptance remain outstanding. Keep README/PUBLISHING and L3 honest about the zero-origin assumption. On clean main run release:check, then push the reviewed commit and v0.4.0 together; never move old tags or delete user profile data.

## 0.3.0 active product boundaries

Native helper 分发使用保留执行位的 `npm pack --ignore-scripts`，由 `pnpm run bundle` 统一调用；归档必须验证 helper 为 0755，而非只比源文件权限和字节摘要。不用 bin、安装脚本或运行时 chmod 修补包装错误。

截取失败需沿用官方 logger 与固定结果码白名单，通用取像提示附同码，方便区分 Host 撤权、Remote 失败和像素拒绝；不得记录像素、路径或原始异常。诊断候选不是已修复或实机验收通过的声明。

Version 0.3.0 replaces retired DOM/Inspector/Main routes with native owned-window capture over the official Remote. Native `pointPixelScale` controls editor geometry; page DPR and `innerHeight` do not prove whole-window size. Targets are macOS 14+ arm64/x64 and Windows 10 1903+ x64; other platforms expose no capture provider. The Windows helper must be a real MSVC-built executable in the package. A successful helper build or archive check does not prove installed Windows behavior. The helper runs out of process; it does not patch or re-sign Harness.

Installation and enablement do not start capture or request permission. The first explicit capture lets the operating system handle any required authorization. Permission rejection/revocation, macOS signing continuity and abrupt process exit during save remain unverified edge cases. The user approved leaving those cases outside the 0.3.0 release gate; this is not evidence that they passed. A normal user cancellation must not report success or overwrite an existing file. If the connection ends after commit may have started but before receipt, report the result as unknown and ask the user to inspect the directory, not to retry automatically.

Save retains `saveBehavior` ask/direct, accepted full `saveDirectory`, PNG/JPEG/WebP and basename template. Ask uses the official directory picker then revision-fenced Settings acceptance; it is a folder chooser, not a native filename Save dialog. Direct uses the accepted directory without a new prompt. Both send bounded ordered bytes via the same namespace uplink with per-chunk ACK, finish/hash and half-close; Host derives the basename and uses fsync/close/exclusive commit with automatic numbering and no overwrite. Only a verified commit receipt followed by natural stream end reports saved. PNG clipboard stays independent. Do not add another installer, settings store, local server or bridge to export bytes.

## 0.3.5 release contract

First-attempt update failures were diagnosed against the exact rc.2 Manager and live Git logs: its GitHub Git preflight times out after 5000 ms before PNPM; the old updater discarded the structured failure and displayed an unknown result. The user chose one automatic retry. Keep the fixed Git SHA source and repeat only when the official Remote confirms changed=false, application=failed, failedAt=spec-host and packageResult.kind=timeout; recheck own installed version before retry and stop on disposal. Maximum two attempts including the original. PNPM/network failures, unknown transport outcomes, changed state and cancellation must not be automatically reinstalled. Only confirmed failed unchanged results may display the typed failure whitelist; other results retain conservative messaging. The explored fixed-SHA GitHub archive alternative passed an exact official download experiment but is not combined with this selected product path.

## 0.3.4 release contract

The user explicitly authorized a new remote stable version to test the own update badge. This candidate changes the actual versioned capture implementation, retaining 0.3.3 Config, Remote descriptors, stable-shell source and runtime dependencies. Regression must fail on 0.3.3 and pass on this payload. Publish only after full source/build/archive and exact-Host gates; then measure 0.3.3 to 0.3.4 through the own badge with unchanged Main/Host process starts, no Bundle/camera toggles and direct capture. The earlier 0.3.2 to 0.3.3 remote upgrade needed one normal bootstrap load and is not a hot-upgrade pass. Live remote 0.3.3 to 0.3.4 passed direct native-window capture and actual JPEG commit with unchanged Main/Host process starts and settings; the current Client required the actual 0.3.4 implementationVersion before either operation. This is compatible payload replacement, not Config/Remote/stable-shell/dependency hot replacement or Windows/general Desktop acceptance.

## 0.3.3 release contract

The user explicitly requires remote-tag installation through the plugin's update badge for this experiment; local archive installation is supporting evidence only. This bootstrap adds a stable Remote shell, a versioned complete capture/save payload, actual implementationVersion verification, and automatic read-only activation on Client assembly/update completion. It never toggles user preferences, silently installs, captures on mount, patches Harness or changes private module caches. Compatible payload updates settle the old runtime before swapping; Config schema, Remote ABI and stable-shell changes remain normal-restart boundaries.

0.3.2 and earlier require one normal bootstrap restart to first load this shell. Do not count that preparation as a no-restart upgrade pass. Full source, current archive and exact-Host gates precede this explicitly authorized remote-update test release. The initial remote-update/capture gate was subsequently closed by the recorded 0.3.3 to 0.3.4 live run; first bootstrap is not a no-restart pass. Windows real-machine and general Desktop acceptance are not implied.

## 0.3.2 release contract

The user explicitly authorized this small official-update experiment and live installation of 0.3.2 to validate the capture repair. Settings Forms only exposes ACTIVE owner fibers; a child service can mount while its owner is still LOADING. Revalidate accepted captureEnabled before capture/save reads the generation signal, keep owner-scoped volatile cancellation for in-flight work, and never revive a disposing/disposed instance. No polling, second settings store, module-cache manipulation or new loader is added; helper bytes and runtime dependencies remain unchanged.

Require regression red/green on the actual generated Host, full tests/build/archive and exact-Host isolated official-manager installation before main/tag publication. Then separately record live official upgrade, normal restart to load changed Host code, and Bundle disable/re-enable plus capture with unchanged Main/Host PIDs. This is scoped update-path testing, not a claim of arbitrary Host HMR, full Desktop/Windows acceptance or a future release waiver.

## 0.3.1 release contract

The user explicitly authorized a small main/tag release to test the official update path. This Client-only patch gates capture activation and writes on complete accepted settings and retains received install/restart/failure feedback across installed-manifest version changes within the same controller. Native Host source, helper bytes and runtime dependencies stay unchanged. Keep the single Bundle, entry name and existing Config address; do not introduce versioned entry names or a parallel installer to evade Host caching.

Run frozen dependency installation, tests, build, archive checks and exact-Host isolated official-manager installation before publishing. This authorization is for update-path testing, not a claim of full final Desktop or Windows acceptance, arbitrary Host HMR, or a future release waiver. An old installed Client cannot retroactively display new reminder code before that Client has loaded; page/Fiber replacement can also lose a local install result. No one-click restart API is fabricated.

### Upgrade runtime boundary

The exact Desktop rc.2 manager requires restart when replacing an existing package, regardless of PDSH version numbers. Its `setBundleEnabled` / “Enable now” only reconciles configuration layers, not loaded module code. No public Desktop restart API is exposed; do not fabricate an action or use private Main/IPC to simulate one. Keep a returned `restart-required` outcome visible in the same running Client even when the installed manifest has already moved to the target version; show the official `Modal`, and dismissing it must retain the inline reminder. Controller disposal or page reload can lose its local installation result: this is not a cross-Fiber handoff and must not be claimed as one; `waitForInstall` alone cannot recover settled results. If an accepted form still lacks the capture fields, keep identity/title behavior independent, stop capture writes/activation, and explain the missing runtime configuration instead of guessing directory or OS permission failure.

## 0.3.0 release contract

0.3.0 is one Bundle, one `pdsh` Host root and one Client entry. It retains existing identity/title Config addresses and adds independent capture settings. The user scoped this delivery to merge and release; checking the 0.2.1 update indicator and subsequent Desktop upgrade is handed back to the user, not claimed complete or used to block this release. RC21 has macOS normal-capture/workbench interaction evidence, but that is not acceptance of the exact final installation package.

The user explicitly approved distributing the Windows 10 1903+ x64 helper before a Windows DSH real-machine test. The archive must still contain the actual helper and pass binary/archive checks; the deferred Windows machine test is not an approval to omit it or call Windows behavior verified. For this version only, authorization rejection/revocation and abnormal exit during save are disclosed unknowns, not release blockers. Normal cancellation semantics remain required: no success result before a confirmed commit, and no overwrite.

This approval applies only to 0.3.0. For later versions, source/type/unit contracts, generated Remote faces, archive contents, exact-Host installation/configuration compatibility and installed UI/native acceptance remain separate gates unless the user explicitly grants a new version-specific exception. Passing one gate does not imply the others.

## 0.2.1 release contract

0.2.1 corrects the source-label placement, nickname-row centering and capture/workbench error attribution alongside the available-update arrow presentation: `--dsw-alias-state-success-primary` owns its green color and the SVG root shares the existing entry artwork's 1.5 stroke. Keep native Button hover/focus behavior, Tooltip parameters and explicit installation confirmation unchanged. The OS pixel-acquisition route and native probe are retired. `viewport.ts` uses modern-screenshot to rasterize `documentElement` at current viewport size and DPR, preserving nested scroll positions; webfonts and local assets are embedded through a credential-free resource boundary. It rejects incomplete resources, visible unsupported embedded content, cancellation and viewport changes. Browser fixtures and injected-engine tests do not prove the installed DSH workbench.

The released 0.2.1 camera remains gated to macOS Desktop while that target is being verified. This paragraph records the old stable implementation, not the current RC acquisition route. It snapshots the whole visible DSH webpage *before* showing the workbench, then supports local background composition, manual/recognized-region redaction, retake and PNG copy/save. Capture does not request OS recording permission or special CDP startup. Recognized-region suggestions are narrow; other pixels can contain sensitive data. The pre-capture placeholder is best-effort visual masking, not a forensic privacy promise. No system-wallpaper action appears without an adapter.

The 0.2.0 version tag is published with an explicit installed-Desktop acceptance gap. Reused 0.2.0-rc.1 evidence covers source contracts, the authenticated route in an independent Web profile and execution of the packed native helper; it does not cover the installed workbench's theme, interaction, copy/save or permission-denied behavior. Keep this limitation visible in README and do not silently replace or restart the user's live Desktop to close it.

Run `pnpm test`, `pnpm build`, `pnpm run bundle` and inspect archive membership and bundled dependency notices for each version. 0.2.1 is explicitly approved for tagging with the installed-Desktop acceptance gap disclosed: source contracts, bundle checks and browser rasterization evidence are not full Desktop acceptance. This is a version-specific release exception, not a waiver for later releases; full Desktop acceptance remains their normal gate. DOM rasterization fixtures, injected-engine contracts and installed Desktop tests are separate evidence; none alone proves the installed UI.

## 0.1.1 stable release contract

0.1.1 remains display-only: it masks recognized workspace titles, persisted session titles, the two-cell provisional New Session title, search result title/workspace leaves, and only owner-correlated HoverCard titles. The two-cell exception requires a nonempty `session:` row key, an empty leading slot and a text-only second span; malformed/ambiguous rows still skip. Original DOM text, native events, account state and profile data remain untouched.

The hat immediately toggles Host `maskTitles`. The settings card has one heading and Switch per capability; avatar source actions persist atomically, nickname owns a local draft with check/Enter and Escape, and all writes respect Host acceptance and revision fences. Do not reintroduce a global Save, separate language store or session-isolation claim.

The official version-adjacent badge slot probes updates when this Bundle's detail opens. A newer stable tag alone reveals the circular up-arrow; opening it exposes the source change and a separate install confirmation. No continuous polling or silent install occurs. `package.json.version` is the sole version source, `v<version>` is the GitHub distribution anchor, and npm remains private. A GitHub Release page is optional, not a bundle requirement.

Run `pnpm test`, `pnpm build`, and `pnpm run bundle`; run TypeScript typecheck as part of tests. Fixture coverage is not Electron evidence. Validate the exact installed artifact through the official manager on a disposable profile before claiming Desktop compatibility; preserve account/profile data and any unsaved draft. The public README is a product/user guide, not an mvp-by-mvp chronological lab notebook.

<!-- pdsh:legacy-release-contracts:end -->
