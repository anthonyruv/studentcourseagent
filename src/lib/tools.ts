import { tool } from "ai";
import { z } from "zod";
import {
  scrapePrograms,
  scrapeProgramsPage,
  scrapeProgramDetails,
  searchCourse,
} from "./scraper";

/**
 * Tool to get course information including prerequisites and corequisites
 */
export const getCourseInfoTool = tool({
  description:
    "Get detailed information about a specific course including its prerequisites, corequisites, credits, and description. Use this when a student asks about a specific course. Returns the raw page content for you to parse.",
  parameters: z.object({
    courseCode: z
      .string()
      .describe("The course code (e.g., CET1111, ENG1101, MAT1275)"),
  }),
  // @ts-expect-error - AI SDK type inference issue
  execute: async ({ courseCode }) => {
    try {
      console.log(`[Tool:getCourseInfo] Searching for course: ${courseCode}`);
      const content = await searchCourse(courseCode);

      console.log(
        `[Tool:getCourseInfo] Successfully fetched content for ${courseCode}`
      );
      return {
        courseCode,
        content,
        instructions:
          "Parse this content to extract course information including title, credits, description, prerequisites, and corequisites.",
      };
    } catch (error) {
      console.error(
        `[Tool:getCourseInfo] Error searching for course ${courseCode}:`,
        error
      );
      return {
        error: true,
        message: `Failed to search for course ${courseCode}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      };
    }
  },
});

/**
 * Tool to get all courses for a program
 */
export const getProgramCoursesTool = tool({
  description:
    "Get all courses required for a specific program (e.g., Computer Engineering Technology AAS or BTech). Use this when students ask about program requirements or want to see all courses in their major. Returns raw page content for you to parse.",
  parameters: z.object({
    programUrl: z
      .string()
      .describe(
        "The full URL to the program page (e.g., 'https://citytech.catalog.cuny.edu/programs/AC-AAS'). If you don't already have program URLs from a previous listPrograms call in this conversation, call listPrograms first to get the HTML content, then extract the URL from <a href='...'> tags."
      ),
  }),
  // @ts-expect-error - AI SDK type inference issue
  execute: async ({ programUrl }) => {
    try {
      // Validate that programUrl was actually provided
      if (
        !programUrl ||
        programUrl === "undefined" ||
        typeof programUrl !== "string"
      ) {
        console.error(
          `[Tool:getProgramCourses] Invalid or missing programUrl: ${programUrl}`
        );
        return {
          error: true,
          message: `ERROR: Missing or invalid program URL. You must provide a valid program URL. First call the listPrograms tool to get the HTML content with program links, then extract a URL like "https://citytech.catalog.cuny.edu/programs/AC-AAS" from the <a href="..."> tags, and pass that URL to this tool.`,
        };
      }

      console.log(
        `[Tool:getProgramCourses] Fetching program details for: ${programUrl}`
      );
      const content = await scrapeProgramDetails(programUrl);

      console.log(`[Tool:getProgramCourses] Successfully fetched content`);
      return {
        programUrl,
        content,
        instructions:
          "Parse this content to extract all courses, their details, and program requirements.",
      };
    } catch (error) {
      console.error(
        `[Tool:getProgramCourses] Error fetching program details:`,
        error
      );
      return {
        error: true,
        message: `Failed to fetch program details: ${
          error instanceof Error ? error.message : String(error)
        }`,
      };
    }
  },
});

/**
 * Tool to check if a student can take a course based on completed courses
 */
export const checkCourseEligibilityTool = tool({
  description:
    "Check if a student is eligible to take a specific course based on their completed courses. This tool fetches the course info and you determine if prerequisites/corequisites are met.",
  parameters: z.object({
    targetCourse: z
      .string()
      .describe("The course code the student wants to take (e.g., CET2305)"),
    completedCourses: z
      .array(z.string())
      .describe(
        "Array of course codes the student has already completed (e.g., ['CET1111', 'ENG1101'])"
      ),
  }),
  // @ts-expect-error - AI SDK type inference issue
  execute: async ({ targetCourse, completedCourses }) => {
    try {
      console.log(
        `[Tool:checkCourseEligibility] Checking eligibility for ${targetCourse}`
      );
      const content = await searchCourse(targetCourse);

      console.log(
        `[Tool:checkCourseEligibility] Successfully fetched course content`
      );
      return {
        targetCourse,
        completedCourses,
        content,
        instructions:
          "Parse the course content to find prerequisites and corequisites, then determine if the student with the completed courses listed is eligible to take this course.",
      };
    } catch (error) {
      console.error(
        `[Tool:checkCourseEligibility] Error checking eligibility:`,
        error
      );
      return {
        error: true,
        message: `Failed to check course eligibility: ${
          error instanceof Error ? error.message : String(error)
        }`,
      };
    }
  },
});

/**
 * Tool to list all programs
 * Automatically fetches page 1 and page 2 (hardcoded)
 */
export const listProgramsTool = tool({
  description:
    "List all available programs from the City Tech catalog. Use this when students ask to see available programs or majors. This tool fetches program data and YOU MUST then parse the results and present them to the user. Do not call this tool without planning to present the results immediately after.",
  parameters: z.object({}),
  // @ts-expect-error - AI SDK type inference issue
  execute: async () => {
    try {
      console.log(`[Tool:listPrograms] Fetching pages 1 and 2...`);

      // Fetch both pages
      const page1 = await scrapeProgramsPage(1);
      const page2 = await scrapeProgramsPage(2);

      console.log(`[Tool:listPrograms] Successfully fetched both pages`);

      // Combine content from both pages
      const combinedContent = `=== PAGE 1 ===\n${page1.content}\n\n=== PAGE 2 ===\n${page2.content}`;

      return {
        success: true,
        totalPages: 2,
        content: combinedContent,
        instructions: `CRITICAL - YOU MUST NOW RESPOND TO THE USER:

You just received the complete list of programs from 2 pages of the City Tech catalog.
The 'content' field above contains all the raw program data separated by '=== PAGE 1 ===' and '=== PAGE 2 ===' markers.

YOUR REQUIRED NEXT STEPS:
1. Read and parse the 'content' field above to extract ALL programs
2. Identify program names, types (AAS, BTech, Certificate, etc.), and URLs
3. Organize them in a user-friendly format
4. Create a comprehensive, well-formatted message showing all programs
5. SEND THAT MESSAGE TO THE USER NOW

The user asked to see programs and is waiting for your response. You MUST present the programs before ending your turn.

DO NOT just call this tool and stop. DO NOT give an empty response. Parse the content and show the user the programs!`,
      };
    } catch (error) {
      console.error(`[Tool:listPrograms] Error fetching programs:`, error);
      return {
        error: true,
        message: `Failed to fetch programs: ${
          error instanceof Error ? error.message : String(error)
        }`,
      };
    }
  },
});

/**
 * Export all tools
 */
export const tools = {
  getCourseInfo: getCourseInfoTool,
  getProgramCourses: getProgramCoursesTool,
  checkCourseEligibility: checkCourseEligibilityTool,
  listPrograms: listProgramsTool,
};
