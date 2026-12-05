# Coinsight

Track, analyze, and forecast your spending — built with Next.js (App Router, TypeScript), Tailwind CSS, Supabase (Postgres + Auth + RLS), and Recharts, formatted in Indian Rupees (`INR` / `₹`).

🚀 **Live Demo:** [Open Coinsight](https://coinsight-app-jade.vercel.app)

An AI-powered personal finance management application that helps users track expenses, analyze spending patterns and gain financial insights.

## Setup

### 1. Supabase Project & Schema
1. Create a new project in [Supabase](https://supabase.com).
2. Open the **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql) to create tables (`categories`, `transactions`, `budgets`, `savings_goals`), enable Row Level Security, and set up the signup trigger for default categories.
3. Then run [`supabase/migration_import.sql`](supabase/migration_import.sql) to add `import_hash`, `source`, the `(user_id, import_hash)` unique index, and the `category_rules` table with RLS.

### 2. Environment Variables
Copy `.env.example` to `.env.local` and fill in your Supabase project credentials (**Project Settings -> API**):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`, register an account, and sign in.

### Scripts
- `npm run dev` — Start development server
- `npm run build` — Production build
- `npm run typecheck` — TypeScript check (`tsc --noEmit`)
- `npm run lint` — ESLint check
- `npm test` — Run unit tests (`vitest run`)

## Demo Flow
1. Go to **Settings** (`/settings`) -> **Demo data**.
2. Click **Seed demo data** to insert 6 months of sample INR transactions (`source = 'manual'`), sample budgets, and a savings goal.
3. Click **Try sample statement import** to open `/transactions/import?demo=sample` with [`public/sample-statement.csv`](public/sample-statement.csv) pre-loaded and dates adjusted in memory to the current month (so they do not overlap the seeded 6-month history).
4. Review auto-categorized rows, optionally check **Remember for similar** to save a `category_rules` entry, and click **Confirm import**.
5. Explore **Dashboard**, **Budgets**, **Savings**, and **Insights**, or export filtered rows from **Transactions** using **Export CSV**.
6. Use **Clear demo data** in **Settings** to remove only seeded demo records without touching real transactions.

## Deploying to Vercel
1. Push the repository to GitHub/GitLab/Bitbucket and import it in [Vercel](https://vercel.com).
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel **Project Settings -> Environment Variables**.
3. Deploy the project to get your production URL (e.g. `https://your-app.vercel.app`).
4. In Supabase **Authentication -> URL Configuration**:
   - Set **Site URL** to `https://your-app.vercel.app`.
   - Add `https://your-app.vercel.app/**` (and `https://your-app.vercel.app/auth/callback`) to **Redirect URLs**.
