# 排版测试

这是一段中文正文，用来检查中英文混排 mixed with English text 的字距、行高，以及标点符号的表现。**粗体**、*斜体*、`行内代码`、[链接](https://example.com)、~~删除线~~。

## 二级标题 Heading Two

> 引用块。The best code is the code never written.
> —— 某个被 3 点钟叫起来的人

### 代码

```python
def fib(n: int) -> int:
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return a
```

```js
const md = window.markdownit({ html: true, linkify: true });
```

### 数学

行内公式 $E = mc^2$，块级：

$$
\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}
$$

### 图表

```mermaid
graph LR
  A[Markdown] --> B[markdown-it]
  B --> C{渲染}
  C -->|CSS| D[Typora 主题]
  C -->|JS| E[KaTeX / Mermaid]
```

### 表格

| 方案 | 依赖 | 能不能拿到 Typora 观感 |
|---|---:|:---:|
| 终端 TUI | 少 | 不能 |
| WebView | 中 | 能 |
| Electron | 多 | 能 |

### 任务列表

- [x] 下主题
- [x] 写渲染器
- [ ] 调排版
- [ ] 套壳做文件关联

### 脚注与列表

有序列表：

1. 第一项
2. 第二项
   1. 嵌套
3. 第三项

这里有一个脚注[^1]。

[^1]: 脚注内容在这里。

---

最后一段，用来测试文末留白。
