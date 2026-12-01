window.COURSE_FLOW = {
  "id": "v4",
  "nodes": {
    "messages": {
      "name": "对话格式与分词",
      "description": "先把消息组织成文本，再转成整数。",
      "input": "messages 列表与 thinking_mode='chat'。",
      "process": "encode_messages 组织格式，tokenizer.encode 生成 prompt_tokens。",
      "output": "每条 prompt 一个整数 token 列表。",
      "next": "交给 generate。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L125",
      "sourceLabel": "inference/generate.py:125"
    },
    "tokens": {
      "name": "整理生成状态",
      "description": "每行 prompt 从该行开头放入 tokens。",
      "input": "prompt_tokens、max_new_tokens、max_seq_len。",
      "process": "创建 tokens 和 prompt_mask；以最短 prompt 长度作为循环起点。",
      "output": "批张量、输入位置标记与当前切片。",
      "next": "将本次尚未计算的 token 片段交给模型。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L41",
      "sourceLabel": "inference/generate.py:41"
    },
    "model": {
      "name": "模型前向",
      "description": "普通 forward 从 embedding 经过 Block 走到 head。",
      "input": "当前 input_ids 和 start_pos。",
      "process": "查向量并扩展 hc_mult 份状态，逐层计算，再生成最后位置词表分数。",
      "output": "每个样本的 logits；不是回复文本。",
      "next": "外层循环使用 logits 选择下一个 token。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L802",
      "sourceLabel": "inference/model.py:802"
    },
    "block": {
      "name": "Block 与 HC",
      "description": "本场景只展开一个 Block 中的处理。",
      "input": "[B,S,H,D] 隐藏状态。",
      "process": "hc_pre 混成一份状态，经 Attention 后 hc_post 回接，再以同样方式处理 MoE 分支。",
      "output": "保留 H 份结构的隐藏状态。",
      "next": "先展开 Attention，再看 MoE。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L688",
      "sourceLabel": "inference/model.py:688"
    },
    "attn": {
      "name": "窗口与压缩注意力",
      "description": "每一层按 compress_ratio 选择历史信息。",
      "input": "当前隐藏状态、start_pos 和该层 KV 缓存。",
      "process": "生成 q/kv，组合窗口与压缩下标，更新缓存并调用 sparse_attn，最后输出投影。",
      "output": "[B,S,D] 的注意力结果。",
      "next": "回接 HC 后，MoE 接收归一化向量与 input_ids。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L484",
      "sourceLabel": "inference/model.py:484"
    },
    "moe": {
      "name": "专家路由与计算",
      "description": "路由专家与共享专家分别计算。",
      "input": "归一化隐藏向量及 input_ids。",
      "process": "Gate 给出专家下标与权重；本地专家处理被分配 token，跨 rank 合并，再加共享专家。",
      "output": "恢复原 shape 的专家输出。",
      "next": "经 HC 回接，继续后续 Block，最终进入 head。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L629",
      "sourceLabel": "inference/model.py:629"
    },
    "head": {
      "name": "词表分数",
      "description": "head 只投影本次最后一个位置。",
      "input": "所有 Block 后的 [B,S,H,D] 状态。",
      "process": "合并 HC，归一化，对 x[:,-1] 投影；多 rank 时汇集词表分片。",
      "output": "[B,vocab_size] logits。",
      "next": "交回 generate 的采样或 argmax 分支。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L715",
      "sourceLabel": "inference/model.py:715"
    },
    "sample": {
      "name": "温度采样",
      "description": "模型分数与选出的 token 是两种对象。",
      "input": "logits，temperature>0。",
      "process": "sample 用温度与 Gumbel-max 选 token；prompt_mask 范围内仍保留原 prompt token。",
      "output": "当前位置 token id。",
      "next": "写回 tokens，更新 finished 和 prev_pos。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L19",
      "sourceLabel": "inference/generate.py:19"
    },
    "greedy": {
      "name": "最大分数选择",
      "description": "temperature<=0 时走 argmax。",
      "input": "logits，temperature<=0。",
      "process": "取最大分数项；仍位于 prompt 的位置以原 prompt token 覆盖。",
      "output": "当前位置 token id。",
      "next": "写回 tokens，更新 finished 和 prev_pos。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L54",
      "sourceLabel": "inference/generate.py:54"
    },
    "stop": {
      "name": "继续或收尾",
      "description": "所有样本结束才提前退出整批循环。",
      "input": "新 token、prompt_mask、finished 和长度上限。",
      "process": "非 prompt 位置 EOS 标记该行 finished；否则继续到上限；收尾截取补全并追加 EOS。",
      "output": "completion_tokens，之后由 tokenizer 解码。",
      "next": "未结束则回到本次切片的模型前向；结束则返回补全。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/generate.py#L58",
      "sourceLabel": "inference/generate.py:58"
    },
    "attn_inputs": {
      "name": "准备查询与窗口",
      "description": "本路径展开 ratio=4 的注意力内部，采用首次 10 个 token 的示意。",
      "input": "当前隐藏状态 x、start_pos=0、该层配置。",
      "process": "投影 q/qr 与当前 KV，做位置处理，生成窗口下标；预填充 offset 取当前 KV 长度。",
      "output": "查询、当前 KV、窗口下标和压缩区 offset。",
      "next": "将 x、qr 与 offset 交给 Indexer。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L495",
      "sourceLabel": "inference/model.py:495"
    },
    "indexer": {
      "name": "索引压缩位置",
      "description": "Indexer 使用自己的较低维压缩缓存进行评分。",
      "input": "x、qr、start_pos、offset。",
      "process": "更新索引缓存，计算并汇集压缩位置分数，按因果范围与 index_topk 选位置；无效位置为 -1。",
      "output": "加 offset 后可用于主注意力的压缩位置下标。",
      "next": "Attention 拼接窗口下标，并准备主压缩表示。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L402",
      "sourceLabel": "inference/model.py:402"
    },
    "compressor": {
      "name": "形成主压缩表示",
      "description": "主注意力 Compressor 与 Indexer 的 Compressor 是两个对象。",
      "input": "x、ratio=4、主注意力压缩缓存视图。",
      "process": "10 个位置的前 8 个形成两组；余下 2 个和 overlap 所需状态留存，完整组加权汇总后写缓存。",
      "output": "两个完整压缩位置；不足一组的状态保留待后续 token。",
      "next": "预填充时把压缩表示与当前 KV 拼在一起，交给 sparse_attn。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L316",
      "sourceLabel": "inference/model.py:316"
    },
    "sparse": {
      "name": "按下标计算注意力",
      "description": "表示与下标在这里合用。",
      "input": "q、当前及压缩 KV、窗口与压缩位置下标。",
      "process": "sparse_attn 按索引处理选中位置，随后执行位置处理和输出投影。",
      "output": "返回当前 Block 的注意力向量。",
      "next": "回到 HC，再进入 MoE 与后续层。",
      "source": "https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/60d8d70770c6776ff598c94bb586a859a38244f1/inference/model.py#L517",
      "sourceLabel": "inference/model.py:517"
    }
  },
  "scenarios": [
    {
      "label": "从对话到温度采样",
      "steps": [
        "messages",
        "tokens",
        "model",
        "sample",
        "stop"
      ],
      "end": "继续生成或返回补全；这是循环边界，未执行真实推理。"
    },
    {
      "label": "展开一个 Block 的模块关系",
      "steps": [
        "block",
        "attn",
        "moe",
        "head"
      ],
      "end": "经历剩余 Block 后 head 返回分数，外层生成循环再决定 token。"
    },
    {
      "label": "temperature=0 的选择分支",
      "steps": [
        "tokens",
        "model",
        "greedy",
        "stop"
      ],
      "end": "argmax 路径仍受 prompt_mask、EOS 与长度条件约束。"
    },
    {
      "label": "展开 ratio=4 的缓存与索引",
      "steps": [
        "attn_inputs",
        "indexer",
        "compressor",
        "sparse"
      ],
      "end": "返回 Block 的 HC 回接；之后仍有 MoE、后续层和词表头，尚不是生成的回复。"
    }
  ],
  "quiz": {
    "question": "Transformer.forward 返回的是哪一种结果？",
    "options": [
      "每条样本最后位置的词表分数。",
      "已经解码好的整段中文回复。"
    ],
    "answer": 0,
    "explanation": "ParallelHead 取最后位置生成 logits，generate 再选 token，tokenizer 最后解码。"
  }
};
