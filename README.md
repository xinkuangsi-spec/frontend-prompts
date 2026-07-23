# frontend-prompts

542 条前端 AI 提示词速查 / 复制站，覆盖 hero section、landing page、shader、组件、作品集、动效、模板与设计系统 9 个分类。

内容整理自 [claude-directory](https://pulkitxm.com/claude-directory)（开源、Claude 生成的 UI 画廊项目），本仓库仅做检索/复制层，不含原项目源码。

视觉风格取自库内 `templates/browser-core-devtools-template` 提示词的设计规范（灰白面板 + 青色高亮 + 模拟浏览器外壳）。

静态站点，无构建步骤，直接用 GitHub Pages 托管。

## 重新生成数据

```
node scripts/build-data.js
```

需要本机存在源提示词目录 `D:\前端提示词\areas\前端\prompts`。
