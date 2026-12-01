# 验证记录、维护方式与后续阅读

## 已执行的官方编码测试

官方测试入口：[Flash test_encoding_dsv4.py](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/encoding/test_encoding_dsv4.py#L1)、[Pro test_encoding_dsv4.py](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro/blob/b5968e9190ef611bbf34a7229255be88a0e937c1/encoding/test_encoding_dsv4.py#L1)。

2026-12-01 在 Python 3.12.14 下，分别执行 Flash 和 Pro 固定 revision 的 encoding/test_encoding_dsv4.py。每份均为官方 4 个样例全部通过，涵盖思考模式下工具调用的编码与解析、去掉先前思考内容、交错消息与检索格式、chat 模式的任务提醒。

它们是编码与解析测试，不加载神经网络或 tokenizer 权重，不验证模型回答、CUDA 核函数、长上下文或吞吐。没有下载权重，没有执行 generate.py 的模型推理，没有复现论文基准。

重现时只需取得固定 revision 的 encoding 目录，执行：

```powershell
python -X utf8 encoding/test_encoding_dsv4.py
```

模型参考脚本的硬件、权重格式与精度准备见固定 revision 的 inference/README.md；本课程不把其中的启动示例说成已在本机跑通。

## 站点检查状态

已通过 Zensical 0.1.4 的干净严格构建、生成页本地链接与片段检查、交互数据检查和 JavaScript 语法检查。另在独立副本中模拟 GitHub Pages 项目子路径，确认 site_url 重复配置不产生重复字段，三个站点均可构建并通过链接检查。

Edge 浏览器已检查三个首页、DSH 搜索到具体章节及深色主题、DSH 过滤分支、V4 argmax 分支、Kubernetes 无可行节点分支与各自练习反馈。有效 CSS 宽度 300 的 V4/Kubernetes 首页、394 的 DSH 对象表格均未出现根页面横向溢出。模块切换后的键盘焦点与 Tab 连续导航已复查。

本页记录本地与源码行为的验证范围。[GitHub Actions](https://github.com/xmdhb/deepseek-v4-course/actions) 单独记录每次远端构建与部署；本地检查通过不能代替对应提交的部署成功。

## 在独立仓库里本地使用

本仓库有自己的 zensical.toml、依赖锁定、docs、交互脚本与 .github/workflows/pages.yml，不依赖另外两门课程。

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.lock
.venv\Scripts\zensical.exe serve --dev-addr 127.0.0.1:8002
```

构建和检查：

```powershell
.venv\Scripts\zensical.exe build --clean --strict
.venv\Scripts\python.exe scripts/check_site.py
```

站点 HTML 输出在 site/。requirements.lock 锁定本批实际安装版本；zensical build --clean 清理缓存，--strict 遇到警告中止。官方当前不建议 CI 依赖 Zensical 构建缓存，本仓库没有设置此缓存。

## GitHub Pages 发布

独立创建或确认对应 GitHub 仓库，把本目录作为仓库根目录推送。仓库 Settings → Pages → Source 选择 GitHub Actions，确认 Actions 可运行。工作流在推送 main/master 时构建；部署只在默认分支执行，PR 只验证构建与链接。

configure-pages 提供真实 base_url 后，scripts/configure_pages.py 写入本次 CI 的 site_url，适配项目仓库子路径；没有账号时不会预填某个截图账号或伪造线上地址。工作流使用 contents:read 构建和 pages:write、id-token:write 部署，不要求手填个人令牌。

[课程仓库](https://github.com/xmdhb/deepseek-v4-course) 已创建，Pages Source 已保存为 GitHub Actions；目标站点地址为 [在线课程](https://xmdhb.github.io/deepseek-v4-course/)。用实际 Git 推送和 Actions 结果核对发布进度，无需在仓库中保存个人令牌。

## 持续更新的规则

先固定新提交，再比较本批读取文件的变更；按“原行为、改动、新行为、受影响章节”更新正文和 sources.lock.json，保留旧版记录。首次出现的新术语先解释对象，再沿输入、处理、输出与去向写；实验与推测独立标注。

后续阅读清单列在核心流程页末尾。首轮之后最多 50 轮实质调整，按明确问题记录在 CHANGELOG.md；达到当前批次要求即可停止，不为凑轮数重复检查。
