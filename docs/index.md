<div class="course-kicker">源码课程 · 第一批</div>

# DeepSeek-V4：从对话文本走到下一个 token

<div class="course-lead">长对话需要模型读取更多历史，但把全部历史都按普通注意力处理会增加计算与缓存成本。V4 的公开参考实现展示了压缩注意力、稀疏选择、专家路由与多路隐藏状态如何接到同一次前向计算中。本课程先走通文本生成，再深入这些模块。</div>

<div class="course-meta">官方 Hugging Face 参考实现 · Flash revision 60d8d70770c6 · Pro revision b5968e9190ef · 核实日期 2026-12-01 · 静态阅读，不含权重推理结果。</div>

## 来源已经确认到哪里

**官方说明**：[DeepSeek V4 Preview 官网发布页](https://deepseek.com/en/news/v4-preview/)指向 DeepSeek 的 Hugging Face 模型集合；对应的 [Flash 模型卡](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/README.md)与 [Pro 模型卡](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro/blob/b5968e9190ef611bbf34a7229255be88a0e937c1/README.md)包含 inference 与 encoding 参考代码。其模型卡描述的是 V4 Preview 系列。本课程以这两份固定 revision 的代码为研究对象。

核实中 GitHub 的 deepseek-ai/DeepSeek-V4 返回 404，不能用相似名称的个人 fork 代替官方实现。我们已经取得上述官方模型仓库的推理参考源码；完整训练代码、线上服务实现及后续 API 版本所用权重不在本批已验证范围内。当前在线 API 名称是否映射到这些权重，不能仅凭名称判定。

## 要解决的问题与学习意义

**源码事实**：Attention 根据层配置组合窗口内 token 与压缩后的历史信息；MoE（混合专家）只把一个 token 分派给部分路由专家，并另行计算共享专家；Block 通过 Hyper-Connections 组织多份隐藏状态。最终的词表分数返回给生成循环，由循环决定下一个 token。依据：[Attention](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L436)、[MoE](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L609)、[Block](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L647)。

**辅助解释**：先沿输入和输出读这些代码，可以把“模型如何表示历史”“这次计算选择了哪些信息”“生成循环怎样继续”分开理解。不要先把论文中的所有机制都当成当前示例的已启用功能。

## 建议阅读顺序

1. [整体架构](architecture.md)：分清离线权重转换、模型前向与外层生成循环。
2. [关键对象](objects.md)：固定 messages、token ids、隐藏状态、KV 缓存和 logits 的含义。
3. [从文本到下一个 token](generation.md)：看见预填充、逐步生成与停止条件。
4. [从隐藏状态到词表分数](model.md)：向下阅读 Attention、MoE 和 Hyper-Connections。

只需先了解 Python 函数、列表和张量 shape；没有 GPU 也能静态阅读本批内容。

## 点击查看模块之间交什么

<div class="flow-explorer" data-flow-explorer role="region" aria-label="DeepSeek V4 数据流探索"><p data-flow-fallback>本模块逐步解释输入、处理、输出和下一步。交互尚未加载时，可按下方课程导航阅读完整流程说明。</p><noscript><p>交互切换需要 JavaScript；正文、导航和固定源码链接仍可直接阅读。</p></noscript></div>

## 已完成范围

已阅读两种配置和共享参考实现的主干，保留可定位的源码链接。没有下载模型权重，没有运行 CUDA 推理、验证 1M 上下文或复现基准。具体检查项目见[验证与维护](maintenance.md)，来源与 revision 见[版本与证据](sources.md)。

## 可选深入阅读

已走通入门主线后，继续读[压缩缓存与索引](compressed-cache.md)，从具体输入和状态解释模块怎样取得下一步的执行条件。它沿用相同固定版本，不要求先运行完整系统。
