import type { BlogPost } from '../../types';

const post: BlogPost = {
  id: 6,
  title: 'How tokenisers work and the bugs they cause',
  subtitle: 'You will understand how text becomes token IDs, and why spelling, arithmetic, many languages and truncation go wrong.',
  date: 'Dec 2026',
  readTime: '7 min',
  tags: ['Tokenisation', 'LLMs', 'Unicode', 'Python'],
  accent: '#0071e3',
  excerpt: 'Build byte pair encoding on a four word corpus, then follow its side effects into character tasks, arithmetic, token bills for other scripts, special tokens and truncation.',
  highlights: [
    'Byte pair encoding builds a vocabulary by repeatedly merging the most frequent adjacent pair in a training corpus.',
    'A model receives token IDs, so the letters inside a token are not directly visible to it.',
    'On the FLORES-200 corpus one study found the cl100k_base tokeniser used 4.79 times as many tokens for Hindi as for English, and 7.69 times for Gujarati.',
    'Text from users must never be allowed to turn into special tokens by accident.',
    'Count tokens with the tokeniser of the exact model you call, and cut text on character boundaries.',
  ],
  content: [
    `A language model never sees your text. It sees a list of integers produced by a tokeniser, a separate program with its own rules and its own blind spots. A surprising share of odd model behaviour starts there.`,
    `## Why not characters or words`,
    `A model needs a fixed vocabulary: a numbered list of the units it can read and write. Whole words make a poor choice. New words, names, typos and code identifiers never end. Single characters or bytes cover everything, but sequences become long, and a model pays for length in memory and time.`,
    `**Subword** tokenisation sits in between. Common words get one token. Rare words are built from pieces. Sennrich, Haddow and Birch brought **byte pair encoding** (BPE), originally a compression method, into machine translation for this reason: it lets a fixed vocabulary spell out words the model never saw.`,
    `## Byte pair encoding from scratch`,
    `Training is a loop. Start with every word split into characters. Count every adjacent pair across the corpus. Merge the most frequent pair into a new symbol. Repeat until the vocabulary is as large as you want.`,
    `The corpus here has four words with counts: "low" 5 times, "lower" 2, "newest" 6 and "widest" 3. The marker \`</w>\` records where a word ends, so that "est" at the end of a word can differ from "est" in the middle.`,
    `Do the first step by hand. The pair \`e s\` appears in "newest" (6) and "widest" (3), so it scores 9. The pair \`l o\` appears in "low" and "lower", so it scores 7. \`e s\` wins and becomes the single symbol \`es\`. Now \`es t\` scores 9, and merges next.`,
    `\`\`\`python
from collections import Counter

corpus = {"low": 5, "lower": 2, "newest": 6, "widest": 3}
words = {tuple(w) + ("</w>",): n for w, n in corpus.items()}   # "</w>" marks end of word

def pair_counts(words):
    c = Counter()
    for w, n in words.items():
        for pair in zip(w, w[1:]):
            c[pair] += n
    return c

def merge(word, pair):
    out, i = [], 0
    while i < len(word):
        if word[i:i + 2] == pair:
            out.append(word[i] + word[i + 1]); i += 2
        else:
            out.append(word[i]); i += 1
    return tuple(out)

merges = []
for step in range(8):
    counts = pair_counts(words)
    best = max(counts, key=counts.get)   # ties: first pair seen wins
    merges.append(best)
    words = {merge(w, best): n for w, n in words.items()}
    print(step + 1, best, counts[best])

def encode(word):
    w = tuple(word) + ("</w>",)
    for pair in merges:
        w = merge(w, pair)
    return list(w)

for w in ["lowest", "newer", "slow", "Low"]:
    print(w, encode(w))
\`\`\``,
    `Running it prints:`,
    `\`\`\`text
1 ('e', 's') 9
2 ('es', 't') 9
3 ('est', '</w>') 9
4 ('l', 'o') 7
5 ('lo', 'w') 7
6 ('n', 'e') 6
7 ('ne', 'w') 6
8 ('new', 'est</w>') 6
lowest ['low', 'est</w>']
newer ['new', 'e', 'r', '</w>']
slow ['s', 'low', '</w>']
Low ['L', 'o', 'w', '</w>']
\`\`\``,
    `Note what happened. "lowest" was never in the corpus, yet it splits into two sensible pieces. "Low" with a capital letter shares nothing with "low" and falls apart into characters. The tokeniser has no idea the two are related. It only knows which byte or character sequences were frequent in its training text. The order of merges is part of the tokeniser, and so is the rule for breaking ties.`,
    `Production tokenisers usually start from the 256 possible byte values instead of characters. Any input can then be encoded, with no "unknown" symbol. They also split text into chunks with a pattern before merging, and they differ in how they treat spaces and digits. Two tokenisers built with BPE can split the same sentence very differently.`,
    `## The vocabulary size trade-off`,
    `A larger vocabulary means shorter sequences. Shorter sequences mean less computation per document and more text within the context window (the maximum number of tokens a model can read at once).`,
    `The price is paid in the embedding table, which holds one vector per token, and in the output layer, which scores every token at each step. Both grow in step with the vocabulary. There is also a data problem. Each extra token is rarer, so the model gets fewer examples from which to learn what it means.`,
    `The extreme case is a token that made it into the vocabulary but barely appears in model training data. Land and Bartolo studied these **under-trained tokens**, often called glitch tokens, and found them across many model families. They can cause strange output when they turn up in input. This happens because the tokeniser is usually built first, sometimes from a different mix of text than the model later learns from.`,
    `## Spelling and arithmetic`,
    `If "strawberry" arrives as two or three IDs, the model is not looking at ten letters. It has to have learned, from its training text, which letters each ID stands for. It often learns this imperfectly. Shin and Kaneko tested models on simple character level tasks and found that most failed at things people find easy, compared with their performance on token level tasks.`,
    `So treat counting letters, reversing strings, finding the fifth character or checking a length limit in characters as jobs for code. If a model can run code or call a tool, let it.`,
    `Numbers have a similar problem. Singh and Strouse note that GPT-3.5 and GPT-4 split numbers into chunks of one to three digits, from the left. In a sum, the chunks of two numbers then may not line up by place value: thousands in one can sit opposite hundreds in another. The authors forced grouping from the right by adding commas to the input, and reported large improvements. Their errors under the default splitting followed regular patterns, so the models were not simply guessing.`,
    `The effect shrank as models got larger, and newer tokenisers may split digits differently. The lesson is not that commas fix arithmetic. It is that the shape of the input changes the difficulty of the task, and that exact calculation belongs in a tool.`,
    `## Other languages and scripts`,
    `Start with bytes. Text is stored as UTF-8, where English letters take 1 byte and many other scripts take more.`,
    `\`\`\`python
for text in ["hello", "नमस्ते", "નમસ્તે", "🙂"]:
    print(repr(text), "code points:", len(text), "bytes:", len(text.encode("utf-8")))

data = "નમસ્તે".encode("utf-8")[:4]
print(repr(data.decode("utf-8", errors="replace")))
\`\`\``,
    `It prints:`,
    `\`\`\`text
'hello' code points: 5 bytes: 5
'नमस्ते' code points: 6 bytes: 18
'નમસ્તે' code points: 6 bytes: 18
'🙂' code points: 1 bytes: 4
'ન�'
\`\`\``,
    `The Hindi and Gujarati greetings are 6 code points (Unicode's numbered characters) but 18 bytes each. A byte level tokeniser starts from 18 units and only gets shorter where merges were learned. Merges are learned where the training text was plentiful, which mostly means English.`,
    `Petrov and coauthors measured this on FLORES-200, a set of 2,000 sentences translated by people into many languages, so the content is the same. They report a **premium**: tokens needed for a language divided by tokens needed for English. For the \`cl100k_base\` tokeniser (used by GPT-4 and the original ChatGPT), the premium was 4.79 for Hindi, 5.84 for Bengali, 7.69 for Gujarati and 15.05 for Shan, a language of Myanmar. Arabic was about 3 and Italian 1.64.`,
    `A premium of 7.69 means that the same sentence costs about eight times as many input tokens in Gujarati as in English. Ahia and coauthors studied 22 languages through a commercial API and reached a related conclusion: speakers of many supported languages paid more and got worse results.`,
    `Those figures are for particular tokenisers at a particular time. OpenAI's own counting guide shows one Japanese phrase taking 14 tokens under an old encoding, 9 under \`cl100k_base\` and 8 under the newer \`o200k_base\`. Things have improved, but do not assume they are equal. Count with samples in the languages your users write.`,
    `The fifth line of output shows another trap. I took the first 4 bytes of the Gujarati word: one whole letter (3 bytes) and a third of the next. Decoding gives a replacement character. A single token can end in the middle of a character in the same way, which matters when you display streamed output one token at a time.`,
    `## Special tokens`,
    `Models also use **special tokens**, IDs that mark structure and do not stand for ordinary text: end of document, start of a chat turn, and so on. Their printed forms look like \`<|endoftext|>\`.`,
    `Suppose a user pastes that string into a form. If your code turns it into the real special ID, the user has inserted a document boundary or a fake turn into your prompt. The \`tiktoken\` library guards against this: by default \`encode\` raises a \`ValueError\` when input contains the text of a special token. You can allow named tokens with \`allowed_special\`, or treat everything as plain text with \`encode_ordinary\`.`,
    `Other libraries have other defaults, so check yours. The rule is the same everywhere: your template code may emit special tokens, and user content may not. Also test what your service does with such a string. An unhandled exception there is an easy way for one odd document to break a batch job.`,
    `## Counting and truncating in practice`,
    `Count with the tokeniser that matches the model. A rule such as "four characters per token" is only a rough guess for English, and the premiums above show how far it can miss. Changing model version can change the tokeniser too.`,
    `Count the whole request, not only the user's text. Chat formats add tokens around each message, and tool definitions are input as well. OpenAI's guide shows the extra tokens per message and says its helper gives estimates that may change between models. Where a provider offers a counting endpoint, use it, and read the actual usage figures that come back with each response.`,
    `When text is too long, decide what to keep. Cutting the end can remove the question. Cutting the start can remove the instructions. Trim the least important part, for example old history or lower ranked search results, and drop whole items where possible. If you must cut inside a document, cut at paragraph or character boundaries, never at an arbitrary byte.`,
    `\`\`\`python
def truncate_middle(tokens, budget, keep_head):
    """Keep the start and the end, drop the middle."""
    if len(tokens) <= budget:
        return tokens
    tail = budget - keep_head
    return tokens[:keep_head] + (tokens[-tail:] if tail else [])

ids = list("નમસ્તે".encode("utf-8"))          # byte tokens, the worst case
cut = bytes(truncate_middle(ids, 8, 4))
print(len(ids), cut.decode("utf-8", errors="replace"))
assert truncate_middle(list(range(10)), 4, 4) == [0, 1, 2, 3]
\`\`\``,
    `This prints \`18 ન�ે\`. The budget of 8 byte tokens split two characters and left damage in the middle. Real tokens are longer than one byte, but the same failure happens at their edges. Decode your cut text, check for the replacement character \`�\`, and move the boundary if you find one.`,
    `A short test set pays for itself: one long English document, one in a non-Latin script, one full of numbers, one containing special token text and one with emoji. Run it through your counting and truncation code whenever you change model.`,
  ],
  sources: [
    { title: 'Sennrich et al., Neural Machine Translation of Rare Words with Subword Units', url: 'https://arxiv.org/abs/1508.07909' },
    { title: 'Petrov et al., Language Model Tokenizers Introduce Unfairness Between Languages', url: 'https://arxiv.org/abs/2305.15425' },
    { title: 'Ahia et al., Do All Languages Cost the Same?', url: 'https://arxiv.org/abs/2305.13707' },
    { title: 'Singh and Strouse, Tokenization counts: arithmetic in frontier LLMs', url: 'https://arxiv.org/abs/2402.14903' },
    { title: 'Shin and Kaneko, LLMs Lack Understanding of Character Composition of Words', url: 'https://arxiv.org/abs/2405.11357' },
    { title: 'OpenAI Cookbook, How to count tokens with tiktoken', url: 'https://developers.openai.com/cookbook/examples/how_to_count_tokens_with_tiktoken' },
    { title: 'tiktoken source, core.py', url: 'https://github.com/openai/tiktoken/blob/main/tiktoken/core.py' },
    { title: 'Land and Bartolo, Fishing for Magikarp: under-trained tokens', url: 'https://arxiv.org/abs/2405.05417' },
  ],
};

export default post;
