import type { BlogPost } from '../../types';

const post: BlogPost = {
  id: 15,
  title: 'What you lose when you quantise a model',
  subtitle: 'You will be able to quantise a few weights by hand, read a GGUF file name, size a model for a laptop and check what broke.',
  date: 'Dec 2026',
  readTime: '7 min',
  tags: ['Quantisation', 'GGUF', 'Local LLMs', 'Evaluation'],
  accent: '#0071e3',
  excerpt:
    'Quantisation stores each weight in fewer bits. The saving is easy to compute, while the damage takes more work to see.',
  highlights: [
    'A quantised weight is a small integer, and a shared scale and zero point turn it back into an approximate real number.',
    'One large outlier stretches the scale and can collapse many small weights onto the same value.',
    'Giving each small group of weights its own scale cuts error sharply for little extra storage.',
    'Weight size is roughly parameters times bits per weight divided by 8, and the key-value cache comes on top.',
    'Equal benchmark accuracy can hide many answers that changed, so compare outputs item by item.',
  ],
  content: [
    `A model that ships with 16 bits per weight can often be squeezed to 8 or 4, which halves or quarters the memory it needs. The price is that almost every weight changes slightly, and some change more than you would expect.`,
    `## From floating point to small integers`,
    `A **floating point** number stores a sign, an exponent and a fraction, so it can be precise near zero and still reach huge values. Model weights are usually distributed in 16-bit floating point formats. A 4-bit integer has only 16 possible values, so it cannot work the same way.`,
    `The standard trick, described for neural networks by Jacob and coauthors (2017), is an affine mapping. Each stored integer q stands for the real number \`r = scale * (q - zero_point)\`. The **scale** is the size of one step. The **zero point** is the integer that means exactly 0.0, which matters because zero should not pick up error.`,
    `Take five weights: -0.62, -0.10, 0.03, 0.41 and 0.90. For signed 8-bit, integers run from -128 to 127, which is 255 steps.`,
    `\`\`\`text
scale      = (0.90 - (-0.62)) / 255 = 0.005961
zero_point = round(-128 - (-0.62) / scale) = round(-23.99) = -24

q for 0.41 = round(0.41 / scale) + zero_point = 69 - 24 = 45
back       = scale * (45 - (-24)) = 0.4113
\`\`\``,
    `The error is 0.0013, less than half a step. Now do the same with 4 bits, where integers run from -8 to 7 and there are only 15 steps. The scale becomes 0.1013 and the zero point -2. The weight 0.03 rounds to 0.0, and 0.41 comes back as 0.405. The step is 17 times wider than at 8 bits, so the worst rounding error is 17 times larger too.`,
    `This example quantises only the weights. A model also produces activations at run time, and those can be quantised as well or left in 16-bit. A name like W8A16 means 8-bit weights with 16-bit activations. The GGUF encodings discussed below describe how weights are stored in the file.`,
    `## Outliers, the awkward part`,
    `Add a sixth weight of 8.0 to the list and quantise at 4 bits again.`,
    `\`\`\`python
w = [-0.62, -0.10, 0.03, 0.41, 0.90]

def quantise(values, bits):
    qmin, qmax = -2 ** (bits - 1), 2 ** (bits - 1) - 1
    lo, hi = min(min(values), 0.0), max(max(values), 0.0)
    scale = (hi - lo) / (qmax - qmin)
    zero = round(qmin - lo / scale)
    q = [max(qmin, min(qmax, round(v / scale) + zero)) for v in values]
    back = [scale * (i - zero) for i in q]
    return scale, zero, q, back

for bits, vals in [(8, w), (4, w), (4, w + [8.0])]:
    s, z, q, back = quantise(vals, bits)
    print(f"{bits}-bit scale={s:.5f} zero={z}")
    print("  q    ", q)
    print("  back ", [round(x, 3) for x in back])
\`\`\``,
    `With the outlier, the last case prints a scale of 0.57467 and reconstructs the six weights as -0.575, 0.0, 0.0, 0.575, 1.149 and 8.045. The outlier is fine. Everything else is wrecked: -0.10 and 0.03 are now the same number, and 0.90 became 1.149. One value set the step size for all its neighbours.`,
    `This is not a contrived problem. The LLM.int8() paper (Dettmers and coauthors, 2022) reports that from about 6.7B parameters, transformers develop a few feature dimensions with very large activations (the intermediate values flowing through the model), and these ruin simple 8-bit quantisation. Their fix keeps about 0.1% of dimensions in 16-bit and does the rest in 8-bit.`,
    `## Per tensor, per row, per group`,
    `The obvious defence is to share each scale among fewer weights. A **tensor** here is a whole weight matrix. You can use one scale for all of it, one per row, or one per group of 128 or 32 consecutive weights. The script measures root mean square error (RMSE, the typical size of the difference) on a random million-weight matrix with uneven rows and 100 planted outliers.`,
    `\`\`\`python
import numpy as np

rng = np.random.default_rng(0)
W = rng.normal(0, 0.02, size=(1024, 1024))
W *= rng.lognormal(0, 0.5, size=(1024, 1))            # rows differ in spread
W.flat[rng.choice(W.size, 100, replace=False)] *= 25  # 100 outliers in a million

def fake_quant(x, bits):
    """Quantise and dequantise along the last axis, one scale per row."""
    levels = 2 ** bits - 1
    lo = np.minimum(x.min(-1, keepdims=True), 0)
    hi = np.maximum(x.max(-1, keepdims=True), 0)
    s = (hi - lo) / levels
    z = np.round(-lo / s)
    return (np.clip(np.round(x / s) + z, 0, levels) - z) * s

def rmse(a):
    return np.sqrt(((a - W) ** 2).mean())

for bits in (8, 4):
    print(f"{bits}-bit")
    print(f"  per tensor    {rmse(fake_quant(W.reshape(1, -1), bits).reshape(W.shape)):.6f}")
    print(f"  per row       {rmse(fake_quant(W, bits)):.6f}")
    for g in (128, 32):
        out = fake_quant(W.reshape(-1, g), bits).reshape(W.shape)
        print(f"  group of {g:<4} {rmse(out):.6f}")
\`\`\``,
    `At 4 bits it prints 0.025439 per tensor, 0.004964 per row, 0.002930 for groups of 128 and 0.002201 for groups of 32. Groups of 32 are more than 11 times more accurate than one global scale. Per-tensor 4-bit error is larger than the typical weight in this matrix, which means the result is mostly noise.`,
    `Smaller groups are not free, because every group stores its own scale. llama.cpp's \`Q4_0\` format keeps 32 weights and one 16-bit scale together: 16 bytes of integers plus 2 bytes of scale, which is 4.5 bits per weight rather than 4. These are synthetic numbers, so the ratios on a real model will differ. The ordering is the useful part.`,
    `Why does grouping help so much? Rounding error is proportional to the step size, and the step size is set by the widest value that shares the scale. In a small group, an outlier can only damage its own neighbours. Every other group keeps a fine step. The same reasoning explains why a model with very uneven weights suffers more at a given bit width.`,
    `## What GPTQ and AWQ add`,
    `Rounding each weight to the nearest level minimises the error in the weights. What you care about is the error in the layer's output. Both methods below exploit that difference and use a small **calibration set**, a sample of real text run through the model.`,
    `**GPTQ** (Frantar and coauthors, 2022) quantises a matrix one column at a time. After rounding a column, it adjusts the not yet quantised weights to cancel as much of the new output error as possible. It uses second-order information, meaning how sensitive the output error is to combinations of weights, gathered from the calibration inputs. The paper reports compressing 175B models to 3 or 4 bits in about four GPU hours.`,
    `**AWQ** (Lin and coauthors, 2023) observes that a small fraction of weight channels matter much more than the rest, and that you find them by looking at activation sizes, not weight sizes. Instead of storing those in higher precision, it multiplies an important channel by a factor s and divides the matching activation by s. The product is mathematically unchanged, but the scaled weights lose relatively less to rounding. The factors come from a simple search over the calibration data.`,
    `Both depend on calibration text. AWQ's authors argue that GPTQ's reconstruction can overfit that sample and lose quality on other domains. That is a claim by a competing method, but the practical advice holds for either: calibrate on text that resembles your use, or at least test on it.`,
    `## Reading a GGUF file name`,
    `**GGUF** is the single-file model format used by llama.cpp. Its naming convention is BaseName, SizeLabel, FineTune, Version, Encoding, Type and Shard, joined by hyphens, with optional parts left out. So \`Hermes-2-Pro-Llama-3-8B-v1.0-F16.gguf\` is an 8B-parameter model, version 1.0, stored in 16-bit floats. The convention itself warns that real file names do not always follow it.`,
    `The encoding is the part that tells you about quality. In \`Q4_K_M\`, the 4 is the headline bit width. \`K\` marks the k-quant family, which in its original design groups 8 blocks of 32 weights into a super-block and stores the block scales and minimums compactly. \`S\`, \`M\` and \`L\` are mixtures: some sensitive tensors get more bits than the headline number. That is why \`Q4_K_M\` averages more than 4 bits. The exact recipe has changed over time, so inspect the file's tensor types if it matters.`,
    `The llama.cpp documentation lists these measured averages for Llama 3.1 8B: \`Q4_K_M\` at 4.89 bits per weight (4.58 GiB), \`Q5_K_M\` at 5.70 (5.33 GiB), \`Q8_0\` at 8.50 (7.95 GiB) and \`F16\` at 16.00 (14.96 GiB).`,
    `## Will it fit on a laptop`,
    `Two things dominate memory. The weights take parameters times bits per weight divided by 8 bytes. The **KV cache** stores a key and a value vector for every token in the context, in every layer. Its size is 2 x layers x key-value heads x head size x bytes per number x context length.`,
    `Mistral 7B has 32 layers, 8 key-value heads and head size 128. Its published dimensions work out to about 7.24B parameters. The script assumes the cache grows with the whole context. Mistral 7B itself uses a sliding attention window of 4096 tokens, which lets a runtime cap its cache, so read the longer rows as figures for a model of this shape without that feature.`,
    `\`\`\`python
GiB = 2 ** 30
params = 7.24e9
layers, kv_heads, head_dim = 32, 8, 128

for name, bpw in [("F16", 16.0), ("Q8_0", 8.50), ("Q4_K_M", 4.89)]:
    print(f"{name:7s} weights {params * bpw / 8 / GiB:5.2f} GiB")

per_token = 2 * layers * kv_heads * head_dim * 2    # keys+values, 2 bytes each
for ctx in (4096, 8192, 32768):
    print(f"context {ctx:6d}  KV cache {per_token * ctx / GiB:.2f} GiB")
\`\`\``,
    `It prints 13.49, 7.16 and 4.12 GiB of weights, and a KV cache of 0.50, 1.00 and 4.00 GiB. These are estimates, since bits per weight were measured on a different model. Note the last figure: at a 32k context, the cache is about as large as the 4-bit weights. Add room for working buffers, the operating system and your other programs. On a 16 GB machine this 4-bit model with an 8k context is comfortable, and the 16-bit one is not.`,
    `## Checking what broke`,
    `The usual quick measure is **perplexity**, which is lower when the model finds real text less surprising. Benchmark accuracy is the other. Both are averages, and averages hide movement. Dutta and coauthors (2024) found that in most cases compressed models kept accuracy within 2% of the baseline, while the share of individual answers that flipped between right and wrong, in both directions, could be 5% or more.`,
    `This toy comparison shows how that happens. There are four two-option questions, and the correct option is always the first.`,
    `\`\`\`python
import numpy as np

def compare(ref_logits, quant_logits, answers):
    def log_softmax(x):
        x = x - x.max(1, keepdims=True)
        return x - np.log(np.exp(x).sum(1, keepdims=True))
    p, q = log_softmax(ref_logits), log_softmax(quant_logits)
    a, b = p.argmax(1), q.argmax(1)
    return {
        "ref_acc": (a == answers).mean(),
        "quant_acc": (b == answers).mean(),
        "flips": ((a == answers) != (b == answers)).mean(),
        "kl": (np.exp(p) * (p - q)).sum(1).mean(),
    }

# four two-option questions, correct option is always 0
ref = np.array([[2.0, 0.0], [1.5, 1.4], [0.2, 0.3], [3.0, 0.0]])
new = np.array([[1.9, 0.1], [1.4, 1.5], [0.3, 0.2], [2.8, 0.1]])
for k, v in compare(ref, new, np.zeros(4, dtype=int)).items():
    print(f"{k:9s} {v:.4f}")
\`\`\``,
    `It prints 0.7500 accuracy for both models, yet half the answers flipped. The KL divergence, a measure of how far one probability distribution is from another, is a small 0.0036. The flips happened on close calls, where a tiny change in scores changes the winner.`,
    `Read the two numbers together. A large share of flips with a tiny KL divergence suggests many answers were near a tie to begin with. A large KL divergence says the model now assigns noticeably different probabilities, even where the top choice survived. The same paper found the two measures correlate well, so either is a better alarm than accuracy alone.`,
    `So keep a fixed set of prompts from your real use. Run the reference and the quantised model on it with temperature zero, and read every case where they disagree. Include long inputs, code, exact formats such as JSON, and any non-English language you need. If the disagreements are unacceptable, move up one quantisation level before trying anything clever, and compare again against the original, not against the previous quantised file.`,
  ],
  sources: [
    { title: 'Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference (Jacob et al.)', url: 'https://arxiv.org/abs/1712.05877' },
    { title: 'LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale (Dettmers et al.)', url: 'https://arxiv.org/abs/2208.07339' },
    { title: 'GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers (Frantar et al.)', url: 'https://arxiv.org/abs/2210.17323' },
    { title: 'AWQ: Activation-aware Weight Quantization (Lin et al.)', url: 'https://arxiv.org/abs/2306.00978' },
    { title: 'GGUF specification and naming convention (ggml)', url: 'https://github.com/ggml-org/ggml/blob/master/docs/gguf.md' },
    { title: 'llama.cpp quantize documentation', url: 'https://github.com/ggml-org/llama.cpp/blob/master/tools/quantize/README.md' },
    { title: 'k-quants pull request (llama.cpp)', url: 'https://github.com/ggml-org/llama.cpp/pull/1684' },
    { title: 'Accuracy is Not All You Need (Dutta et al.)', url: 'https://arxiv.org/abs/2407.09141' },
  ],
};

export default post;
