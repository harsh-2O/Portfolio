import type { BlogPost } from '../../types';

const post: BlogPost = {
  id: 10,
  title: 'A long context window still needs careful filling',
  subtitle: 'You will know how models degrade on long inputs, and how to decide what goes into a prompt and in what order.',
  date: 'Dec 2026',
  readTime: '7 min',
  tags: ['Context engineering', 'LLMs', 'Long context', 'RAG'],
  accent: '#0071e3',
  excerpt: 'A window that accepts hundreds of thousands of tokens does not promise that all of them are used equally well. Selection, order and cleanup still matter.',
  highlights: [
    'The advertised window is a limit on input size, not a promise of equal attention to every part of it.',
    'Simple needle tests overstate ability, because they let the model match words instead of reasoning.',
    'Related but wrong passages hurt more as inputs grow, so adding more retrieved text has a cost.',
    'Put long documents first and the question last, then check the effect on your own model.',
    'In long sessions, clear stale tool output, keep durable notes outside the window and treat summaries as lossy.',
  ],
  content: [
    'A **context window** is the amount of text, counted in tokens (word pieces), that a model can read in one request. Large windows tempt you to paste everything in and let the model sort it out. Sometimes that works well, and it helps to know when it does not.',

    'Two different limits get mixed up here. One is what the service will accept, which is a hard number. The other is how much the model can use well for your task, which is not printed anywhere. It depends on what the text is, how the question is worded and how much of the input resembles the answer without being it. The research below is mostly about the gap between the two.',

    '## Position effects',
    'The best known study is "Lost in the Middle" by Liu and colleagues, first released in 2023. They gave models a question plus a set of documents, one holding the answer and the rest not, and moved the answer around. Accuracy traced a U shape: highest with the answer near the start or the end, clearly worse in the middle. For GPT-3.5-Turbo on their question answering task, a middle position scored lower than giving no documents at all.',
    'They also tried repeating the question both before and after the data. That gave near perfect results on a synthetic key and value lookup task, but changed little on the multi-document questions. A fix that works on a toy can fail to carry over.',
    'Those models are old by now (GPT-3.5, Claude 1.3 and similar). Do not assume the same curve for a current model. Assume instead that position can matter, and measure it.',

    '## What needle tests show and hide',
    'A **needle in a haystack** test hides one fact inside long filler text and asks for it. It is cheap, and it catches gross failures. Passing it shows less than it seems.',
    'RULER, a 2024 benchmark from Hsieh and colleagues, added multiple needles, chains of facts to follow and aggregation across the text. Its 17 models scored nearly perfectly on the plain needle test, yet almost all dropped substantially on the broader tasks as inputs grew. Only about half kept satisfactory performance at 32K tokens, although all claimed at least that.',
    'NoLiMa (Modarressi and colleagues, 2025) removed another crutch: the question and the hidden fact share little wording, so the model cannot find it by matching words. All 13 models did well on short inputs and declined as inputs grew. At 32K tokens, 11 of them had fallen below half of their short input score.',
    'A basic needle harness is still a good first check, as long as you vary depth, length and the number of **distractors** (passages that look relevant and are wrong). The code takes any function from prompt to text. The stand-in model here sees only the first and last 2000 characters, so it is a caricature of position bias, not a simulation of a real model.',
    `\`\`\`python
import random

FILLER = "The committee reviewed routine items and adjourned."
NEEDLE = "The spare key for the archive room is kept in the blue cabinet."
DECOY = "The spare key for the boiler room is kept in the green drawer."
QUESTION = "Where is the spare key for the archive room?"

def haystack(n, depth, decoys=0, seed=0):
    """n filler sentences, needle at relative depth 0..1, decoys at random spots."""
    rng = random.Random(seed)
    lines = [FILLER] * n
    for _ in range(decoys):
        lines.insert(rng.randrange(len(lines) + 1), DECOY)
    lines.insert(round(depth * len(lines)), NEEDLE)
    return lines

def run(ask, sizes=(100, 1000), depths=(0.0, 0.5, 1.0), decoys=(0, 4), trials=5):
    for n in sizes:
        for k in decoys:
            for d in depths:
                hits = 0
                for seed in range(trials):
                    prompt = " ".join(haystack(n, d, k, seed)) + "\\n\\n" + QUESTION
                    hits += "blue cabinet" in ask(prompt).lower()
                print(f"n={n:5} decoys={k} depth={d:.1f} accuracy={hits / trials:.1f}")

def fake_model(prompt):
    """Stand-in that only sees the first and last 2000 characters. Replace it."""
    return prompt[:2000] + prompt[-2000:]

run(fake_model)
\`\`\``,
    'With the stand-in, every run at depth 0.0 or 1.0 prints accuracy 1.0 and every run at depth 0.5 prints 0.0, at both 100 and 1000 filler sentences. The decoys change nothing, because the stand-in does no reasoning. With a real model, replace `fake_model` with an API call, use filler that resembles your documents, and phrase some questions so they share no key words with the needle. Five trials per cell is thin, so raise it before trusting small gaps.',

    '## Distractors and similarity',
    'Irrelevant text is not neutral. Shi and colleagues (2023) added unneeded details to grade school arithmetic problems and saw accuracy fall sharply. Asking the model to ignore irrelevant information recovered some of it.',
    'A July 2025 technical report from Chroma tested 18 models and named the pattern of degrading quality "context rot". Even a single distractor lowered performance, and the effect grew with input length. When the question and the needle were less similar in wording, accuracy fell faster as inputs grew. One result surprised the authors: models did better when the surrounding sentences were shuffled than when they formed a logical flow. Chroma sells a vector database, so it has an interest in retrieval mattering. The findings are still consistent with the academic work above.',
    'The practical reading is that every extra retrieved passage has a price. If your top 5 passages hold the answer, passages 6 to 50 mostly add material that can mislead, and near misses (last year\'s policy, the other product\'s manual) are the worst kind.',

    'This also changes how to set k, the number of passages you retrieve. A larger k raises the chance that the evidence is present and raises the number of distractors along with it. Those pull in opposite directions, so the best value is found by measuring answer accuracy at several values of k, not by maximising recall alone.',

    '## Everything in the prompt, or retrieve',
    'Retrieval can lose too. Li and colleagues compared the two in 2024 across several datasets and found that long context, given enough budget, beat retrieval augmented generation (RAG) on average, while RAG was much cheaper. Their proposal, Self-Route, sends a query to RAG first and falls back to the full text when the model judges the retrieved passages insufficient.',
    'Cost follows input size. As a worked example with round numbers: if each request carries 200,000 tokens and you serve 1,000 requests, you process 200 million input tokens. Sending 4,000 retrieved tokens each time processes 4 million, which is 50 times less. Prompt caching can reduce the price of a repeated prefix, so check your provider pricing before deciding.',
    '- Put everything in when the material is moderate in size, stable across questions, and questions need the whole of it (summaries, consistency checks, "what changed").\n- Retrieve when the collection is large or changes often, when each question needs a small part, or when access rules differ by user.\n- Combine them when you can retrieve whole documents instead of fragments, so the model keeps local context without reading the entire collection.',

    'The choice also affects how you debug. With retrieval you can log which passages were sent and see that the evidence was missing. With everything in the prompt the evidence was certainly there, so a wrong answer tells you less about why. Asking for supporting quotes helps: you can check by string search that each quote exists in the source.',

    '## Ordering what you send',
    'Anthropic advises, for inputs of 20k tokens or more, putting long documents near the top and the question and instructions at the end, and reports quality gains of up to 30 percent in its tests. It also suggests wrapping each document in tags that name its source, and asking the model to quote the relevant parts before answering. This is vendor guidance for its own models, so treat the figure as a ceiling seen in some tests and not as what you will get.',
    'Within the documents, keep an order a reader could follow (by source, then by position) unless testing shows that putting the strongest passage first or last works better. Note the tension with the shuffling result: it came from a needle task and does not show that scrambled documents help real questions.',
    'Selection and ordering are separate steps. The function below picks passages by score within a token budget, drops duplicates that differ only in case or spacing, then restores reading order. Scores and token counts are given as input here. In a real system they come from your retriever and tokeniser.',
    `\`\`\`python
def pack(chunks, budget):
    """chunks: (score, tokens, source, position, text). Best first, within budget."""
    chosen, used, seen = [], 0, set()
    for score, tokens, source, pos, text in sorted(chunks, reverse=True):
        key = " ".join(text.lower().split())
        if key in seen or used + tokens > budget:
            continue
        seen.add(key)
        chosen.append((source, pos, text))
        used += tokens
    return sorted(chosen), used   # reading order: by source, then position

chunks = [
    (0.91, 300, "runbook", 4, "Rotate logs before restarting."),
    (0.88, 300, "runbook", 2, "Check free disk space first."),
    (0.87, 300, "wiki",    9, "check free disk space  first."),
    (0.55, 900, "chat",    1, "Long thread about an old outage."),
    (0.40, 200, "runbook", 7, "Page the owner if it still fails."),
]
selected, used = pack(chunks, budget=900)
for source, pos, text in selected:
    print(source, pos, text)
print("tokens used:", used)
\`\`\``,
    'It prints runbook passages 2, 4 and 7 and a total of 800 tokens. The wiki duplicate is dropped, and the 900 token chat thread is skipped because it would not fit, even though it scored above the last passage chosen.',

    '## Long sessions',
    'Agents that call tools fill the window as they work. File listings, logs and old search results stay there long after they stop being useful. Anthropic describes this as context rot too, and lists several remedies in an engineering article.',
    '- **Clear old tool results.** The raw output of a call made many steps ago can usually go, especially if it can be fetched again. The article calls this one of the safest, lightest forms of compaction.\n- **Compact.** Summarise the conversation as it nears the limit and continue in a fresh window.\n- **Keep notes outside the window.** A file of decisions and open tasks survives any reset.\n- **Use sub-agents.** A helper explores in its own window and returns only a condensed result.',
    'Summaries lose information, and you often learn what mattered only later. A summary that says "tests were failing" is much less useful than one that keeps the failing test name and the exact error line. Ask for identifiers, paths, numbers, decisions with their reasons, and open questions to be preserved word for word. Keep the full transcript on disk so a lost detail can be looked up.',

    '## A test to run this week',
    'Take 20 questions with known answers from your own material. Run each with only the gold passage, with the gold passage plus increasing numbers of near miss passages, and with the gold passage at the start, middle and end of the largest input you plan to send. The point where accuracy starts to fall is your working limit for that model and task, and it may be far below the advertised window. Run it again when you change models, because the curve belongs to the model.',
  ],
  sources: [
    { title: 'Liu et al., Lost in the Middle', url: 'https://arxiv.org/abs/2307.03172' },
    { title: 'Hsieh et al., RULER', url: 'https://arxiv.org/abs/2404.06654' },
    { title: 'Modarressi et al., NoLiMa', url: 'https://arxiv.org/abs/2502.05167' },
    { title: 'Shi et al., Large Language Models Can Be Easily Distracted by Irrelevant Context', url: 'https://arxiv.org/abs/2302.00093' },
    { title: 'Chroma, Context Rot technical report', url: 'https://www.trychroma.com/research/context-rot' },
    { title: 'Li et al., Retrieval Augmented Generation or Long-Context LLMs?', url: 'https://arxiv.org/abs/2407.16833' },
    { title: 'Anthropic, prompting best practices', url: 'https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices' },
    { title: 'Anthropic, effective context engineering for AI agents', url: 'https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents' },
  ],
};

export default post;
