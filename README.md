# DeepSeek-V4 源码课程

中文课程围绕固定源码提交编写。先从 docs/index.md 阅读背景与课程范围；sources.lock.json 记录来源和文件哈希。

本目录是一个独立 Git 仓库根目录，部署到自己的 GitHub Pages。公开内容只包含课程、站点配置、交互和核对工具。原始聊天截图、上游完整 checkout、凭据与本地依赖环境保留在任务目录外层。

## 本地预览

Python 3.12：

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.lock
.venv\Scripts\zensical.exe serve --dev-addr 127.0.0.1:8002
```

## 构建与检查

```powershell
.venv\Scripts\zensical.exe build --clean --strict
.venv\Scripts\python.exe scripts/check_site.py
```

Linux 的对应可执行文件位于 .venv/bin/。GitHub Actions 已使用相同 Python 版本和依赖锁定。

## 发布

课程仓库：[deepseek-v4-course](https://github.com/xmdhb/deepseek-v4-course)；[在线课程](https://xmdhb.github.io/deepseek-v4-course/)；[构建与部署记录](https://github.com/xmdhb/deepseek-v4-course/actions)。

仓库已创建，Pages Source 已设为 GitHub Actions。推送 main 会构建并部署；请以 Actions 中最新运行结果判断对应提交的发布状态。工作流从 configure-pages 取得 site_url，构建 site/，上传 Pages artifact 并部署。

详见 docs/maintenance.md。当前实际验证范围及尚未运行项也在该页，不能把构建成功理解成上游项目端到端验证。

## 内容维护

每篇正文先讲背景与问题，再讲架构、对象和处理顺序。关键讲解指向固定提交的源码位置，动态网页仅辅助理解。升级上游版本时同步更新来源锁定、受影响章节和 CHANGELOG.md。

课程为独立学习资料，不代表上游官方课程或产品文档。上游代码权利以各项目许可证为准；本站主要使用解释和链接，没有分发模型权重。
