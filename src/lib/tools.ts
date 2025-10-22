import { tool } from "ai";
import { z } from "zod";
import {
  fetchProgramsFromAPI,
  scrapeProgramDetails,
  searchCourse,
  fetchCourseSetDetails,
  fetchAvailableTerms,
} from "./scraper";
import { scrapeCatalogHomepage, fetchCatalogPage } from "./catalog-scraper";

/**
 * Tool to get course information including prerequisites and corequisites
 */
export const getCourseInfoTool = tool({
  description:
    "Get detailed information about a specific course including its prerequisites, corequisites, credits, description, and available sections. Use this when a student asks about a specific course. By default, fetches sections for all available terms. Optionally filter by a specific term ID if the user asks about a particular semester. Returns structured JSON data from the CourseDog API.",
  parameters: z.object({
    courseCode: z
      .string()
      .describe("The course code (e.g., CET1111, ENG1101, MAT1275)"),
    termId: z
      .string()
      .optional()
      .describe(
        "Optional term ID to filter sections (e.g., '1259' for Fall 2025, '1262' for Spring 2026). If not provided, fetches sections for all available terms. Use listAvailableTerms tool to get valid term IDs."
      ),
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
      // Some AI models send courseCode, others send course_code, or just code
      const courseCode = params.courseCode || params.course_code || params.code || params;
      const termId = params.termId || params.term_id || params.term;

      if (!courseCode || typeof courseCode !== "string") {
        console.error(`[Tool:getCourseInfo] Invalid courseCode:`, courseCode);
        return {
          error: true,
          message: `Invalid course code parameter. Received: ${JSON.stringify(
            params
          )}. Please provide a valid course code (e.g., "ENG 1101", "MAT 1275").`,
        };
      }

      console.log(
        `[Tool:getCourseInfo] Searching for course: ${courseCode}, term: ${termId || "all"}`
      );
      const jsonData = await searchCourse(courseCode, termId);

      console.log(
        `[Tool:getCourseInfo] Successfully fetched data for ${courseCode}`
      );
      return {
        courseCode,
        termId: termId || "all",
        data: jsonData,
        instructions:
          "This is JSON data from the CourseDog API containing: searchResults (course search), courseDetails (full course info including description, credits, requirementGroup), prerequisites (if available), and sectionsByTerm (sections organized by term, with term info included). Parse the JSON to answer the user's question.",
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
    url: z
      .string()
      .describe(
        "The full URL to the program page (e.g., 'https://citytech.catalog.cuny.edu/programs/AC-AAS') or just the program code (e.g., 'AC-AAS'). If you don't already have program URLs from a previous listPrograms call in this conversation, call listPrograms first to get the HTML content, then extract the program code from <a href='/programs/CODE'> tags."
      ),
  }),
  // @ts-expect-error - AI SDK type inference issue
  execute: async ({ url }) => {
    try {
      // Validate that url was actually provided
      if (
        !url ||
        url === "undefined" ||
        typeof url !== "string"
      ) {
        console.error(
          `[Tool:getProgramCourses] Invalid or missing url: ${url}`
        );
        return {
          error: true,
          message: `ERROR: Missing or invalid program URL. You must provide a valid program URL or code. First call the listPrograms tool to get the HTML content with program links, then extract a URL like "https://citytech.catalog.cuny.edu/programs/AC-AAS" or code like "AC-AAS" from the <a href="..."> tags, and pass that to this tool.`,
        };
      }

      console.log(
        `[Tool:getProgramCourses] Fetching program details for: ${url}`
      );
      const content = await scrapeProgramDetails(url);

      console.log(`[Tool:getProgramCourses] Successfully fetched content`);
      return {
        url,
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
 * Tool to get details for a specific course set
 */
export const getCourseSetDetailsTool = tool({
  description:
    "Get detailed information about a specific course set, including all available courses that students can choose from. Use this when a student asks about course set options or wants to see what courses are available in a course set. The course set ID is shown in the program requirements output.",
  parameters: z.object({
    courseSetId: z
      .string()
      .describe(
        "The course set ID (e.g., 'u4N54nvQNOppDMTpoFgr'). This ID is shown in the program requirements when you use getProgramCourses."
      ),
  }),
  // @ts-expect-error - AI SDK type inference issue
  execute: async ({ courseSetId }) => {
    try {
      if (!courseSetId || typeof courseSetId !== "string") {
        console.error(
          `[Tool:getCourseSetDetails] Invalid courseSetId: ${courseSetId}`
        );
        return {
          error: true,
          message: `Invalid course set ID parameter. Please provide a valid course set ID (e.g., "u4N54nvQNOppDMTpoFgr").`,
        };
      }

      console.log(
        `[Tool:getCourseSetDetails] Fetching course set: ${courseSetId}`
      );
      const content = await fetchCourseSetDetails(courseSetId);

      console.log(
        `[Tool:getCourseSetDetails] Successfully fetched course set details`
      );
      return {
        courseSetId,
        content,
        instructions:
          "This is formatted text showing the course set details including all available courses that students can choose from.",
      };
    } catch (error) {
      console.error(`[Tool:getCourseSetDetails] Error:`, error);
      return {
        error: true,
        message: `Failed to fetch course set details: ${
          error instanceof Error ? error.message : String(error)
        }`,
      };
    }
  },
});

/**
 * Tool to get catalog navigation structure
 * Returns all available catalog pages so AI can decide which ones to fetch
 */
export const getCatalogNavigationTool = tool({
  description:
    "Get the City Tech catalog navigation structure showing all available information pages about the school (policies, tuition, financial aid, academic requirements, etc.). Use this when you need to find information about school policies, procedures, or general information. Returns the navigation structure as formatted text listing all available pages with their URLs.",
  parameters: z.object({}),
  // @ts-expect-error - AI SDK type inference issue
  execute: async () => {
    try {
      console.log(`[Tool:getCatalogNavigation] Fetching catalog navigation...`);

      const { homepageContent, navigationStructure } =
        await scrapeCatalogHomepage();

      // Format navigation as readable text
      let output = "";
      output += "CITY TECH CATALOG - HOMEPAGE\n";
      output += "=".repeat(80) + "\n\n";
      output += homepageContent + "\n\n";
      output += "=".repeat(80) + "\n\n";
      output += "AVAILABLE CATALOG PAGES\n\n";

      // Format navigation structure
      for (const item of navigationStructure) {
        if (item.children && item.children.length > 0) {
          output += `${item.title}:\n`;
          for (const child of item.children) {
            output += `  - ${child.title}\n`;
            output += `    URL: ${child.url}\n`;
          }
          output += "\n";
        } else if (item.url) {
          output += `${item.title}\n`;
          output += `  URL: ${item.url}\n\n`;
        }
      }

      output += "\nTo get content from a specific page, use the getCatalogPage tool with the URL.\n";

      console.log(
        `[Tool:getCatalogNavigation] Returned ${navigationStructure.length} navigation items`
      );

      return {
        success: true,
        content: output,
        note: "This shows all available catalog pages. To get detailed content from a specific page, use getCatalogPage with the URL from above.",
      };
    } catch (error) {
      console.error(`[Tool:getCatalogNavigation] Error:`, error);
      return {
        error: true,
        message: `Failed to get catalog navigation: ${
          error instanceof Error ? error.message : String(error)
        }`,
      };
    }
  },
});

/**
 * Tool to fetch a specific catalog page
 */
export const getCatalogPageTool = tool({
  description:
    "Fetch content from a specific City Tech catalog page by URL. Use this after calling getCatalogNavigation to get detailed information from a specific page about policies, tuition, financial aid, academic requirements, etc.",
  parameters: z.object({
    url: z
      .string()
      .describe(
        "The full URL of the catalog page to fetch (e.g., 'https://citytech.catalog.cuny.edu/tuition-fees'). Get URLs from getCatalogNavigation first."
      ),
  }),
  // @ts-expect-error - AI SDK type inference issue
  execute: async ({ url }) => {
    try {
      if (!url || typeof url !== "string") {
        console.error(`[Tool:getCatalogPage] Invalid url: ${url}`);
        return {
          error: true,
          message: `Invalid page URL. Please provide a valid URL from getCatalogNavigation.`,
        };
      }

      console.log(`[Tool:getCatalogPage] Fetching page: ${url}`);
      const content = await fetchCatalogPage(url);

      // Extract title from URL
      const title = url.split("/").pop()?.replace(/-/g, " ") || "Catalog Page";

      let output = "";
      output += `${title.toUpperCase()}\n`;
      output += "=".repeat(80) + "\n";
      output += `URL: ${url}\n`;
      output += "=".repeat(80) + "\n\n";
      output += content;

      console.log(`[Tool:getCatalogPage] Successfully fetched page content`);

      return {
        url,
        content: output,
        instructions:
          "Use this catalog page content to answer the student's question.",
      };
    } catch (error) {
      console.error(`[Tool:getCatalogPage] Error:`, error);
      return {
        error: true,
        message: `Failed to fetch catalog page: ${
          error instanceof Error ? error.message : String(error)
        }`,
      };
    }
  },
});

/**
 * Tool to list available academic terms
 */
export const listAvailableTermsTool = tool({
  description:
    "Get a list of all available academic terms (semesters) for which course sections are available. Use this when a user asks about available semesters, terms, or when you need to know what term IDs are valid for filtering course sections. Returns terms with their IDs, display names, and date ranges.",
  parameters: z.object({}),
  // @ts-expect-error - AI SDK type inference issue
  execute: async () => {
    try {
      console.log(`[Tool:listAvailableTerms] Fetching available terms...`);
      const terms = await fetchAvailableTerms();

      console.log(
        `[Tool:listAvailableTerms] Found ${terms.length} available terms`
      );

      // Format the output in a user-friendly way (for AI reference only)
      let output = "AVAILABLE ACADEMIC TERMS\n";
      output += "=".repeat(80) + "\n\n";

      for (const term of terms) {
        output += `${term.displayName}\n`;
        output += `  Semester: ${term.semester} ${term.year}\n`;
        output += `  Dates: ${term.startDate} to ${term.endDate}\n\n`;
      }

      output +=
        "Note: Term data includes IDs for internal use with getCourseInfo(code, termId).\n";

      return {
        success: true,
        terms,
        formattedOutput: output,
        instructions:
          "This shows all available terms. When users ask about course sections for a specific semester, use the corresponding term ID with getCourseInfo.",
      };
    } catch (error) {
      console.error(`[Tool:listAvailableTerms] Error:`, error);
      return {
        error: true,
        message: `Failed to fetch available terms: ${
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
  getCourseSetDetails: getCourseSetDetailsTool,
  getCatalogNavigation: getCatalogNavigationTool,
  getCatalogPage: getCatalogPageTool,
  listAvailableTerms: listAvailableTermsTool,
};
