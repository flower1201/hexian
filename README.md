<p align="center"><img src="hexian.png" alt="合弦" width="88"></p>

# 合弦 · Hexian

Windows 本地多模型群聊工作台。可以让多位模型独立回答同一个问题，也可以让它们依次阅读前面的回答，再补充自己的观点。

## Windows 安装版

在 [Releases](https://github.com/flower1201/hexian/releases/latest) 下载 Windows x64 安装包和 SHA256SUMS.txt。可用 PowerShell 的 Get-FileHash 核对安装包。程序未经数字签名，Windows 可能提示未知发布者。

安装到当前用户目录，内置 Python 和 playwright-core。打开桌面「合弦 Hexian」创建本地账号，默认使用 Edge，服务监听 127.0.0.1:18907。关闭窗口后可在开始菜单点击「停止合弦服务」。账号、群聊、模型配置位于 %LOCALAPPDATA%\Hexian\Data，卸载保留该目录。覆盖安装会复用 v0.1.0 安装版的本地数据，源码版数据不会自动迁移。模型客户端和 Node.js 按需另装。

## 下载本地模型

1. [安装并启动 Ollama（Windows 官方版）](https://ollama.com/download/windows)。只使用云端模型可跳过此步骤。
2. 点击左侧「Ollama 模型库」，或在群设置的 Ollama 页点击「下载与管理 Ollama 模型」。
3. 搜索系列，选择版本和保存位置，再点「下载模型」。列表来自 [Ollama 官方模型库](https://ollama.com/library)，也可以手动填写完整标签。不同版本占用空间差异很大，下载前请核对官方标注的大小。
4. 下载期间可关闭弹窗，保持合弦服务运行。下载完成并确认支持聊天后，模型才会出现在通讯录和群成员选择器。纯云端版本无本地权重，向量模型不参与群聊。

默认目录使用本机 11434 端口的 Ollama。自选文件夹通过独立的本机 Ollama 进程管理，不会修改系统环境变量或移动已有文件。多个目录有同名版本时优先使用默认目录。卸载合弦不删除模型。

也可用 PowerShell 下载到 Ollama 默认目录，然后在模型库刷新。

```powershell
ollama pull qwen2.5:3b-instruct
ollama pull qwen2.5:7b-instruct
ollama pull deepseek-r1:14b
```

## 源码启动

需要 Windows、Python 3.12 和 Microsoft Edge。在项目目录打开 PowerShell，运行以下命令。

```powershell
py -3.12 -X utf8 build.py
py -3.12 -X utf8 server.py --app
```

首次使用时创建本地账号。服务仅监听 [127.0.0.1:18906](http://127.0.0.1:18906/)。关闭浏览器窗口不会停止服务，在启动终端按 Ctrl+C 可以结束服务。

## 模型接入

- **自定义 API**　在「通讯录 → 新的朋友」填写 OpenAI 兼容的 Base URL 和密钥。获取模型后可多选并批量添加。连接测试会实际调用服务商。
- **Ollama**　在模型库下载后选择，已安装的本地聊天模型会自动识别。
- **OpenAI / Gemini**　请分别安装 [Codex CLI](https://developers.openai.com/codex/cli/) 或 [Antigravity CLI](https://antigravity.google/docs/getting-started/?tab=cli)。点击左侧账号图标，自动检测失败时可填写 codex.exe 或 agy.exe 的完整路径。使用本机代理时可填写 HTTP(S) 代理地址，留空沿用当前环境，点击「保存并重新登录」。catalog.json 是开发时的模型快照，具体可用性取决于账号。
- **OpenCode**　可通过 OPENCODE_CLI 环境变量指定 opencode-cli.exe 的路径。
- **网页转接（实验）**　安装 Node.js，源码版还需执行 npm ci --ignore-scripts，再从左侧打开网页登录。各网站的界面、使用条款与登录要求不同，兼容性未逐站验证。
- **Sky**　可选的独立程序入口，需要自行安装 [openSkydive](https://github.com/ThinkFlowLab/openSkydive)，并将程序及依赖放在 Sky 目录，入口文件为 Sky/openskydive.exe。

## 群聊与任务

Chat 默认并行回答，所有被点名的成员读取同一份历史，谁先返回就先显示。未点名时全群参与。需要逐个阅读前面成员的回答时，可手动选择接力讨论。切换到其他对话后，当前回复或任务在后台继续，侧栏显示进度和待审批提示。关闭或刷新窗口会中断正在接收的回复。

Task 由被点名的成员并行处理，每位成员使用自己的执行记录。文件写入与系统命令经审批后排队执行。模型必须能按约定产生 JSON 指令。每个对话单独保存权限，重启后继续生效，直到你手动更改。新对话默认只读，选择完全访问时会要求确认。

只读模式用于查看项目。工作区可写模式允许编辑 UTF-8 文本。完全访问可在当前 Windows 账号下执行 PowerShell 命令，可能影响整个电脑。请逐项审阅审批内容，仅在可信项目中使用。建议首次使用临时目录。

## 数据和隐私

本地账号用于应用访问控制。聊天记录与角色配置保存在本地 JSON 文件中，未对整个工作目录加密。API 密钥使用 Windows DPAPI 保护。使用云模型时，聊天上下文和获准读取的数据可能发给相应服务商。勿将运行目录、登录资料、个人配置或密钥提交到仓库。

## 来源与许可

- 界面基于 [Lenka0605/ClawChat](https://github.com/Lenka0605/ClawChat/tree/ef55a4c83c4fbd71cb3c6477f923a3abcb5e7855) 的部分 HTML、CSS 改编。保留 [PolyForm Noncommercial 1.0.0 及署名](ClawChat-LICENSE.txt)，使用和分发请遵守非商业许可。
- 角色资料节选自 [jnMetaCode/agency-agents-zh](https://github.com/jnMetaCode/agency-agents-zh/tree/d95ccb836e58cca4b2577abcec3275393fe05ccd)，保留 [MIT 许可](role-source/LICENSE)。
- 仓库不含第三方客户端二进制文件、私人模型凭据或原始 STC 安装包。

## 构建 Windows x64 安装包

使用 Windows x64、Python 3.12 x64、npm 和 NSIS 3.13。把 makensis.exe 所在目录加入 PATH 或向脚本传入 -MakeNSIS 指定路径。

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install pyinstaller==6.22.3
npm ci --ignore-scripts
.\packaging\build.ps1
```
