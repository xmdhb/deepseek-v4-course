# 从文本到下一个 token：生成循环到底循环什么

<div class="course-meta">源码事实 · 入口 inference/generate.py:main → generate → Transformer.forward。以下 token 长度例子是代码推演，未运行模型。</div>

## 从终端或文件拿到什么

交互入口把用户文本追加到 messages，用 encode_messages(..., thinking_mode='chat') 先组织对话格式，再由 tokenizer 编成整数列表。generate 取得的是 List[List[int]]，不是直接接收 role/content 字典。模型配置和权重已由 main 在前面准备。依据：[消息准备](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L107)。

## 先整理批张量与位置

generate 统计各 prompt 长度，把 total_len 设为模型长度上限与“最长 prompt + max_new_tokens”中的较小者。它用 -1 填充整个 tokens 张量，再把每条 prompt 放在各自行的开头；prompt_mask 标记哪些位置原本属于输入。实际赋值是 tokens[i, :len(t)]，因此不要被函数注释中的 left-padded 一词误导为左边补齐。依据：[prompt_lens、tokens 和 mask](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L41)。

用两个长度分别为 2、4 的 prompt 作示意：循环从 cur_pos=2 开始。第一次传入 tokens[:,0:2]，让两行都先处理前两个 token。此时短 prompt 已经结束，长 prompt 的后两个 token 仍要保持原样。这个例子只解释位置关系，没有给 token 编造真实词义。

## 模型返回的是分数，循环再选 token

循环调用 model.forward(tokens[:,prev_pos:cur_pos], prev_pos)。它取得每行最后位置的 logits。temperature>0 时 sample 使用温度和 Gumbel-max 选取；否则直接 argmax。随后 torch.where 查看当前位置的 prompt_mask：还在输入范围内就使用原有 prompt token，已越过输入才使用采样结果。依据：[前向、选择和覆盖](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L50)、[sample](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L19)。

在长度 2、4 的例子中，cur_pos=2 时短行写入第一个生成 token，长行保留第三个 prompt token。prev_pos 更新为 2，下一轮只传入位置 2 的一个 token。直到长行也走完自己的 prompt，它才开始使用生成结果。因此并不是把两条不同长度的 prompt 一起做了同样长度的完整 prefill。

## 缓存怎样接住下一轮

第一次 start_pos=0 时，Attention 处理传入片段并填充窗口缓存；以后普通生成每次传一个 token，Attention 按 start_pos 更新缓存。生成循环把已经算过的前缀留在模型内部缓存中，不每轮从头传入整段历史。依据：[初次与后续注意力分支](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L517)。

## 什么时候停止，返回什么

每行在非 prompt 位置遇到 eos_id 时设置 finished。所有行都 finished 才提前退出整批循环；否则继续到 total_len。已结束行没有在循环里单独移除，最终收尾会按各自 prompt_lens 切出至多 max_new_tokens，遇到第一个 EOS 时截断，再追加一个 eos_id。依据：[finished 与 completion_tokens](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L58)。

这个“收尾追加 EOS”的动作不证明模型实际采样到了 EOS，也不能据此说每条回复都是自然结束。main 随后 decode，交互模式把文本解析回 assistant 消息，追加到 messages，供下一轮用户输入使用。

## 从当前代码不能推出什么

sample 没有 top_p 参数，不能因为模型卡推荐 top_p=1.0 就说这里实现了可调 top-p 筛选。当前 generate 没有调用 self.mtp，也不能把参考实现中的 MTP 类当成该循环已运行的加速路径。真正的 Attention 与 MoE 计算继续见[模型前向](model.md)。
