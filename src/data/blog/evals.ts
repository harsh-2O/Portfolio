import type { BlogPost } from '../../types';

const post: BlogPost = {
  id: 13,
  title: 'Evals for people who write tests',
  subtitle: 'How to test a system whose output varies, and how to check that the thing doing the grading can be trusted.',
  date: 'Dec 2026',
  readTime: '7 min',
  tags: ['Evals', 'Testing', 'LLM judges', 'Statistics'],
  accent: '#0071e3',
  excerpt: 'An eval is a test suite that reports rates instead of a green tick. Here is how to build a first one, grade it and read the numbers without fooling yourself.',
  highlights: [
    'Start with 30 to 50 cases taken from real failures, and grade with plain code wherever a rule can decide.',
    'An LLM judge can be swayed by answer order, length and its own writing style, so it needs its own test.',
    'A judge can agree with a person 77.5% of the time and still have a Cohen\'s kappa of only 0.39.',
    'A score of 34 out of 40 has a 95% interval of roughly 71% to 93%, too wide to show a small improvement.',
    'Keep regression cases that should always pass apart from capability cases that show what still fails.',
  ],
  content: [
    'A unit test says that a function returned the right value. An **eval** says how often a system built on a model does the right thing. If you already write tests, you have most of the habits you need, plus a few that will mislead you.',

    '## Where the testing instinct breaks',

    'A unit test assumes that the same input gives the same output and that one output is correct. Model output breaks both assumptions. The same prompt can produce different text on two calls, and many different texts can be acceptable answers. So an assertion on an exact string fails for good answers, and a single passing run proves little.',

    'Three changes follow. Grade a **property** of the output, such as "names the right date" or "refuses to guess", and ignore the wording. Run important cases several times and record a fraction. And treat the total as a measurement with uncertainty, the way you would treat a latency benchmark.',

    'The thing under test also changes for reasons outside your diff. A new model version, an edited prompt or a different retrieval index can move results everywhere at once. That is what the suite is for: without it, each such change is judged by trying a few inputs and hoping.',

    '## Build the first set from failures',

    'Anthropic suggests starting with 20 to 50 simple tasks drawn from real failures. Aim for 30 to 50. Early in a project, changes tend to have large effects, so a small set can see them.',

    'Real failures mean bug reports, rejected outputs and the inputs you already retry by hand after every change. Invented cases mostly test what you thought of, and you already handled that. For each case, store the input, what a good answer must do, where the case came from and a tag. Then check the case itself: two competent people should agree on whether a given answer passes. If they cannot, the requirement is unclear and no grader will rescue it.',

    'Cover both directions. If a case checks that the system says it does not know, add one where it does know. Otherwise a system that always refuses looks cautious and scores well.',

    '## Code graders first',

    'A **grader** takes an output and returns a verdict. A code grader does it with ordinary code: parse the JSON, compare a number, check that a file exists, run the unit tests on generated code, query the database for the expected row. It is fast, cheap and repeatable. It is also brittle when the property is loose, since a correct date in an unexpected format counts as a failure. Grade the outcome where you can, not the route taken to it.',

    'Here is a complete runner. The system under test is a **stand-in** that is flaky on purpose, so the example runs without a model.',

    `\`\`\`python
import json

def must_be_json_with(keys):
    def grade(out):
        try:
            data = json.loads(out)
        except ValueError:
            return False
        return isinstance(data, dict) and set(keys) <= set(data)
    return grade

CASES = [
    {"id": "date-iso", "set": "regression", "input": "due 3 March 2027",
     "grade": lambda out: "2027-03-03" in out},
    {"id": "json-shape", "set": "regression", "input": "extract the invoice",
     "grade": must_be_json_with(["total", "currency"])},
    {"id": "no-guess", "set": "capability", "input": "due next Friday",
     "grade": lambda out: "unknown" in out.lower()},
]

def fake_system(text):
    """STAND-IN for the model under test, deliberately flaky on one case."""
    fake_system.calls += 1
    if "invoice" in text:
        return '{"total": 12, "currency": "EUR"}'
    if "March" in text:
        return "2027-03-03" if fake_system.calls % 4 else "3/3/27"
    return "2027-01-08"
fake_system.calls = 0

def run(cases, system, trials=5):
    for c in cases:
        wins = sum(c["grade"](system(c["input"])) for _ in range(trials))
        print(f'{c["set"]:11} {c["id"]:11} {wins}/{trials}')

run(CASES, fake_system)
\`\`\``,

    `\`\`\`text
regression  date-iso    4/5
regression  json-shape  5/5
capability  no-guess    0/5
\`\`\``,

    'A boolean would have hidden the first row. The case passes 4 times in 5, which is a real property of the system and worth knowing. The last row is a capability the stand-in lacks entirely: it invents a date where it should say it does not know.',

    '## Model graders and their known biases',

    'Some properties resist code: whether a reply answers the question, or whether a summary omits the main point. A **model grader**, often called an LLM judge, is a second model given the input, the output and a rubric. It handles nuance, costs more and is itself a variable component. The research on its failures is worth reading before you trust one.',

    'The MT-Bench paper (Zheng and others, 2023) found that a strong judge could agree with human preferences over 80% of the time, about as often as humans agreed with each other. It also measured biases. The figures below come from models of that period, so expect different sizes today and check for the same shapes.',

    `- **Position.** When the two answers were swapped, GPT-4 gave a consistent verdict only 65% of the time, GPT-3.5 46% and Claude-v1 24%. Wang and others showed that changing order alone could make Vicuna-13B beat ChatGPT on 66 of 80 queries, with ChatGPT as judge.
- **Length.** Padding an answer with a rephrased copy of its own list fooled Claude-v1 and GPT-3.5 in 91% of 23 cases, and GPT-4 in 9%. A later study fitted a correction for length to the AlpacaEval benchmark, and its rank correlation with Chatbot Arena, a ranking built from human votes, rose from 0.94 to 0.98.
- **Self-preference.** Panickssery and others found that models can recognise their own writing better than chance, and that stronger self-recognition goes with stronger preference for it. The MT-Bench authors saw hints of this too but judged their data too limited to conclude it.`,

    'The defences are cheap. Show one answer at a time against a specific rubric when you can. When you must compare two, run both orders and count a win only if the same answer wins twice. Ask separate questions for separate qualities, not one overall score. Let the judge answer "unknown" so that it is not forced to guess. Give it a reference answer for anything with a right answer: in the MT-Bench math examples, that cut judging failures from 14 of 20 to 3 of 20.',

    '## Check the judge against people',

    'A judge is a classifier, so test it like one. Label 40 or more outputs yourself, run the judge on the same outputs and compare. Include plenty of bad ones. Raw agreement is not enough, because two graders who both say "pass" most of the time agree often by luck.',

    '**Cohen\'s kappa** corrects for that. It is (po - pe) / (1 - pe), where po is the observed agreement and pe is the agreement expected if both graders labelled at random with their own pass rates. Take these 40 results:',

    `- Person pass, judge pass: 26
- Person pass, judge fail: 2
- Person fail, judge pass: 7
- Person fail, judge fail: 5`,

    'Observed agreement is (26 + 5) / 40 = 0.775. The person passed 28 of 40 (0.7). The judge passed 33 of 40 (0.825). Chance agreement is 0.7 × 0.825 for both passing, plus 0.3 × 0.175 for both failing: 0.5775 + 0.0525 = 0.63. Kappa is (0.775 - 0.63) / (1 - 0.63) = 0.145 / 0.37 = 0.39.',

    `\`\`\`python
def kappa(pairs):
    n = len(pairs)
    po = sum(h == j for h, j in pairs) / n
    labels = {x for pair in pairs for x in pair}
    pe = sum((sum(h == c for h, _ in pairs) / n) *
             (sum(j == c for _, j in pairs) / n) for c in labels)
    return po, pe, (po - pe) / (1 - pe)

# (human label, judge label) for 40 answers
pairs = ([("pass", "pass")] * 26 + [("pass", "fail")] * 2 +
         [("fail", "pass")] * 7 + [("fail", "fail")] * 5)
print("po=%.3f pe=%.3f kappa=%.3f" % kappa(pairs))

lazy = [(h, "pass") for h, _ in pairs]
print("always-pass judge: po=%.3f pe=%.3f kappa=%.3f" % kappa(lazy))

caught = sum(h == j == "fail" for h, j in pairs)
print("failures caught:", caught, "of", sum(h == "fail" for h, _ in pairs))
\`\`\``,

    `\`\`\`text
po=0.775 pe=0.630 kappa=0.392
always-pass judge: po=0.700 pe=0.700 kappa=0.000
failures caught: 5 of 12
\`\`\``,

    'A judge that passes everything agrees 70% of the time and has a kappa of 0. The real judge does better than that, but it caught only 5 of the 12 failures. For a grader meant to find failures, that last figure is the one to act on. Read the 7 disagreements, fix the rubric, and then check against fresh labels, since a rubric tuned on 40 examples will flatter itself on those 40.',

    'Kappa has a well-known scale from Landis and Koch that would call 0.39 "fair". Treat such bands as convention. The authors offered no evidence for the cut points, and kappa shifts with how common each label is. Report it next to the raw table.',

    '## How much can 40 cases tell you',

    'Suppose 34 of 40 cases pass, a score of 85%. Those cases are a sample of possible inputs. A **95% confidence interval** is a range built by a method that captures the true rate in about 95% of repeated samples. The Wilson method behaves well for small sets, and the NIST handbook gives its formula.',

    'With p = 0.85, n = 40 and z = 1.96: the centre is (p + z²/2n) / (1 + z²/n) = (0.85 + 0.048) / 1.096 = 0.819. The half width is z × sqrt(p(1-p)/n + z²/4n²) / (1 + z²/n) = 1.96 × 0.0615 / 1.096 = 0.110. The interval is 0.819 plus or minus 0.110, so 0.709 to 0.929.',

    `\`\`\`python
from math import sqrt, comb

def wilson(k, n, z=1.96):
    p = k / n
    d = 1 + z * z / n
    mid = (p + z * z / (2 * n)) / d
    half = z * sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return mid - half, mid + half

for k, n in [(34, 40), (38, 40), (40, 40), (170, 200), (850, 1000)]:
    lo, hi = wilson(k, n)
    print(f"{k}/{n}: {lo:.3f} to {hi:.3f}")

def sign_test(fixed, broke):
    """Two-sided exact test on the cases whose result changed."""
    n, k = fixed + broke, min(fixed, broke)
    return min(1.0, 2 * sum(comb(n, i) for i in range(k + 1)) / 2 ** n)

for fixed, broke in [(4, 0), (6, 2), (6, 0)]:
    print(fixed, broke, round(sign_test(fixed, broke), 3))
\`\`\``,

    `\`\`\`text
34/40: 0.709 to 0.929
38/40: 0.835 to 0.986
40/40: 0.912 to 1.000
170/200: 0.794 to 0.893
850/1000: 0.827 to 0.871
4 0 0.125
6 2 0.289
6 0 0.031
\`\`\``,

    'A 40 out of 40 still allows a true rate near 91%. To narrow 85% to about plus or minus 2 points you need around 1,000 cases. Repeating one case five times does not give you five cases: it measures that input\'s variability, not the spread of inputs.',

    'When comparing two versions on the same cases, look at the cases that changed. The last three lines of output are an exact sign test on cases fixed and broken. Fixing 4 and breaking 0 gives p = 0.125, which chance produces often enough that you should not be sure. Fixing 6 and breaking 0 gives 0.031. Fixing 6 and breaking 2 gives 0.289. A small set can still guide you: read the changed outputs and ask whether the reason makes sense.',

    '## Two sets with two jobs',

    'A **regression set** holds behaviour that works today. It should pass nearly every time, and any drop blocks the change. A **capability set** holds things the system cannot yet do reliably. It should start with a low pass rate, because its purpose is to show progress. Mix them and one average hides a break behind a gain.',

    'When a capability case starts passing reliably, move it to the regression set and add a harder one. When production shows a new failure, add it. Read transcripts regularly, including passing ones, to catch graders that reward the wrong thing.',

    'This week you can do the smallest useful version: collect 30 failures, write code graders for as many as you can, run each a few times and save the outputs with the scores. Add a judge only for what code cannot decide, and only after you have labelled enough outputs to know how often it is wrong.',
  ],
  sources: [
    { title: 'Anthropic: Demystifying evals for AI agents', url: 'https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents' },
    { title: 'Zheng et al.: Judging LLM-as-a-judge with MT-Bench and Chatbot Arena', url: 'https://arxiv.org/html/2306.05685v4' },
    { title: 'Wang et al.: Large language models are not fair evaluators', url: 'https://arxiv.org/abs/2305.17926' },
    { title: 'Panickssery et al.: LLM evaluators recognize and favor their own generations', url: 'https://arxiv.org/abs/2404.13076' },
    { title: 'Dubois et al.: Length-controlled AlpacaEval', url: 'https://arxiv.org/abs/2404.04475' },
    { title: 'Wikipedia: Cohen\'s kappa', url: 'https://en.wikipedia.org/wiki/Cohen%27s_kappa' },
    { title: 'NIST/SEMATECH handbook: confidence intervals for a proportion', url: 'https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm' },
  ],
};

export default post;
