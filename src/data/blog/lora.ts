import type { BlogPost } from '../../types';

const post: BlogPost = {
  id: 14,
  title: 'LoRA explained from a single weight matrix',
  subtitle: 'You will understand why a small pair of matrices can stand in for a full fine-tune, and when it cannot.',
  date: 'Dec 2026',
  readTime: '7 min',
  tags: ['LoRA', 'Fine-tuning', 'LLMs', 'QLoRA'],
  accent: '#0071e3',
  excerpt:
    'Start with one matrix, count its parameters, fit a low-rank change in NumPy, then scale the arithmetic up to a published 7B model.',
  highlights: [
    'LoRA freezes the original weight matrix and trains two thin matrices whose product is added to it.',
    'For Mistral 7B dimensions, rank 16 on every attention and feed-forward matrix is about 0.6% of those base weights.',
    'A rank r update can represent a change of rank r or less exactly, and only approximates anything richer.',
    'Applying LoRA to all linear layers matters more in published experiments than pushing the rank very high.',
    'Fine-tuning changes behaviour more reliably than it adds facts, so fast-changing knowledge belongs in retrieval.',
  ],
  content: [
    `Fine-tuning a language model means continuing to train it on your own examples. LoRA (low-rank adaptation) does that while leaving every original weight untouched, and the whole idea fits inside one matrix multiplication.`,
    `## One matrix, two smaller ones`,
    `A layer in a neural network mostly computes \`h = W x\`. Here \`x\` is a list of input numbers, \`W\` is a table of learned weights with d rows and k columns, and \`h\` is the output. Ordinary fine-tuning updates every entry of \`W\`, so you train d times k numbers and keep a full second copy of the matrix.`,
    `LoRA, introduced by Hu and coauthors in 2021, keeps \`W\` frozen and learns a correction next to it:`,
    `\`\`\`text
h = W x + (alpha / r) * B (A x)

W : d x k   frozen
A : r x k   trained
B : d x r   trained
r : the rank, much smaller than d and k
\`\`\``,
    `The input is first squeezed down to r numbers by \`A\`, then expanded back to d numbers by \`B\`. The product \`BA\` has the same shape as \`W\`, but its **rank** is at most r. Rank is the number of independent directions a matrix can act in. A rank 2 change can only push outputs along 2 directions, however large the matrix is.`,
    `Two details in the design are worth knowing. The paper fills \`A\` with small random numbers and \`B\` with zeros, so the correction is exactly zero before the first training step and the model starts out behaving like the original. It also multiplies by \`alpha / r\`, where \`alpha\` is a constant, so that changing the rank does not force you to retune everything else.`,
    `The other consequence is deployment. After training you can compute \`W + (alpha / r) * BA\` once and store the result. The merged layer costs the same to run as the original, and you can subtract the product again to get the base weights back. Or you keep the adapters as small separate files and load whichever one a task needs.`,
    `## Counting parameters on a real layer`,
    `Mistral 7B publishes its dimensions: hidden size 4096, 32 layers, 32 attention heads of size 128, 8 key and value heads, and a feed-forward size of 14336. The query projection is therefore a 4096 by 4096 matrix.`,
    `Full fine-tuning of that one matrix trains 4096 x 4096 = 16,777,216 numbers. LoRA at r = 16 trains \`A\` (16 x 4096 = 65,536) and \`B\` (4096 x 16 = 65,536), which is 131,072 in total. That is 128 times fewer.`,
    `The general formula per matrix is \`r * (inputs + outputs)\`. It grows with the sum of the sides, while the full matrix grows with their product. The key and value projections are narrower (4096 by 1024) because several query heads share each key head. The script below adds up all the large matrices, assuming the Llama-style feed-forward block with three matrices (gate, up and down).`,
    `\`\`\`python
h, head, heads, kv_heads, mlp, layers = 4096, 128, 32, 8, 14336, 32
q_out, kv_out = heads * head, kv_heads * head

shapes = {                       # (inputs, outputs) per layer
    "q": (h, q_out), "k": (h, kv_out), "v": (h, kv_out), "o": (q_out, h),
    "gate": (h, mlp), "up": (h, mlp), "down": (mlp, h),
}
full = layers * sum(i * o for i, o in shapes.values())
for r in (8, 16, 64):
    lora = layers * sum(r * (i + o) for i, o in shapes.values())
    print(f"r={r:2d}  adapter={lora:>11,}  base={full:,}  share={100*lora/full:.2f}%")
\`\`\``,
    `It prints adapters of 20,971,520 parameters at r = 8 (0.30%), 41,943,040 at r = 16 (0.60%) and 167,772,160 at r = 64 (2.40%), against 6,979,321,856 base weights in those matrices. Embeddings are left out. Stored at 2 bytes per number, the rank 16 adapter is about 84 MB.`,
    `Parameter count is not the same as training memory. The frozen weights still take part in every forward and backward pass, so they must be loaded. What LoRA removes is the optimiser state and stored gradients for those weights, plus the need to save a full model copy for every task.`,
    `## Fitting a low-rank change in NumPy`,
    `The next script builds a frozen 16 by 12 matrix, invents a "desired" change to it, and trains \`B\` and \`A\` with plain gradient descent until the layer imitates the changed matrix. It tries two targets: a change that really has rank 2, and a change with full rank 12. The "best possible" column comes from the singular value decomposition (SVD), which splits a matrix into ranked directions and gives the lowest error any rank r matrix can reach.`,
    `\`\`\`python
import numpy as np

rng = np.random.default_rng(0)
d, k = 16, 12                      # output and input size
W0 = rng.normal(size=(d, k))       # "pretrained" weights, frozen
X = rng.normal(size=(k, 200))      # 200 training inputs

def fit(delta, r, steps=3000, lr=0.05):
    Y = (W0 + delta) @ X                   # behaviour we want
    A = rng.normal(size=(r, k)) * 0.1      # small random
    B = np.zeros((d, r))                   # zero, so B @ A starts at zero
    for _ in range(steps):
        err = (W0 + B @ A) @ X - Y
        G = err @ X.T / X.shape[1]         # gradient for the full matrix
        B, A = B - lr * G @ A.T, A - lr * B.T @ G
    return np.linalg.norm(B @ A - delta) / np.linalg.norm(delta)

low = rng.normal(size=(d, 2)) @ rng.normal(size=(2, k)) * 0.5   # rank 2 change
full = rng.normal(size=(d, k)) * 0.5                            # rank 12 change

for name, delta in [("rank-2 change", low), ("full-rank change", full)]:
    s = np.linalg.svd(delta, compute_uv=False)
    for r in (1, 2, 4, 8):
        best = np.sqrt((s[r:] ** 2).sum()) / np.linalg.norm(delta)
        print(f"{name:16s} r={r}  error={fit(delta, r):.3f}  best possible={best:.3f}")
\`\`\``,
    `For the rank 2 change, running this prints a relative error of 0.357 at r = 1 and 0.000 from r = 2 upwards. Once the adapter has as much rank as the change, extra rank buys nothing. For the full-rank change the errors are 0.862, 0.740, 0.576 and 0.278 for r = 1, 2, 4 and 8, each close to the SVD bound (0.860, 0.736, 0.559, 0.265). No amount of training gets below that bound.`,
    `Notice how the script trains. It first computes the gradient for the full matrix, then passes it through A and B with the chain rule. Because B starts at zero, the first step leaves A unchanged and only moves B. From the second step both learn. A real framework does the same thing through automatic differentiation.`,
    `That is the bet LoRA makes: that adapting a large pretrained model to one task needs a change with far lower rank than the matrices it modifies. The bet is empirical. In the original paper, on GPT-3 175B, ranks as small as 1 to 4 worked well on the classification and text-to-SQL tasks they tested. Those are narrow tasks, and you should not read it as a law.`,
    `## Choosing rank and target modules`,
    `You have two knobs: how large r is, and which matrices get an adapter (the **target modules**). The literature gives a fairly consistent picture, with some disagreement at the edges.`,
    `- The original paper only adapted attention matrices. On GPT-3, under a fixed parameter budget, spreading a smaller rank over query and value beat spending it all on one of them.
- The QLoRA authors found that putting LoRA on all linear layers in the transformer blocks was critical for matching full fine-tuning, while rank had little effect in their setup (they used r = 64 and alpha = 16).
- A 2025 study by Thinking Machines found that attention-only LoRA clearly trails LoRA on the feed-forward layers at matched parameter counts, and recommends adapting all layers.
- The same study found that LoRA matches full fine-tuning on small and medium supervised datasets, falls behind when the dataset holds more than the adapter can absorb, and wants a learning rate roughly 10 times higher than full fine-tuning.
- Biderman and coauthors, comparing the two on code and maths, found LoRA usually underperformed full fine-tuning on the target task.`,
    `A sensible starting point is every linear layer, r = 16, and a learning rate sweep. Then train one run at r = 64. If the higher rank clearly helps on held-out examples, your task needs more capacity than you gave it. If it does not, stop tuning rank and look at your data.`,
    `## QLoRA in outline`,
    `Even with tiny adapters, the frozen base model still has to sit in GPU memory, because every forward and backward pass runs through it. QLoRA (Dettmers and coauthors, 2023) stores that frozen base in 4 bits per weight and trains ordinary higher precision adapters on top. Weights are expanded to 16-bit just before each multiplication.`,
    `It adds three pieces. **NF4** is a 4-bit number format whose 16 levels are placed to suit weights that follow a bell curve. **Double quantisation** also compresses the scale factors stored with each block of weights, saving about 0.37 bits per parameter. **Paged optimisers** let the training state spill into CPU memory during spikes. The paper reports fine-tuning a 65B model on a single 48 GB GPU. The authors also state that they did not establish equality with 16-bit full fine-tuning at 33B and 65B, so treat "no loss" as shown for smaller sizes.`,
    `## Prompt, retrieve or fine-tune`,
    `Before training anything, decide what is actually wrong with the model's output.`,
    `- **Try a prompt first** when the model can do the task but has not been told the format, tone or rules. A prompt is free to change and easy to inspect.
- **Use retrieval** when the model lacks facts. Retrieval means searching your documents at request time and putting the relevant passages in the prompt. You can update or delete a document without training.
- **Fine-tune** when the behaviour is stable, you have many good examples of it, and prompting stays unreliable or the prompt has grown long and expensive.`,
    `The reason for keeping facts out of training is measurable. Gekhman and coauthors (2024) found that models learn examples containing new knowledge more slowly than examples consistent with what they already know, and that as those new examples are learned, the tendency to hallucinate rises. Their suggestion is that fine-tuning mostly teaches a model to use knowledge it already has.`,
    `## Where it breaks: forgetting`,
    `**Catastrophic forgetting** is when training on a new task damages abilities the model had before. Luo and coauthors (2023) observed it during continual instruction tuning across models from 1B to 7B parameters, and it grew more severe with size in that range.`,
    `LoRA reduces the problem but does not remove it. Biderman and coauthors found that it forgot less of the base model's abilities than full fine-tuning, and also learned the target less. Those are two sides of one constraint: a low-rank change moves the model less. Merging the adapter does not undo any damage either, although keeping the adapter separate lets you switch it off.`,
    `So build two evaluation sets before the first run. One measures the task you are training. The other holds things the model already does well and that you still need. Score both for the base model, then after every run. Without the second set, a rising training metric can hide a model that has quietly got worse at everything else.`,
  ],
  sources: [
    { title: 'LoRA: Low-Rank Adaptation of Large Language Models (Hu et al.)', url: 'https://arxiv.org/abs/2106.09685' },
    { title: 'QLoRA: Efficient Finetuning of Quantized LLMs (Dettmers et al.)', url: 'https://arxiv.org/abs/2305.14314' },
    { title: 'Mistral 7B (Jiang et al.)', url: 'https://arxiv.org/abs/2310.06825' },
    { title: 'LoRA Without Regret (Thinking Machines Lab)', url: 'https://thinkingmachines.ai/blog/lora/' },
    { title: 'LoRA Learns Less and Forgets Less (Biderman et al.)', url: 'https://arxiv.org/abs/2405.09673' },
    { title: 'Does Fine-Tuning LLMs on New Knowledge Encourage Hallucinations? (Gekhman et al.)', url: 'https://arxiv.org/abs/2405.05904' },
    { title: 'An Empirical Study of Catastrophic Forgetting in LLMs (Luo et al.)', url: 'https://arxiv.org/abs/2308.08747' },
  ],
};

export default post;
