# 整体架构：准备权重、读取文本、循环生成

## 先分清三个处理阶段

**源码事实**：仓库提供的 convert.py 先把 Hugging Face 权重转换成参考实现使用的分片文件；generate.py 的 main 再读取参数、建模、加载当前并行 rank 的文件，最后处理用户消息。权重准备是生成之前的独立步骤，不能把转换脚本当成模型本身。依据：[转换与启动说明](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/README.md#L3)、[main](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L72)。

main 从 WORLD_SIZE、RANK 和 LOCAL_RANK 取得并行身份，多进程时初始化 NCCL；随后指定 CUDA 设备，用配置 JSON 构造 ModelArgs，再构造 Transformer。tokenizer 从 ckpt_path 取得，权重来自 model{rank}-mp{world_size}.safetensors。这个 main 明确使用 CUDA，不是开箱即用的 CPU 演示。

## 第一层：文本生成的外壳

对话编码与解析本身也有独立参考入口：[encode_messages](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/encoding/encoding_dsv4.py#L506) 处理消息格式，[parse_message_from_completion_text](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/encoding/encoding_dsv4.py#L687) 将补全整理回消息对象；这两步不等于运行神经网络。

交互模式维护 messages 列表。它从终端取得用户文本，追加一条 user 消息，调用 encode_messages(..., thinking_mode='chat') 得到格式化文本，再让 tokenizer.encode 得到整数 token ids。generate 接收这些 ids 与模型对象，循环请求“下一个 token 的分数”，采样后把 token 写回序列。循环结束，tokenizer.decode 把补全文字还原出来，再解析成 assistant 消息加入历史。依据：[交互消息入口](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L107)。

输入文件模式则按两个换行分隔 prompt，每段各自包装成单条 user 消息，编码后一起送给 generate。它不是把文件中的各段都当成同一个对话的连续轮次。依据：[文件批处理入口](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L131)。

## 第二层：一次 Transformer 前向

Transformer.forward 从本次 token 切片取得向量，通过 embedding 将 [批大小, 本次长度] 变成 [批大小, 本次长度, dim]；复制出 hc_mult 份隐藏状态，再逐层调用 Block。每个 Block 内先执行 Attention 分支，再执行 MoE 分支，两个分支前后都通过 Hyper-Connections 混合与回接。最后 head 合并多份状态、归一化，并为最后一个位置生成全词表分数。依据：[Transformer.forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L802)、[Block.forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L688)、[ParallelHead.forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L718)。

## 第三层：Block 里的模块怎样配合

Attention 从当前隐藏状态生成查询与 KV 表示，按 start_pos 管理已有缓存，再组合窗口与压缩信息的下标，调用 sparse_attn。它输出同一个位置的新隐藏向量，不负责把向量变成汉字。

MoE 接过归一化后的向量和本次 token ids。Gate 先给出专家下标和权重，本地路由专家计算各自负责的 token，跨 rank 合并后再加入共享专家输出，恢复原 shape。其结果回到当前 Block 的状态，交给下一层。依据：[Attention.forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L484)、[MoE.forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L629)。

## Pro 与 Flash 是怎样复用主干的

两份固定 revision 的 model.py、generate.py 分别具有相同 SHA256。本批用 Flash 路径逐行讲共享逻辑，再对照 [Pro 配置](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro/blob/b5968e9190ef611bbf34a7229255be88a0e937c1/inference/config.json) 与 [Flash 配置](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/config.json#L1)。具体配置例如：

| 字段 | Flash | Pro | 代码中的去向 |
| --- | ---: | ---: | --- |
| dim | 4096 | 7168 | token 隐藏向量宽度 |
| n_layers | 43 | 61 | Transformer 构造 Block 的数量 |
| n_heads | 64 | 128 | Attention 的查询头 |
| n_routed_experts | 256 | 384 | 路由专家总数 |
| n_activated_experts | 6 | 6 | 每个 token 选中的路由专家数 |
| n_hash_layers | 3 | 3 | 前几层使用 token id 查询专家 |
| index_topk | 512 | 1024 | Indexer 选择压缩位置的上限参数 |
| hc_mult | 4 | 4 | 多份隐藏状态的份数 |

这是配置事实，不能由表格直接得出某硬件上的吞吐、耗时或显存占用。

## 两个避免混淆的边界

模型卡给出 1M 上下文规格，但这份 ModelArgs 默认 max_seq_len=4096，而 inference/config.json 没有覆盖它。因此按该配置直接传入 ModelArgs，参考脚本仍继承 4096。是否能在具体 GPU 配置下改成 1M 并跑通，需要另行配置与实测。依据：[ModelArgs 默认值](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L35)。

Transformer.__init__ 创建 MTPBlock，普通 forward 只遍历 self.layers 后调用 self.head；当前 generate 也按一次一个 token 继续。存在 MTP 类不等于这条生成入口已经执行 MTP 或投机解码。依据：[MTP 创建与普通 forward](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L789)。
