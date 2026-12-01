# 从隐藏状态到词表分数：一个 Block 怎样处理数据

<div class="course-meta">源码事实 · Flash model.py 为共享参考；Pro 同名文件哈希一致。下面讲普通 Transformer.forward，不包含训练与 MTP 另一路径。</div>

## embedding 先把整数变成向量

Transformer.forward 收到本次 input_ids 和 start_pos。ParallelEmbedding 查出各 token 的向量，返回 [B,S,D]。程序再插入一个维度并复制 hc_mult 份，得到 [B,S,H,D]，逐层交给 Block。当前 Pro、Flash 配置 H 都是 4。依据：[ParallelEmbedding](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L83)、[Transformer.forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L802)。

## Attention 前后，Hyper-Connections 在做什么

Block 先保留 residual，再由 hc_pre 从 H 份状态混合成一份 [B,S,D]，同时取得 post 与 comb，交给 RMSNorm 和 Attention。Attention 返回一份处理后的向量；hc_post 按 post 把它分配回 H 份，并用 comb 混合原 residual。输出又回到 [B,S,H,D]。随后以同样方式处理 MoE 分支。这里 H 份状态不是 H 个不同用户，也不是四条独立生成序列。依据：[hc_pre / hc_post](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L673)、[Block.forward 的先后顺序](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L688)。

## Attention 从哪里取得历史，怎样选择

Attention 用当前 x 计算查询 q 和共享 KV 表示，做归一化与旋转位置编码。窗口下标来自 get_window_topk_idxs。若该层 compress_ratio 非零，还要加入压缩历史下标；ratio=4 的层创建 Indexer，由它选择压缩位置，其他压缩层使用 get_compress_topk_idxs。ratio=0 的层则没有这条压缩分支。依据：[各层构造条件](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L439)、[q、kv 与候选下标](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L495)。

start_pos=0 时，程序将当前 KV 放入窗口缓存；若当前片段超过窗口，缓存只按窗口规则保留末段。压缩层还调用 Compressor，取得可用的压缩结果后与当前 KV 合并。之后 sparse_attn 按前面选好的下标处理。后续 start_pos>0 时，程序把当前 KV 写入环形窗口位置，更新压缩缓存，再用缓存参加 sparse_attn。结果经位置处理和输出投影，返回 Block。依据：[缓存与稀疏注意力](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L517)。

**辅助解释**：可以把这里的交接读成“先算要查询什么，再列出可访问历史的位置，更新保存的历史表示，最后按位置取用信息”。该说明不等于已经验证它在本机节省了多少显存。

## MoE 如何分配一个 token

MoE 把 [B,S,D] 摊成 token 行。Gate 先由隐藏状态计算所有路由专家的 original_scores。前 n_hash_layers 层用 input_ids 查询 tid2eid 得到专家下标；其余层在加 bias 的选择分数上取 top-k。被选专家的权重从 original_scores 中取出，非 softmax 情况还要归一化，再乘 route_scale。依据：[Gate 的两种下标来源](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L550)。

随后每个 rank 只执行自己持有、确实接到 token 的专家，专家输出在内部乘上对应 weights，并累加到 y。多个 rank 时对 y 做 all_reduce；再计算 shared_experts(x) 并加入结果，最后恢复原 shape。共享专家独立相加，不乘这组路由权重。依据：[Expert.forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L596)、[MoE.forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L629)。

## 结果交给词表头，再回到生成循环

所有 Block 处理完后，ParallelHead 先合并 H 份隐藏状态并归一化，只取 x[:,-1] 这个位置做词表线性投影。多 rank 时将各自词表分片的 logits 汇集并拼起来，交给 generate 选下一个整数 token。这里返回的是 [B,vocab_size] 分数，不是每个位置的整段输出文字。依据：[词表投影与跨 rank 汇集](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L715)。

## 下一批深入什么

Compressor 的 overlap、边界和 Indexer 的候选构造已在[压缩缓存与索引](compressed-cache.md)展开；接着应对照 kernel.py 的 sparse_attn 与 hc_split_sinkhorn，最后单列 MTPBlock 的输入输出与调用入口。只有完成这些阅读或实测后，才扩展到核函数、完整并行行为和性能判断。
