# MDRead

**中文** | [English](README.en.md)

一个只用来读的 Markdown 阅读器。壳自己写，皮直接用开源 Typora 主题。

![阅读界面](docs/01-reading.png)

## 为什么做这个

我读 Markdown 远多于写，但市面上的工具几乎都是编辑器，阅读是顺带的。我想要的是一个
排版好看的阅读器，加一点阅读时用得上的东西，别的都不要。

用 Codex、Claude Code 这类工具读文档也行，但终端和聊天窗不是给长文阅读设计的，而且
AI 那部分是订阅制、模型不能挑、数据走哪不知道。这里排版直接复用 Typora 的主题 CSS，
AI 用自己的 key 和任意 OpenAI 兼容接口，模型随便换。默认的 DeepSeek v4-flash 一轮对话
约 $0.0003。

自己的代码三千五百行，看得懂、改得动。

## 有什么

<table>
<tr>
<td width="50%"><img src="docs/03-ask-menu.png" alt="划词右键"><br>选中 → 右键 → 问 AI，或直接敲问题</td>
<td width="50%"><img src="docs/04-ask-panel.png" alt="回答面板"><br>流式回答进右侧栏，可多轮追问</td>
</tr>
<tr>
<td><img src="docs/02-outline.png" alt="目录侧栏"><br>目录跟随阅读位置</td>
<td><img src="docs/08-files.png" alt="文件树"><br>同一条侧栏切到「文件」，就是打开的文件夹</td>
</tr>
<tr>
<td><img src="docs/05-dark.png" alt="暗色主题"><br>换主题连图表配色一起换</td>
<td><img src="docs/07-edit.png" alt="就地编辑"><br>⌘E 后点哪段改哪段，改的是真源码</td>
</tr>
</table>

**读。** Typora 的三套主题（paper / notion / notion-dark，Auto 跟随系统），代码高亮、
KaTeX 公式、Mermaid 图表、脚注、任务列表。YAML frontmatter 渲染成一个低调的信息块而不是
一堆乱码。代码块悬停出复制按钮，图片点击放大，目录栏顶上是字数和预计时长。每个文件的
阅读位置会记住，重开回到原处。

**问。** 选中一段右键，「解释一下」「翻译」，或者直接敲问题。`⌘J` 不用选中直接问整篇。
答案流式进右侧栏，可以接着追问。模型能调四个工具读文档、搜关键词、读你的标注、记长期笔记，
指向 OpenRouter 时还能联网搜索。

**标注。** 划词高亮、写笔记，按精确文本锚定，存在本机。「文件 → 导出标注…」把引文和笔记
按出现顺序导出成一个 md。

**改。** `⌘E` 进编辑模式，点哪一段就地改哪一段。改的是那一段真正的 Markdown 源码，不做
HTML 反解析，所以表格、公式、脚注不会被改写坏。编辑器长在原来的块里，字号字重沿用主题给
这个块的样式，改标题时看到的就是标题大小的字；光标落在你点的位置。文末那条虚线是补内容的
入口。提交即写盘，没有「未保存」状态。阅读模式下点击行为跟以前完全一样，不会误改。

**找。** `⌘P` 模糊搜最近文件、工作区和同目录；`⇧⌘O` 选一个笔记目录当工作区，子目录里的
md 也能搜到，重启还记得。左侧栏切到「文件」页就是这个目录的树，`⌘B` 一键开栏并把焦点放进去，
之后 `j`/`k`/`l`/`h` 那一套。`⌘F` 页内查找，`⌘[`/`⌘]` 前进后退。

按 `?` 看全部快捷键。

![快捷键面板](docs/09-keys.png)

## 装

没有预编译下载，自己构建两分钟（macOS Apple Silicon，Node 18+）：

```bash
git clone git@github.com:pangmaowang/mdread.git && cd mdread && npm install
npm run dist
cp -R dist/mac-arm64/MDRead.app /Applications/
```

不提供下载是因为没做代码签名（要 $99/年的开发者账号）。别人给的未签名 .app 会被 Gatekeeper
拦下，自己构建的不会，顺便也确认了跑的就是你看到的这份代码。

装完在任意 `.md` 上「显示简介 → 打开方式 → MDRead → 全部更改」。新版 macOS 不认
`defaults write LSHandlers` 那套，Finder 之外唯一可靠的办法是官方 API，存成
`setdefault.swift` 跑 `swift setdefault.swift`：

```swift
import AppKit
import UniformTypeIdentifiers
let app = URL(fileURLWithPath: "/Applications/MDRead.app")
NSWorkspace.shared.setDefaultApplication(at: app, toOpen: UTType("net.daringfireball.markdown")!) { print($0 ?? "OK") }
```

未签名产物的签名标识是 `Electron` 而不是 bundle id，先补个 ad-hoc 签名更稳：

```bash
codesign --force --deep --sign - --identifier io.github.pangmaowang.mdread /Applications/MDRead.app
```

