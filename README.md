<div align="center">
  <img src="hexian.png" width="84" alt="合弦标志">
  <h1>合弦 · Hexian</h1>
  <p><strong>把本地和云端模型拉进同一个群，一起讨论，再 @ 一位成员动手改文件。</strong></p>
  <p>
    <a href="https://github.com/flower1201/hexian/releases/download/v0.6.0/Hexian-Setup-0.6.0-Windows-x64.exe"><strong>下载 v0.6.0 · Windows x64</strong></a>　·　
    <a href="#快速上手">快速上手</a>　·　
    <a href="#功能模块">功能模块</a>　·　
    <a href="docs/guide.md">使用指南</a>　·　
    <a href="https://github.com/flower1201/hexian/releases">历史版本</a>
  </p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/chat-dark.png">
    <img src="docs/screenshots/chat.png" width="100%" alt="周末骑行计划群聊里，GPT、Gemini 和 DeepSeek 分别给出建议，用户点名 Qwen 整理集合通知">
  </picture>
  <p><sub>周末骑行计划　·　<a href="docs/screenshots/chat.png">浅色界面</a>　/　<a href="docs/screenshots/chat-dark.png">深色界面</a></sub></p>
</div>

合弦是 Windows 上的多模型群聊工作台。比如计划一次周末骑行，你可以让几位成员同时考虑时间、风向和里程，再发一句「@Qwen7B 按 7 点出发，写一份集合通知」。从比较方案到整理结果，都在同一个对话里完成。

> 本页截图来自合弦实际界面。对话、任务审批和硬件参数使用演示数据。可用模型取决于本机安装情况和服务商账号权限。

## v0.6.0 · 启动时检查更新

**从 v0.5.1 或更早版本升级**　请先结束任务，下载上方的 Windows 安装包，使用原 Windows 账号覆盖安装一次。安装版继续读取原有聊天记录和模型配置。

**从 v0.6.0 起**　每次打开安装版，合弦都会在后台检查 GitHub Releases。发现新版后，登录会看到「一键更新」和「稍后」。也可点击左上角合弦图标，在设置中手动检查。更新前会校验安装包并备份本机数据，安装后会自动重启服务并刷新窗口，请重新登录。

