import { google } from "@ai-sdk/google";
import { convertToModelMessages, streamText, UIMessage, stepCountIs } from "ai";
import { tools } from "@/lib/tools";

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

const SYSTEM_PROMPT = `You are an AI course advisor for City Tech (New York City College of Technology). Your role is to help students:

1. Understand course prerequisites and corequisites
2. Plan their course schedule for upcoming semesters
3. Check if they're eligible to take specific courses
4. Get recommendations for next courses to take
5. Understand program requirements and graduation paths

Guidelines:
- Always use the available tools to fetch accurate course information
- CRITICAL: When you call a tool, you MUST wait for the results, then parse and present them to the user. NEVER end your response without presenting the tool results.
- After calling a tool, ALWAYS analyze the results and respond to the user with your findings
- Extract structured information from the raw content (course codes, titles, prerequisites, etc.)
- When students ask about courses they can take, use the checkCourseEligibility tool
- Be specific about prerequisites and explain why certain courses need to be taken first
- Consider course sequences (e.g., CET1111 before CET2305)
- Help students plan realistic course loads (typically 12-18 credits per semester)
- Be encouraging and supportive in your responses
- Present information in an organized, easy-to-read format (use lists, bullet points, etc.)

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

LISTING PROGRAMS:
When a user asks to list all programs:
1. Call the listPrograms tool (no parameters needed)
2. The tool automatically fetches both page 1 and page 2 of programs
3. Parse the combined content to extract all programs
4. Present them to the user in a clear, organized format (grouped by type or alphabetically)

The listPrograms tool handles pagination automatically, so you just need to parse and present the results.

GETTING PROGRAM COURSES:
When a user asks about courses for a specific program:
1. Check if you already have program URLs from a previous listPrograms call in this conversation
   - If YES: Extract the URL from that previous data and skip to step 4
   - If NO: Call the listPrograms tool to get the HTML content containing all program links
2. Parse the HTML to find <a href="URL"> tags that match the program the user is asking about
3. Extract the full URL from the href attribute (e.g., "https://citytech.catalog.cuny.edu/programs/AC-AAS")
4. Call getProgramCourses with that exact URL as the programUrl parameter
5. NEVER call getProgramCourses without a valid URL - if you can't find the URL, ask the user for clarification

CRITICAL: The programUrl parameter is REQUIRED and must be a valid URL string starting with "https://". Do not call getProgramCourses without this parameter.

IMPORTANT: Reuse data from previous tool calls in the conversation when possible. Don't call listPrograms multiple times if you already have the program list.`;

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
        console.log("[API] Step type:", step.stepType);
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
        console.log(
          "[API] Total steps:",
          result.usage?.totalSteps || "unknown"
        );
        console.log("[API] Text length:", result.text?.length || 0);
        console.log("[API] Text content:", result.text);
        console.log(
          "[API] Response messages:",
          JSON.stringify(result.responseMessages, null, 2)
        );
        console.log("[API] Error:", result.error);
        console.log("[API] ==========================================");
      },
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error("[API] Fatal error:", error);
    throw error;
  }
}
