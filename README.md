# SplitMint – Your Gateway to Karbon

SplitMint is a group expense-splitting web app built for the Karbon hackathon.

## Tech Stack

- Next.js 14 (App Router, TypeScript)
- PostgreSQL (NeonDB / Supabase) + Prisma
- JWT auth with email/password
- TailwindCSS
- (Optional) OpenAI API for MintSense (NL → structured expense)

## Features

1. **Authentication**
   - Email registration & login
2. **Groups**
   - Create groups (primary user + up to 3 participants)
   - Edit group name
   - Cascade delete with all participants and expenses
3. **Participants**
   - Add / edit participants in a group
   - Safe removal with linked-expense checks
4. **Expenses**
   - Add/edit/delete expenses with description, amount, date, payer, participants
   - Split modes: equal, custom amount, percentage
   - Automatic balance recalculation with consistent rounding
5. **Balance Engine**
   - Computes per-participant net balance
   - Minimal settlement suggestions (“who pays whom how much”)
6. **Visualizations**
   - Summary cards (total spent, you owe, owed to you)
   - Balance table with color-coded amounts
   - Expense list with payer and split details
7. **Search & Filters**
   - Filter expenses by text, participant, amount range, date range
8. **MintSense (optional)**
   - Natural language → structured expense via OpenAI
   - Auto-categorization & readable summaries

## Running locally

```bash
npm install
npx prisma migrate dev
npm run dev
# open http://localhost:3000