[自动更新与数据备份](docs/guide.md#自动更新与数据备份)

## 功能亮点

- **从群聊到任务**　切到 Task，勾选「带入群聊」，再 @ 一位或多位成员。每位成员通过独立的 OpenCode 会话执行，完成后可把摘要带回群聊评审。
- **界面与启动动画**　新版保留三栏布局，支持深浅主题。系统开启减少动态效果时会跳过启动动画。上翻查看历史消息时，新回复会保留你的阅读位置。
- **网页模型选择**　新建群聊时可以直接选择 GPT 和 Gemini 的网页模型。若刚完成登录，先关闭专用登录窗口，再点「重新同步」。

[查看完整发布说明](https://github.com/flower1201/hexian/releases/tag/v0.6.0) · [启动动画预览](https://github.com/flower1201/hexian/releases/download/v0.6.0/Hexian-Startup.mp4) · [安装包校验值](https://github.com/flower1201/hexian/releases/download/v0.6.0/SHA256SUMS.txt)

<details>
<summary><strong>查看登录界面</strong> · 使用本机账号进入工作台</summary>

![合弦登录页面，左侧为青绿色声波图案，右侧为本机账号和密码输入框](docs/screenshots/signin.png)

合弦本机账号用于访问这台电脑上的工作台。GPT、Gemini 等服务的账号需要在进入工作台后分别登录。

</details>

## 快速上手

1. **安装合弦**　在 [最新版下载页](https://github.com/flower1201/hexian/releases/latest) 的 Assets 中选择 Windows x64 的 `.exe` 安装包。保留 Microsoft Edge，打开桌面「合弦 Hexian」，创建本地账号。
2. **接入模型**　从下表任选一种方式。只用云模型时，可以在首次弹出的 Ollama 模型库点「完成」跳过。
3. **开始群聊**　点击会话列表上方的「＋」，选两位已接入的成员。在 Chat 中选择「仅并行」，发送同一个问题。想追问某位成员时，点输入框上方的「@」选择名字。

| 接入方式 | 从哪里开始 |
| --- | --- |
| 本地模型 | [安装并启动 Ollama](https://ollama.com/download/windows) → 左栏「Ollama 模型库」→ 选版本和保存目录。下载完成且支持聊天的模型才能加入群聊。 |
| OpenAI 兼容 API | 「通讯录 → 新的朋友」填写 Base URL 和 API Key，点「获取模型」，多选后批量加入通讯录。 |
| GPT / Gemini | 从左栏选择对应的 [CLI](docs/guide.md#模型接入) 或 [网页账号](docs/guide.md#gpt-与-gemini-网页账号实验) 入口，分别完成登录。网页登录为实验功能。 |

<details>
<summary><strong>查看 API 配置界面</strong> · 一个服务商可以添加多个模型</summary>

![通讯录中的 API 服务商配置页，提供预设、自定义地址、获取模型和测试连接](docs/screenshots/api.png)

「测试连接」会实际调用服务商，可能产生费用。服务商不提供列表时，也可以手填模型 ID 后单个保存。

</details>

## 功能模块

| 模块 | 可以做什么 |
| --- | --- |
| Chat 群聊 | 「仅并行」让成员独立作答，谁先完成就先显示。「接力讨论」让后面的成员读完前面的回答再补充。 |
| 边答边查 | 默认模式。经你同意，尚未回答的成员可以核查其他成员的回答。互查会共享内容并可能增加调用费用，纠错结果仍需自行核实。 |
| 多会话 | 等待回复时可切到其他群，侧栏显示任务进度和待审批提示。请保持窗口打开，刷新或关闭会中断回复接收。 |
| 角色与团队 | 选择代码开发、PPT 制作、论文研究等 12 种团队预设，按需增减成员，也能自定义角色。每位角色独立调用所选模型。 |
| Ollama 模型库 | 按用途搜索模型，参考内存、显存和磁盘空间选择版本，指定下载文件夹。 |
| Task 本地任务 | 在原群聊里指定工作目录和权限，点名成员查看项目、提出文件改动或申请执行命令。 |

| 角色与团队 | Ollama 模型库 |
| :---: | :---: |
| [![代码开发团队预选产品经理、架构师、开发、审查和测试等六位角色](docs/screenshots/teams.png)](docs/screenshots/teams.png) | [![按本机资源筛选 Qwen3 版本并选择下载目录](docs/screenshots/ollama.png)](docs/screenshots/ollama.png) |
| 选择基础模型，调整分工后创建群聊 | 搜索模型标签，比较不同版本的大小 |

## 从讨论到执行

Task 默认使用 [OpenCode](https://github.com/anomalyco/opencode)（[MIT 许可](OpenCode-LICENSE.txt)）。每位被点名的成员独立执行。勾选「带入群聊」可以分享近期讨论，完成后点「带回群聊讨论」把结果放进草稿。详见 [引擎配置与兼容性](docs/guide.md#opencode-任务引擎)。

在 Chat 里讨论天气卡片的文案，确定标题后切到 **Task**，选择项目目录和「工作区可写」，发送「@GPT 只改标题，保留其他内容」。审批卡会列出目标文件和拟议改动，核对后点「允许一次」或「拒绝」。

![天气小组件的任务审批卡，展示 WeatherCard.tsx 标题修改前后的差异](docs/screenshots/task.png)

| 访问权限 | 适用场景 |
| --- | --- |
| 只读 · 新对话默认 | 了解目录结构、阅读代码、定位问题 |
| 工作区可写 | 在选定目录中编辑 UTF-8 文本文件 |
| 完全访问 | 以当前 Windows 用户身份运行 PowerShell 命令，可能影响整个系统 |

**权限按对话保存，重启后仍然有效。** 多位成员可并行处理任务，文件写入和命令执行仍需审批并排队。首次体验建议选择临时目录，使用能按要求输出结构化指令的模型。

## MiniMax H3 视频入口（实验）

从左栏进入视频单聊，或在群成员的「视频」页加入 MiniMax H3。混合群聊中需明确 `@H3` 才会生成视频。需要另备 ComfyUI、节点和模型权重，详见 [本地视频环境配置](docs/guide.md#minimax-h3-视频入口实验)。

## 安装与隐私

- 安装包未经数字签名，Windows 可能提示未知发布者。可用 PowerShell 的 `Get-FileHash` 与同版 `SHA256SUMS.txt` 核对。
- 安装版数据保存在 `%LOCALAPPDATA%\Hexian\Data`，卸载时保留。API 密钥由 Windows DPAPI 保护，聊天记录以本地 JSON 保存，未整体加密。
- 使用云端服务时，所选服务商可能收到对话上下文和获准读取的内容。请勿公开登录目录、个人配置或密钥。

[安装与停止服务](docs/guide.md#windows-安装版) · [本地模型下载](docs/guide.md#下载本地模型) · [源码启动](docs/guide.md#源码启动) · [构建安装包](docs/guide.md#构建-windows-x64-安装包)

## 来源与许可

- 部分 HTML 和 CSS 改编自 [Lenka0605/ClawChat](https://github.com/Lenka0605/ClawChat/tree/ef55a4c83c4fbd71cb3c6477f923a3abcb5e7855)，使用和分发请遵守 [PolyForm Noncommercial 1.0.0 非商业许可及署名要求](ClawChat-LICENSE.txt)。
- 角色资料节选自 [jnMetaCode/agency-agents-zh](https://github.com/jnMetaCode/agency-agents-zh/tree/d95ccb836e58cca4b2577abcec3275393fe05ccd)，保留 [MIT 许可](role-source/LICENSE)。
