# 合弦使用指南

[返回项目首页](../README.md) · [下载 Windows 安装包](https://github.com/flower1201/hexian/releases/latest)

## Windows 安装版

在 [Releases](https://github.com/flower1201/hexian/releases/latest) 下载 Windows x64 安装包和 SHA256SUMS.txt。可用 PowerShell 的 Get-FileHash 核对安装包。程序未经数字签名，Windows 可能提示未知发布者。

安装到当前用户目录，内置 Python、Node.js 和 playwright-core。打开桌面「合弦 Hexian」创建本地账号，默认使用 Edge，服务监听 127.0.0.1:18907。关闭窗口后可在开始菜单点击「停止合弦服务」。账号、群聊、模型配置位于 %LOCALAPPDATA%\Hexian\Data，卸载保留该目录。覆盖安装会复用安装版的本地数据，源码版数据不会自动迁移。模型客户端按需另装。

## 自动更新与数据备份

- v0.5.1 和更早的安装版需要手动覆盖安装 v0.6.0 一次。请先结束任务，并关闭其他合弦窗口。源码版仅提供手动检查和下载入口，数据目录不同，不会自动覆盖安装版。
- 每次打开 Windows 安装版都会向 GitHub 查询 flower1201/hexian 的最新正式版。检测请求包含当前软件版本，不上传聊天、账号或模型配置。离线时不会阻止登录。点击左上角图标进入设置，可再次检查。
- 有新版时，登录后点击「一键更新」。先处理草稿并等待回复、任务和模型下载完成。更新过程中保持窗口打开。若选择「稍后」，下次打开时会再次检查。
- 程序检查安装包地址、大小和 GitHub 公布的 SHA-256，校验失败时不会运行安装包。安装包尚未做 Windows 代码签名。自动更新依赖 GitHub 仓库和发布账号的安全。
- 合弦会在 %LOCALAPPDATA%\Hexian\Updates 下为本次更新创建单独的文件夹。Data 子目录备份聊天、账号、角色和模型配置文件。备份与原数据一样包含隐私，请勿分享。Edge 登录资料和 Ollama 权重留在原位。
- 新程序先解压到独立目录，再切换安装目录。上一个程序目录保留在安装目录旁，以 Hexian.previous- 开头。确认更新正常后，可按需清理旧程序目录及不再需要的更新缓存和备份，保留当前程序目录、Hexian\Data 和 WebProfiles。
- 安装成功后服务重启，窗口重新载入。若网络异常或提示无法确认结果，重新打开合弦并在设置里查看当前版本。恢复数据前先停止合弦服务，另存当前数据目录，再从对应更新的 Data 备份恢复所需文件。

## 下载本地模型

1. [安装并启动 Ollama（Windows 官方版）](https://ollama.com/download/windows)。只使用云端模型可跳过此步骤。
2. 点击左侧「Ollama 模型库」，或在群设置的 Ollama 页点击「下载与管理 Ollama 模型」。
3. 搜索系列，选择版本和保存位置，再点「下载模型」。列表来自 [Ollama 官方模型库](https://ollama.com/library)，也可以手动填写完整标签。不同版本占用空间差异很大，下载前请核对官方标注的大小。
4. 下载期间可关闭弹窗，保持合弦服务运行。下载完成并确认支持聊天后，模型才会出现在通讯录和群成员选择器。纯云端版本无本地权重，向量模型不参与群聊。

首次进入会显示资源推荐、用途筛选和版本目录。推荐值按单模型估算，不能保证实际加载成功。默认目录使用本机 11434 端口的 Ollama。已有 D:/Ollama/models 时也会检查该目录并优先复用 11435 服务。自选文件夹通过独立的本机 Ollama 进程管理，不会修改系统环境变量或移动已有文件。多个目录有同名版本时优先使用默认目录。卸载合弦不删除模型。

也可用 PowerShell 下载到 Ollama 默认目录，然后在模型库刷新。

```powershell
ollama pull qwen2.5:3b-instruct
ollama pull qwen2.5:7b-instruct
ollama pull deepseek-r1:14b
```

## 源码启动

需要 Windows、Python 3.12、Node.js 20 或更高版本、npm 和 Microsoft Edge。在项目目录打开 PowerShell，运行以下命令。

```powershell
py -3.12 -m pip install -r requirements.txt
npm ci --ignore-scripts
py -3.12 -X utf8 build.py
py -3.12 -X utf8 server.py --app
```

首次使用时创建本地账号。服务仅监听 [127.0.0.1:18906](http://127.0.0.1:18906/)。关闭浏览器窗口不会停止服务，在启动终端按 Ctrl+C 可以结束服务。

## 模型接入

- **自定义 API**　在「通讯录 → 新的朋友」填写 OpenAI 兼容的 Base URL 和密钥。获取模型后可多选并批量添加。连接测试会实际调用服务商。
- **Ollama**　在模型库下载后选择，已安装的本地聊天模型会自动识别。
- **OpenAI / Gemini**　请分别安装 [Codex CLI](https://developers.openai.com/codex/cli/) 或 [Antigravity CLI](https://antigravity.google/docs/getting-started/?tab=cli)。点击左侧账号图标，自动检测失败时可填写 codex.exe 或 agy.exe 的完整路径。使用本机代理时可填写 HTTP(S) 代理地址，留空沿用当前环境，点击「保存并重新登录」。catalog.json 是开发时的模型快照，具体可用性取决于账号。
- **OpenCode**　可通过 OPENCODE_CLI 环境变量指定 opencode-cli.exe 的路径。
- **网页转接（实验）**　源码版需安装 Node.js 并执行 npm ci --ignore-scripts，再从左侧打开网页登录。各网站的界面、使用条款与登录要求不同，兼容性未逐站验证。
- **Sky**　可选的独立程序入口，需要自行安装 [openSkydive](https://github.com/ThinkFlowLab/openSkydive)，并将程序及依赖放在 Sky 目录，入口文件为 Sky/openskydive.exe。

## GPT 与 Gemini 网页账号（实验）

**区分两个窗口。** 在专用登录窗口中手动完成登录，看到聊天首页后关闭该窗口。GPT 随后会打开可见的 Edge 窗口检查连接，验证期间请保持打开。发送 GPT 网页消息时也会打开窗口。

**群里选不到模型时**，在群设置选择「网页 → 重新同步」。看到「已连接」后，勾选相应成员，再选择模型。若网站返回 HTTP 403，请在独立登录窗口检查服务商提示。仍无法连接时，可改用受支持的 CLI 或 API。

- 安装 Edge。源码版还需安装 Node.js 20 或更高版本，并在项目目录执行 npm ci --ignore-scripts。点击左侧带「网」标记的账号图标，在独立窗口自行登录。成功后可进入单聊，也能在群成员设置中选择对应的「网页」或「CLI」入口。
- GPT 的模型列表来自当前网页，未识别到列表时仅显示网页默认。Gemini 的预设选项需要在发送前由网页确认。特定选项无法确认时停止发送。网页成员会收到本轮所需的近期群聊上下文。服务商可能限制网页自动化，请遵守对应服务条款。
- 点击输入框上方的账号名称，可换号、独立登录或重新同步。换号时暂停该成员，清空旧选项。完成换号或独立登录后手动关闭专用窗口。遇到 403 或验证提示，请在专用窗口处理，或选用官方 CLI / API。
- 网页账号资料保存在本机专用 Edge 配置目录。停用不会注销网页账号。请勿分享配置目录、登录数据或密钥。自定义 HTTPS API 继续验证证书，使用 Windows 默认信任链，可在数据目录放置自行核验的 trusted-ca.pem 补充根证书。

## MiniMax H3 视频入口（实验）

打开左栏视频入口单聊，或在群成员的「视频」页加入 MiniMax H3。混合群里只有明确 @H3 才生成视频。可选横屏、竖屏、正方形和快速测试、标准两种模式。生成完成后可在消息中播放和另存。

内置本地转接和 H3-workflow 配置。使用时会在 127.0.0.1:18908 启动或复用兼容服务，连接本机 8188 上的 ComfyUI。模型权重、节点和 ComfyUI 需另备。默认环境为 D:/MiniMaxH3/ComfyUI_windows_portable，支持 HEXIAN_H3_HOME 指定父目录。可将配置好的 paths.yaml 放入父目录以指定模型目录。提交时若服务尚未启动，会尝试启动该目录下的 ComfyUI 便携版，请只使用可信环境。关闭合弦不会清除 ComfyUI 队列或输出。

## OpenCode 任务引擎

在群聊中点 **Task**，选择项目目录、访问权限、任务技能和引擎。新版安装包内置 OpenCode 1.19.6。源码版可在项目根目录运行以下命令安装本地依赖，也可以用环境变量 `OPENCODE_CLI` 指定兼容的 Windows 可执行文件。

```powershell
npm install --prefix tools-local/oc --ignore-scripts --no-audit --no-fund --save-exact opencode-windows-x64@1.19.6
```

1. 在 Chat 里一起讨论方案。例如请几位成员评审一张天气卡片的标题。
2. 切到 Task，按需勾选「带入群聊」。这会附上本群最近 12 条普通消息，最多 6000 字，不含历史任务。仅本次发送，默认关闭。
3. 用 @ 指定成员，或用 @所有人 并行执行。每位执行成员拥有独立的 OpenCode 进程和工具记录，近期同项目的本人结果会随任务发送。不要让多个成员同时重写同一文件。
4. 核对审批卡上的操作和路径。完成后点「带回群聊讨论」，检查输入框中的摘要，删去敏感内容后再发送。

OpenCode 负责每次任务的会话和工具循环。合弦通过本机回环接口将推理请求发给点名的成员，通过 MCP 提供受审批的目录、文本读写和 PowerShell 工具。禁用 OpenCode 内建文件和命令工具，不加载项目插件，不复用个人 OpenCode 配置。每轮最多 32 步。API 成员需支持单次一个工具调用，其他成员通过 JSON 适配。旧模型可手动切换「合弦 · 兼容」，不会自动更换执行成员。并行任务会额外占用内存和模型额度。

## 群聊与任务

Chat 默认「边答边查」。首次在对话中启用时会提示共享回答和额外调用，取消后改为「仅并行」。互查只在其他成员尚未返回时进行，每位成员至多核查一次，逐字引用匹配后显示纠错，未经独立核实。两种模式均并行回答，所有被点名的成员读取同一份历史，谁先返回就先显示。未点名时全群参与。需要逐个阅读前面成员的回答时，可手动选择接力讨论。切换到其他对话后，当前回复或任务在后台继续，侧栏显示进度和待审批提示。关闭或刷新窗口会中断正在接收的回复。

Task 由被点名的成员并行处理，每位成员使用自己的执行记录。文件写入与系统命令经审批后排队执行。模型须支持所选引擎的操作格式。每个对话单独保存权限，重启后继续生效，直到你手动更改。新对话默认只读，选择完全访问时会要求确认。

只读模式用于查看项目。工作区可写模式允许编辑 UTF-8 文本。完全访问可在当前 Windows 账号下执行 PowerShell 命令，可能影响整个电脑。请逐项审阅审批内容，仅在可信项目中使用。建议首次使用临时目录。

## 数据和隐私

本地账号用于应用访问控制。聊天记录与角色配置保存在本地 JSON 文件中，未对整个工作目录加密。API 密钥使用 Windows DPAPI 保护。使用云模型时，聊天上下文和获准读取的数据可能发给相应服务商。勿将运行目录、登录资料、个人配置或密钥提交到仓库。

## 来源与许可

- 界面基于 [Lenka0605/ClawChat](https://github.com/Lenka0605/ClawChat/tree/ef55a4c83c4fbd71cb3c6477f923a3abcb5e7855) 的部分 HTML、CSS 改编。保留 [PolyForm Noncommercial 1.0.0 及署名](../ClawChat-LICENSE.txt)，使用和分发请遵守非商业许可。
- 角色资料节选自 [jnMetaCode/agency-agents-zh](https://github.com/jnMetaCode/agency-agents-zh/tree/d95ccb836e58cca4b2577abcec3275393fe05ccd)，保留 [MIT 许可](../role-source/LICENSE)。
- 仓库不含第三方客户端二进制文件、私人模型凭据或原始 STC 安装包。

## 构建 Windows x64 安装包

使用 Windows x64、Python 3.12 x64、npm 和 NSIS 3.13。将签名有效的官方 Node.js Windows x64 运行时和许可放入 tools-local/node.exe 和 tools-local/Node-LICENSE.txt。把 makensis.exe 所在目录加入 PATH 或向脚本传入 -MakeNSIS 指定路径。

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install pyinstaller==6.22.3 -r requirements.txt
npm ci --ignore-scripts
.\packaging\build.ps1
```