开发时不用打包，`npm start -- test.md` 就行。`index.html` 双击也能用浏览器打开：
排版、主题、目录、标注、图片放大都在，AI、编辑写盘、文件树和导出要壳，查找用浏览器自带的。

Intel Mac 把 `package.json` 里 `mac.target` 的 `arch` 改成 `x64`。**Windows 目前不行**：
渲染层有四处硬编码了 `/` 作为路径分隔符（`fileKey()`、`groupTree()`、`openQuick()`、
`treeHtml()`），而主进程走 `path.join`，在 Windows 上给出 `\`，文件树的行会跟当前文件对不上。
修起来不难，但我没有 Windows 机器验证，不想放没跑过的跨平台代码进来。

## 配 AI

菜单「MDRead → 设置…」（`⌘,`）填模型、API Key、Base URL。留空走默认。key 存在
`~/.mdread.json`，应用写它时带 `0600`；手动写要自己补权限，`echo >` 建出来的是 0644：

```bash
echo '{"apiKey":"sk-or-你的key"}' > ~/.mdread.json && chmod 600 ~/.mdread.json
```

| 字段 | 默认 | 说明 |
|---|---|---|
| `apiKey` | 无，必填 | 只存在主进程，渲染层能写不能读 |
| `model` | `deepseek/deepseek-v4-flash-0731` | $0.09/$0.18 每 M token，1M 上下文 |
| `baseURL` | `https://openrouter.ai/api/v1` | 任何 OpenAI 兼容接口 |
| `lang` | 跟随系统 | `zh` / `en`，右上角按钮也会写 |

没绑定任何一家。换 DeepSeek 官方、Kimi、本地 Ollama 或 LM Studio，改 `baseURL` 和 `model`
就行。模型能用的工具在 `main.js` 的 `TOOLS` 里，加一个就是加一个对象：

| 工具 | 在哪跑 | 做什么 |
|---|---|---|
| `read_document` | 本地 | 读整篇（60k 字符截断） |
| `search_document` | 本地 | 关键词定位，返回带行号的命中行 |
| `read_annotations` | 本地 | 读你在这篇里的高亮和笔记 |
| `remember` | 本地 | 往 `~/.mdread-notes.md` 追加一条长期笔记 |
| `openrouter:web_search` | OpenRouter | 联网搜索 |
| `openrouter:datetime` | OpenRouter | 当前时间，判断文档是否过时 |

后两个是服务端工具，写进 `tools` 数组就行，OpenRouter 自己执行。`baseURL` 不指向它时自动不带。

## 一些边界

写盘是原子的（写临时文件再 rename），提交前会比对磁盘内容，文件被外部改过就拒绝写入并提示，
你输入的内容不丢。保存的 IPC 不接受路径参数，主进程只写它当前打开的那个文件。

- 非 UTF-8 的文件（GB18030、UTF-16 等）拒绝改写，不会损坏，但也编辑不了
- rename 覆盖会断硬链接、丢扩展属性；不 fsync，断电时刻不保证落盘
- 同一块里混用的换行符，编辑后会统一成第一行的那种
- 标注按精确文本锚定，把高亮的文字改掉标注就不显示了，改回来又出现

`.md` 可能来自别人，所以按不可信输入处理：远程图片被 CSP 挡掉（不会因为打开一篇文档而
发出网络请求），文档里的 `<meta refresh>`、`<style>`、`popover` 在进入页面前就被剥掉，
外链只放行 http(s) 且开在系统浏览器。文档的文件名、大纲和工具返回值都带围栏送进 user 轮，
不进 system prompt。

自检：`MDREAD_SELFTEST=1 npm start -- test.md`，七十来行 verdict，退出码就是判据。

## 授权与依赖

自己的代码是 MIT，见 LICENSE。依赖全部离线放在 `Resources/vendor/`：markdown-it
（含 footnote / task-lists / texmath 插件）、highlight.js、KaTeX、Mermaid，均为 MIT。
运行时没有构建步骤、没有后端。Mermaid 有 3.4MB，占 vendor 里 JS 的 87%，所以按需加载
—— 文档里真出现 mermaid 代码块时才注入。

主题：

- `paper.css` 是本仓库原创，随仓库 MIT。纸色配衬线，英文用
  [PT Serif](https://fonts.google.com/specimen/PT+Serif)（SIL OFL，126KB 捆在 `paper/` 里），
  中文回落系统宋体。
- `notion.css` / `notion-dark.css` 来自
  [adrian-fuertes/typora-notion-theme](https://github.com/adrian-fuertes/typora-notion-theme)，MIT。
  一个 `@font-face` 都没有，全用系统字体。

[theme.typora.io](https://theme.typora.io) 上有两百多套，下载扔进 `Resources/themes/`，
再往 `app.js` 的 `THEMES` 数组加一行就能用（授权自负）。
