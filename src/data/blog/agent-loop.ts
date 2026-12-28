import type { BlogPost } from '../../types';

const post: BlogPost = {
  id: 11,
  title: 'An agent is a loop, built from scratch',
  subtitle: 'How a tool-using agent works, what the code around the model must do, and when to skip the agent.',
  date: 'Dec 2026',
  readTime: '7 min',
  tags: ['AI agents', 'Tool use', 'Python', 'Reliability'],
  accent: '#0071e3',
  excerpt: 'Build a small agent loop in pure Python, with a scripted stand-in for the model. Then work out why long chains of steps fail and what to do about it.',
  highlights: [
    'An agent is a loop in which a model picks the next tool call, your code runs it, and the result goes back into the context.',
    'Tool errors should return to the model as readable text that says what to try next, with a cap on how often this can happen.',
    'A step limit, a context budget, a repeat detector and an error cap are separate stop conditions that catch separate failures.',
    'At 95% success per step, a chain of 20 independent steps finishes only about 36% of the time.',
    'If you can write the steps down before the run starts, a fixed workflow is usually the better design.',
  ],
  content: [
    'A language model can only produce text. An **agent** is what you get when a program reads that text as a request to do something, does it, shows the model the result and asks again.',

    '## The whole idea in five lines',

    'Start with the control flow. You send the model a task and a list of tools it may use. It replies with either a final answer or a tool call, meaning a tool name plus arguments. Your program runs the tool, appends the result to the conversation, and calls the model again. This repeats until there is an answer or something stops it.',

    'The model never runs anything. It only proposes. Every side effect happens in your code, which means every check, limit and permission also belongs in your code. The ReAct paper (Yao and others, 2022) showed the value of interleaving reasoning text with actions such as Wikipedia lookups: the model can plan, look, notice it was wrong and adjust. The loop is what makes the last two possible.',

    'Anthropic draws a useful line between two kinds of system. In a **workflow**, models and tools are arranged along code paths you wrote in advance. In an **agent**, the model decides the process and which tools to use. The loop below is the second kind.',

    '## A runnable version',

    'The program needs three parts: tools, a way to run them safely, and the loop. A real agent calls a model API at the marked point. Here the model is a **stand-in**: a scripted function that reacts to the last result. It is not intelligent. It lets you run and test every branch of the loop with no key, no network and no randomness.',

    'Each tool has a function, a description and a parameter schema. A **schema** is a machine-readable statement of which arguments exist and what type each one has. Real APIs use JSON Schema and send it to the model along with the description, so these two strings are part of your prompt. The toy version maps names to Python types.',

    `\`\`\`python
import json

ORDERS = {"A-17": {"status": "shipped", "days_ago": 9}}
TICKETS = []

def get_order(order_id):
    if order_id not in ORDERS:
        raise KeyError(f"no order {order_id!r}. Ids look like 'A-17'.")
    return ORDERS[order_id]

def open_ticket(order_id, reason):
    TICKETS.append((order_id, reason))
    return {"ticket": len(TICKETS)}

TOOLS = {
    "get_order": {
        "fn": get_order,
        "description": "Look up one order by id.",
        "params": {"order_id": str},
    },
    "open_ticket": {
        "fn": open_ticket,
        "description": "Open a support ticket for a late order.",
        "params": {"order_id": str, "reason": str},
    },
}

def run_tool(name, args):
    """Return (ok, text). Never raises: errors go back to the model."""
    tool = TOOLS.get(name)
    if tool is None:
        return False, f"unknown tool {name!r}. Available: {sorted(TOOLS)}"
    want = tool["params"]
    if not isinstance(args, dict):
        return False, "args must be an object"
    if set(args) != set(want):
        return False, f"{name} takes {sorted(want)}, got {sorted(args)}"
    for key, kind in want.items():
        if not isinstance(args[key], kind):
            return False, f"{key} must be {kind.__name__}"
    try:
        return True, json.dumps(tool["fn"](**args))
    except Exception as exc:
        return False, f"{type(exc).__name__}: {exc}"

def scripted_model(history):
    """STAND-IN for an LLM. A fixed script that reacts to the last result."""
    last = history[-1]
    if last["role"] == "user":
        return {"tool": "get_order", "args": {"order_id": "17"}}
    if not last["ok"]:
        return {"tool": "get_order", "args": {"order_id": "A-17"}}
    if last["tool"] == "get_order":
        return {"tool": "open_ticket",
                "args": {"order_id": "A-17", "reason": "not delivered"}}
    return {"answer": "Order A-17 shipped 9 days ago. I opened ticket 1."}

def agent(task, model, max_steps=8, max_chars=4000, max_errors=3):
    history = [{"role": "user", "text": task}]
    seen, errors = set(), 0
    for step in range(1, max_steps + 1):
        if len(json.dumps(history)) > max_chars:
            return "stopped: context budget", history
        move = model(history)
        if "answer" in move:
            return move["answer"], history
        call = json.dumps(move, sort_keys=True)
        if call in seen:
            return "stopped: repeated call", history
        seen.add(call)
        ok, text = run_tool(move["tool"], move["args"])
        errors += not ok
        history.append({"role": "tool", "tool": move["tool"],
                        "ok": ok, "text": text})
        print(step, move["tool"], "ok " if ok else "ERR", text)
        if errors >= max_errors:
            return "stopped: too many errors", history
    return "stopped: step limit", history

if __name__ == "__main__":
    print(agent("Where is my order 17?", scripted_model)[0])
    stuck = lambda history: {"tool": "get_order", "args": {"order_id": "17"}}
    print(agent("Where is my order 17?", stuck)[0])
\`\`\``,

    'Running it prints this:',

    `\`\`\`text
1 get_order ERR KeyError: "no order '17'. Ids look like 'A-17'."
2 get_order ok  {"status": "shipped", "days_ago": 9}
3 open_ticket ok  {"ticket": 1}
Order A-17 shipped 9 days ago. I opened ticket 1.
1 get_order ERR KeyError: "no order '17'. Ids look like 'A-17'."
stopped: repeated call
\`\`\``,

    'The first run shows recovery. The stand-in asked for order `17`, the tool refused with a message naming the expected format, and the next call used `A-17`. The second run shows a model that never learns. The repeat detector ends it after one real attempt.',

    '## Errors are input, so write them for the reader',

    'The instinct from ordinary programming is to let an exception propagate. In an agent that throws away the most useful thing the loop has, which is a chance to correct course. `run_tool` therefore never raises on a bad call. It returns a flag and a string.',

    'Model APIs support this directly. In the Claude API you answer a tool call with a `tool_result` block, and you set `is_error` to `true` when the tool failed or the call was invalid. The documentation advises instructive messages: say what went wrong and what to try next, for example that a rate limit was hit and the call can be retried after 60 seconds. A bare "failed" leaves the model guessing.',

    'Three rules follow. Check the tool name and arguments before running anything, because a model can ask for a tool that does not exist or pass a string where you need a number. Keep secrets and stack traces out of the message, because it goes into the context and may be repeated to the user. And separate errors the model can fix (a wrong id) from errors it cannot (your database is down). For the second kind, retry in code with a delay, or stop. Asking a model to reason its way around an outage wastes steps.',

    'Validation is also not authorisation. A call can be well formed and still be something this user must not do. Check permissions inside the tool, using the identity of the person who started the run, never an identity the model typed.',

    '## Stop conditions and budgets',

    'A loop whose exit is decided by a model needs exits decided by you. Anthropic recommends stopping conditions such as a maximum number of iterations. The code above has four, and each catches something different.',

    `- **Step limit.** Bounds the total number of turns, whatever else goes wrong.
- **Context budget.** Stops before the history grows past what you are willing to send.
- **Repeated call.** Spots a model that asks the same thing again and expects a new answer.
- **Error cap.** Ends a run that keeps failing in different ways, which the repeat check would miss.`,

    'The budget matters because cost does not grow in a straight line. Each call sends the whole history again. Suppose the task and tool definitions take 2,000 tokens (a token is a chunk of text, often part of a word) and each step adds 1,000 more. Call 1 reads 2,000, call 2 reads 3,000, and call 10 reads 11,000. Over 10 steps the model reads 65,000 input tokens. Over 20 steps it reads 230,000. Doubling the steps multiplied the input by about 3.5. Prompt caching can lower the price of the repeated prefix, but the context still fills up.',

    'The repeat detector is deliberately crude. It blocks an identical call even when repeating it is correct, such as polling a job status. If your tools include polling, exempt them and give them their own limit. The character count is also a rough stand-in for tokens. A real loop should read the usage figures the API returns. Production loops need a wall clock limit and a money limit too.',

    'Decide what stopping means for side effects. If the run dies after opening a ticket and before reporting it, a retry may open a second one. Give actions that change the world an idempotency key, an id that lets the server recognise a repeat and ignore it.',

    '## Why long runs fail',

    'Suppose each step succeeds with probability p, steps are independent, and one bad step ruins the run. The chance that n steps all succeed is p multiplied by itself n times.',

    `\`\`\`python
def chain(p, n):
    return p ** n

def with_retry(p, detect):
    # a failed step is noticed with probability "detect" and retried once
    return p + (1 - p) * detect * p

for p in (0.99, 0.95, 0.90):
    print(p, [round(chain(p, n), 3) for n in (1, 5, 10, 20)])

for detect in (0.0, 0.5, 0.9):
    q = with_retry(0.95, detect)
    print(detect, round(q, 4), round(chain(q, 20), 3))
\`\`\``,

    `\`\`\`text
0.99 [0.99, 0.951, 0.904, 0.818]
0.95 [0.95, 0.774, 0.599, 0.358]
0.9 [0.9, 0.59, 0.349, 0.122]
0.0 0.95 0.358
0.5 0.9738 0.587
0.9 0.9928 0.865
\`\`\``,

    'Read the middle row. A step that works 95% of the time sounds good. Ten of them in a row work 60% of the time, and twenty work 36% of the time.',

    'The last three lines of output show what recovery buys. Say a failed step is noticed with some probability and retried once. At 0.95 per step, the effective rate is 0.95 plus 0.05 times the detection rate times 0.95. With no detection, 20 steps succeed 36% of the time. Detect half the failures and it is 59%. Detect 90% and it is 87%. The model did not improve. The **checks** did. This is why a test runner, a type checker or a schema validator inside the loop is worth so much: it turns silent failures into visible ones.',

    'Treat the model as rough. Real steps are not independent. A model that misreads the task early will make related mistakes later, and some tasks are much harder than others. The direction still holds: each unchecked step is another chance to go wrong.',

    'Measure this instead of assuming it. The τ-bench authors run each task several times and report **pass^k**, the chance that all k independent trials succeed, averaged over tasks. It punishes an agent that succeeds sometimes. In their retail domain, GPT-4o with function calling passed 61% of single trials, while pass^8 fell below 25%. Those are 2024 results on one benchmark, so use the method more than the numbers. If a task passed 6 of 8 trials, the estimate of pass^2 is the number of successful pairs over all pairs: 15 out of 28, or 0.54.',

    '## When not to build an agent',

    'An agent earns its unpredictability when you cannot know the steps in advance. Anthropic describes the fit as open-ended problems where you cannot predict the number of steps or hardcode a path. Fixing a failing test is like that: which file to read depends on what the last file said.',

    'Many tasks are not. "Classify this message, look up the account, draft a reply from the matching template" is three known steps. Write it as three function calls, with the model doing the classifying and the drafting. You can test each step alone, the cost is fixed, and a failure points at one line. The model cannot skip the lookup or decide to do something extra.',

    'A practical test has three questions. Can you draw the flowchart before the run? Then code the flowchart. Can you tell automatically whether a step worked? If not, an agent has nothing to steer by. What is the worst action any tool allows? If it is costly or cannot be undone, require a person to approve it, whatever the design.',

    'You can also mix them. Keep a fixed outer workflow and put a small agent, with a few read-only tools and a tight step limit, inside the one stage that needs exploration.',

    '## What to do with this',

    'Before connecting a real model, write tests against a scripted one like the stand-in here. Force each stop condition. Make a tool raise. Send an unknown tool name and a wrong type. These are ordinary deterministic tests, and they cover the part of an agent that you fully control. Then log every call, argument, result and stop reason, so that when the real model surprises you, you can replay what it saw.',
  ],
  sources: [
    { title: 'Anthropic: Building effective agents', url: 'https://www.anthropic.com/engineering/building-effective-agents' },
    { title: 'Yao et al.: ReAct, synergizing reasoning and acting in language models', url: 'https://arxiv.org/abs/2210.03629' },
    { title: 'Claude API docs: Handle tool calls', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls' },
    { title: 'Yao et al.: τ-bench, a benchmark for tool-agent-user interaction', url: 'https://arxiv.org/abs/2406.12045' },
  ],
};

export default post;
