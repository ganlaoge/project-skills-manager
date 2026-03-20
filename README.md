# AI Skills Manager

<div align="center">

![Version](https://img.shields.io/badge/version-0.1.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg)

**一款用于管理 AI 编程助手技能文件的桌面应用程序**

[功能特性](#功能特性) • [安装](#安装) • [使用指南](#使用指南) • [开发](#开发) • [技术栈](#技术栈)

</div>

---

## 简介

AI Skills Manager 是一个桌面应用程序，帮助开发者统一管理多个 AI 编程助手（Claude Code、Codebuddy、Cursor、Windsurf、Qwen）的技能文件。通过可视化的界面，您可以轻松扫描项目、预览技能、管理本地技能仓库，并在不同项目间快速复用技能。

## 功能特性

### 🗂️ 项目管理
- **扫描项目**：自动扫描指定目录，发现包含 AI 工具技能的项目
- **添加项目**：手动添加项目文件夹，并从仓库安装技能
- **项目详情**：查看项目中所有技能，支持按工具筛选

### 📦 本地技能仓库
- **自动同步**：扫描项目时，发现的技能自动同步到本地仓库
- **技能预览**：支持 Markdown 格式的技能文档预览
- **快速应用**：从仓库一键安装技能到任意项目

### 🛠️ 支持的 AI 工具
| 工具 | 技能目录 |
|------|----------|
| Claude Code | `.claude/skills` |
| Codebuddy | `.codebuddy/skills` |
| Cursor | `.cursor/rules` |
| Windsurf | `.windsurf/rules` |
| Qwen | `.qwen/skills` |

### ✨ 其他特性
- 🌐 中文界面
- 📝 Markdown 技能文档预览（支持代码高亮）
- 🔍 工具分类筛选
- 📁 一键打开技能所在文件夹
- 🗑️ 安全删除（删除前检查依赖）

## 安装

### 下载安装包

从 [Releases](../../releases) 页面下载最新版本的安装包：

- **Windows**: 下载 `.msi` 或 `.exe` 安装包
- **macOS**: 下载 `.dmg` 安装包
- **Linux**: 下载 `.AppImage` 或 `.deb` 包

### 系统要求

- **Windows**: Windows 10/11（需要 WebView2 运行时，Win10/11 通常已内置）
- **macOS**: macOS 10.15+
- **Linux**: 主流发行版，需要 WebKitGTK

## 使用指南

### 1. 添加项目

有两种方式添加项目：

**方式一：扫描目录**
1. 点击侧边栏"项目"展开
2. 点击"扫描"按钮
3. 选择包含多个项目的父目录
4. 程序会自动发现包含技能的项目

**方式二：手动添加**
1. 点击"添加项目"按钮
2. 选择项目文件夹
3. 从本地技能仓库选择要安装的技能（可选）
4. 点击安装

### 2. 管理技能

**查看技能**
- 点击项目名称进入详情页
- 使用工具标签筛选特定 AI 工具的技能
- 点击"预览"查看技能文档

**添加技能**
- 在项目详情页点击"从仓库添加技能"
- 选择需要的技能进行安装

**删除技能**
- 点击技能卡片的"删除"按钮
- 确认后删除（仅删除项目中的技能，不影响仓库）

### 3. 本地技能仓库

本地技能仓库位于：
- **Windows**: `%APPDATA%\project-skills-manager\skill-repo`
- **macOS**: `~/Library/Application Support/project-skills-manager/skill-repo`
- **Linux**: `~/.config/project-skills-manager/skill-repo`

可以在设置页面自定义仓库路径。

### 4. 技能文件格式

技能可以是单个 Markdown 文件或包含 `SKILL.md` 的文件夹：

```
.claude/skills/
├── code-review.md          # 单文件技能
└── git-workflow/           # 文件夹技能
    ├── SKILL.md            # 技能说明文档
    └── templates/          # 其他资源文件
```

## 开发

### 环境要求

- Node.js 18+
- Rust 1.70+
- pnpm / npm / yarn

### 本地运行

```bash
# 克隆仓库
git clone https://github.com/your-username/project-skills-manager.git
cd project-skills-manager

# 安装依赖
npm install

# 开发模式运行
npm run tauri dev
```

### 构建发布

```bash
# 构建生产版本
npm run tauri build
```

构建产物位于 `src-tauri/target/release/bundle/` 目录。

### 项目结构

```
project-skills-manager/
├── src/                    # 前端源码
│   ├── components/         # React 组件
│   ├── views/              # 页面视图
│   ├── lib/                # 工具函数和 API
│   └── styles.css          # 全局样式
├── src-tauri/              # Tauri 后端
│   ├── src/
│   │   ├── core/           # 核心逻辑
│   │   │   ├── scanner.rs  # 项目扫描
│   │   │   ├── templates.rs# 技能仓库管理
│   │   │   └── settings.rs # 设置管理
│   │   └── lib.rs          # Tauri 命令
│   └── Cargo.toml
├── package.json
└── README.md
```

## 技术栈

| 类别 | 技术 |
|------|------|
| 框架 | Tauri 2.x |
| 前端 | React 19 + TypeScript |
| 构建 | Vite 7 |
| 样式 | Tailwind CSS |
| Markdown | react-markdown + remark-gfm + highlight.js |
| 后端 | Rust |

## 贡献

欢迎提交 Issue 和 Pull Request！

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 创建 Pull Request

## 许可证

本项目采用 MIT 许可证 - 详见 [LICENSE](LICENSE) 文件。

## 致谢

- [Tauri](https://tauri.app/) - 跨平台桌面应用框架
- [React](https://react.dev/) - UI 框架
- [Tailwind CSS](https://tailwindcss.com/) - CSS 框架

---

<div align="center">

**如果这个项目对你有帮助，请给一个 ⭐ Star！**

</div>