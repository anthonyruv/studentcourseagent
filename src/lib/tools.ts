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

// REMOVED: checkCourseEligibility - too complex, model can determine eligibility itself by using getCourseInfo

/**
 * Tool to list all programs
 * Automatically fetches page 1 and page 2 (hardcoded)
 */
export const listProgramsTool = tool({
  description:
    "Fetches all available programs from the City Tech catalog with their URLs. Use this when you need program information - either to list programs for the user OR to find a specific program's URL for further lookups.",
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
        note: "This HTML contains all programs with links. Parse to find program URLs (in <a href='/programs/XXX'> tags) or to list programs for the user if they asked for it.",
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
  listPrograms: listProgramsTool,
};
