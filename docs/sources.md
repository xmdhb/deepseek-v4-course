# 版本、官方来源与未确认边界

## 官方来源链

[DeepSeek 官网的 V4 Preview 发布页](https://deepseek.com/en/news/v4-preview/)提供官方模型集合入口；本批分别取得 deepseek-ai 账号下的 Pro 与 Flash 模型仓库。GitHub deepseek-ai/DeepSeek-V4 的 404 只记录该地址在核实时不可取得，不推导成“官方没有任何源码”。

| 对象 | 官方模型仓库 | 固定 revision |
| --- | --- | --- |
| V4 Flash | [DeepSeek-V4-Flash](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash) | 60d8d70770c6776ff598c94bb586a859a38244f1 |
| V4 Pro | [DeepSeek-V4-Pro](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro) | b5968e9190ef611bbf34a7229255be88a0e937c1 |

两个模型 API 元数据的 lastModified 均为 2026-06-22；这表示取得 revision 的仓库元数据时间，不等于所有代码文件的最初发布日期。核实日期为 2026-12-01（Asia/Shanghai）。两仓库许可证均为 MIT，具体见固定 revision 的 LICENSE。

## 公开参考与在线 API 版本分别记录

固定模型卡将其描述为 Preview 版本。DeepSeek [API 更新记录](https://api-docs.deepseek.com/updates/)还列出后续 Flash、Pro 正式版及 V4.1 的服务变化；本课程不把后续在线 API 名称等同于六月的公开权重 revision，也不替换成 V4.1 源码来讲 V4。

已确认的是这两份官方仓库的推理与编码参考源码。完整训练系统、内部服务、后续在线 API 所用实现和权重对应关系未在本批核实。截图未指定其他代码入口；如以后补充仓库，需重新固定版本并区分对象，不能覆盖本批记录。

## 实际保留和阅读的范围

保留 model-api 元数据、README、LICENSE、配置、inference 与 encoding 目录的小文件；没有下载 safetensors 权重。重点阅读：

- inference/generate.py：main、generate、sample。
- inference/model.py：ModelArgs、Transformer、Block、Attention、Gate、Expert、MoE、ParallelHead。
- 两份 inference/config.json：Pro 与 Flash 的结构配置对照。
- encoding/encoding_dsv4.py 和官方测试：encode_messages 与 parse_message_from_completion_text 的交接与样例。

第 4 轮已展开 Compressor 的预填充/增量状态、overlap、Indexer 的独立缓存和因果 top-k。kernel.py 已保存并定位调用，仍未逐行讲解；MTPBlock 已定位，但不把其存在解释成普通生成入口已启用它。

## 相同文件的核对

| 文件 | Pro 与 Flash 均相同的 SHA256 |
| --- | --- |
| inference/model.py | ce962f1face79d4f633d36436576214057a7e11443c9789935e1deb5c6cd1d71 |
| inference/generate.py | d4d443c0be8499b20ae5eaff0a623df02f47a8309be6feeba4eb4e0eeb5342c3 |

文件身份、路径和行号见 sources.lock.json。相同参考代码不表示两份权重相同，也不表示所有生产实现相同。

## 证据类别与站点工具

课程中分别标明源码事实、官方说明、辅助解释/推测和运行验证。未运行 CUDA 模型前，张量流和生成循环的讲解属于静态阅读；官方编码测试的通过仅验证那些样例。

网站固定使用 Zensical 0.1.4。其作者背景和安装方式见[官方入门](https://zensical.org/docs/get-started/)，GitHub Pages 工作流见[发布文档](https://zensical.org/docs/publish-your-site/)。展示参考 [Interview Notes](https://kimmozag.github.io/Interview/)，未采用其账号或复制正文。
