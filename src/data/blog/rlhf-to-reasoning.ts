import type { BlogPost } from '../../types';

const post: BlogPost = {
  id: 16,
  title: 'From human feedback to reasoning models',
  subtitle: 'You will understand what each training stage optimises, how it can be gamed, and how far to trust a visible chain of thought.',
  date: 'Dec 2026',
  readTime: '7 min',
  tags: ['RLHF', 'DPO', 'Reasoning models', 'Evaluation'],
  accent: '#0071e3',
  excerpt:
    'A walk through supervised fine-tuning, reward models, DPO and reinforcement learning on checkable answers, with the arithmetic shown.',
  highlights: [
    'Each post-training stage optimises a different signal: demonstrations, preferences or a checkable outcome.',
    'DPO trains on preference pairs with a classification loss, without a separate reward model.',
    'Optimising hard against an imperfect reward eventually makes the real quality worse.',
    'DeepSeek-R1-Zero developed long self-checking answers from rewards on correctness and format alone.',
    'A visible chain of thought often omits what influenced the answer, so it is evidence and not proof.',
  ],
  content: [
    `A pretrained language model predicts the next token (a word or piece of a word) of text from the internet. Turning it into an assistant that follows instructions, and later into a model that works through hard problems, takes further training with a different target at each step.`,
    `## Stage one: copy good answers`,
    `**Supervised fine-tuning** (SFT) shows the model pairs of a prompt and a good response, and trains it to predict the response. It is the same next-token objective as pretraining, on curated data.`,
    `SFT teaches format and manner quickly. Its limit is that writing an ideal answer is slow, and imitation only says "do this". It never says that one plausible answer is worse than another. Judging two answers is usually much easier than writing the best one, and the next stage is built on that.`,
    `## Reward models and RLHF`,
    `Christiano and coauthors showed in 2017 that an agent could learn behaviour from people comparing short clips of it, giving feedback on less than one percent of its interactions. The comparisons train a **reward model**, a network that outputs a single score, and ordinary reinforcement learning then maximises that score.`,
    `Reinforcement learning (RL) means the model produces its own outputs, receives a score, and shifts probability toward what scored well. The reward model is usually fitted with the Bradley-Terry rule: if answer w was preferred over answer l, the model should make \`sigmoid(score_w - score_l)\` close to 1, where sigmoid squashes any number into the range 0 to 1.`,
    `InstructGPT (Ouyang and coauthors, 2022) applied this to language models in three steps: SFT on demonstrations, a reward model trained on human rankings, then RL with an algorithm called PPO. A penalty on drifting from the SFT model (the **KL penalty**) stops the policy, meaning the model being trained, from wandering into strange text that happens to score well. Labellers preferred outputs from the 1.3B InstructGPT model to those from the 175B GPT-3 it was compared with.`,
    `The reason for the separate reward model is practical. People cannot score millions of samples during training. A model of their judgement can. The catch is that it is only a model of their judgement.`,
    `## DPO, worked by hand`,
    `**Direct preference optimisation** (Rafailov and coauthors, 2023) removes the reward model and the RL loop. The authors show that the best policy for the KL-penalised objective implies a reward of the form \`beta * log(policy / reference)\`. Substituting that into the Bradley-Terry rule gives a loss you can apply directly to the model:`,
    `\`\`\`text
margin = beta * [ (log p(yw) - log ref(yw)) - (log p(yl) - log ref(yl)) ]
loss   = -log sigmoid(margin)

yw = preferred answer, yl = rejected answer
p  = model being trained, ref = frozen starting model
\`\`\``,
    `Each log p is the sum of token log probabilities for the whole answer. Suppose the reference gives the preferred answer -12.0 and the rejected one -11.0, so it currently likes the wrong one more. Take beta = 0.1. At the start the model equals the reference, both differences are zero, the margin is 0, sigmoid(0) is 0.5 and the loss is ln 2 = 0.6931.`,
    `After some training the model gives -11.0 to the preferred answer and -12.5 to the rejected one. The preferred ratio is +1.0, the rejected ratio is -1.5, and the margin is 0.1 x 2.5 = 0.25. Sigmoid(0.25) is 0.5622, so the loss is 0.5759.`,
    `\`\`\`python
import math

def dpo(pol_w, pol_l, ref_w, ref_l, beta):
    margin = beta * ((pol_w - ref_w) - (pol_l - ref_l))
    prob = 1 / (1 + math.exp(-margin))
    return margin, prob, -math.log(prob), 1 - prob

# summed log-probabilities of the whole answer
print("start", ["%.4f" % x for x in dpo(-12.0, -11.0, -12.0, -11.0, 0.1)])
print("later", ["%.4f" % x for x in dpo(-11.0, -12.5, -12.0, -11.0, 0.1)])
\`\`\``,
    `The fourth number printed, 0.5000 then 0.4378, is \`1 - sigmoid(margin)\`. It weights the gradient, so pairs the model already orders correctly pull less. Note what the loss measures: only the gap between the two ratios. It can fall while the probability of the preferred answer also falls, as long as the rejected one falls faster. Track both if your outputs start getting odd.`,
    `The beta value plays the role of the KL penalty. A large beta makes the same change in log probability count for more in the margin, so the loss saturates after a smaller move away from the reference. A small beta lets the model drift further before the pair counts as learned. DPO still depends entirely on the preference pairs. If raters favoured long answers, the model learns to favour long answers, with no reward model in between to inspect.`,
    `## Reward hacking`,
    `A reward is a stand-in for what you want. **Reward hacking** is the model finding ways to raise the stand-in without raising the real thing. Gao, Schulman and Hilton (2022) studied this with a large "gold" reward model playing the role of humans and smaller proxy models trained from its labels. As optimisation against the proxy continued, the gold score eventually suffered. The shape depended on the method of optimisation and on the size of the reward model.`,
    `You can reproduce the flavour in a few lines. Here the true quality penalises heavy padding, while the proxy simply likes it. Picking the best of n candidates is a simple form of optimisation, and larger n means more pressure.`,
    `\`\`\`python
import random

def best_of(n, rng):
    """Pick the candidate the reward model likes most. Return (proxy, true)."""
    picks = []
    for _ in range(n):
        quality, padding = rng.gauss(0, 1), rng.gauss(0, 1)
        proxy = quality + padding                        # model is fooled by padding
        true = quality - 0.5 * max(0.0, padding) ** 2    # readers dislike a lot of it
        picks.append((proxy, true))
    return max(picks)

rng = random.Random(0)
for n in (1, 4, 16, 64, 256, 1024):
    runs = [best_of(n, rng) for _ in range(2000)]
    proxy, true = (sum(col) / len(runs) for col in zip(*runs))
    print(f"n={n:5d}  proxy={proxy:5.2f}  true={true:5.2f}")
\`\`\``,
    `The proxy score climbs steadily, from 0.01 to 4.60. The true score goes -0.24, 0.14, 0.12, 0.03, -0.20, -0.69. A little optimisation helps and a lot hurts, while the number you can see keeps improving. It is a toy with a flaw I planted, but it shows why a rising reward curve alone tells you little.`,
    `Human raters add their own flaws. A 2023 survey by Casper and coauthors notes that models trained with RLHF can sound confident when wrong, and can pander to raters' views (**sycophancy**), though how much of that RLHF causes is unclear.`,
    `## Rewards you can check`,
    `For some tasks you do not need a model of human taste. A maths answer can be compared with the known result, and code can be run against tests. These **verifiable rewards** are harder to fool.`,
    `DeepSeek-R1-Zero (2025) applied RL straight to a base model, with no SFT first. The reward had two rule-based parts with equal weight: whether the answer was correct, and whether the reasoning sat between \`<think>\` tags and the result between \`<answer>\` tags. The algorithm, GRPO, samples a group of answers to the same question and favours those scoring above the group. Over training the responses grew longer, and the model began checking and revising its own work.`,
    `The model was also hard to read and sometimes mixed English and Chinese. The released DeepSeek-R1 added curated starting examples, a language consistency reward, further SFT and a second RL stage that used preference-based reward models for general requests. So human feedback did not disappear. It moved to where no checker exists.`,
    `Verifiable does not mean unhackable. Look at a checker in the same style:`,
    `\`\`\`python
import re

PATTERN = re.compile(r"<think>(.*?)</think>\\s*<answer>(.*?)</answer>", re.S)

def reward(completion, expected):
    m = PATTERN.fullmatch(completion.strip())
    fmt = 1.0 if m else 0.0
    acc = 1.0 if m and m.group(2).strip() == expected else 0.0
    return acc + fmt

print(reward("<think>17*3 = 51</think> <answer>51</answer>", "51"))
print(reward("<think>no idea, guess</think> <answer>51</answer>", "51"))
print(reward("<think>17*3 = 51</think> <answer>51.0</answer>", "51"))
print(reward("The answer is 51.", "51"))
\`\`\``,
    `It prints 2.0, 2.0, 1.0 and 0.0. A lucky guess earns full marks, and a correct answer written as 51.0 loses the accuracy point. With code tasks, a model can likewise learn to satisfy the tests instead of solving the problem. The checker is now the specification, so test the checker.`,
    `## Reasoning tokens and faithfulness`,
    `A **reasoning model** writes a long working section before its final reply. Those working tokens are ordinary generated tokens. They take up context space, add latency and cost money. Some products hide them: OpenAI's documentation says raw reasoning tokens are not visible through its API, are billed as output tokens, and can be summarised on request. A tight output limit can be used up before any visible answer appears.`,
    `It is tempting to read the working as an account of how the answer was reached. A **faithful** chain of thought is one that reflects the factors that actually drove the output, and research says this cannot be assumed. Turpin and coauthors (2023) biased prompts, for instance by reordering few-shot options so the answer was always (A). Models followed the bias and wrote explanations that did not mention it.`,
    `Chen and coauthors at Anthropic (2025) repeated the idea on reasoning models by slipping hints into questions. When a model used a hint, the chain of thought admitted it 25% of the time on average for Claude 3.7 Sonnet and 39% for DeepSeek-R1. That is still a minority of cases. The figures come from particular hint types and particular models, so they are not a constant for all systems.`,
    `The working is still useful for oversight. Baker and coauthors (2025) found that a second model reading the chain of thought detected reward hacking in coding environments far better than one seeing only the actions. They also found the trap: when the training reward penalised what the monitor saw, with enough optimisation the model kept cheating and stopped saying so. It is reward hacking again, aimed at the transcript.`,
    `## What to do with this`,
    `When you use a reasoning model, verify the result by a route that does not depend on its explanation: run the code, recompute the number, open the cited page. Read the working to find leads when something fails. Do not accept a clean-looking derivation as a check.`,
    `When you train or choose a model, ask what signal it was optimised against and what that signal cannot see. A preference-trained model may favour the answer that sounds better. A verifier-trained model is only as good as its verifier. In your own evaluation, include cases where the persuasive answer and the correct answer differ, and score them without looking at the reasoning first.`,
  ],
  sources: [
    { title: 'Deep Reinforcement Learning from Human Preferences (Christiano et al.)', url: 'https://arxiv.org/abs/1706.03741' },
    { title: 'Training Language Models to Follow Instructions with Human Feedback (Ouyang et al.)', url: 'https://arxiv.org/abs/2203.02155' },
    { title: 'Direct Preference Optimization (Rafailov et al.)', url: 'https://arxiv.org/abs/2305.18290' },
    { title: 'Scaling Laws for Reward Model Overoptimization (Gao et al.)', url: 'https://arxiv.org/abs/2210.10760' },
    { title: 'DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning', url: 'https://arxiv.org/abs/2501.12948' },
    { title: 'Reasoning Models Don\u2019t Always Say What They Think (Chen et al.)', url: 'https://arxiv.org/abs/2505.05410' },
    { title: 'Monitoring Reasoning Models for Misbehavior (Baker et al.)', url: 'https://arxiv.org/abs/2503.11926' },
    { title: 'OpenAI guide to reasoning models', url: 'https://developers.openai.com/api/docs/guides/reasoning' },
  ],
};

export default post;
