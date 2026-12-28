import type { BlogPost } from '../../types';

const post: BlogPost = {
  id: 7,
  title: 'Why long prompts cost what they cost',
  subtitle: 'You will be able to estimate the memory a prompt occupies and arrange requests so that caching can help.',
  date: 'Dec 2026',
  readTime: '7 min',
  tags: ['LLM serving', 'KV cache', 'Prompt caching', 'Cost'],
  accent: '#0071e3',
  excerpt: 'Prefill, decode and the key value cache, with the cache size for an open 7B model computed by hand and the price of a cached prompt worked through.',
  highlights: [
    'Serving a request has two phases: prefill reads the whole prompt at once, decode produces one token at a time.',
    'For Qwen2.5-7B-Instruct the key value cache takes 57,344 bytes per token at 16 bits per value, about 1.75 GiB at 32,768 tokens.',
    'Grouped-query attention makes that cache 7 times smaller for this model than full multi-head attention would.',
    'Provider prompt caching matches an exact prefix, so stable content must come first and changing content last.',
    'A cache write can cost more than normal input, so caching pays off only when the prefix is reused before it expires.',
  ],
  content: [
    `A model that generates text rereads everything before it for each new token. It would be hopeless without a cache, and that cache is why prompt length shows up in memory, latency and price.`,
    `## Two phases of one request`,
    `A model writes one token at a time. It reads the sequence so far, picks the next token, appends it and repeats.`,
    `Serving splits this into two phases. **Prefill** processes the whole prompt. All prompt tokens are known in advance, so they can be processed together, and the result is the first output token. **Decode** then produces the remaining tokens one by one, because each depends on the one before.`,
    `The two phases behave differently. Prefill is a large block of arithmetic done once. Decode does little arithmetic per step but has to read the model's weights and the stored state for the sequence every time. Ainslie and coauthors describe decoding as bottlenecked by the bandwidth needed to load that data from memory.`,
    `This gives you two latency numbers. **Time to first token** is mostly prefill (plus any wait in a queue), so it grows with prompt length. **Time per output token** is decode. Serving systems treat them as separate targets. DistServe goes further and runs the two phases on separate GPUs so they do not interfere with each other.`,
    `## What the cache stores`,
    `In self-attention, every token produces three vectors: a query, a key and a value. To process a new token, the model compares its query with the keys of all earlier tokens and mixes their values. With a causal mask, earlier tokens never look at later ones. Their keys and values therefore never change.`,
    `So the server computes them once and keeps them. That store is the **KV cache**. It holds one key and one value vector for every token, in every layer, for every key and value head. Queries are not kept, since each one is used only for its own step. Intermediate results from the rest of the network are not needed either.`,
    `Here is what the cache saves. Take a prompt of 4,000 tokens and an answer of 500. Count query and key comparisons in one head of one layer. With a cache, decoding needs 2,125,250 comparisons. Recomputing the whole sequence at every step needs 4,520,833,250, over 2,000 times as many. The script near the end of the next section prints both.`,
    `The cache does not make the sequence free. Each new token still reads every stored key, so a decode step gets slower and heavier as the conversation grows.`,
    `## Computing the size by hand`,
    `You only need four numbers from a model's published configuration. Qwen2.5-7B-Instruct, an open model, lists these:`,
    `\`\`\`text
hidden_size          3584
num_attention_heads  28
num_key_value_heads  4
num_hidden_layers    28
\`\`\``,
    `The length of each head vector is 3584 divided by 28, which is 128. Then the cache per token is:`,
    `\`\`\`text
2 (key and value) x 28 layers x 4 KV heads x 128 values x 2 bytes
= 57,344 bytes
\`\`\``,
    `The last factor assumes each value is stored in 16 bits. The config names \`bfloat16\`, a 16 bit number format, for the model. A server may choose a different precision, so treat it as an input to the estimate.`,
    `That is 56 KiB per token, for each request. A thousand tokens take about 55 MiB. At 32,768 tokens, the maximum position count in this config, one sequence takes 1,792 MiB, or 1.75 GiB. Eight such requests hold 14 GiB of cache before counting the weights.`,
    `\`\`\`python
cfg = {"hidden_size": 3584, "num_attention_heads": 28,
       "num_key_value_heads": 4, "num_hidden_layers": 28}
head_dim = cfg["hidden_size"] // cfg["num_attention_heads"]

def kv_bytes(tokens, kv_heads, bytes_per_value=2):
    return 2 * cfg["num_hidden_layers"] * kv_heads * head_dim * bytes_per_value * tokens

print("head_dim", head_dim)
for heads in (4, 28):
    b = kv_bytes(1, heads)
    print(heads, "kv heads:", b, "bytes per token")
    for n in (1000, 32768):
        print("   ", n, "tokens:", round(kv_bytes(n, heads) / 2**20, 1), "MiB")

# one shared 4,000 token prefix, 64 requests, 500 own tokens each
separate = 64 * kv_bytes(4500, 4); shared = kv_bytes(4000, 4) + 64 * kv_bytes(500, 4)
print(round(separate / 2**30, 2), "GiB vs", round(shared / 2**30, 2), "GiB")

def cost(tokens_cached, tokens_new, price=2.0, write=1.25, read=0.05, hit=True):
    return (tokens_cached * price * (read if hit else write) + tokens_new * price) / 1e6

print("no cache", (10000 + 500) * 2.0 / 1e6)
print("write   ", cost(10000, 500, hit=False))
print("hit     ", cost(10000, 500))
def total(n): return cost(10000,500,hit=False) + (n-1)*cost(10000,500)
print("100 calls:", round(100*0.021,2), "vs", round(total(100),4))

# prefill vs decode attention pairs
p, g = 4000, 500
print("with cache, decode pairs:", sum(p + i for i in range(1, g+1)))
print("without cache, pairs:", sum((p+i)*(p+i+1)//2 for i in range(g)))
\`\`\``,
    `The part of the output about size reads:`,
    `\`\`\`text
head_dim 128
4 kv heads: 57344 bytes per token
    1000 tokens: 54.7 MiB
    32768 tokens: 1792.0 MiB
28 kv heads: 401408 bytes per token
    1000 tokens: 382.8 MiB
    32768 tokens: 12544.0 MiB
\`\`\``,
    `Notice what the formula does not contain: the text of the prompt. A thousand tokens of repeated boilerplate occupy as much cache as a thousand tokens of dense instructions.`,
    `Treat the result as a floor for planning, not as a measurement. A real server also needs memory for the weights, for temporary results during each pass and for its own bookkeeping. Storing values in 8 bits would halve the cache figure and 32 bits would double it, and lower precision can change the output. Some models also keep only a recent window of keys and values in certain layers. This config sets \`use_sliding_window\` to false, so every token is kept in all 28 layers.`,
    `To redo the calculation for another model, open its configuration file and find the same fields. If there is no separate count of key and value heads, it usually equals the number of attention heads. Some configurations also state the head length directly, in which case use that value and do not divide.`,
    `## Grouped-query attention`,
    `The second set of lines shows why the config says 4 key and value heads against 28 query heads. In the original multi-head design, each query head has its own key and value head. Here that would mean a cache 7 times larger: 12,544 MiB instead of 1,792 MiB at full length.`,
    `One alternative, **multi-query attention**, gives all query heads a single shared key and value head. The cache becomes tiny, but Ainslie and coauthors note it can lower quality and make training less stable. Their **grouped-query attention** (GQA) is the middle route: query heads are split into groups, and each group shares one key head and one value head. Qwen2.5-7B has 4 groups of 7.`,
    `In their experiments on a large T5 model, a version with 8 groups scored about 47.1 against 47.2 for full multi-head attention, while being several times faster. That result is for their model, tasks and method of converting existing weights. It is evidence that the trade can be very favourable, not that it is free.`,
    `GQA shrinks memory and the data read per step. It does not change the fact that cost grows with length.`,
    `## Sharing memory between requests`,
    `How the cache is laid out matters too. A server does not know how long an answer will be. If it reserves one contiguous block for the longest possible answer, much of that block sits empty. Kwon and coauthors identified this waste, and the fragmentation that comes with it, as a limit on how many requests can run together. Their PagedAttention design stores the cache in small pages, in the way an operating system manages virtual memory, and it is the basis of the vLLM server.`,
    `Pages also make sharing possible. Suppose 64 requests start with the same 4,000 token system prompt and each adds 500 tokens of its own. Stored separately, the caches take 15.38 GiB at the figures above. With the prefix stored once, they take 1.92 GiB. The saving exists only because the first 4,000 tokens are identical, which leads directly to what API providers sell.`,
    `## Prompt caching from API providers`,
    `Several providers keep the processed form of a prompt prefix for a while, and charge less when a later request starts with the same content. The important word is **prefix**. Each token's keys and values depend on all tokens before it. Change one character near the start and everything after it must be computed again.`,
    `The Claude API builds its prefix in the order tools, system prompt, messages. You either switch on automatic caching or mark up to 4 breakpoints yourself. The default lifetime is 5 minutes, refreshed on each hit, with a 1 hour option. A prompt below a minimum length, which depends on the model, is processed normally without an error.`,
    `OpenAI enables caching by default on supported models and also matches the exact prefix. Its guide gives 1,024 tokens as the minimum for GPT-5.6 and later, with a default lifetime of 30 minutes. These details change often, so read the current page for your model.`,
    `Prices are not symmetrical. As of December 2026, Claude Sonnet 5.6 lists 2 dollars per million input tokens. A 5 minute cache write costs 1.25 times that, and a read costs 0.05 times. Take a 10,000 token stable prefix with 500 new tokens, input only:`,
    `\`\`\`text
no caching    10,500 tokens at full price          0.021 dollars
first call    10,000 written + 500 full price      0.026 dollars
later calls   10,000 read    + 500 full price      0.002 dollars
\`\`\``,
    `Over 100 calls close enough together to keep the entry alive, that is 0.224 dollars against 2.10. Output tokens are billed separately and caching does not reduce them. If the prefix is used once and never again, the write premium makes you pay more.`,
    `## Order your prompt for the cache`,
    `Put content in order of how often it changes. Tool definitions and fixed instructions come first. Then reference documents shared by many requests. Then the conversation so far. Then the new question and anything unique to this call.`,
    `The common mistakes are small. A timestamp or request ID at the top of the system prompt. A user's name in the first line. Tool definitions serialised from an unordered collection, so their order changes between calls. Each one looks harmless and each one can turn every request into a cache write. Claude's documentation warns that changing tool definitions invalidates the cached tools, system prompt and messages.`,
    `For long conversations, append instead of editing. Rewriting or summarising old turns changes the prefix, so the next call pays full processing again. Trimming can still be worth it when the history is large, but do it occasionally and in big steps, not on every turn.`,
    `Then verify. Both providers report cache use in the response. Claude returns \`cache_read_input_tokens\` and \`cache_creation_input_tokens\`. OpenAI returns \`cached_tokens\` under the input token details. Log them and alert when the read share drops. A bill is a slow way to learn that someone added the date to your system prompt.`,
    `For a model you host yourself, run the four number formula before choosing a context limit. Multiply bytes per token by the longest sequence and by the number of requests you want to run at once. If the result does not fit beside the weights, lower the limit, queue requests or choose a model with fewer key and value heads.`,
  ],
  sources: [
    { title: 'Ainslie et al., GQA: Training Generalized Multi-Query Transformer Models', url: 'https://arxiv.org/abs/2305.13245' },
    { title: 'Qwen2.5-7B-Instruct config.json', url: 'https://huggingface.co/Qwen/Qwen2.5-7B-Instruct/raw/main/config.json' },
    { title: 'Kwon et al., Efficient Memory Management for LLM Serving with PagedAttention', url: 'https://arxiv.org/abs/2309.06180' },
    { title: 'Zhong et al., DistServe: Disaggregating Prefill and Decoding', url: 'https://arxiv.org/abs/2401.09670' },
    { title: 'Claude API docs, Prompt caching', url: 'https://platform.claude.com/docs/en/build-with-claude/prompt-caching' },
    { title: 'Claude API docs, Pricing', url: 'https://platform.claude.com/docs/en/about-claude/pricing' },
    { title: 'OpenAI API docs, Prompt caching', url: 'https://developers.openai.com/api/docs/guides/prompt-caching' },
  ],
};

export default post;
