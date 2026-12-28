import type { BlogPost } from '../../types';

const post: BlogPost = {
  id: 9,
  title: 'Measure retrieval before blaming the model',
  subtitle: 'You will be able to score a retriever with three standard metrics and tell its failures apart from the language model failures.',
  date: 'Dec 2026',
  readTime: '7 min',
  tags: ['RAG', 'Evaluation', 'Search', 'Python'],
  accent: '#0071e3',
  excerpt: 'A wrong answer from a retrieval system can start in two very different places. A small labelled set and a few lines of Python show which one.',
  highlights: [
    'Recall@k tells you whether the evidence reached the prompt, MRR how early the first hit came, and nDCG how good the whole ordering was.',
    'Reciprocal rank fusion combines keyword and vector results using ranks only, so their scores never need to be comparable.',
    'Fusion can score worse than one of its inputs on a given query, so measure it instead of assuming it helps.',
    'A reranker can only reorder what the first stage returned, so first stage recall sets its ceiling.',
    'Logging the retrieved ids next to each answer lets you classify every failure as retrieval or generation.',
  ],
  content: [
    'In retrieval augmented generation (RAG), a search step picks passages and a language model writes an answer from them. When the answer is wrong, the model gets the blame first, although it may never have seen the passage it needed. You can check that with arithmetic.',

    '## The smallest useful labelled set',
    'To measure retrieval you need queries and, for each one, the ids of the passages that should come back. In search evaluation these judgments are often called **qrels** (query relevance labels). They can be binary (relevant or not) or graded, for example 2 for "answers the question" and 1 for "useful background".',
    'Thirty to a hundred queries is enough to find large problems. That range is a rule of thumb, not a statistical guarantee: a difference of a few points on 50 queries can be noise. Draw queries from the places real questions show up, such as search logs, support threads or your own list of things the system must get right. Include queries with exact identifiers, queries phrased nothing like the documents, and queries that have no answer in the collection.',
    'Finding the relevant passages is the slow part. A practical method is **pooling**: run two or three different retrievers, merge their top results, and judge only those. You will miss passages that no retriever found, so your recall figures are optimistic. Add missed passages whenever you discover them.',

    'Write down the judging rule before you start. Decide whether a passage that answers half the question counts, and whether an outdated version of the right document counts. Two people with different rules will produce different scores for the same system. Judge passages by the ids your index uses, and remember that changing the chunking changes those ids. Labelling character spans in the source documents, then mapping them to chunks, survives a re-chunk.',

    '## Three metrics, by hand',
    'Take one query with three judged passages: d3 has grade 2, and d7 and d9 have grade 1. The system returns d1, d3, d5, d7, d2 in that order.',
    '**Recall@k** is the share of relevant passages found in the top k. Here d3 and d7 are in the top 5 and d9 is not, so recall@5 is 2/3. This is the first number to look at in RAG, because k is roughly how many passages you put in the prompt.',
    '**Reciprocal rank** is 1 divided by the position of the first relevant result. The first hit is d3 at position 2, so it is 0.5. Averaged over all queries it becomes **mean reciprocal rank** (MRR). It suits cases where one good passage is enough, and it ignores everything after the first hit.',
    '**nDCG** (normalised discounted cumulative gain) uses the grades. Each result contributes its grade divided by log2(position + 1), so later positions count for less. Here d3 gives 2 / log2(3) = 1.262 and d7 gives 1 / log2(5) = 0.431, for a DCG of 1.693. The ideal order (grades 2, 1, 1) would give 2 + 0.631 + 0.5 = 3.131. The ratio is 0.541.',
    'The idea comes from Järvelin and Kekäläinen, whose 2002 paper discounts from position b onward using a logarithm of base b. The log2(position + 1) form used here is a common variant. Tools differ in details like this, so compare numbers only when they came from the same code.',
    `\`\`\`python
from math import log2

# Judged relevance for one query: 2 = answers it, 1 = useful background
qrels = {"d3": 2, "d7": 1, "d9": 1}
ranking = ["d1", "d3", "d5", "d7", "d2"]

def recall_at_k(ranking, qrels, k):
    return len(set(ranking[:k]) & set(qrels)) / len(qrels)

def reciprocal_rank(ranking, qrels):
    for i, d in enumerate(ranking, 1):
        if d in qrels:
            return 1 / i
    return 0.0

def dcg(gains):
    return sum(g / log2(i + 1) for i, g in enumerate(gains, 1))

def ndcg_at_k(ranking, qrels, k):
    got = [qrels.get(d, 0) for d in ranking[:k]]
    ideal = sorted(qrels.values(), reverse=True)[:k]
    return dcg(got) / dcg(ideal)

print("recall@5", round(recall_at_k(ranking, qrels, 5), 3))
print("rr      ", round(reciprocal_rank(ranking, qrels), 3))
print("dcg@5   ", round(dcg([qrels.get(d, 0) for d in ranking[:5]]), 3))
print("idcg@5  ", round(dcg(sorted(qrels.values(), reverse=True)), 3))
print("ndcg@5  ", round(ndcg_at_k(ranking, qrels, 5), 3))
\`\`\``,
    'Running it prints recall@5 0.667, reciprocal rank 0.5, DCG 1.693, ideal DCG 3.131 and nDCG 0.541, matching the hand calculation.',

    '## Keyword and vector search together',
    '**BM25** is the standard keyword ranking function. It rewards documents that contain the query words, gives rare words more weight, lets repeated words count with diminishing returns, and corrects for document length. Two settings control it: k1 for how fast repeats saturate and b for how strongly length is penalised. Robertson and Zaragoza report that values with b between 0.5 and 0.8 and k1 between 1.2 and 2 are reasonably good in many circumstances.',
    '**Dense** retrieval compares embedding vectors, so it can match text that shares meaning but no words. The two miss different things, which is the argument for running both. The BEIR benchmark, which tested 10 systems on 18 datasets, also found BM25 to be a robust baseline on data the models had not been trained for. Always include it.',
    'Their scores are on unrelated scales, so adding them is meaningless. **Reciprocal rank fusion** (RRF) throws the scores away. Each list gives a document 1 / (k + rank), and the contributions are summed. A document ranked first in one list and second in the other gets 1/61 + 1/62, about 0.0325, with k = 60. Cormack, Clarke and Büttcher fixed k at 60 in a pilot study and reported that the choice was not critical. Elasticsearch uses 60 as its default too.',
    'The snippet implements BM25 and RRF in the standard library. The dense rankings are written by hand as a stand-in, so read them as an illustration of the plumbing, not as evidence about any model.',
    `\`\`\`python
from math import log
from collections import Counter

docs = {
    "d1": "restart the worker service after changing its config",
    "d2": "error E1042 means the disk volume is full",
    "d3": "free space by rotating and compressing old logs",
    "d4": "error E1043 means the volume is mounted read only",
    "d5": "how to request access to the dashboard",
    "d6": "the service will not start when storage runs out",
}
qrels = {
    "what is error E1042": {"d2"},
    "no room left on the machine": {"d2", "d3", "d6"},
}
# Stand-in for a dense retriever: hand-written rankings, NOT model output.
dense = {
    "what is error E1042": ["d4", "d2", "d1", "d6", "d3"],
    "no room left on the machine": ["d6", "d3", "d5", "d2", "d1"],
}

tok = {d: t.lower().split() for d, t in docs.items()}
avg_len = sum(map(len, tok.values())) / len(tok)
df = Counter(w for t in tok.values() for w in set(t))

def bm25(query, k1=1.2, b=0.75):
    scores = {}
    for d, words in tok.items():
        tf, s = Counter(words), 0.0
        for w in query.lower().split():
            if tf[w]:
                idf = log(1 + (len(tok) - df[w] + 0.5) / (df[w] + 0.5))
                norm = k1 * (1 - b + b * len(words) / avg_len)
                s += idf * tf[w] * (k1 + 1) / (tf[w] + norm)
        if s > 0:
            scores[d] = s
    return sorted(scores, key=scores.get, reverse=True)

def rrf(rankings, k=60):
    scores = Counter()
    for r in rankings:
        for rank, d in enumerate(r, 1):
            scores[d] += 1 / (k + rank)
    return [d for d, _ in scores.most_common()]

def recall(r, rel, k=3):
    return len(set(r[:k]) & rel) / len(rel)

for q, rel in qrels.items():
    lex = bm25(q)
    fused = rrf([lex, dense[q]])
    print(q)
    for name, r in [("bm25", lex), ("dense", dense[q]), ("rrf", fused)]:
        print(f"  {name:5} {r[:3]} recall@3={recall(r, rel):.2f}")
\`\`\``,
    'For "what is error E1042", all three methods reach recall@3 of 1.0, but dense puts d4 (the E1043 passage) first while BM25 and the fused list put d2 first. For "no room left on the machine", BM25 scores 0.33, dense 0.67 and the fused list 0.33. Fusion made that query worse than dense alone.',
    'The reason is worth seeing. The words "the" and "to" let BM25 rank an unrelated access request page first, and RRF treats a confident list and a junk list as equally trustworthy. A real tokeniser with stop word handling would reduce this, but the general point holds: fusion averages opinions. Measure it per query type, and consider weighting the lists or raising the cutoff before fusing.',

    'Running both retrievers also gives you a diagnostic for free. Queries that only BM25 answers tend to point at identifiers and rare terms. Queries that only dense retrieval answers tend to point at paraphrase. Queries that neither answers are the ones to read one by one, because the cause is often upstream: the passage is missing, or the question needs information spread over several documents.',

    '## Where a reranker fits',
    'A **reranker** is usually a cross-encoder: it reads the query and one passage together and outputs a relevance score. That is more accurate than comparing two vectors made separately, and far more expensive, since it runs once per pair at query time. So the usual design retrieves, say, 50 to 100 candidates cheaply and reranks only those.',
    'Nogueira and Cho showed in 2019 that reranking with BERT beat the previous best system on the MS MARCO passage task by 27 percent (relative) in MRR@10. BEIR likewise found reranking and late interaction models best on average, at high computational cost. Both are results on particular datasets.',
    'A reranker cannot recover a passage the first stage missed. So measure recall@50 (or whatever your candidate count is) on the first stage, then nDCG or recall@5 after reranking. Low first stage recall means fixing chunking, queries or retrievers. High first stage recall with a poor top 5 is the case where a reranker earns its latency.',

    '## Retrieval failure or generation failure',
    'For each test query, keep three things: the ids of the gold passages, the ids that actually went into the prompt, and whether the final answer was correct. Actually in the prompt matters, because truncation and deduplication happen after search. A few lines then sort the outcomes.',
    `\`\`\`python
def diagnose(gold, retrieved, correct):
    """gold: ids that answer the question. retrieved: ids placed in the prompt."""
    if correct:
        return "ok" if gold & retrieved else "right without evidence"
    if not gold & retrieved:
        return "retrieval miss"
    if not gold <= retrieved:
        return "partial retrieval"
    return "generation error"

rows = [
    ({"d2"}, {"d2", "d4"}, True),
    ({"d2", "d3"}, {"d2", "d5"}, False),
    ({"d6"}, {"d1", "d5"}, False),
    ({"d3"}, {"d3", "d4"}, False),
    ({"d7"}, {"d1"}, True),
]
for row in rows:
    print(diagnose(*row))
\`\`\``,
    'On the five sample rows it prints ok, partial retrieval, retrieval miss, generation error and right without evidence. Each calls for different work.',
    '- **Retrieval miss**: check the index first. Was the passage ever indexed, and did chunking cut the answer in half?\n- **Partial retrieval**: the question needs several passages. Raise k, or split the question into parts.\n- **Generation error**: the evidence was there. Inspect ordering, prompt wording, conflicting passages and the model itself.\n- **Right without evidence**: the model knew it or guessed. It will not stay right when your documents differ from its training data.',
    'A quick experiment separates the two sides. Put the gold passages straight into the prompt and run the same questions. The score you get is roughly the best your current prompt and model can do. If it is high and the live system is low, work on retrieval.',
    'Grading answers is its own problem. Exact string checks work for codes and numbers. A second model can judge free text, but it makes mistakes, so read a sample of its verdicts yourself. RAGChecker, a 2024 research framework, goes further with separate diagnostic scores for the retrieval and generation modules, and is worth reading once the simple table stops being enough.',

    '## Keeping the numbers useful',
    'Store the labelled set next to the code and run it on every change to chunk size, embedding model, k or prompt. Report results by query type, since an average can stay flat while identifier queries collapse and paraphrase queries improve. For unanswerable queries, recall is undefined, so score them separately on whether the system says it does not know.',
    'Change one thing at a time and record the per query results, not only the mean. With a set this small, the list of queries that flipped from hit to miss tells you more than a change in the third decimal place. Keep a few queries aside that you never tune against, so you can check that gains carry over.',
  ],
  sources: [
    { title: 'Järvelin and Kekäläinen, Cumulated gain based evaluation of IR techniques', url: 'https://trepo.tuni.fi/bitstream/10024/65718/1/cumulated_gain_based_indicators_2002.pdf' },
    { title: 'Robertson and Zaragoza, The Probabilistic Relevance Framework: BM25 and Beyond', url: 'https://staff.city.ac.uk/~sbrp622/papers/foundations_bm25_review.pdf' },
    { title: 'Cormack, Clarke and Büttcher, Reciprocal Rank Fusion', url: 'https://cormack.uwaterloo.ca/cormacksigir09-rrf.pdf' },
    { title: 'Elasticsearch reference, reciprocal rank fusion', url: 'https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion' },
    { title: 'Thakur et al., BEIR benchmark', url: 'https://arxiv.org/abs/2104.08663' },
    { title: 'Nogueira and Cho, Passage Re-ranking with BERT', url: 'https://arxiv.org/abs/1901.04085' },
    { title: 'Ru et al., RAGChecker', url: 'https://arxiv.org/abs/2408.08067' },
  ],
};

export default post;
