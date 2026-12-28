import type { BlogPost } from '../types';
import attentionByHand from './blog/attention-by-hand';
import tokenisation from './blog/tokenisation';
import kvCache from './blog/kv-cache';
import embeddings from './blog/embeddings';
import retrievalEvaluation from './blog/retrieval-evaluation';
import longContext from './blog/long-context';
import agentLoop from './blog/agent-loop';
import promptInjection from './blog/prompt-injection';
import evals from './blog/evals';
import lora from './blog/lora';
import quantisation from './blog/quantisation';
import rlhfToReasoning from './blog/rlhf-to-reasoning';

export const blogPosts: BlogPost[] = [
  attentionByHand,
  tokenisation,
  kvCache,
  embeddings,
  retrievalEvaluation,
  longContext,
  agentLoop,
  promptInjection,
  evals,
  lora,
  quantisation,
  rlhfToReasoning,
  {
    id: 1,
    title: 'Production RAG over Market Data',
    subtitle: 'AI · Retrieval · Financial Time Series',
    date: 'Jun 2026',
    readTime: '14 min',
    tags: ['RAG', 'LLMs', 'BigQuery', 'Vector Search', 'Quant'],
    accent: '#0071e3',
    excerpt:
      'Why naive RAG breaks on tick-level financial data, and the full architecture I used to ship 30+ production APIs over stock market datasets in 22 days at SEARCE.',
    highlights: [
      'Event-aware chunking with instrument + session metadata',
      'Hybrid retrieval: dense vectors + BM25 + SQL for precise ticker lookups',
      'Cross-encoder reranker cut hallucinations more than upgrading embeddings',
      'Golden eval set of 150+ quant-researcher queries across 4 task categories',
      'Continuous ingestion pipeline, freshness as a first-class correctness metric',
    ],
    content: [
      'Most RAG tutorials assume static documents: PDFs, wikis, support tickets. Market data is a different species entirely. Schemas shift when exchanges roll out new feed versions. Symbols rename overnight. Corporate actions (splits, dividends, spin-offs) rewrite historical prices retroactively. And unlike a customer support bot, your latency budget isn\'t "a few seconds feels fine." Quant researchers measure retrieval quality in whether they trust a number enough to put capital behind it.',
      'At SEARCE I built a production-grade RAG platform over large-scale stock market data, exposing 30+ backend APIs in 22 days. The system enabled natural-language queries over structured and semi-structured financial datasets: think "show me unusual volume spikes in semiconductor stocks during the last Fed announcement week" without writing SQL. This post covers what actually worked, what failed, and the patterns I\'d reuse on any financial RAG system.',
      '**The core insight: retrieval is a data engineering problem first.** Before you touch LangChain or prompt templates, you need clean ingestion pipelines, stable schemas, metadata-rich chunks, and a way to measure retrieval quality independently of generation. LLMs are the presentation layer, not the foundation. In 2026, the gap between "functional RAG" and truly production-grade RAG has widened: multi-agent architectures, hybrid retrieval across dense + sparse + graph, and continuous ingestion have become the baseline for serious deployments.',
      '**Problem 1: Naive chunking destroys temporal context.** Fixed 512-token windows split earnings tables across chunks, orphan ticker symbols from their price series, and lose the relationship between corporate action events and adjusted prices. Our fix: event-aware chunking. Group data by instrument and trading session. Attach metadata to every vector: exchange, asset class, adjustment type, data freshness timestamp, and source pipeline version. A chunk should answer "what, when, where, and how trustworthy" without needing neighboring chunks. Recent research (MimirRAG, 2025) confirms that table-aware chunking with metadata integration achieves up to 89% accuracy on financial benchmarks, far outperforming naive approaches.',
      '**Problem 2: Pure semantic search fails on precise queries.** Embeddings excel at fuzzy conceptual matching ("tech sector momentum") but fail on exact lookups: "AAPL split-adjusted close on 2024-01-15" or "total volume for NVDA on options expiry Friday." We implemented hybrid retrieval: dense vector search for exploratory queries, sparse BM25 for keyword precision, plus structured metadata filters (date range, ticker, exchange, metric type) applied before or after retrieval. For numeric lookups, we routed to SQL/BigQuery directly via a query classifier: the LLM decided whether to retrieve documents or execute structured queries. This program synthesis approach, generating SQL instead of extracting numbers from text, eliminates arithmetic hallucinations entirely on structured data.',
      '**Problem 3: Stale embeddings silently degrade answers.** Market data pipelines refresh on schedules: end-of-day batches, intraday snapshots, corporate action replays. Cached embeddings without TTLs will confidently return yesterday\'s truth. We tied embedding invalidation to pipeline completion events. Symbol-level indexes were purged on corporate action ingestion. Each chunk carried a `valid_until` metadata field the retriever checked before ranking. In production financial RAG, continuous ingestion is not a nice-to-have: it is part of correctness. Batch ingestion is becoming the wrong default.',
      '**Architecture overview.** Ingestion layer (BigQuery + scheduled ETL) → chunking service with metadata enrichment → embedding pipeline (batch + incremental) → vector store with hybrid index → retrieval orchestrator (classifier + reranker) → LLM generation with citation requirements → API gateway (30+ endpoints). Each layer had independent monitoring and could be evaluated separately. We optimized for retrieval diversity over retrieval depth: pulling from more sources at moderate k beats pulling deeper from a single index.',
      '**The reranker mattered more than the embedding model.** Initial retrieval pulled top-20 candidates via hybrid search. A cross-encoder reranker trimmed to top-5 before context injection. This single step cut hallucination rates more than switching embedding models. Financial queries are high-stakes: precision at the retrieval stage saves you from eloquent wrong answers. We also explored graph-based retrieval for entity relationships (company → sector → market events), which added meaningful context for comparison queries.',
      '**Prompt design for financial context.** We required the LLM to cite chunk IDs and timestamps in every factual claim. Responses included a confidence qualifier when data freshness exceeded thresholds. The system prompt explicitly forbade extrapolation beyond retrieved context: "I don\'t have data for that period" was a valid and encouraged response. In finance, an honest gap beats a fabricated number. We also enforced access controls at the metadata layer rather than the document level, governance from day one.',
      '**Evaluation framework.** We built a golden set of 150+ queries from quant researchers and data analysts, categorized into lookup, comparison, trend, and exploratory types. Metrics: retrieval precision@5, recall@10, answer faithfulness (human-rated), and citation accuracy. We ran evals on every embedding model upgrade and pipeline schema change. A key 2026 practice: test with counterfactuals: if removing retrieved context doesn\'t change the answer, your retrieval is overhead, not grounding. Production RAG without evals is hope-driven development.',
      '**Latency and cost.** Batch embedding for historical data, incremental for daily updates. API p95 under 2 seconds for retrieval + generation with streaming responses. Cached frequent queries at the API layer with freshness headers. LLM costs were manageable once retrieval was precise: smaller, higher-quality context windows beat dumping entire tables into prompts.',
      '**Lessons learned.** (1) Invest in metadata: it\'s the bridge between fuzzy search and financial precision. (2) Separate structured and unstructured retrieval paths. (3) Measure retrieval independently of generation. (4) Design for staleness from day one: continuous ingestion, not batch. (5) Citations aren\'t optional in financial AI. (6) Multi-agent architectures with specialized retrievers outperform monolithic RAG. The teams that ship reliable market data RAG treat it as a data product with an LLM interface, not an LLM product with data bolted on.',
    ],
  },
  {
    id: 2,
    title: 'MCP & Agentic AI for Backend Developers',
    subtitle: 'AI Dev Tools · Automation · Cursor',
    date: 'May 2026',
    readTime: '12 min',
    tags: ['MCP', 'Cursor', 'Agents', 'Claude', 'Automation'],
    accent: '#5856d6',
    excerpt:
      'A deep dive into how Model Context Protocol and Cursor agent workflows cut my AWS Lambda refactoring cycle 4\u00D7, and how to build AI tooling that doesn\'t hallucinate your infrastructure.',
    highlights: [
      'MCP servers for GitHub, APIs, and spec files',
      'Cursor rules + MCP: 4 Lambdas in 4 days (was 4 days each)',
      'Version-controlled agent skills in markdown, reviewed in PRs',
      'Read-only prod access by default: writes need explicit approval',
      'MCP crossed 97M installs, now the standard for AI interoperability',
    ],
    content: [
      'The bottleneck in backend engineering isn\'t writing code: it\'s the constant context switching. You\'re in a Go service, then a spec PDF, then a dashboard, then a config file, then back to code. Autocomplete helps you type faster. It doesn\'t help you reason across systems. That\'s the gap agentic AI fills, if you give agents structured access to real tools instead of hoping they guess from training data.',
      'Model Context Protocol (MCP) is the open standard created by Anthropic that defines how AI applications connect to external tools and data sources through a single, consistent interface. As of mid-2026, MCP has crossed 97 million installs and is supported natively by Cursor, Claude Desktop, VS Code Copilot, and every major AI coding tool. It\'s not an experiment anymore: it\'s the standard way AI tools connect to the outside world. Think of it as the "USB-C connector" for AI: one protocol, any tool, any client.',
      '**My setup in practice.** I run MCP servers for: GitHub (PR diffs, issue context, CI status), REST APIs, and filesystem access to spec directories. Each server is scoped with least-privilege credentials. The agent composes these tools during a task ("read the API spec update, diff against our current config, draft the migration PR") without me copy-pasting context between tabs. The key insight: MCP servers are portable. The same server that works in Cursor also works in Claude Code and Windsurf with only a config file change.',
      '**Cursor rules + MCP = engineering standards with live data.** My `.cursorrules` file enforces stack conventions: Go error wrapping patterns, no hardcoded secrets, Emotion styled-components without bare component selectors, test coverage expectations for new code. MCP provides the data layer. Together they transformed a refactoring project: AWS Lambda migrations across Go, Python, and Java went from 4 days per Lambda to 4 Lambdas in 4 days. The agent wasn\'t writing perfect code autonomously: it was doing the tedious 80% (boilerplate conversion, import updates, test scaffolding) while I reviewed architectural decisions.',
      '**Agent skills as version-controlled prompts.** I package reusable workflows as markdown skill files: "Service Onboarding Checklist," "Incident Triage," "PR Security Review." Each skill defines inputs, tool calls, output format, and stop conditions. Skills live in the repo alongside code, reviewed in PRs, versioned, rollback-able. This is how you scale agent workflows across a team without everyone inventing their own prompts in chat history.',
      '**The MCP + RAG combination.** For documentation-heavy tasks, I combine MCP filesystem access with a local RAG index over specs and runbooks. The agent retrieves relevant spec sections, then uses MCP to validate current configs against retrieved requirements. Retrieval grounds the agent; MCP verifies against reality. Neither alone is sufficient for production engineering.',
      '**The 2026-07-28 spec: stateless core.** The upcoming MCP specification release represents its largest revision since launch. Sessions are gone: every request is now self-contained with metadata traveling in `_meta` fields. This means you can run MCP servers behind plain round-robin load balancers. New extensions include MCP Apps (server-rendered interactive UIs in sandboxed iframes) and the Tasks extension for long-running operations. For backend workflows, this means MCP servers can now handle complex, multi-step operations like "validate this config against 3 environments" as first-class task objects with progress tracking.',
      '**Safety boundaries for production infrastructure.** Agents get read-only access to production-adjacent systems by default. Write operations (config changes, deployment triggers, database migrations) require explicit human approval per action. Tool calls are logged with inputs and outputs. We treat agent actions like CI pipeline steps: auditable, reversible, and never silently auto-approved for high-risk operations. In production, a confident wrong automation is worse than a slow correct human.',
      '**Common failure modes.** (1) **Over-trusted agents**: shipping agent output without review. (2) **Under-scoped tools**: one mega MCP server with admin access to everything. (3) **No evals**: assuming the agent "seems right." (4) **Prompt drift**: skills not versioned, everyone uses different instructions. (5) **Ignoring latency**: agents making 15 sequential tool calls when one batched query would do. Treat agent workflows as distributed systems with failure modes, not magic black boxes.',
      '**Agent use cases that work today.** Config diffing across environments. Generating monitoring alert rules from incident postmortems. Scaffolding Go test fixtures from production log samples (sanitized). Translating spec tables into schema definitions. Drafting runbook updates after onboarding a new service. These are high-context, low-risk-writing tasks where agents excel: they compress delivery timelines without introducing decision risk.',
      '**What doesn\'t work yet.** Autonomous service onboarding end-to-end. Production logic changes without human review. Agents are engineering accelerators, not engineering replacements. The teams adopting MCP and structured agent workflows now are compressing delivery timelines measurably. The future isn\'t smarter autocomplete: it\'s orchestrated agents with auditable tool access, version-controlled skills, and retrieval grounded in your actual systems.',
    ],
  },
];
