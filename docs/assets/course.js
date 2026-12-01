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
