# 压缩缓存与索引：历史表示怎样成为可访问位置

<div class="course-meta">源码事实 · Flash 60d8d70770c6 / Pro b5968e9190ef · 继续阅读普通 Attention。两份 model.py 哈希一致；本页仍是静态阅读，没有执行 CUDA。</div>

## 先区分表示、位置与搬运

模型中的 Compressor 把若干位置的隐藏状态变成较少的 KV 表示；Indexer 决定稀疏注意力访问哪些压缩位置；本地或分布式系统怎样搬运这些数据是另一层问题。本页从 Attention.forward 的 x、start_pos 进入，不把缓存压缩率当成实际传输加速比。

每层从 compress_ratios[layer_id] 取 ratio。ratio=0 不创建压缩器；ratio 非零创建主注意力的 Compressor；只有 ratio=4 还创建 Indexer。这里主压缩器使用 head_dim，Indexer 另有 index_head_dim 和自己的压缩缓存，它们不是同一块张量。依据：[Attention 构造](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L439)、[Indexer 构造](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L384)。

## 主压缩器从哪里拿到输入

Compressor 取得隐藏状态 x，转 float32，经 wkv 形成待汇总表示，经 wgate 形成位置权重分数，并结合可学习的 ape。它按压缩组对 score 做 softmax，再将对应 kv 加权求和；随后做归一化、位置编码与量化模拟，写入 Attention 提供的压缩缓存视图。它不是直接把若干原始 token id 求平均。依据：[Compressor 参数与缓存](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L279)、[Compressor.forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L316)。

ratio=4 时 overlap=true。该路径把前一完整组的一部分投影与当前组另一部分投影组合起来；缺失的前一组用零值和负无穷分数处理。它不能简单概括成“对八个原始 token 等权平均”。具体维度交接见 [overlap_transform](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L307)、[增量 overlap 分支](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L346)。

## 预填充怎样留下不足一组的部分

继续使用同一个示意：ratio=4，首次输入 10 个位置，start_pos=0。程序算出 remainder=2、cutoff=8：前 8 个位置分成两个完整组，可以产生两个压缩位置；最后两个位置先保存在增量状态中。overlap 路径还保存最近一个完整组，供下一组结合使用。依据：[预填充分组与 remainder](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L325)。

这个例子是源码位置推演，不是已运行的张量输出。后续新增 token 的绝对位置为 10、11 时，位置 10 仍不足一组，只更新状态并返回 None；到位置 11，(start_pos+1)%4=0，才形成下一条压缩表示，写入缓存下标 11//4=2。依据：[decode 完组条件](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L343)、[返回与缓存写入](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L360)。

## Indexer 怎样生成可访问下标

在 ratio=4 的层，Attention 先把 x、查询的低秩中间量 qr、start_pos 和 offset 交给 Indexer。Indexer 从 qr 投影出索引查询，做位置编码、旋转与量化模拟；自己的 Compressor 根据 x 更新索引缓存。随后将查询和已有索引 KV 做内积，取 ReLU，乘每头投影权重后按头求和；多 rank 时合并分数。依据：[Indexer.forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L402)。

end_pos//ratio 决定当前已完整形成多少个压缩位置，top-k 的数量取 index_topk 与该数量中的较小者。首次预填充还要按各查询位置屏蔽尚未完成的压缩组，选完后再次把无效下标改成 -1；有效下标加上 offset，才能对应主注意力实际使用的 KV 拼接或缓存区域。依据：[因果屏蔽与 top-k](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L424)。

若层有压缩但没有 Indexer，get_compress_topk_idxs 直接列出可用压缩位置并处理因果边界，不走这次学习打分。依据：[无 Indexer 的下标构造](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L269)。

## 两套结果怎样汇合到 sparse_attn

Attention 独立取得窗口下标和压缩下标，将二者拼起来。预填充时，主 Compressor 形成的压缩表示与当前片段的 KV 拼接，再交给 sparse_attn；decode 时按环形窗口更新当前 KV，并更新压缩缓存，再从缓存计算。offset 在预填充是当前 KV 长度，在 decode 是窗口长度，不能把两种地址布局混用。依据：[窗口、压缩下标与 offset](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L501)、[表示写入与 sparse_attn](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L517)。

sparse_attn 的输出经过位置处理和输出投影，返回 Block；之后还有 HC 回接、MoE 和后续层。压缩器产生表示、索引器产生位置，二者都没有直接输出回复文本。

## 继续做实验时先固定什么

**辅助说明**：要评价这种机制的成本，应分别记录完整/剩余组数、索引候选数、KV 存储布局、精度、并行度与预填充/decode 阶段，再测核函数和端到端时延。仅用 ratio 推算显存或吞吐，漏掉窗口、索引缓存、状态缓冲及实际实现开销。

当前课程只完成调用链与边界核对；没有拿其他 KV 回载实验或不同硬件的数值作为 V4 性能证据。kernel.py 的计算实现仍是下一层阅读范围。
