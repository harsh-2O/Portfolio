import type { BlogPost } from '../../types';

const post: BlogPost = {
  id: 8,
  title: 'What embedding similarity really measures',
  subtitle: 'You will understand where a similarity score comes from, what it can tell you, and how to test whether it serves your task.',
  date: 'Dec 2026',
  readTime: '8 min',
  tags: ['Embeddings', 'Retrieval', 'NLP', 'Evaluation'],
  accent: '#0071e3',
  excerpt: 'An embedding score reports closeness under whatever the training data rewarded. That is often related to what you want, and often not the same thing.',
  highlights: [
    'A similarity score reflects the pairs a model was trained to pull together, not a general measure of meaning.',
    'Cosine similarity and dot product give the same ranking only when the vectors have length 1.',
    'A passage can be very similar to a question without answering it, and negations and identifiers are common failure points.',
    'Truncating a vector works well only if the model was trained for it, and you should normalise again afterwards.',
    'A small set of queries with a right passage and a tempting wrong one tells you more about your task than a leaderboard.',
  ],
  content: [
    'An embedding model turns a piece of text into a list of numbers, and a similarity function turns two such lists into one score. The score is easy to compute and easy to over-read, so it pays to know what produced it.',

    '## Vectors from counting',
    'The oldest idea here is that words used in similar places tend to mean related things. You can act on it with nothing but counting. For each word, record which other words appear near it. That row of counts is already a vector.',
    'Raw counts are dominated by frequent words such as "the". A common fix is **pointwise mutual information** (PMI): the log of how much more often two words occur together than they would by chance. Positive PMI (PPMI) sets negative values and unseen pairs to zero. The snippet below builds PPMI vectors from six sentences and compares rows with cosine similarity, which is explained in the next section.',
    `\`\`\`python
from math import log2, sqrt
from collections import Counter

corpus = [
    "the cat drinks milk", "the dog drinks water",
    "the cat chases the mouse", "the dog chases the ball",
    "she reads the report", "he reads the paper",
]
pairs = Counter()
for line in corpus:
    words = line.split()
    for i, w in enumerate(words):
        for j in range(max(0, i - 2), min(len(words), i + 3)):
            if i != j:
                pairs[w, words[j]] += 1

total = sum(pairs.values())
word = Counter()
for (w, c), n in pairs.items():
    word[w] += n
vocab = sorted(word)

def ppmi(w, c):
    n = pairs[w, c]
    return max(0.0, log2(n * total / (word[w] * word[c]))) if n else 0.0

vec = {w: [ppmi(w, c) for c in vocab] for w in vocab}

def cos(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (sqrt(sum(x * x for x in a)) * sqrt(sum(y * y for y in b)))

for a, b in [("cat", "dog"), ("cat", "report"), ("report", "paper"), ("milk", "water")]:
    print(a, b, round(cos(vec[a], vec[b]), 2))
\`\`\``,
    'Running this prints 0.21 for cat and dog, 0.08 for cat and report, 1.0 for report and paper, and 0.5 for milk and water. The third number is the interesting one. "Report" and "paper" get a perfect score because in this corpus they appear in exactly the same contexts. The method has no idea whether they are synonyms, opposites or two unrelated things that happen to fit the same slot. With more text the vectors separate better, but the thing being measured stays the same: shared context.',
    'This matters beyond the toy. Neural word embeddings such as word2vec, described by Mikolov and colleagues in 2013, learn short dense vectors by predicting surrounding words. Levy and Goldberg showed in 2014 that one popular version of it (skip-gram with negative sampling) is implicitly factorising a word by context matrix of PMI values, shifted by a constant. The neural method and the counting method are close relatives.',

    '## Cosine and dot product by hand',
    'The **dot product** multiplies two vectors position by position and adds the results. **Cosine similarity** is the dot product divided by both vector lengths, so it only sees direction. Take a query q = (3, 4) and two documents a = (6, 8) and b = (12, 5).',
    '- The dot product of q and a is 3*6 + 4*8 = 50. The dot product of q and b is 3*12 + 4*5 = 56.\n- The length of q is 5, of a is 10, of b is 13.\n- Cosine for a is 50 / (5 * 10) = 1.0. Cosine for b is 56 / (5 * 13) = 0.862.',
    'The two functions disagree. Dot product ranks b first. Cosine ranks a first, because a points in exactly the same direction as q. Add a third document c = (20, 5): its dot product is 80, the highest of the three, while its cosine is 0.776, the lowest. Dot product rewards long vectors.',
    'If you scale every vector to length 1 first, the two become the same number, and Euclidean distance gives the same ranking too. So the practical rule is to use the function the model was trained with. Read the model card. If the model emits normalised vectors, the choice is only about speed and convenience in your database. If it does not, vector length may carry information the training used, and normalising could throw it away.',
    'Cosine is also not automatically meaningful. A 2024 paper by Steck, Ekanadham and Kallus studied embeddings from regularised linear models, where the maths can be worked out exactly, and showed that cosine similarity can yield arbitrary results there, depending on choices that do not change the model predictions. They argue the same caution applies to deep models, where it is harder to check. Treat scores as useful for ranking within one model, and never compare raw scores across models.',

    '## What contrastive training rewards',
    'Modern text embedding models are usually transformers that have been trained further with a **contrastive** objective: show the model pairs that belong together (positives) and pairs that do not (negatives), then push the first closer and the second apart. The geometry is whatever satisfies those pairs.',
    'Sentence-BERT, from Reimers and Gurevych in 2019, showed why you want one vector per text. A standard BERT model has to read both sentences of a pair together, so finding the most similar pair among 10,000 sentences takes about 50 million model runs, which they put at about 65 hours. Encoding each sentence once and comparing vectors cut that to about 5 seconds. The price is that each text is compressed before the model knows what it will be compared with.',
    'SimCSE, from Gao, Yao and Chen in 2021, makes the choice of pairs very visible. In its unsupervised form, the same sentence is passed through the model twice, and random dropout (switching off parts of the network during training) makes the two outputs slightly different. Those two are the positive pair. Other sentences in the batch are negatives. In its supervised form it uses sentence pairs labelled for logical relation: an entailed sentence is a positive and a contradicting sentence is a hard negative. The two versions therefore learn different ideas of "close" from the same base model.',
    'So when a vendor says a model was trained for retrieval, the useful question is: which pairs? Search queries with clicked pages, questions with answer passages, titles with article bodies and duplicate forum posts each teach a different notion of similarity.',

    '## Similar is not the same as answering',
    'Suppose a user asks "how do I reset my password". A stored passage that says "How do I reset my password?" is about as similar as text can be, and useless as an answer. A passage that says "Open Settings and choose Reset" is what you want, though it shares little surface wording with the question.',
    'Models trained on question and answer pairs handle this better than models trained on paraphrases, because the training rewards the answer and not the echo. Some providers expose this as separate query and document modes or as text prefixes. If your model documents one, use it: leaving out an expected prefix is a quiet bug that lowers quality without raising any error.',

    '## Negation and exact identifiers',
    '"Locked files can be deleted" and "Locked files cannot be deleted" differ by three letters and mean opposite things. They share a topic, a vocabulary and a sentence shape, which is most of what a single vector tends to encode.',
    'This has been measured. NevIR, a 2023 benchmark by Weller, Lawrie and Van Durme, asks retrieval models to rank two documents that differ only by a negation. Many models, including strong ones at the time, did no better than random ordering. Cross-encoders (models that read the query and document together) did best, while bi-encoders (one vector each) and sparse neural models did worst. Training on contrastive negation data helped but left a large gap to human performance. Newer models may do better, which is a reason to test and not to assume.',
    'Identifiers fail for a related reason. "E1042" and "E1043" are nearly the same string, and a model has little reason to know that the final digit changes everything. The same goes for version numbers, part codes, function names and dates. Keyword search matches the exact token or does not, which is why many systems run it alongside vector search. Metadata filters are better still when the identifier can be extracted into a field.',

    '## Cutting dimensions safely',
    'Shorter vectors take less memory and are faster to search. With an ordinary model you cannot assume the first 256 numbers are a good summary of all 1536, because nothing during training asked them to be.',
    '**Matryoshka representation learning** (Kusupati and colleagues, 2022) asks for exactly that. During training the loss is computed on several prefixes of the same vector (the first 8 numbers, the first 16, and so on up to the full size in their image model) and the losses are added. Each prefix is forced to work on its own, like nested dolls. The paper reports image classification with embeddings up to 14 times smaller at the same accuracy.',
    'OpenAI documents a `dimensions` parameter for its text-embedding-3 models, whose default sizes are 1536 (small) and 3072 (large). If you shorten a vector yourself instead, their guide says to normalise it again. The reason is visible with small numbers: (0.6, 0.0, 0.8) has length 1, but its first two entries have length 0.6. A dot product against unnormalised prefixes would penalise whichever documents happened to keep more of their weight in the discarded tail. Also re-run your evaluation at the smaller size, because the loss in quality depends on your data.',

    '## Testing on your own data',
    'Public benchmarks help you make a shortlist. MTEB, introduced in 2022, covered 8 task types and 58 datasets, compared 33 models, and found that no single method led on every task. Your documents, with their jargon and identifiers, are one more task that the leaderboard did not include.',
    'A cheap first test uses triples: a query, a passage that answers it, and a passage that looks right and is wrong. The model passes a case if the right passage scores higher. Write cases for each failure you fear. The scorer below is a plain word overlap stand-in so the file runs with no dependencies. Replace it with your model.',
    `\`\`\`python
# Each test case: a query, the passage that answers it, and a tempting wrong one.
cases = [
    ("negation", "can I delete a locked file", "Locked files cannot be deleted.", "Locked files can be deleted."),
    ("identifier", "what does error E1042 mean", "E1042: the disk is full.", "E1043: the disk is read only."),
    ("answer", "how do I reset my password", "Open Settings and choose Reset.", "How do I reset my password?"),
]

def overlap(q, d):
    """Stand-in scorer. Replace with a call to your embedding model."""
    tokens = lambda s: set(s.lower().replace("?", "").replace(".", "").replace(":", "").split())
    a, b = tokens(q), tokens(d)
    return len(a & b) / (len(a) * len(b)) ** 0.5

def evaluate(score):
    for tag, q, good, bad in cases:
        margin = score(q, good) - score(q, bad)
        print(f"{tag:10} margin={margin:+.2f} {'pass' if margin > 0 else 'FAIL'}")

evaluate(overlap)
\`\`\``,
    'With the word overlap stand-in this prints a fail for negation with a margin of -0.18, a pass for the identifier case with +0.20, and a fail for the answer case with -0.82. That pattern is what you would expect from word matching: it can tell codes apart and is fooled by an echoed question. A real model will have its own pattern, and you want to see it before users do.',
    'Then grow the test. Collect 50 or so real queries, mark which passages answer each, and measure how often an answering passage appears in the top results when searched against your whole collection. Triples only tell you about the wrong answers you thought of; a full search finds the ones you did not.',
    'When two models are close on your set, look at the queries where they differ before you pick one. A single average hides whether one of them fails on a whole class of question, such as anything containing an error code.',
  ],
  sources: [
    { title: 'Mikolov et al., Distributed Representations of Words and Phrases and their Compositionality', url: 'https://arxiv.org/abs/1310.4546' },
    { title: 'Levy and Goldberg, Neural Word Embedding as Implicit Matrix Factorization', url: 'https://papers.nips.cc/paper_files/paper/2014/hash/b78666971ceae55a8e87efb7cbfd9ad4-Abstract.html' },
    { title: 'Reimers and Gurevych, Sentence-BERT', url: 'https://arxiv.org/abs/1908.10084' },
    { title: 'Gao, Yao and Chen, SimCSE', url: 'https://arxiv.org/abs/2104.08821' },
    { title: 'Steck, Ekanadham and Kallus, Is Cosine-Similarity of Embeddings Really About Similarity?', url: 'https://arxiv.org/abs/2403.05440' },
    { title: 'Weller, Lawrie and Van Durme, NevIR: Negation in Neural Information Retrieval', url: 'https://arxiv.org/abs/2305.07614' },
    { title: 'Kusupati et al., Matryoshka Representation Learning', url: 'https://arxiv.org/abs/2205.13147' },
    { title: 'OpenAI embeddings guide', url: 'https://developers.openai.com/api/docs/guides/embeddings' },
  ],
};

export default post;
