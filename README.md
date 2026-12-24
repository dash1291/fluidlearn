# Fluid

Learn a language with an adaptive AI tutor.

Fluid is an open-source language learning app that pairs conversational AI with interactive exercises. An agent-driven tutor adapts to your level, explains concepts, and drills you with targeted practice.

## Tech Stack

- **Framework**: [Next.js](https://nextjs.org/) 16 (App Router) + React 19
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) v4
- **Auth & Database**: [Supabase](https://supabase.com/) (Postgres + Row Level Security)
- **AI**: Anthropic Claude via [`@earendil-works/pi-agent-core`](https://github.com/earendil-works/pi-agent)
- **Language**: TypeScript

## Getting Started

### Prerequisites

- Node.js 20+
- A [Supabase](https://supabase.com/) project
- An [Anthropic](https://www.anthropic.com/) API key

### Environment Variables

Copy `.env.local.example` to `.env.local` and fill in your credentials:

```bash
cp .env.local.example .env.local
```

| Variable | Description |
|----------|-------------|
| `OPENROUTER_API_KEY` | OpenRouter API key; the tutor (`google/gemini-3.8-flash`) and word meanings use it |
| `ANTHROPIC_API_KEY` | Anthropic API key; the history summarizer, curriculum designer and preference extraction use it |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key |
| `SUPABASE_SECRET_KEY` | Optional, server only. The Supabase secret key (`sb_secret_...`); a legacy `service_role` key also works. Reads and writes the shared plan tables; without it every plan is designed for the learner alone |

Optional overrides:
- `LLM_PROVIDER` — defaults to `anthropic`
- `LLM_MODEL` — defaults to `claude-sonnet-4-6`

### Database Setup

Run the following SQL in your Supabase SQL Editor to create the required tables:

```sql
create table conversation_history (
  user_id uuid references auth.users not null,
  language text not null,
  messages jsonb default '[]',
  primary key (user_id, language)
);

create table language_memory (
  user_id uuid references auth.users not null,
  language text not null,
  data jsonb default '{}',
  primary key (user_id, language)
);

create table language_time (
  user_id uuid references auth.users not null,
  language text not null,
  total_seconds integer not null default 0,
  updated_at timestamp with time zone default now(),
  primary key (user_id, language)
);

create table practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  language text not null,
  created_at timestamp with time zone not null default now(),
  finished_at timestamp with time zone,
  abandoned_at timestamp with time zone,
  items jsonb not null default '[]',
  results jsonb not null default '[]',
  messages jsonb not null default '[]',
  score integer
);

-- existing tables only:
alter table practice_sessions add column abandoned_at timestamptz;

create index practice_sessions_user_language_idx
  on practice_sessions (user_id, language, created_at desc);

alter table practice_sessions enable row level security;

create policy "Users manage their own practice sessions"
  on practice_sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table learn_compactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  language text not null,
  created_at timestamptz default now(),
  dropped_key text not null,
  messages jsonb not null,
  summary text,
  extract jsonb,
  extract_error text,
  extract_attempts int not null default 0,
  unique (user_id, language, dropped_key)
);
create index learn_compactions_user_language_idx on learn_compactions (user_id, language, created_at);
alter table learn_compactions enable row level security;
create policy "Users read their own compactions" on learn_compactions for select using (auth.uid() = user_id);
create policy "Users add their own compactions" on learn_compactions for insert with check (auth.uid() = user_id);
create policy "Users update their own compaction extracts" on learn_compactions for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- only for a learn_compactions table created before this column existed:
alter table learn_compactions add column extract_attempts int not null default 0;
-- existing conversation_history tables:
alter table conversation_history add column extracted_through_ts bigint;

create table plan_designs (
  user_id uuid references auth.users not null,
  language text not null,
  attempt_id uuid not null,
  status text not null check (status in ('designing', 'roadmap', 'failed')),
  request jsonb not null,
  roadmap jsonb,
  error text,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, language)
);

create table plan_design_units (
  user_id uuid references auth.users not null,
  language text not null,
  unit_id text not null,
  status text not null check (status in ('designing', 'ready', 'failed')),
  detail jsonb,
  started_at timestamptz not null default now(),
  primary key (user_id, language, unit_id)
);

alter table plan_designs enable row level security;
alter table plan_design_units enable row level security;

create policy "Users manage their own plan designs"
  on plan_designs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage their own plan design units"
  on plan_design_units for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table shared_plans (
  language text not null,
  goal_id text not null,
  level_id text not null,
  status text not null check (status in ('designing', 'ready', 'failed')),
  claimed_at timestamptz not null default now(),
  roadmap jsonb,
  designed_by text,
  created_at timestamptz not null default now(),
  primary key (language, goal_id, level_id)
);

create table shared_plan_units (
  language text not null,
  goal_id text not null,
  level_id text not null,
  unit_id text not null,
  status text not null check (status in ('designing', 'ready', 'failed')),
  claimed_at timestamptz not null default now(),
  detail jsonb,
  primary key (language, goal_id, level_id, unit_id)
);

-- no policies: only the secret key can read or write the shared plans
alter table shared_plans enable row level security;
alter table shared_plan_units enable row level security;
```

Enable **Row Level Security** and add policies so users can only read/write their own rows.

### Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project Structure

```
src/
├── app/                 # Next.js routes (pages, API, auth callbacks)
│   ├── api/agent/       # Agent SSE streaming endpoints
│   ├── learn/[language] # Language learning session page
│   └── login/           # Google OAuth login
├── framework/           # Shared framework code
│   ├── hooks/           # React hooks (useAgent, etc.)
│   ├── memory/          # Persistence logic
│   ├── provider/        # LLM provider config
│   ├── server/          # Server utilities
│   ├── ui/              # Shared UI components
│   └── types.ts         # Core framework types
├── lang-app/           # Language-learning domain logic
│   ├── config.ts        # Supported languages & LLM config
│   ├── memory/          # Language memory types
│   ├── system-prompt.ts # AI tutor system prompt
│   └── tools/           # Exercise tool definitions
└── lib/                # Client/server Supabase clients
```

## Contributing

We welcome contributions. A few guidelines:

1. **Open an issue first** for large changes or new features.
2. Keep changes focused — one concern per PR.
3. Follow existing TypeScript and Tailwind conventions.
4. Ensure the dev server starts and the build passes:
   ```bash
   npm run build
   ```

## License

[MIT](LICENSE)
