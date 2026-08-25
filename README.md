# MDRead

**中文** | [English](README.en.md)

![](docs/01-reading.png)

按我个人口味做的 Markdown 阅读器。

我读得比写得多，一直想要一个阅读体验好、兼顾一点点写的功能、还能接上一些新 AI 能力的
东西。市面上的要不是订阅制，要不是商业版，还带着一堆我不需要的功能。所以自己设计，
用 AI 工具写了这个。

- 赏心悦目的类纸质排版
- 类 vim 的快捷键，和类 neovim 的文件搜索跳转
- 一个简单的智能体，读的时候能直接提问、做笔记
- 一个简单的对话和笔记系统
- 一个所写即所得的写入系统

<table>
<tr>
<td width="50%"><img src="docs/03-ask-menu.png"></td>
<td width="50%"><img src="docs/04-ask-panel.png"></td>
</tr>
<tr>
<td><img src="docs/08-files.png"></td>
<td><img src="docs/07-edit.png"></td>
</tr>
</table>

按 `?` 看快捷键。

## 装

macOS Apple Silicon，Node 18+：

```bash
npm install && npm run dist
cp -R dist/mac-arm64/MDRead.app /Applications/
```

AI 要自己的 key，菜单「MDRead → 设置…」（`⌘,`）里填。开发时 `npm start -- test.md`。

## 授权

自己的代码 MIT。第三方库和主题在 `Resources/` 下，各自保留原授权。
