# City Tech Course Advisor - AI Agent
## Final Project Report

**Course:** CET 4973  
**Student:** Anthony Ruvinov  
**Date:** December 2025

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Application Links](#application-links)
3. [Query Screenshot](#query-screenshot)
4. [System Architecture](#system-architecture)
5. [Agentic AI System Design](#agentic-ai-system-design)
6. [Tool Call Architecture](#tool-call-architecture)
7. [Data Flow & Integration](#data-flow--integration)
8. [CourseDog API Integration](#coursedog-api-integration)
9. [Serverless Puppeteer Implementation](#serverless-puppeteer-implementation)
10. [Technical Stack](#technical-stack)
11. [Key Features](#key-features)
12. [Challenges & Solutions](#challenges--solutions)
13. [Future Improvements](#future-improvements)

---

## Project Overview

The City Tech Course Advisor is an intelligent AI-powered chatbot that helps students at New York City College of Technology (City Tech) navigate program requirements, check prerequisites, and plan their academic schedules. Unlike traditional chatbots that rely on pre-defined responses, this system implements a **multi-tool AI agent** that can reason about user queries and execute multiple data-gathering operations to provide accurate, contextual answers.

### Key Capabilities

- **Natural Language Understanding**: Students can ask questions in plain English
- **Real-time Data Fetching**: Course and program information is fetched live from official sources
- **Multi-step Reasoning**: The AI can chain multiple tool calls to answer complex questions
- **Source Citation**: All responses include citations to official catalog pages
- **Streaming Responses**: Users see real-time progress as the AI processes their query

---

## Application Links

### 🌐 Live Application

**URL:** `[INSERT YOUR VERCEL DEPLOYMENT URL HERE]`

> Example: `https://citytech-course-advisor.vercel.app`

### 📁 Source Repository

**GitHub:** `[INSERT YOUR GITHUB REPOSITORY URL HERE]`

> Example: `https://github.com/yourusername/studentcourseagent`

---

## Query Screenshot

Below is a screenshot demonstrating the AI agent responding to a student query:

![Query Screenshot](./screenshots/query-example.png)

> **To add your screenshot:**
> 1. Create a `screenshots` folder in the project root
> 2. Take a screenshot of the application showing a query and response
> 3. Save it as `query-example.png` in the screenshots folder
> 4. The image will automatically appear here

### Example Query Demonstrated

**User Query:** "What prerequisites do I need for CET 2305?"

**AI Response:** The AI agent:
1. Called `getCourseInfo` to fetch course details
2. Retrieved prerequisite information from the CourseDog API
3. Presented a formatted response with source citations

---

## System Architecture

### High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              CITY TECH COURSE ADVISOR                            │
│                              System Architecture                                 │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                                  CLIENT LAYER                                    │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │                         Next.js Frontend (React 19)                      │    │
│  │  ┌────────────────┐   ┌─────────────────┐   ┌──────────────────────┐    │    │
│  │  │  Chat Client   │   │  useChat Hook   │   │  Streaming Renderer  │    │    │
│  │  │  Component     │◄──┤  (AI SDK)       │◄──┤  (Streamdown)        │    │    │
│  │  └────────────────┘   └─────────────────┘   └──────────────────────┘    │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└───────────────────────────────────┬─────────────────────────────────────────────┘
                                    │ HTTP POST (Streaming)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                  API LAYER                                       │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │                        Next.js API Route (/api/chat)                     │    │
│  │  ┌────────────────────────────────────────────────────────────────┐     │    │
│  │  │                      AI AGENT ORCHESTRATOR                      │     │    │
│  │  │  ┌──────────────┐  ┌─────────────────┐  ┌──────────────────┐   │     │    │
│  │  │  │   System     │  │   Gemini 2.5    │  │    Tool          │   │     │    │
│  │  │  │   Prompt     │──┤   Flash Model   │──┤    Execution     │   │     │    │
│  │  │  └──────────────┘  └─────────────────┘  └──────────────────┘   │     │    │
│  │  └────────────────────────────────────────────────────────────────┘     │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└───────────────────────────────────┬─────────────────────────────────────────────┘
                                    │ Tool Calls
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                  TOOLS LAYER                                     │
│  ┌───────────────┐ ┌───────────────┐ ┌───────────────┐ ┌───────────────┐        │
│  │ getCourseInfo │ │ listPrograms  │ │getProgramCours│ │getCourseSet   │        │
│  │               │ │               │ │es             │ │Details        │        │
│  └───────┬───────┘ └───────┬───────┘ └───────┬───────┘ └───────┬───────┘        │
│  ┌───────────────┐ ┌───────────────┐ ┌───────────────┐                          │
│  │getCatalogNav  │ │getCatalogPage │ │listAvailable  │                          │
│  │igation       │ │               │ │Terms          │                          │
│  └───────┬───────┘ └───────┬───────┘ └───────┬───────┘                          │
└──────────┼─────────────────┼─────────────────┼──────────────────────────────────┘
           │                 │                 │
           ▼                 ▼                 ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              DATA SOURCES LAYER                                  │
│  ┌─────────────────────────────────┐   ┌─────────────────────────────────┐      │
│  │        CourseDog API            │   │     City Tech Catalog           │      │
│  │  ┌───────────────────────────┐  │   │  ┌───────────────────────────┐  │      │
│  │  │ /api/v1/cm/nyt01/courses  │  │   │  │ Puppeteer + Chromium      │  │      │
│  │  │ /api/v1/cm/nyt01/programs │  │   │  │ (Serverless)              │  │      │
│  │  │ /api/v1/ca/nyt01/sections │  │   │  │                           │  │      │
│  │  │ /api/v1/nyt01/courseSets  │  │   │  │ HTML → Text Extraction    │  │      │
│  │  └───────────────────────────┘  │   │  └───────────────────────────┘  │      │
│  │  • Course Search & Details      │   │  • Catalog Navigation          │      │
│  │  • Program Requirements         │   │  • Policy Pages                │      │
│  │  • Section Schedules            │   │  • General Information         │      │
│  │  • Prerequisites                │   │                                 │      │
│  └─────────────────────────────────┘   └─────────────────────────────────┘      │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Architecture Components

| Layer | Technology | Purpose |
|-------|------------|---------|
| **Client** | Next.js 15 + React 19 | User interface and chat experience |
| **API** | Next.js API Routes | Request handling and AI orchestration |
| **AI** | Google Gemini 2.5 Flash | Natural language understanding and tool calling |
| **Tools** | Custom Zod-validated tools | Data fetching and processing |
| **Data** | CourseDog API + Puppeteer | Official course and program data |

---

## Agentic AI System Design

### What Makes This an "Agentic" System?

Traditional chatbots follow pre-defined rules or return static responses. This system is **agentic** because:

1. **Autonomous Decision Making**: The AI decides which tools to call based on the user's question
2. **Multi-step Reasoning**: The AI can chain multiple operations (up to 10 steps)
3. **Dynamic Data Access**: Real-time data fetching rather than static knowledge
4. **Self-Correction**: The AI can recognize errors and retry with different approaches

### Agent Reasoning Flow

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           AGENTIC REASONING LOOP                                 │
└─────────────────────────────────────────────────────────────────────────────────┘

     ┌──────────────────────────────────────────────────────────────────────┐
     │                         USER QUERY                                   │
     │           "What courses do I need for CET BTech?"                    │
     └────────────────────────────────┬─────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│  STEP 1: QUERY ANALYSIS                                                          │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │  Gemini 2.5 Flash analyzes the query:                                    │    │
│  │  • User is asking about program requirements                             │    │
│  │  • "CET BTech" = Computer Engineering Technology Bachelor's              │    │
│  │  • Need to: 1) Find program URL, 2) Get program courses                  │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────┬────────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│  STEP 2: TOOL SELECTION & EXECUTION                                              │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │  AI decides to call: listPrograms()                                      │    │
│  │                                                                          │    │
│  │  ┌─────────────────┐       ┌─────────────────┐                          │    │
│  │  │  listPrograms() │──────▶│  CourseDog API  │                          │    │
│  │  │                 │◀──────│  (200 programs) │                          │    │
│  │  └─────────────────┘       └─────────────────┘                          │    │
│  │                                                                          │    │
│  │  Result: HTML table with all programs including CET-BT                   │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────┬────────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│  STEP 3: RESULT ANALYSIS & NEXT ACTION                                           │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │  AI parses listPrograms result:                                          │    │
│  │  • Found: <a href="/programs/CET-BT">Computer Engineering Tech BTech</a> │    │
│  │  • Extracted URL: https://citytech.catalog.cuny.edu/programs/CET-BT      │    │
│  │  • Next step: Call getProgramCourses with this URL                       │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────┬────────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│  STEP 4: SECOND TOOL CALL                                                        │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │  AI calls: getProgramCourses("CET-BT")                                   │    │
│  │                                                                          │    │
│  │  ┌─────────────────────┐       ┌─────────────────┐                      │    │
│  │  │ getProgramCourses() │──────▶│  CourseDog API  │                      │    │
│  │  │                     │◀──────│  (Program Data) │                      │    │
│  │  └─────────────────────┘       └─────────────────┘                      │    │
│  │                                                                          │    │
│  │  Result: Formatted program requirements by semester                      │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────┬────────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│  STEP 5: RESPONSE SYNTHESIS                                                      │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │  AI synthesizes final response:                                          │    │
│  │  • Organizes courses by semester                                         │    │
│  │  • Explains prerequisites and course sequences                           │    │
│  │  • Adds source citations to official catalog                             │    │
│  │  • Formats with markdown for readability                                 │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────┬────────────────────────────────────────────┘
                                     │
                                     ▼
     ┌──────────────────────────────────────────────────────────────────────┐
     │                        FINAL RESPONSE                                │
     │   Streamed to user with formatted markdown and source citations      │
     └──────────────────────────────────────────────────────────────────────┘
```

### Multi-Step Execution Configuration

```typescript
const result = streamText({
  model: google("gemini-2.5-flash"),
  system: SYSTEM_PROMPT,
  messages: convertedMessages,
  tools,
  temperature: 0,           // Maximum factual accuracy
  stopWhen: stepCountIs(10), // Up to 10 reasoning steps
});
```

---

## Tool Call Architecture

### Available Tools

The AI agent has access to **7 specialized tools**, each with a specific purpose:

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              AI TOOL ECOSYSTEM                                   │
└─────────────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────┐    ┌────────────────────────────────────┐
│          COURSE TOOLS              │    │          PROGRAM TOOLS             │
├────────────────────────────────────┤    ├────────────────────────────────────┤
│                                    │    │                                    │
│  ┌──────────────────────────────┐  │    │  ┌──────────────────────────────┐  │
│  │       getCourseInfo          │  │    │  │       listPrograms           │  │
│  ├──────────────────────────────┤  │    │  ├──────────────────────────────┤  │
│  │ • Course details             │  │    │  │ • All City Tech programs     │  │
│  │ • Prerequisites              │  │    │  │ • Degree types               │  │
│  │ • Corequisites               │  │    │  │ • Program URLs               │  │
│  │ • Section schedules          │  │    │  │ • CIP codes                  │  │
│  │ • Enrollment info            │  │    │  └──────────────────────────────┘  │
│  └──────────────────────────────┘  │    │                                    │
│                                    │    │  ┌──────────────────────────────┐  │
│  ┌──────────────────────────────┐  │    │  │    getProgramCourses         │  │
│  │    getCourseSetDetails       │  │    │  ├──────────────────────────────┤  │
│  ├──────────────────────────────┤  │    │  │ • Semester-by-semester       │  │
│  │ • Elective course options    │  │    │  │ • Required courses           │  │
│  │ • Flexible core choices      │  │    │  │ • Course set requirements    │  │
│  │ • Course descriptions        │  │    │  │ • Credit hours               │  │
│  └──────────────────────────────┘  │    │  └──────────────────────────────┘  │
│                                    │    │                                    │
└────────────────────────────────────┘    └────────────────────────────────────┘

┌────────────────────────────────────┐    ┌────────────────────────────────────┐
│         CATALOG TOOLS              │    │          UTILITY TOOLS             │
├────────────────────────────────────┤    ├────────────────────────────────────┤
│                                    │    │                                    │
│  ┌──────────────────────────────┐  │    │  ┌──────────────────────────────┐  │
│  │    getCatalogNavigation      │  │    │  │     listAvailableTerms       │  │
│  ├──────────────────────────────┤  │    │  ├──────────────────────────────┤  │
│  │ • Catalog structure          │  │    │  │ • Available semesters        │  │
│  │ • Available pages            │  │    │  │ • Term IDs for filtering     │  │
│  │ • Page URLs                  │  │    │  │ • Date ranges                │  │
│  └──────────────────────────────┘  │    │  └──────────────────────────────┘  │
│                                    │    │                                    │
│  ┌──────────────────────────────┐  │    │                                    │
│  │      getCatalogPage          │  │    │                                    │
│  ├──────────────────────────────┤  │    │                                    │
│  │ • Policy content             │  │    │                                    │
│  │ • Tuition information        │  │    │                                    │
│  │ • Academic requirements      │  │    │                                    │
│  └──────────────────────────────┘  │    │                                    │
│                                    │    │                                    │
└────────────────────────────────────┘    └────────────────────────────────────┘
```

### Tool Definition Structure

Each tool is defined using the Vercel AI SDK's `tool()` function with Zod schema validation:

```typescript
export const getCourseInfoTool = tool({
  description: "Get detailed course information including prerequisites...",
  parameters: z.object({
    courseCode: z.string().describe("Course code (e.g., CET1111, ENG1101)"),
    termId: z.string().optional().describe("Optional term ID for filtering"),
  }),
  execute: async (params) => {
    // Tool implementation
    const jsonData = await searchCourse(courseCode, termId);
    return { courseCode, data: jsonData };
  },
});
```

### Tool Selection Matrix

| User Question Type | Primary Tool | Secondary Tool(s) |
|-------------------|--------------|-------------------|
| "What is CET 1111?" | `getCourseInfo` | - |
| "List all programs" | `listPrograms` | - |
| "CET BTech requirements" | `listPrograms` | `getProgramCourses` |
| "What electives can I take?" | `getProgramCourses` | `getCourseSetDetails` |
| "Spring 2026 sections?" | `listAvailableTerms` | `getCourseInfo` |
| "What are the policies?" | `getCatalogNavigation` | `getCatalogPage` |

---

## Data Flow & Integration

### Complete Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              DATA FLOW ARCHITECTURE                              │
└─────────────────────────────────────────────────────────────────────────────────┘

USER INPUT: "What are the prerequisites for CET 2305?"
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         1. CLIENT PROCESSING                                     │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │  chat-client.tsx                                                         │    │
│  │  ┌─────────────────┐                                                     │    │
│  │  │ useChat() hook  │ ───────▶ Creates UIMessage object                   │    │
│  │  │                 │          { role: "user", content: "What are..." }   │    │
│  │  └─────────────────┘                                                     │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────┬────────────────────────────────────────────┘
                                     │ HTTP POST /api/chat
                                     │ Content-Type: application/json
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         2. API ROUTE PROCESSING                                  │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │  route.ts                                                                │    │
│  │  ┌─────────────────┐                                                     │    │
│  │  │ Parse Request   │ ───────▶ convertToModelMessages(messages)           │    │
│  │  │                 │                                                     │    │
│  │  └────────┬────────┘                                                     │    │
│  │           │                                                              │    │
│  │           ▼                                                              │    │
│  │  ┌─────────────────┐    SYSTEM_PROMPT + messages + tools                 │    │
│  │  │ streamText()    │ ◀──────────────────────────────────────────────────│    │
│  │  │                 │                                                     │    │
│  │  └────────┬────────┘                                                     │    │
│  └───────────┼──────────────────────────────────────────────────────────────┘    │
└──────────────┼──────────────────────────────────────────────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         3. AI MODEL PROCESSING                                   │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │  Google Gemini 2.5 Flash                                                 │    │
│  │                                                                          │    │
│  │  ┌──────────────────────────────────────────────────────────────────┐   │    │
│  │  │ Input Analysis:                                                   │   │    │
│  │  │ • Query: "prerequisites for CET 2305"                             │   │    │
│  │  │ • Intent: Course information request                              │   │    │
│  │  │ • Required tool: getCourseInfo                                    │   │    │
│  │  └──────────────────────────────────────────────────────────────────┘   │    │
│  │                           │                                              │    │
│  │                           ▼                                              │    │
│  │  ┌──────────────────────────────────────────────────────────────────┐   │    │
│  │  │ Tool Call Decision:                                               │   │    │
│  │  │ {                                                                 │   │    │
│  │  │   "name": "getCourseInfo",                                        │   │    │
│  │  │   "arguments": { "courseCode": "CET 2305" }                       │   │    │
│  │  │ }                                                                 │   │    │
│  │  └──────────────────────────────────────────────────────────────────┘   │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────┬────────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         4. TOOL EXECUTION                                        │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │  tools.ts → scraper.ts                                                   │    │
│  │                                                                          │    │
│  │  getCourseInfoTool.execute({ courseCode: "CET 2305" })                   │    │
│  │           │                                                              │    │
│  │           ▼                                                              │    │
│  │  ┌─────────────────┐                                                     │    │
│  │  │ searchCourse()  │ ─────────────────────────────────────────────────▶  │    │
│  │  └─────────────────┘                                                     │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────┬────────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         5. COURSEDOG API CALLS                                   │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │  scraper.ts - Multiple API calls in sequence                             │    │
│  │                                                                          │    │
│  │  ┌──────────────────────────────────────────────────────────────────┐   │    │
│  │  │ Step A: Course Search                                             │   │    │
│  │  │ GET /api/v1/cm/nyt01/courses/search/CET%202305                    │   │    │
│  │  │ ───────────────────────────────────────────────────────────────▶  │   │    │
│  │  │ Response: { courseGroupId: "1565641", name: "Microprocessors..." }│   │    │
│  │  └──────────────────────────────────────────────────────────────────┘   │    │
│  │                           │                                              │    │
│  │                           ▼                                              │    │
│  │  ┌──────────────────────────────────────────────────────────────────┐   │    │
│  │  │ Step B: Course Details                                            │   │    │
│  │  │ GET /api/v1/cm/nyt01/courses/1565641                              │   │    │
│  │  │ ───────────────────────────────────────────────────────────────▶  │   │    │
│  │  │ Response: { requirementGroup: "015432", description: "..." }      │   │    │
│  │  └──────────────────────────────────────────────────────────────────┘   │    │
│  │                           │                                              │    │
│  │                           ▼                                              │    │
│  │  ┌──────────────────────────────────────────────────────────────────┐   │    │
│  │  │ Step C: Prerequisites                                             │   │    │
│  │  │ GET /api/v1/nyt01/requirementGroups/015432                        │   │    │
│  │  │ ───────────────────────────────────────────────────────────────▶  │   │    │
│  │  │ Response: { catalogDisplayName: "CET 1111 with C or better" }     │   │    │
│  │  └──────────────────────────────────────────────────────────────────┘   │    │
│  │                           │                                              │    │
│  │                           ▼                                              │    │
│  │  ┌──────────────────────────────────────────────────────────────────┐   │    │
│  │  │ Step D: Section Availability (per term)                           │   │    │
│  │  │ GET /api/v1/ca/nyt01/sections/1259/1565641                        │   │    │
│  │  │ ───────────────────────────────────────────────────────────────▶  │   │    │
│  │  │ Response: { sections: [{ sectionNumber: "D112", ... }] }          │   │    │
│  │  └──────────────────────────────────────────────────────────────────┘   │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────┬────────────────────────────────────────────┘
                                     │ Combined JSON response
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         6. RESPONSE SYNTHESIS                                    │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │  Gemini 2.5 Flash                                                        │    │
│  │                                                                          │    │
│  │  Receives tool result:                                                   │    │
│  │  {                                                                       │    │
│  │    "courseCode": "CET 2305",                                             │    │
│  │    "data": {                                                             │    │
│  │      "courseDetails": { "name": "Microprocessors I", ... },              │    │
│  │      "prerequisites": { "catalogDisplayName": "CET 1111 with C..." },    │    │
│  │      "sectionsByTerm": { "1259": { "sections": [...] } }                 │    │
│  │    }                                                                     │    │
│  │  }                                                                       │    │
│  │                                                                          │    │
│  │  Generates response with:                                                │    │
│  │  • Formatted prerequisite information                                    │    │
│  │  • Course description                                                    │    │
│  │  • Section availability                                                  │    │
│  │  • Source citations                                                      │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────┬────────────────────────────────────────────┘
                                     │ Streaming chunks
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         7. CLIENT RENDERING                                      │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │  chat-client.tsx + Streamdown                                            │    │
│  │                                                                          │    │
│  │  ┌─────────────────┐                                                     │    │
│  │  │ Streamdown      │ ───────▶ Renders markdown progressively             │    │
│  │  │ Component       │          Converts citesource tags to UI             │    │
│  │  └─────────────────┘          Shows source citations                     │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────────┘

                                     │
                                     ▼
                    ┌─────────────────────────────────────┐
                    │        FINAL USER OUTPUT            │
                    │                                     │
                    │  "CET 2305 - Microprocessors I      │
                    │                                     │
                    │   **Prerequisites:**                │
                    │   - CET 1111 with a grade of C      │
                    │     or better                       │
                    │                                     │
                    │   **Description:**                  │
                    │   Introduction to microprocessor... │
                    │                                     │
                    │   **Sources:**                      │
                    │   📄 CET 2305 Course Catalog"       │
                    └─────────────────────────────────────┘
```

---

## CourseDog API Integration

### API Overview

CourseDog is the course catalog management system used by City Tech. The application directly integrates with their API to fetch real-time course and program data.

### API Endpoints Used

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           COURSEDOG API ENDPOINTS                                │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│  ENDPOINT                                    │  PURPOSE                         │
├──────────────────────────────────────────────┼──────────────────────────────────┤
│  /api/v1/cm/nyt01/courses/search/{query}     │  Search for courses by code      │
├──────────────────────────────────────────────┼──────────────────────────────────┤
│  /api/v1/cm/nyt01/courses/{courseId}         │  Get course details              │
├──────────────────────────────────────────────┼──────────────────────────────────┤
│  /api/v1/nyt01/requirementGroups/{id}        │  Get prerequisites               │
├──────────────────────────────────────────────┼──────────────────────────────────┤
│  /api/v1/ca/nyt01/sections/{term}/{course}   │  Get section schedules           │
├──────────────────────────────────────────────┼──────────────────────────────────┤
│  /api/v1/cm/nyt01/programs/search/$filters   │  Search all programs             │
├──────────────────────────────────────────────┼──────────────────────────────────┤
│  /api/v1/cm/nyt01/programs/{programId}       │  Get program details             │
├──────────────────────────────────────────────┼──────────────────────────────────┤
│  /api/v1/cm/nyt01/courseSets/{courseSetId}   │  Get elective course options     │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### API Authentication

The CourseDog API uses CORS-based authentication with specific headers:

```typescript
const COURSEDOG_HEADERS = {
  Accept: "application/json",
  Origin: "https://citytech.catalog.cuny.edu",
  Referer: "https://citytech.catalog.cuny.edu/courses",
};
```

### Dynamic Term Discovery

Terms (semesters) are discovered dynamically by probing the API:

```typescript
export async function fetchAvailableTerms(): Promise<TermInfo[]> {
  const terms: TermInfo[] = [];
  
  // Probe term IDs in a reasonable range
  for (let termId = 1255; termId <= 1275; termId++) {
    const apiUrl = `/api/v1/ca/nyt01/sections/${termId}/${testCourseId}`;
    const response = await fetch(apiUrl);
    
    if (response.ok) {
      const data = await response.json();
      // Extract term info from section dates
      terms.push({
        id: termId.toString(),
        displayName: `${semester} ${year}`,
        ...
      });
    }
  }
  
  return terms;
}
```

### Data Caching

Term data is cached for 1 hour to reduce API calls:

```typescript
let cachedTerms: any[] | null = null;
let termsCacheTime: number = 0;
const TERMS_CACHE_DURATION = 60 * 60 * 1000; // 1 hour

if (cachedTerms && Date.now() - termsCacheTime < TERMS_CACHE_DURATION) {
  return cachedTerms;
}
```

---

## Serverless Puppeteer Implementation

### Why Puppeteer?

While most data comes from the CourseDog API, some catalog pages require web scraping:
- Academic policies
- Tuition information
- General catalog content (not exposed via API)

### Serverless Architecture Challenge

Traditional Puppeteer requires a full Chromium browser, which is problematic for serverless environments:

1. **Binary Size**: Chromium is ~300MB, exceeding serverless limits
2. **Cold Start**: Loading Chromium takes significant time
3. **Memory**: Full browsers consume substantial RAM

### Solution: @sparticuz/chromium

We use a specially compiled Chromium binary designed for serverless:

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                    SERVERLESS PUPPETEER ARCHITECTURE                             │
└─────────────────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────────────┐
│  DEVELOPMENT ENVIRONMENT                     PRODUCTION (VERCEL)                 │
│  ┌────────────────────────────┐             ┌────────────────────────────┐       │
│  │  puppeteer (bundled)       │             │  @sparticuz/chromium       │       │
│  │  ┌──────────────────────┐  │             │  ┌──────────────────────┐  │       │
│  │  │ Full Chromium        │  │             │  │ Serverless Chromium  │  │       │
│  │  │ (~300MB)             │  │             │  │ (~50MB compressed)   │  │       │
│  │  │                      │  │             │  │                      │  │       │
│  │  │ Standard browser     │  │             │  │ Single process mode  │  │       │
│  │  │ All features         │  │             │  │ No GPU              │  │       │
│  │  └──────────────────────┘  │             │  │ No shared memory    │  │       │
│  └────────────────────────────┘             │  └──────────────────────┘  │       │
│                                             └────────────────────────────┘       │
└──────────────────────────────────────────────────────────────────────────────────┘
```

### Environment Detection

```typescript
async function getBrowserConfig() {
  const isDev = process.env.NODE_ENV === "development";

  if (isDev) {
    // Local development: use puppeteer's bundled chromium
    const puppeteerDefault = await import("puppeteer");
    return {
      executablePath: puppeteerDefault.default.executablePath(),
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    };
  }

  // Production (Vercel): use chromium for serverless
  return {
    executablePath: await chromium.executablePath(),
    headless: chromium.headless,
    args: [
      ...chromium.args,
      "--single-process",      // Required for serverless
      "--no-zygote",           // Disable zygote process
      "--disable-dev-shm-usage", // Use /tmp instead of /dev/shm
      "--disable-gpu",         // No GPU available
    ],
  };
}
```

### Browser Instance Pooling

To reduce cold start overhead, we reuse browser instances:

```typescript
let sharedBrowser: Browser | null = null;

async function getSharedBrowser(): Promise<Browser> {
  if (sharedBrowser && sharedBrowser.isConnected()) {
    return sharedBrowser; // Reuse existing browser
  }
  
  const config = await getBrowserConfig();
  sharedBrowser = await puppeteer.launch(config);
  return sharedBrowser;
}
```

### Retry Logic with Exponential Backoff

Network failures are handled gracefully:

```typescript
export async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  retries = 3
): Promise<Response> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      const delay = 1000 * Math.pow(2, attempt - 1); // 1s, 2s, 4s
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  throw new Error(`Failed after ${retries} attempts`);
}
```

---

## Technical Stack

### Complete Technology Matrix

| Category | Technology | Version | Purpose |
|----------|------------|---------|---------|
| **Framework** | Next.js | 15 | Full-stack React framework |
| **Language** | TypeScript | 5.x | Type-safe development |
| **UI Library** | React | 19 | Component-based UI |
| **Styling** | Tailwind CSS | 4 | Utility-first CSS |
| **AI SDK** | Vercel AI SDK | 4.x | AI orchestration |
| **LLM** | Google Gemini | 2.5 Flash | Language model |
| **Schema Validation** | Zod | 3.x | Runtime type validation |
| **UI Primitives** | Radix UI | Latest | Accessible components |
| **Markdown** | React Markdown + Shiki | Latest | Content rendering |
| **Scraping** | Puppeteer | 22.x | Web automation |
| **Serverless Chrome** | @sparticuz/chromium | Latest | Serverless browser |
| **Linting** | Biome | Latest | Code quality |
| **Bundler** | Turbopack | Latest | Fast builds |

---

## Key Features

### 1. Real-Time Streaming Responses

Users see the AI's response as it's being generated, providing immediate feedback.

### 2. Tool Call Visualization

The UI shows which tools the AI is using, building trust and transparency:

```
┌─────────────────────────────────────┐
│ 🔧 Getting course info...           │
│    ↳ CET 2305                       │
│    ✓ Completed                      │
└─────────────────────────────────────┘
```

### 3. Source Citations

All information includes citations to official catalog pages, ensuring accuracy and verifiability.

### 4. Multi-Step Reasoning

The AI can chain up to 10 tool calls to answer complex questions that require multiple data sources.

### 5. Error Resilience

- Retry logic for transient failures
- Graceful degradation when tools fail
- Detailed error messages for debugging

---

## Challenges & Solutions

### Challenge 1: Serverless Timeout Limits

**Problem:** Vercel Hobby plan has 60-second function timeout, but complex queries with multiple tool calls could exceed this.

**Solution:** 
- Optimized API calls to run in parallel where possible
- Replaced Puppeteer scraping with direct API calls for most data
- Reserved Puppeteer only for pages without API access

### Challenge 2: Dynamic Term Discovery

**Problem:** Term IDs change each semester and aren't documented.

**Solution:** 
- Implemented term discovery by probing API endpoints
- Cached discovered terms for 1 hour
- Extracts semester/year from section date ranges

### Challenge 3: AI Hallucination Prevention

**Problem:** LLMs can generate plausible but incorrect course information.

**Solution:**
- Set temperature to 0 for maximum factual accuracy
- All information must come from tool calls (enforced in system prompt)
- Never allows the AI to answer from "memory"

---

## Future Improvements

1. **Persistent Chat History**: Database-backed conversation storage
2. **User Authentication**: Personalized program tracking
3. **Course Availability Alerts**: Notifications when sections open
4. **Degree Audit**: Track progress toward graduation
5. **Multi-CUNY Support**: Expand to other CUNY colleges
6. **Mobile App**: Native iOS/Android applications

---

## Conclusion

The City Tech Course Advisor demonstrates how modern AI agent architectures can be applied to educational technology. By combining:

- **Multi-tool AI agents** for complex reasoning
- **Real-time data integration** via APIs
- **Serverless infrastructure** for scalability
- **Production-grade engineering practices**

We've created a system that provides accurate, contextual course advising to students in a conversational interface. The agentic approach allows the system to handle queries that would be impossible with traditional chatbots, while maintaining factual accuracy through tool-based data retrieval.

---

*Report generated for CET 4973 - December 2025*
