import { tool } from "ai";
import { z } from "zod";
import {
  fetchProgramsFromAPI,
  scrapeProgramDetails,
  searchCourse,
} from "./scraper";

/**
 * Tool to get course information including prerequisites and corequisites
 */
export const getCourseInfoTool = tool({
  description:
    "Get detailed information about a specific course including its prerequisites, corequisites, credits, description, and available sections. Use this when a student asks about a specific course. Returns structured JSON data from the CourseDog API.",
  parameters: z.object({
    courseCode: z
      .string()
      .describe("The course code (e.g., CET1111, ENG1101, MAT1275)"),
  }),
  // @ts-expect-error - AI SDK type inference issue
  execute: async (params) => {
    try {
      // Debug: Log what params we're receiving
      console.log(
        `[Tool:getCourseInfo] Received params:`,
        JSON.stringify(params)
      );

      // Handle different parameter naming conventions (camelCase vs snake_case)
      // Some AI models send courseCode, others send course_code
      const courseCode = params.courseCode || params.course_code || params;

      if (!courseCode || typeof courseCode !== "string") {
        console.error(`[Tool:getCourseInfo] Invalid courseCode:`, courseCode);
        return {
          error: true,
          message: `Invalid course code parameter. Received: ${JSON.stringify(
            params
          )}. Please provide a valid course code (e.g., "ENG 1101", "MAT 1275").`,
        };
      }

      console.log(`[Tool:getCourseInfo] Searching for course: ${courseCode}`);
      const jsonData = await searchCourse(courseCode);

      console.log(
        `[Tool:getCourseInfo] Successfully fetched data for ${courseCode}`
      );
      return {
        courseCode,
        data: jsonData,
        instructions:
          "This is JSON data from the CourseDog API containing: searchResults (course search), courseDetails (full course info including description, credits, requirementGroup), prerequisites (if available), and sections (times, professors, enrollment). Parse the JSON to answer the user's question.",
      };
    } catch (error) {
      console.error(`[Tool:getCourseInfo] Error:`, error);
      return {
        error: true,
        message: `Failed to search for course: ${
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
    "Get all courses required for a specific program (e.g., Computer Engineering Technology AAS or BTech). Use this when students ask about program requirements or want to see all courses in their major. Returns formatted text similar to how the catalog website displays requirements.",
  parameters: z.object({
    programUrl: z
      .string()
      .describe(
        "The full URL to the program page (e.g., 'https://citytech.catalog.cuny.edu/programs/AC-AAS') or just the program code (e.g., 'AC-AAS'). If you don't already have program URLs from a previous listPrograms call in this conversation, call listPrograms first to get the HTML content, then extract the program code from <a href='/programs/CODE'> tags."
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
          message: `ERROR: Missing or invalid program URL. You must provide a valid program URL or code. First call the listPrograms tool to get the HTML content with program links, then extract a URL like "https://citytech.catalog.cuny.edu/programs/AC-AAS" or code like "AC-AAS" from the <a href="..."> tags, and pass that to this tool.`,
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
          "This is formatted text showing the program requirements organized by semester, including all required courses and course set options. Use this information to answer the user's question about program requirements.",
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
      console.log(`[Tool:listPrograms] Fetching programs from API...`);

      // Use direct API call instead of Puppeteer - much faster and more reliable!
      const allContent = await fetchProgramsFromAPI();

      console.log(`[Tool:listPrograms] Successfully fetched all programs`);

      return {
        success: true,
        content: allContent,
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
