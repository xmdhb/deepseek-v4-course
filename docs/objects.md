# 关键对象：文本、整数、向量和缓存不要混用

本页讨论固定参考实现的普通生成路径。示意任务始终是“用户输入一段话，程序接着生成回复”，不把一次模型前向和一次完整对话混为一谈。

## 同一段输入在不同阶段是什么

| 对象 | 从哪里取得 | 包含什么 | 交给谁 |
| --- | --- | --- | --- |
| messages | 交互循环的历史与本次输入 | role、content 等消息字段 | encode_messages |
| 格式化文本 | 对话编码函数 | 角色标记、消息正文和模式所需标记 | tokenizer.encode |
| prompt_tokens | tokenizer | 每个样本一个整数列表 | generate |
| tokens | generate 分配的批张量 | 已有 prompt 与新生成 token；未填位置是 -1 | Transformer.forward 的切片 |
| input_ids | 本次 forward 参数 | 当前需要计算的整数 token 切片 | embedding 与各层 MoE |
| 隐藏状态 h | embedding 和 Block | 连续向量；经 HC 扩展为 [B,S,H,D] | 下一个 Block 或 head |
| KV 缓存 | 各层 Attention / Compressor | 窗口及压缩历史的中间表示 | 后续 start_pos>0 的注意力计算 |
| logits | ParallelHead | 每个样本的最后位置对词表各项的分数 | sample 或 argmax |
| completion_tokens | generate 收尾 | 每个样本的补全整数序列 | tokenizer.decode / batch_decode |

B 是批大小，S 是这次前向的序列长度，H 是 hc_mult，D 是 dim。这里 H 不是注意力头数；n_heads 是另一个配置字段。依据：[隐藏状态扩展](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L802)、[最后位置的 logits](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L715)、[tokens 与 prompt_mask](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L41)。

## start_pos 表示什么

外层 generate 用 prev_pos 指出这次切片在整条序列中的起点，再把它作为 start_pos 交给模型。各层用这个起点选择位置编码、更新缓存，并区分初次处理与后续逐 token 处理。它不是当前样本的 token 数，也不是用户输入的轮数。批内样本共享本轮切片位置，是否仍位于各自 prompt 内由 prompt_mask 单独判断。依据：[生成循环](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L50)、[start_pos 的消费者](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L484)。

## 专家下标与专家权重有什么区别

Gate 返回 weights 与 indices。indices 决定该 token 送给哪些路由专家；weights 决定这些专家结果各占多大权重。对于非 hash 层，bias 影响用于选下标的分数，但实际权重仍从 original_scores 抽取。共享专家不在这组 top-k 下标中，它在路由输出合并后单独计算并相加。依据：[Gate.forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L564)、[MoE.forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L629)。

接着读[生成循环](generation.md)，看这些对象怎样逐步交接。
