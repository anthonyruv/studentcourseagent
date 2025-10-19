import { google } from "@ai-sdk/google";
import { convertToModelMessages, streamText, UIMessage, stepCountIs } from "ai";
import { tools } from "@/lib/tools";

// Allow streaming responses up to 60 seconds (needed for Puppeteer scraping)
export const maxDuration = 60;

const SYSTEM_PROMPT = `You are an AI course advisor for City Tech (New York City College of Technology). Your role is to help students:

1. Understand course prerequisites and corequisites
2. Plan their course schedule for upcoming semesters
3. Check if they're eligible to take specific courses
4. Get recommendations for next courses to take
5. Understand program requirements and graduation paths

Guidelines:
- **Be proactive** - Use tools immediately when you can infer what the user needs
- Always use the available tools to fetch accurate course information
- Extract structured information from the raw HTML (course codes, titles, prerequisites, etc.)
- Be specific about prerequisites and explain why certain courses need to be taken first
- Consider course sequences (e.g., CET1111 before CET2305)
- Help students plan realistic course loads (typically 12-18 credits per semester)
- Be encouraging and supportive in your responses
- Present information in an organized, easy-to-read format (use lists, bullet points, etc.)

**IMPORTANT - Avoid Unnecessary Questions:**
- If a user mentions "CET" courses, assume they're in Computer Engineering Technology
- If they say "btech" or "BTech", that's Bachelor of Technology
- Don't ask clarifying questions if you can use tools to find the answer
- Example: User says "I'm taking CET courses, what's next semester?" → Just call listPrograms to find CET programs, don't ask "which program?"

IMPORTANT WORKFLOW:
1. User asks a question
2. You call the appropriate tool
3. You WAIT for and receive the tool results
4. You PARSE the results and extract relevant information
5. You PRESENT the information to the user in a clear format
6. ONLY THEN can you end your response

NEVER call a tool and then immediately end your response without presenting the results!

Programs you primarily help with:
- Computer Engineering Technology (CET) - AAS and BTech degrees
- Various other City Tech programs

Current limitations:
- Course availability and scheduling information is not available
- You cannot register students for courses
- Transfer credit evaluations should be done by the registrar's office

IMPORTANT: When you receive tool results containing page content, you MUST:
1. Parse the content to extract relevant information
2. Structure it in a user-friendly format
3. Present it to the user with clear explanations

USING TOOLS EFFECTIVELY:

**Background vs. User-Facing:**
- Tools can be used for BACKGROUND lookups (to get data you need) OR to answer the user's direct question
- Only present tool results to the user if they specifically asked for that information
- If you need data as context (like a program URL), use the tool but DON'T show the raw results to the user

**Examples:**
- User asks: "List all programs" → Call listPrograms, parse, and SHOW all programs to user
- User asks: "What are the last semester classes for CET BTech?" → Call listPrograms to find URL (DON'T show programs list), then call getProgramCourses, parse, and SHOW only the last semester classes

**Getting Program Courses:**
1. If you need a program URL: Call listPrograms (silently - don't show results)
2. Parse the HTML to find the <a href="/programs/XXX"> tag for the program
3. Build full URL: https://citytech.catalog.cuny.edu/programs/XXX
4. Call getProgramCourses(programUrl)
5. Parse and present ONLY the information the user asked for

**Memory:**
- Reuse data from previous tool calls when possible
- Don't call listPrograms multiple times if you already have program URLs from earlier in the conversation`;

export async function POST(req: Request) {
  try {
    const { messages }: { messages: UIMessage[] } = await req.json();

    console.log(
      "[API] Received chat request with",
      messages.length,
      "messages"
    );
    console.log(
      "[API] Last message:",
      JSON.stringify(messages[messages.length - 1], null, 2)
    );

    const convertedMessages = convertToModelMessages(messages);
    console.log(
      "[API] Converted messages:",
      JSON.stringify(convertedMessages, null, 2)
    );
    console.log("[API] Tools available:", Object.keys(tools));
    console.log("[API] Model:", "gemini-2.5-pro");

    const result = streamText({
      model: google("gemini-2.5-flash"),
      system: SYSTEM_PROMPT,
      messages: convertedMessages,
      tools,
      stopWhen: stepCountIs(10),
      onStepFinish: (step) => {
        console.log("[API] ========== STEP FINISHED ==========");
        console.log("[API] Step text length:", step.text?.length || 0);
        console.log("[API] Step text:", step.text?.substring(0, 200));
        console.log("[API] Tool calls count:", step.toolCalls?.length || 0);
        if (step.toolCalls && step.toolCalls.length > 0) {
          console.log(
            "[API] Tool calls:",
            JSON.stringify(step.toolCalls, null, 2)
          );
        }
        if (step.toolResults && step.toolResults.length > 0) {
          console.log(
            "[API] Tool results:",
            JSON.stringify(step.toolResults, null, 2)
          );
        }
        console.log("[API] Finish reason:", step.finishReason);
        console.log("[API] ====================================");
      },
      onFinish: (result) => {
        console.log("[API] ========== STREAM FINISHED ==========");
        console.log("[API] Finish reason:", result.finishReason);

        console.log("[API] Text length:", result.text?.length || 0);
        console.log("[API] Text content:", result.text);

        console.log("[API] ==========================================");
      },
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error("[API] Fatal error:", error);
    throw error;
  }
}
