import type { BlogPost } from '../../types';

const post: BlogPost = {
  id: 5,
  title: 'Working through self-attention by hand',
  subtitle: 'You will be able to compute one attention layer on paper and say what each step is for.',
  date: 'Dec 2026',
  readTime: '7 min',
  tags: ['Transformers', 'Attention', 'NumPy', 'Interpretability'],
  accent: '#0071e3',
  excerpt: 'Three tokens, small matrices and every intermediate number. A worked pass through queries, keys, values, scaling, the causal mask, multiple heads and the residual stream.',
  highlights: [
    'Attention is a weighted average of value vectors, with weights computed from query and key dot products.',
    'Dividing by the square root of the key size keeps the softmax from collapsing onto one token as vectors grow.',
    'The causal mask sets future scores to minus infinity before the softmax, so each row still sums to 1.',
    'A head adds its output to the residual stream, so a layer edits the representation and does not replace it.',
    'Attention weights show where information was read from, which is not the same as why the model answered as it did.',
  ],
  content: [
    `Self-attention is the step in a transformer where tokens exchange information. The whole operation is a few matrix multiplications and one softmax, small enough to follow with a pencil. This post does that with three tokens and checks every number with NumPy.`,
    `## The job attention does`,
    `A language model receives a sequence of tokens (words or pieces of words). Each token is first turned into a vector, a list of numbers. At that point the vector for "bank" is the same whether the sentence is about a river or a loan. Something has to let each position look at its neighbours and update itself.`,
    `The 2017 paper Attention Is All You Need built a translation model around one mechanism for this. You can think of it as a soft lookup table. In a normal dictionary you supply a key and get back exactly one value. In attention, every position supplies a **query** (what am I looking for), every position offers a **key** (what can I be matched on) and a **value** (what I hand over if matched). A query is compared with all keys, and the result is a weighted mix of all values.`,
    `All three vectors come from the same token vector, each through its own learned matrix. That is why it is called **self**-attention: the sequence queries itself. The separation matters. What a token is looking for is usually different from what it can offer, so one shared vector would force a compromise.`,
    `The formula in the paper is:`,
    `\`\`\`text
Attention(Q, K, V) = softmax(Q K^T / sqrt(d_k)) V
\`\`\``,
    `Here \`Q\`, \`K\` and \`V\` are matrices with one row per token, and \`d_k\` is the length of each key.`,
    `## Three tokens with real numbers`,
    `Take the sequence "the cat sat" and give each token a vector of length 4. These numbers are invented to keep the arithmetic readable. A trained model would have learned them, and they would be much longer.`,
    `\`\`\`text
the = [1, 0, 1, 0]
cat = [0, 2, 0, 1]
sat = [1, 1, 1, 0]
\`\`\``,
    `The projection matrices \`W_q\`, \`W_k\` and \`W_v\` each map length 4 to length 2. Multiplying the token vectors by them gives:`,
    `\`\`\`text
         query     key       value
the      [2, 0]    [0, 1]    [1, 0]
cat      [0, 2]    [2, 1]    [1, 3]
sat      [2, 1]    [1, 1]    [1, 1]
\`\`\``,
    `Now score every query against every key with a dot product: multiply element by element and add. The query for "sat" is \`[2, 1]\`. Against the key for "the", \`[0, 1]\`, that is 2×0 + 1×1 = 1. Against "cat", \`[2, 1]\`, it is 5. Against itself, \`[1, 1]\`, it is 3. So the raw scores for "sat" are \`[1, 5, 3]\`.`,
    `Divide by the square root of \`d_k\`, which is 1.414 here. The row for "sat" becomes \`[0.707, 3.536, 2.121]\`.`,
    `The **softmax** turns a row of scores into positive weights that sum to 1. It exponentiates each score and divides by the total. The exponentials are about 2.03, 34.32 and 8.34, which sum to 44.69. Dividing gives weights of 0.045, 0.768 and 0.187.`,
    `The output for "sat" is the weighted sum of the values:`,
    `\`\`\`text
0.045*[1, 0] + 0.768*[1, 3] + 0.187*[1, 1] = [1.0, 2.49]
\`\`\``,
    `"sat" now carries mostly what "cat" offered. That is the entire mechanism: compare, normalise, average.`,
    `## The causal mask`,
    `A model that predicts the next token must not see it during training. The paper puts it as preventing leftward information flow, to preserve the auto-regressive property (each output depends only on earlier inputs). The fix is to set every score for a future position to minus infinity before the softmax. The exponential of minus infinity is 0, so those positions get no weight and the remaining weights still sum to 1.`,
    `"the" can only see itself, so its weight is 1. "cat" sees "the" and itself, both with score 1.414, so each gets 0.5. "sat" sees all three. Zeroing weights after the softmax would be wrong, because the surviving weights would no longer sum to 1.`,
    `Here is the same calculation in NumPy, followed by a second head and the residual step that the next two sections explain.`,
    `\`\`\`python
import numpy as np

def softmax(z):
    e = np.exp(z - z.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)

X = np.array([[1.0, 0.0, 1.0, 0.0],    # "the"
              [0.0, 2.0, 0.0, 1.0],    # "cat"
              [1.0, 1.0, 1.0, 0.0]])   # "sat"
W_q = np.array([[1, 0], [0, 1], [1, 0], [0, 0]], float)
W_k = np.array([[0, 1], [1, 0], [0, 0], [0, 1]], float)
W_v = np.array([[1, 0], [0, 1], [0, 0], [1, 1]], float)

Q, K, V = X @ W_q, X @ W_k, X @ W_v
scores = Q @ K.T / np.sqrt(K.shape[1])
mask = np.triu(np.ones((3, 3), bool), k=1)
A = softmax(np.where(mask, -np.inf, scores))
out = A @ V

for name, m in [("Q", Q), ("K", K), ("V", V), ("Q K^T", Q @ K.T),
                ("scores", scores), ("weights", A), ("output", out)]:
    print(name); print(np.round(m, 3))

def head(X, W_q, W_k, W_v):
    Q, K, V = X @ W_q, X @ W_k, X @ W_v
    s = Q @ K.T / np.sqrt(K.shape[1])
    s = np.where(np.triu(np.ones(s.shape, bool), k=1), -np.inf, s)
    A = softmax(s)
    return A, A @ V

W2 = np.array([[0, 0], [0, 0], [1, 0], [0, 1]], float)
W_v2 = np.array([[0, 0], [1, 0], [0, 0], [0, 1]], float)
A2, out2 = head(X, W2, W2, W_v2)
W_o = np.eye(4)
mha = np.concatenate([out, out2], axis=1) @ W_o
print("head 2 weights"); print(np.round(A2, 3))
print("head 2 output"); print(np.round(out2, 3))
print("residual stream after block"); print(np.round(X + mha, 3))
\`\`\``,
    `The first part of the output matches the hand calculation:`,
    `\`\`\`text
weights
[[1.    0.    0.   ]
 [0.5   0.5   0.   ]
 [0.045 0.768 0.187]]
output
[[1.   0.  ]
 [1.   1.5 ]
 [1.   2.49]]
\`\`\``,
    `The mask also has a practical consequence. Appending a token never changes the outputs for earlier positions, because they could not see it anyway. Systems that generate text rely on this to reuse earlier work instead of recomputing it.`,
    `## Why divide by the square root`,
    `The paper's reasoning is short. Assume the components of a query and a key are independent with mean 0 and variance 1. Their dot product is a sum of \`d_k\` terms, so its variance is \`d_k\` and its typical size grows as the square root of \`d_k\`. Large scores push the softmax into a regime where one weight is close to 1 and the rest close to 0. There the gradient (the signal used to adjust the model in training) is very small.`,
    `You can watch this happen. The script below draws random queries and keys, 8 keys per query, and reports how much weight the winner takes.`,
    `\`\`\`python
import numpy as np
rng = np.random.default_rng(0)
for d in (4, 64, 1024):
    q = rng.standard_normal((10000, d)); k = rng.standard_normal((10000, 8, d))
    s = np.einsum('nd,nkd->nk', q, k)
    for scale in (1, np.sqrt(d)):
        z = s / scale
        p = np.exp(z - z.max(1, keepdims=True)); p /= p.sum(1, keepdims=True)
        print(d, 'scaled' if scale != 1 else 'raw   ', 'std=%.2f' % z.std(), 'mean top weight=%.2f' % p.max(1).mean())
\`\`\``,
    `Running it prints:`,
    `\`\`\`text
4 raw    std=2.01 mean top weight=0.53
4 scaled std=1.00 mean top weight=0.34
64 raw    std=8.02 mean top weight=0.88
64 scaled std=1.00 mean top weight=0.36
1024 raw    std=32.10 mean top weight=0.97
1024 scaled std=1.00 mean top weight=0.36
\`\`\``,
    `Without scaling, at length 1024 the softmax hands 97% of the weight to one key before the model has learned anything. With scaling, the spread of scores stays at 1 whatever the length. Real trained queries and keys do not satisfy the independence assumption, so treat this as an argument about a sensible starting point and not as a guarantee.`,
    `## Multiple heads`,
    `One set of weights per token is limiting. A verb may need its subject for one purpose and the previous word for another, and a single weighted average blurs the two. So the layer runs several attention computations side by side, each with its own three matrices. Each one is a **head**. The original paper used 8 heads with keys of length 64 inside a model of width 512, so the heads together cost about the same as one full-width head.`,
    `In the snippet, head 2 uses matrices that read different parts of the token vector. Its weights for "sat" are 0.401, 0.198 and 0.401, quite unlike the 0.045, 0.768 and 0.187 of head 1. The two outputs of length 2 are concatenated into a vector of length 4, then multiplied by an output matrix \`W_o\`. I set \`W_o\` to the identity so you can still read the numbers. In a trained model it mixes the heads.`,
    `Do not assume that each head has a tidy human meaning. Some heads in studied models do have recognisable roles, but nothing in the design requires it, and behaviour is often spread across several heads.`,
    `## The residual stream`,
    `The layer does not replace a token vector with the attention output. It **adds** the output to the vector. For "cat" the input \`[0, 2, 0, 1]\` plus the head outputs \`[1, 1.5, 1.34, 0.67]\` gives \`[1, 3.5, 1.34, 1.67]\`.`,
    `This running sum is often called the **residual stream**. Elhage and coauthors describe it as a shared communication channel: heads and later layers read from it, and write back by adding into it. The same work splits a head into two parts. The query and key matrices decide where to look. The value and output matrices decide what is moved once you look there. That split is a useful way to read any attention diagram.`,
    `Addition also helps training, since gradients have a direct path through many layers. The original design applies layer normalisation (rescaling each vector to a standard mean and spread) after the addition: \`LayerNorm(x + Sublayer(x))\`. Xiong and coauthors showed that moving the normalisation inside the residual branch gives better behaved gradients at the start of training, and allowed them to drop the learning rate warm-up. When you read model code, check which order it uses before comparing it with a diagram.`,
    `One thing is missing from my example. Nothing here knows the order of tokens beyond what the mask implies. Shuffle the earlier tokens and the output for the last one is unchanged. Real models add position information, either to the token vectors (as the original paper did with sine waves) or inside the attention scores.`,
    `## What attention weights do and do not explain`,
    `It is tempting to plot the weight matrix and say the model answered because it looked at "cat". Be careful.`,
    `First, a weight says how much of a value vector was mixed in. It says nothing about how large or relevant that vector is. A weight of 0.8 on a value near zero contributes almost nothing.`,
    `Second, after the first layer a position is no longer just its original word. It already contains information from others, so attending to position 2 in layer 10 is not the same as attending to the second word. Abnar and Zuidema proposed attention rollout and attention flow to trace information back through layers, and found both agreed better than raw weights with other measures of input importance.`,
    `Third, the research is contested. Jain and Wallace reported that attention weights often did not agree with gradient based importance measures, and that very different weight patterns could give the same predictions. Wiegreffe and Pinter replied that this depends on what you mean by explanation, proposed further tests, and concluded that the earlier work did not disprove the usefulness of attention. That exchange centred on recurrent models with an attention layer, so it does not settle the question for large transformers.`,
    `A practical rule: use attention maps to form a hypothesis, then test it by changing something. Remove or replace the token, or disable the head, and see whether the output moves. If it does not, the bright square in the plot was not the reason.`,
    `When you next debug or read a model, write down the shapes first: tokens by width going in, tokens by \`d_k\` per head, tokens by tokens for the weights. Most confusion about attention code disappears once each axis has a name, and a three token input with a causal mask is a cheap unit test for any implementation: the first row of weights must be exactly 1, 0, 0.`,
  ],
  sources: [
    { title: 'Vaswani et al., Attention Is All You Need', url: 'https://arxiv.org/abs/1706.03762v7' },
    { title: 'Xiong et al., On Layer Normalization in the Transformer Architecture', url: 'https://arxiv.org/abs/2002.04745' },
    { title: 'Elhage et al., A Mathematical Framework for Transformer Circuits', url: 'https://transformer-circuits.pub/2021/framework/index.html' },
    { title: 'Jain and Wallace, Attention is not Explanation', url: 'https://arxiv.org/abs/1902.10186' },
    { title: 'Wiegreffe and Pinter, Attention is not not Explanation', url: 'https://arxiv.org/abs/1908.04626' },
    { title: 'Abnar and Zuidema, Quantifying Attention Flow in Transformers', url: 'https://arxiv.org/abs/2005.00928' },
  ],
};

export default post;
