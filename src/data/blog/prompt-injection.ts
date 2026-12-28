import type { BlogPost } from '../../types';

const post: BlogPost = {
  id: 12,
  title: 'Prompt injection is a design problem, not a filter problem',
  subtitle: 'Why a model cannot reliably separate orders from data, and how to build so that it matters less.',
  date: 'Dec 2026',
  readTime: '7 min',
  tags: ['Security', 'Prompt injection', 'AI agents', 'System design'],
  accent: '#0071e3',
  excerpt: 'Any text an application feeds to a model can steer it. The dependable defences limit what a steered model is able to do.',
  highlights: [
    'Indirect injection arrives through content the application fetches, so the person using it can be entirely honest.',
    'Private data, untrusted content and a way to send data out form the combination that turns an injection into a leak.',
    'Published designs such as Dual LLM and CaMeL keep untrusted text away from the decisions about which actions run.',
    'Detectors lower the rate of successful attacks but give no guarantee, and adaptive attackers have broken many of them.',
    'Permissions and approvals must be enforced in ordinary code, where no wording can change them.',
  ],
  content: [
    'Ask a program to summarise a document and you expect the document to be summarised, never obeyed. A language model gives you no such promise, because your instructions and the document reach it as one stream of text.',

    '## One channel for two things',

    'Older injection bugs have a clean fix. In SQL, a parameterised query sends the statement and the values separately, so a value can never turn into a command. A language model has no equivalent. The system prompt, the user request, a retrieved web page and a tool result are all turned into one sequence of tokens. Markers and roles tell the model which part is which, and training teaches it to give them different weight. That is a learned preference. It is not a rule that the machine enforces.',

    'The difficulty runs deeper than formatting. We want the model to act on what it reads. An assistant that reads a meeting request should notice that a meeting was requested. The line between using information and following an instruction is a judgement, and the model makes it probabilistically.',

    '## Direct and indirect',

    '**Direct injection** is when the person typing to the model tries to override the developer: the attacker is the user. **Indirect injection** is when the hostile text sits in something the application reads on the user\'s behalf, such as a web page, an email, a shared file, a code comment or the output of a tool. The user asks for something ordinary and a third party steers the result.',

    'Greshake and others described the indirect form in 2023. Their paper says these applications blur the line between data and instructions, and it demonstrates attacks against real products of the time, including Bing Chat. It lists impacts such as data theft and self-spreading content.',

    'The indirect form is the one that should change your designs. A direct attacker mostly gets what their own account could already reach. An indirect attacker borrows the access of someone else. OWASP, a long-running web security project, lists prompt injection as the first entry in its top 10 risks for LLM applications and notes that the hostile input need not be visible to a human, only readable by the model.',

    '## The combination that leaks data',

    'Simon Willison names three capabilities and calls their union the **lethal trifecta**:',

    `- **Access to private data**, which is often why the agent was given tools at all.
- **Exposure to untrusted content**, meaning any text or image an attacker can get into the context.
- **Ability to communicate externally** in any way that could carry data out.`,

    'With all three, text from a stranger can cause your private data to travel to that stranger. Remove any one and that particular theft path closes. This gives you a review question that needs no knowledge of model internals: for each agent, which of the three does it have?',

    'The third item is wider than it looks. Sending email is obvious. But fetching a URL sends the URL to a server. A chat window that loads remote images makes a request the moment a reply renders. A comment posted on a public tracker is a publication. Anything that lets model output choose an address or be seen by outsiders counts.',

    'The trifecta is about leaks only. An agent with no private data can still delete files, spend money or give its user false information. So widen the question: once this agent has read something a stranger wrote, what is the worst thing it can still do?',

    '## Why filtering is not enough',

    'The first idea most people have is a detector: a classifier, or a second model, that inspects input for hostile instructions. Another is a sterner system prompt. Both help. Neither gives a property you can rely on. There are endless ways to phrase a request, in any language or encoding, and the detector is itself a model with blind spots. Willison argues that a filter which catches 95% of attacks would count as a failing grade in web security, because an attacker is free to keep trying until one of the other 5% works.',

    'A 2025 paper titled "The Attacker Moves Second" tested this. Its authors argue that defences are usually scored against a fixed list of attack strings, or weak attacks not designed with the defence in mind. When they adapted their attacks to each defence, they bypassed 12 recent defences against jailbreaks and prompt injections, with success rates above 90% for most. Most of those defences had reported rates near zero. The lesson for evaluation is sharp: a defence that blocks yesterday\'s strings has been tested against an opponent who does not react.',

    'OWASP says it is unclear whether any fully reliable prevention exists, given how these models work. Keep detectors, for two honest jobs. They raise the effort an attack needs, and their alerts tell you someone is trying. Do not count them as the reason an action is safe.',

    '## Designs that constrain the model',

    'The stronger idea is to accept that a model which reads hostile text may be steered, and arrange for that model to have nothing to steer. A 2025 paper by Beurer-Kellner and others states the principle: once an agent has taken in untrusted input, it must be constrained so that the input cannot trigger consequential actions. It catalogues six patterns:',

    `- **Action-Selector:** the model picks from a fixed set of actions and never sees their results.
- **Plan-Then-Execute:** the list of actions is fixed before any untrusted data is read.
- **LLM Map-Reduce:** isolated models without tools each handle one untrusted item, and only constrained outputs are combined.
- **Dual LLM:** a model with tools never sees untrusted data, and a model without tools processes it.
- **Code-Then-Execute:** the model writes a program from the request, and the program handles the data.
- **Context-Minimization:** text that is no longer needed, including the user prompt, is removed before later steps.`,

    'Each gives up some flexibility. Plan-Then-Execute cannot react to what it reads by choosing a new action. That is the point, and it is also the cost. The pattern also has a gap: the plan fixes which tools run, but untrusted data can still shape their arguments. A fixed "send one email" step is little comfort if the data supplies the address. The authors say plainly that securing general-purpose agents remains out of reach with current capabilities, and recommend narrow agents with clear trust boundaries.',

    'The **Dual LLM** pattern came from Willison in 2023. A privileged model talks to the user and can use tools, but never reads untrusted content. A quarantined model reads that content and has no tools. Ordinary code holds the results in named variables, so the privileged model can say "show variable 2 to the user" without seeing what is in it. Willison called the idea far from ideal: it is complex, and one careless feature that leaks quarantined text back breaks it.',

    '**CaMeL**, from researchers including a team at Google DeepMind, goes further. It derives the control flow and data flow from the trusted request, so retrieved data cannot change the program. It also attaches **capabilities** to values, which are labels saying where a value came from and who may receive it, and checks them when a tool is called. On the AgentDojo benchmark the authors report 77% of tasks solved with provable security, against 84% for the undefended system. The guarantee covers what their model and policies express. Someone has to write those policies, and a summary produced from hostile text can still be wrong or misleading.',

    '## A small policy gate',

    'The labelling idea fits in a few lines. This sketch is not CaMeL. It has no interpreter and no planner, and the quarantined model is a stand-in function. It shows where the check lives.',

    `\`\`\`python
from dataclasses import dataclass

@dataclass(frozen=True)
class Value:
    data: str
    trusted: bool            # did it come only from the user or our code?
    readers: frozenset       # who is allowed to receive it

ME = "me@example.com"

def read_inbox():
    return Value("(text of some email)", trusted=False, readers=frozenset({ME}))

def quarantined_summary(v):
    # STAND-IN for a model with no tools. Output keeps the input's labels.
    return Value("summary of: " + v.data, v.trusted, v.readers)

def send_email(to, body):
    if not to.trusted:
        return "BLOCKED: recipient was chosen by untrusted data"
    if to.data not in body.readers:
        return "NEEDS APPROVAL: recipient may not read this data"
    return "sent to " + to.data

# The plan is fixed from the user's request, before any email is read.
summary = quarantined_summary(read_inbox())
me = Value(ME, True, frozenset({ME}))
boss = Value("boss@example.com", True, frozenset({ME}))
from_mail = Value("someone@example.net", False, frozenset({ME}))

for recipient in (me, boss, from_mail):
    print(recipient.data.ljust(20), send_email(recipient, summary))
\`\`\``,

    `\`\`\`text
me@example.com       sent to me@example.com
boss@example.com     NEEDS APPROVAL: recipient may not read this data
someone@example.net  BLOCKED: recipient was chosen by untrusted data
\`\`\``,

    'The send function never asks what the text says. It asks two questions about origin: was the recipient chosen by trusted input, and is that recipient allowed to read this data? Rewording an email cannot change either answer. The weak point moves to the labels. One helper that returns `trusted=True` for something derived from outside text undoes the whole scheme, so label at the boundary where data enters and make code combine labels conservatively.',

    '## Least privilege and human approval',

    'Most of the protection available today is ordinary security work. Give each agent the fewest tools that do its job. Use a read-only database role for a reporting task. Scope credentials to the requesting user, so a steered agent cannot exceed what that person could do. Restrict network access to a list of allowed hosts. Split reading the public web and reading private records into separate runs with separate permissions.',

    'API guidance helps at the margin. Anthropic advises keeping external content inside tool result blocks, not in the system prompt or plain user text, and treating it as untrusted. Do that, and still assume it can fail.',

    'For actions that are costly or cannot be undone, ask a person. Approval only works if the person can judge it. Show the actual recipient, the actual amount of data and the actual command, rendered by your code and not described by the model. Ask rarely. A prompt on every step trains people to click yes, and then the control exists only on paper.',

    '## What to do in a design review',

    'Draw every source of text that reaches the model and mark each as trusted or not. Draw every tool and mark what it can read, change or send. Then assume the worst: the model does exactly what a hostile source asks. Whatever can happen under that assumption is your real exposure. If it is unacceptable, remove a capability, split the agent or add a check in code. Adding a sentence to the prompt does not change the diagram.',
  ],
  sources: [
    { title: 'Greshake et al.: Compromising real-world LLM-integrated applications with indirect prompt injection', url: 'https://arxiv.org/abs/2302.12173' },
    { title: 'Simon Willison: The lethal trifecta for AI agents', url: 'https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/' },
    { title: 'Simon Willison: The Dual LLM pattern', url: 'https://simonwillison.net/2023/Apr/25/dual-llm-pattern/' },
    { title: 'Debenedetti et al.: Defeating prompt injections by design (CaMeL)', url: 'https://arxiv.org/abs/2503.18813' },
    { title: 'Beurer-Kellner et al.: Design patterns for securing LLM agents against prompt injections', url: 'https://arxiv.org/html/2506.08837' },
    { title: 'Nasr et al.: The attacker moves second', url: 'https://arxiv.org/abs/2510.09023' },
    { title: 'OWASP: LLM01 prompt injection', url: 'https://genai.owasp.org/llmrisk/llm01-prompt-injection/' },
    { title: 'Claude API docs: Handle tool calls', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls' },
  ],
};

export default post;
