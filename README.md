# MDRead

**中文** | [English](README.en.md)

![](docs/01-reading.png)

这是一个按我个人口味设计和实现的 Markdown 阅读器。

我读得比写得多，一直想要一个阅读体验好、兼顾一点点写的功能、还能接上一些新 AI 能力的
东西。市面上的要不是订阅制，要不是商业版，还带着一堆我不需要的功能。所以自己设计，
用 AI 工具把它写了出来。

它有：

- 赏心悦目的类纸质排版，主题是自己写的，纵向留白都落在一条基线网格上
- 类 vim 的快捷键，和类 neovim 的文件搜索跳转
- 一个简单的智能体，读的时候能直接提问、做笔记
- 对话在右边那条栏，笔记贴在划出来的高亮上，能一起导出成 md
- 所写即所得，⌘E 之后点哪段改哪段，改的是真的 Markdown 源码

<table>
<tr>
<td width="50%"><img src="docs/03-ask-menu.png"><br>选中 → 右键 → 问 AI</td>
<td width="50%"><img src="docs/04-ask-panel.png"><br>流式回答进右侧栏</td>
</tr>
<tr>
<td><img src="docs/08-files.png"><br>文件树，j/k/l/h 走</td>
<td><img src="docs/07-edit.png"><br>⌘E 后点哪段改哪段</td>
</tr>
</table>

按 `?` 看全部快捷键。

## 装

macOS Apple Silicon，Node 18+：

```bash
git clone git@github.com:pangmaowang/mdread.git && cd mdread && npm install
npm run dist
cp -R dist/mac-arm64/MDRead.app /Applications/
```

AI 要自己的 key：菜单「MDRead → 设置…」（`⌘,`）填，或者写 `~/.mdread.json`。
默认走 OpenRouter，任何 OpenAI 兼容接口都行。

开发时 `npm start -- test.md`。`index.html` 双击也能在浏览器里读。

## 授权

自己的代码 MIT。`Resources/vendor/` 里是 markdown-it、highlight.js、KaTeX、Mermaid，
`Resources/themes/` 里 `paper.css` 是原创，notion 两套来自
[adrian-fuertes/typora-notion-theme](https://github.com/adrian-fuertes/typora-notion-theme)，
各自保留原授权。
