# City Tech Course Advisor - AI Agent

An intelligent course advisor chatbot for City Tech (New York City College of Technology) that helps students navigate program requirements, check prerequisites, and plan their academic schedule.

> 📄 **For the comprehensive final project report with system architecture diagrams and data flow documentation, see [PROJECT_REPORT.md](./PROJECT_REPORT.md)**

## Table of Contents

- [Overview](#overview)
- [Tech Stack: Why It's Overkill](#tech-stack-why-its-overkill)
- [Getting Started](#getting-started)
- [AI Agent Architecture](#ai-agent-architecture)
- [Tools \& Implementation](#tools--implementation)
- [Key Technologies](#key-technologies)
- [Project Structure](#project-structure)

---

## Overview

This is a conversational AI agent designed to assist City Tech students with course planning and academic advising. While the core functionality is essentially a chatbot interface, the implementation leverages production-grade technologies and architectural patterns to demonstrate advanced software engineering concepts.

**Core Features:**

- Natural language course queries ("What prerequisites do I need for CET 2305?")
- Program requirement lookups
- Semester planning assistance
- Course set exploration (elective options)
- Academic term and section information

---

## Tech Stack: Why It's Overkill

For a simple AI chat interface, this project employs an enterprise-grade tech stack that would typically be used for large-scale production applications:

### Frontend

- **Next.js 15** with App Router - Full-stack React framework with server-side rendering
- **React 19** - Latest React with concurrent features
- **TypeScript** - Type safety for a project that could be built with vanilla JavaScript
- **Tailwind CSS v4** - Utility-first CSS framework with JIT compilation
- **Radix UI** - Headless component library for accessible UI primitives

### AI Infrastructure

- **Vercel AI SDK** - Production-grade AI integration framework
- **Google Gemini 2.5 Flash** - Multi-modal LLM with tool calling capabilities
- **Custom AI Agent System** with multi-step reasoning and tool orchestration

### Backend & Data Fetching

- **Puppeteer** - Headless browser for web scraping (with serverless Chromium)
- **CourseDog API Integration** - Direct API access for course data
- **Custom retry logic** with exponential backoff for fault tolerance

### Developer Experience

- **Biome** - Modern linter and formatter (replaces ESLint + Prettier)
- **Turbopack** - Next-generation bundler (Webpack replacement)
- **Markdown rendering** with syntax highlighting (Shiki)

**Why This Is Overkill:**
A simple chatbot could be built with vanilla HTML/CSS/JS and OpenAI's API in ~200 lines of code. This project uses:

- A full React framework with SSR
- Type-safe end-to-end architecture
- Production-grade error handling and retry logic
- Complex tool orchestration with multi-step reasoning
- Serverless deployment infrastructure

The goal is to demonstrate **software engineering best practices** and **scalable architecture**, not just build a minimum viable product.

---

## Getting Started

### Prerequisites

- **Node.js** 18+ installed
- **npm**, **yarn**, **pnpm**, or **bun**
- Google Generative AI API key (from [Google AI Studio](https://makersuite.google.com/app/apikey))

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/yourusername/studentcourseagent.git
   cd studentcourseagent
   ```

2. **Install dependencies**

   ```bash
   npm install
   # or
   yarn install
   # or
   pnpm install
   ```

3. **Set up environment variables**

   Create a `.env.local` file in the root directory:

   ```bash
   # Google AI API Key (required)
   GOOGLE_GENERATIVE_AI_API_KEY="your_google_api_key_here"

   # OpenAI API Key (optional, not currently used but configured)
   OPENAI_API_KEY="your_openai_api_key_here"
   ```

   **To get your Google API key:**

   - Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
   - Sign in with your Google account
   - Click "Create API Key"
   - Copy the key and paste it into `.env.local`

4. **Run the development server**

   ```bash
   npm run dev
   ```

5. **Open the application**

   Navigate to [http://localhost:3000](http://localhost:3000) in your browser

### Build for Production

```bash
npm run build
npm start
```

---

## AI Agent Architecture

This project implements a **multi-tool AI agent** using the Vercel AI SDK's tool calling capabilities. Unlike simple prompt-response chatbots, this agent can:

1. **Reason about user queries** and determine which tools to call
2. **Execute multiple tools in parallel** when appropriate
3. **Chain tool calls** across multiple reasoning steps
4. **Synthesize information** from multiple data sources
5. **Cite sources** automatically using custom HTML tags

### How It Works

```typescript
// Simplified flow:
User Query → AI Model (Gemini) → Tool Selection → Tool Execution → Response Synthesis
```

**Example conversation flow:**

```
User: "What courses do I need for the CET BTech program?"

Step 1: AI calls listPrograms() tool
Step 2: AI parses HTML to find "CET BTech" program URL
Step 3: AI calls getProgramCourses(url) tool
Step 4: AI receives structured program requirements
Step 5: AI synthesizes response with source citations
```

### Multi-Step Reasoning

The agent uses the AI SDK's `streamText` function with a step limit of 10, allowing it to:

- Make initial tool calls to gather context
- Analyze tool results
- Make follow-up tool calls if needed
- Present a final comprehensive answer

This is implemented in `src/app/api/chat/route.ts`:

```typescript
const result = streamText({
  model: google("gemini-2.5-flash"),
  system: SYSTEM_PROMPT,
  messages: convertedMessages,
  tools,
  temperature: 0,
  stopWhen: stepCountIs(10),
});
```

---

## Tools & Implementation

The AI agent has access to **7 specialized tools** for gathering course and program information:

### 1. `getCourseInfo`

**Purpose:** Fetch detailed course information including prerequisites, corequisites, and available sections

**Parameters:**

- `courseCode` (string): Course code (e.g., "CET 1111", "ENG 1101")
- `termId` (optional): Filter sections by semester

**Data Source:** CourseDog API

**Implementation:** Direct API calls to City Tech's CourseDog system

- Course search endpoint
- Course details endpoint
- Prerequisites/requirement groups
- Section availability across multiple terms

### 2. `getProgramCourses`

**Purpose:** Get complete program requirements organized by semester

**Parameters:**

- `url` (string): Program URL or code (e.g., "https://citytech.catalog.cuny.edu/programs/CET-BT")

**Data Source:** CourseDog API

**Implementation:**

- Fetches program metadata
- Extracts degree map structure
- Resolves course group IDs to actual courses
- Resolves course set IDs to course set metadata

### 3. `listPrograms`

**Purpose:** List all available programs at City Tech

**Parameters:** None

**Data Source:** CourseDog API

**Returns:** HTML table with program names, degrees, CIP codes, and URLs

### 4. `getCourseSetDetails`

**Purpose:** Get all courses available in a course set (e.g., "Flexible Core - Creative Expression")

**Parameters:**

- `courseSetId` (string): Course set ID from program requirements

**Data Source:** CourseDog API

**Implementation:** Fetches dynamic course lists for elective groups

### 5. `getCatalogNavigation`

**Purpose:** Get the catalog's navigation structure

**Parameters:** None

**Data Source:** Web scraping (Fetch API)

**Implementation:**

- Fetches City Tech catalog homepage
- Extracts navigation menu structure
- Returns all available catalog pages with URLs

### 6. `getCatalogPage`

**Purpose:** Fetch content from a specific catalog page (policies, tuition, etc.)

**Parameters:**

- `url` (string): Catalog page URL

**Data Source:** Web scraping (Fetch API)

**Implementation:** HTML parsing with retry logic and exponential backoff

### 7. `listAvailableTerms`

**Purpose:** Get all available academic terms (semesters)

**Parameters:** None

**Data Source:** CourseDog API

**Implementation:**

- Dynamic term discovery by probing API
- Caches results for 1 hour
- Returns term IDs, display names, and date ranges

---

## Key Technologies

### 1. Vercel AI SDK (`ai` package)

The Vercel AI SDK provides the foundation for our AI agent:

**Key Features Used:**

- **`streamText`**: Streaming LLM responses with tool support
- **`tool()`**: Type-safe tool definitions with Zod schemas
- **`useChat`**: React hook for chat UI state management
- **`UIMessage`**: Message format for AI/user interactions

**Why This Matters:**
The AI SDK abstracts away the complexity of:

- Streaming responses from LLMs
- Tool calling protocols
- Message history management
- Type safety between client and server

**Code Example:**

```typescript
// Tool definition (src/lib/tools.ts)
export const getCourseInfoTool = tool({
  description: "Get detailed course information...",
  parameters: z.object({
    courseCode: z.string(),
    termId: z.string().optional(),
  }),
  execute: async (params) => {
    // Tool implementation
  },
});
```

### 2. Zod Schema Validation

**What It Does:** Runtime type validation and type inference

**Why It's Used:**

- Validates AI tool parameters at runtime
- Provides type safety for API responses
- Generates TypeScript types automatically from schemas

**Example:**

```typescript
const courseParams = z.object({
  courseCode: z.string().describe("Course code like CET1111"),
  termId: z.string().optional(),
});
// TypeScript type is automatically inferred
type CourseParams = z.infer<typeof courseParams>;
```

### 3. Puppeteer + Serverless Chromium

**What It Does:** Headless browser automation for web scraping

**Why It's Used:**
While most data comes from the CourseDog API, some catalog pages require web scraping:

- Academic policies
- Tuition information
- General catalog content

**Serverless Optimization:**

- Uses `@sparticuz/chromium` for AWS Lambda/Vercel compatibility
- Implements browser instance pooling to reduce cold starts
- Configures single-process mode for serverless environments

**Implementation Detail:**

```typescript
// Different configs for dev vs. production
const isDev = process.env.NODE_ENV === "development";
if (isDev) {
  // Use local Puppeteer's Chromium
} else {
  // Use @sparticuz/chromium for serverless
}
```

### 4. Next.js App Router

**What It Does:** React framework with server-side rendering and API routes

**Key Features Used:**

- **Server Components**: Reduce client-side JavaScript
- **API Routes**: `/api/chat` endpoint for AI interactions
- **Server Actions**: Form submissions and mutations
- **Streaming**: Real-time AI response streaming

**Architecture:**

```
src/app/
├── page.tsx          # Client component (chat UI)
├── layout.tsx        # Root layout
└── api/
    └── chat/
        └── route.ts  # AI agent API endpoint
```

### 5. Radix UI Primitives

**What It Does:** Unstyled, accessible component primitives

**Components Used:**

- `@radix-ui/react-avatar` - User/AI avatars
- `@radix-ui/react-tooltip` - Hover tooltips
- `@radix-ui/react-collapsible` - Expandable tool calls
- `@radix-ui/react-hover-card` - Source citations

**Why Not Just Use Divs?**

- Built-in keyboard navigation
- ARIA attributes for screen readers
- Focus management
- Cross-browser compatibility

### 6. React Markdown + Shiki

**What It Does:** Render AI responses as formatted markdown with syntax highlighting

**Features:**

- GitHub Flavored Markdown (GFM) support
- Code block syntax highlighting with Shiki
- Line breaks preserved (`remark-breaks`)
- Custom components for citations

**Example:**

```typescript
<ReactMarkdown
  remarkPlugins={[remarkGfm, remarkBreaks]}
  components={{
    code: CustomCodeBlock,
    citesource: CustomSourceCitation,
  }}
>
  {aiResponse}
</ReactMarkdown>
```

### 7. Fault Tolerance & Retry Logic

**Implementation:** Custom `fetchWithRetry` function with exponential backoff

**Features:**

- Retries on transient errors (5xx, timeouts, 429 rate limits)
- Doesn't retry on permanent errors (4xx except 429)
- Exponential backoff: 1s, 2s, 4s delays
- 10-second timeout per request
- Up to 3 retry attempts

**Code:**

```typescript
export async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  retries = MAX_RETRIES
): Promise<Response> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      // ... error handling and retry logic
    } catch (error) {
      const delay = RETRY_DELAY * Math.pow(2, attempt - 1); // Exponential backoff
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
```

### 8. Google Gemini 2.5 Flash

**Model:** `gemini-2.5-flash` via `@ai-sdk/google`

**Why Gemini?**

- **Native tool calling support** (function calling)
- **Fast inference** (Flash variant optimized for speed)
- **Large context window** (handles long program requirements)
- **Structured output** (JSON tool parameters)

**Configuration:**

```typescript
model: google("gemini-2.5-flash"),
temperature: 0,  // Maximum factual accuracy
stopWhen: stepCountIs(10),  // Max 10 reasoning steps
```

**Temperature = 0:** Ensures deterministic, factual responses rather than creative ones.

---

## Project Structure

```
studentcourseagent/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── chat/
│   │   │       └── route.ts          # AI agent API endpoint
│   │   ├── page.tsx                  # Main chat interface
│   │   └── layout.tsx                # Root layout
│   ├── components/
│   │   ├── chat-client.tsx           # Chat UI state management
│   │   ├── ui/
│   │   │   ├── message.tsx           # Message component
│   │   │   ├── response-stream.tsx   # Streaming response handler
│   │   │   ├── tool.tsx              # Tool call visualization
│   │   │   ├── source.tsx            # Source citation component
│   │   │   └── ...                   # Other UI components
│   │   └── ai-elements/
│   │       └── response.tsx          # AI response wrapper
│   └── lib/
│       ├── tools.ts                  # AI tool definitions
│       ├── scraper.ts                # CourseDog API integration
│       ├── catalog-scraper.ts        # Web scraping utilities
│       └── utils.ts                  # Utility functions
├── public/                           # Static assets
├── .env.local                        # Environment variables (not in git)
├── package.json                      # Dependencies
├── tsconfig.json                     # TypeScript configuration
├── tailwind.config.ts               # Tailwind CSS configuration
├── next.config.ts                   # Next.js configuration
└── README.md                        # This file
```

### Key Files Explained

**`src/app/api/chat/route.ts`**

- The brain of the AI agent
- Defines the system prompt (agent instructions)
- Configures the LLM model and tools
- Handles streaming responses
- Implements logging for debugging

**`src/lib/tools.ts`**

- Defines all 7 AI tools
- Zod schemas for type-safe parameters
- Tool execution logic (calls scrapers/APIs)
- Error handling for each tool

**`src/lib/scraper.ts`**

- CourseDog API integration
- Course search and details
- Program requirement fetching
- Term discovery and caching
- Course section availability

**`src/lib/catalog-scraper.ts`**

- Web scraping with Fetch API
- Catalog navigation extraction
- Page content fetching
- Retry logic with exponential backoff

**`src/components/chat-client.tsx`**

- React client component
- Uses `useChat` hook from AI SDK
- Manages chat state
- Handles user input
- Streams AI responses

---

## Technical Highlights

### 1. Type Safety End-to-End

- **TypeScript** for all code
- **Zod** for runtime validation
- **AI SDK** type inference from tool schemas
- **React** prop types for components

### 2. Performance Optimizations

- **Server Components** reduce client-side JavaScript
- **Streaming responses** for immediate feedback
- **Browser instance pooling** (Puppeteer)
- **Term data caching** (1-hour cache)
- **Parallel tool calls** when independent

### 3. Error Handling

- Retry logic with exponential backoff
- Graceful degradation (tools return error objects)
- Detailed logging for debugging
- User-friendly error messages

### 4. User Experience

- Real-time streaming responses
- Source citations with hover cards
- Expandable tool call details
- Markdown formatting
- Syntax-highlighted code blocks
- Sticky scroll behavior

### 5. Scalability

- Serverless-ready (Vercel deployment)
- Stateless API design
- No database required (stateless conversations)
- Can handle concurrent users

---

## Development Commands

```bash
# Development server with hot reload
npm run dev

# Production build
npm run build

# Start production server
npm start

# Lint code with Biome
npm run lint

# Format code with Biome
npm run format
```

---

## Deployment

This project is optimized for deployment on **Vercel**:

1. Push your code to GitHub
2. Import the repository in Vercel
3. Add your `GOOGLE_GENERATIVE_AI_API_KEY` environment variable
4. Deploy

**Note:** The serverless function timeout is set to 60 seconds (max for Vercel Hobby plan) to accommodate Puppeteer scraping operations.

---

## Limitations & Future Improvements

**Current Limitations:**

- No persistent chat history (each session is independent)
- No user authentication
- Can't access real-time course availability/enrollment numbers
- Can't register students for courses
- No transfer credit evaluation

**Potential Improvements:**

- Add authentication with user profiles
- Implement chat history with database (PostgreSQL/MongoDB)
- Add course availability tracking
- Build degree audit functionality
- Create mobile app version
- Add support for other CUNY schools

---

## Acknowledgments

- **City Tech Catalog** - Course data source
- **CourseDog** - API for academic data
- **Google AI** - Gemini language model
- **Vercel** - AI SDK and hosting platform
- **Radix UI** - Accessible component primitives

---

## License

This project is for educational purposes as part of a school assignment.

---

## Contact

For questions or issues, please contact the project maintainer or open an issue on GitHub.
