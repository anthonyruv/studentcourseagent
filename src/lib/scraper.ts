import puppeteer, { Browser } from "puppeteer-core";
import chromium from "@sparticuz/chromium";

// ============================================================================
// API-BASED FUNCTIONS (Faster and more reliable than Puppeteer)
// ============================================================================

/**
 * Common headers for CourseDog API requests
 */
const COURSEDOG_HEADERS = {
  Accept: "application/json",
  Origin: "https://citytech.catalog.cuny.edu",
  Referer: "https://citytech.catalog.cuny.edu/courses",
};

const CATALOG_ID = "a7DZfBYWfH0NMkwvlxmu";
const EFFECTIVE_DATE_RANGE = "2026-01-26,2026-01-26";

/**
 * Search for courses by course code using the CourseDog API
 * Returns raw API response
 */
async function fetchCourseSearchAPI(courseCode: string): Promise<any> {
  console.log(`[fetchCourseSearchAPI] Searching for: ${courseCode}`);

  const apiUrl = `https://app.coursedog.com/api/v1/cm/nyt01/courses/search/${encodeURIComponent(
    courseCode
  )}`;
  const params = new URLSearchParams({
    catalogId: CATALOG_ID,
    skip: "0",
    limit: "20",
    orderBy: "code",
    formatDependents: "false",
    effectiveDatesRange: EFFECTIVE_DATE_RANGE,
    ignoreEffectiveDating: "false",
  });

  const fullUrl = `${apiUrl}?${params.toString()}`;
  console.log(`[fetchCourseSearchAPI] Fetching: ${fullUrl}`);
  console.log(
    `[fetchCourseSearchAPI] Headers:`,
    JSON.stringify(COURSEDOG_HEADERS)
  );

  try {
    const response = await fetch(fullUrl, {
      method: "GET",
      headers: COURSEDOG_HEADERS,
    });

    if (!response.ok) {
      throw new Error(
        `Course search API returned ${response.status}: ${response.statusText}`
      );
    }

    const data = await response.json();
    console.log(
      `[fetchCourseSearchAPI] Found ${data.data?.length || 0} courses`
    );
    return data;
  } catch (error) {
    console.error(`[fetchCourseSearchAPI] Fetch failed:`, error);
    console.error(`[fetchCourseSearchAPI] URL was: ${fullUrl}`);
    if (error instanceof Error && "cause" in error) {
      console.error(`[fetchCourseSearchAPI] Cause:`, error.cause);
    }
    throw error;
  }
}

/**
 * Fetch detailed course information including prerequisites
 * Returns raw API response
 */
async function fetchCourseDetailsAPI(fullId: string): Promise<any> {
  console.log(`[fetchCourseDetailsAPI] Fetching details for course: ${fullId}`);

  // Use the full ID (e.g., "1565641-2025-01-25") which always works
  const apiUrl = `https://app.coursedog.com/api/v1/cm/nyt01/courses/${fullId}`;

  const response = await fetch(apiUrl, {
    method: "GET",
    headers: COURSEDOG_HEADERS,
  });

  if (!response.ok) {
    throw new Error(
      `Course details API returned ${response.status}: ${response.statusText}`
    );
  }

  const data = await response.json();
  console.log(
    `[fetchCourseDetailsAPI] Successfully fetched details for ${data.code}`
  );
  return data;
}

/**
 * Fetch prerequisite/requirement group information
 * Returns raw API response
 */
async function fetchPrerequisitesAPI(requirementGroupId: string): Promise<any> {
  console.log(
    `[fetchPrerequisitesAPI] Fetching prerequisites for requirementGroup: ${requirementGroupId}`
  );

  const apiUrl = `https://app.coursedog.com/api/v1/nyt01/requirementGroups/${requirementGroupId}`;
  const params = new URLSearchParams({
    returnFields: "code,catalogDisplayName,displayName,descriptionLong",
  });

  const response = await fetch(`${apiUrl}?${params.toString()}`, {
    method: "GET",
    headers: COURSEDOG_HEADERS,
  });

  if (!response.ok) {
    throw new Error(
      `Prerequisites API returned ${response.status}: ${response.statusText}`
    );
  }

  const data = await response.json();
  console.log(`[fetchPrerequisitesAPI] Successfully fetched prerequisites`);
  return data;
}

/**
 * Dynamically discover available terms by probing the API
 * Caches results for 1 hour to avoid excessive API calls
 */
let cachedTerms: any[] | null = null;
let termsCacheTime: number = 0;
const TERMS_CACHE_DURATION = 60 * 60 * 1000; // 1 hour

export async function fetchAvailableTerms(): Promise<any[]> {
  // Return cached terms if still valid
  if (cachedTerms && Date.now() - termsCacheTime < TERMS_CACHE_DURATION) {
    console.log(
      `[fetchAvailableTerms] Returning ${cachedTerms.length} cached terms`
    );
    return cachedTerms;
  }

  console.log(`[fetchAvailableTerms] Discovering available terms...`);
  const terms: any[] = [];

  // Probe a range of term IDs to find which ones are active
  // Term IDs appear to increment over time
  // We'll check a reasonable range around the current expected terms
  const currentYear = new Date().getFullYear();
  const startTermId = 1255; // Start from a known older term
  const endTermId = 1275; // Check ahead a bit for future terms

  // Use a test course that's likely to have sections
  const testCourseId = "0369841"; // TLOG1001 - commonly offered course

  for (let termId = startTermId; termId <= endTermId; termId++) {
    try {
      const apiUrl = `https://app.coursedog.com/api/v1/ca/nyt01/sections/${termId}/${testCourseId}`;
      const params = new URLSearchParams({
        includeRelatedData: "true",
        returnFields: "startDate,endDate",
      });

      const response = await fetch(`${apiUrl}?${params.toString()}`, {
        method: "GET",
        headers: COURSEDOG_HEADERS,
      });

      if (response.ok) {
        const data = await response.json();
        if (data.sections && data.sections.length > 0) {
          const section = data.sections[0];
          if (section.startDate && section.endDate) {
            // Determine semester and year from dates
            const startDate = new Date(section.startDate);
            const month = startDate.getMonth() + 1; // 1-12
            const year = startDate.getFullYear();

            let semester = "Unknown";
            if (month >= 1 && month <= 5) {
              semester = "Spring";
            } else if (month >= 6 && month <= 7) {
              semester = "Summer";
            } else if (month >= 8 && month <= 12) {
              semester = "Fall";
            }

            terms.push({
              id: termId.toString(),
              displayName: `${semester} ${year}`,
              semester,
              year,
              startDate: section.startDate,
              endDate: section.endDate,
            });

            console.log(
              `[fetchAvailableTerms] Found term ${termId}: ${semester} ${year}`
            );
          }
        }
      }
    } catch (error) {
      // Silently skip invalid terms
      console.log(`[fetchAvailableTerms] Term ${termId} not available`);
    }
  }

  console.log(
    `[fetchAvailableTerms] Discovered ${terms.length} available terms`
  );

  // Cache the results
  cachedTerms = terms;
  termsCacheTime = Date.now();

  return terms;
}

/**
 * Fetch course sections with times, professors, and enrollment
 * Returns raw API response or null if not available
 */
async function fetchCourseSectionsAPI(
  term: string,
  courseGroupId: string
): Promise<any> {
  console.log(
    `[fetchCourseSectionsAPI] Fetching sections for term ${term}, course ${courseGroupId}`
  );

  const apiUrl = `https://app.coursedog.com/api/v1/ca/nyt01/sections/${term}/${courseGroupId}`;
  const params = new URLSearchParams({
    includeRelatedData: "true",
    returnFields:
      "sectionNumber,professors,days,times,room,enrollment,maxEnrollment,instructionMode,status,startDate,endDate",
  });

  const response = await fetch(`${apiUrl}?${params.toString()}`, {
    method: "GET",
    headers: COURSEDOG_HEADERS,
  });

  if (!response.ok) {
    console.log(
      `[fetchCourseSectionsAPI] No sections available (${response.status})`
    );
    return null;
  }

  const data = await response.json();
  console.log(
    `[fetchCourseSectionsAPI] Found ${data.sections?.length || 0} sections`
  );
  return data;
}

/**
 * Searches for a course and returns comprehensive information from the API.
 * Returns raw JSON data as a string for the AI to interpret.
 *
 * This replaces the Puppeteer-based searchCourse function.
 *
 * @param courseCode - The course code to search for
 * @param termId - Optional term ID to filter sections. If not provided, fetches sections for all available terms.
 */
export async function searchCourse(
  courseCode: string,
  termId?: string
): Promise<string> {
  try {
    console.log(
      `[searchCourse] Searching for course: ${courseCode}, term: ${
        termId || "all"
      }`
    );

    // Format course code with space if needed (e.g., "ENG1101" -> "ENG 1101")
    let formattedCode = courseCode.trim();
    if (!/\s/.test(formattedCode)) {
      formattedCode = formattedCode.replace(/([A-Z]+)(\d+)/, "$1 $2");
    }
    console.log(`[searchCourse] Formatted course code: ${formattedCode}`);

    // Collect all API data
    const apiData: any = {
      courseCode: formattedCode,
      searchResults: null,
      courseDetails: null,
      prerequisites: null,
      sectionsByTerm: {},
    };

    // Step 1: Search for the course
    const searchData = await fetchCourseSearchAPI(formattedCode);
    apiData.searchResults = searchData;

    if (!searchData.data || searchData.data.length === 0) {
      return JSON.stringify(
        {
          error: `Course ${formattedCode} not found`,
          searchResults: searchData,
        },
        null,
        2
      );
    }

    // Get the main course (first result)
    const course = searchData.data[0];
    const fullId = course._id || course.id;

    // Step 2: Fetch detailed course information
    const courseDetails = await fetchCourseDetailsAPI(fullId);
    apiData.courseDetails = courseDetails;

    // Step 3: Fetch prerequisites if available
    if (courseDetails.requirementGroup) {
      try {
        const prereqData = await fetchPrerequisitesAPI(
          courseDetails.requirementGroup
        );
        apiData.prerequisites = prereqData;
      } catch (error) {
        console.log(`[searchCourse] Could not fetch prerequisites: ${error}`);
        apiData.prerequisites = { error: "Prerequisites not available" };
      }
    }

    // Step 4: Fetch course sections
    try {
      if (termId) {
        // Fetch sections for specific term only
        console.log(`[searchCourse] Fetching sections for term ${termId}`);
        const sectionsData = await fetchCourseSectionsAPI(
          termId,
          course.courseGroupId
        );
        if (sectionsData) {
          apiData.sectionsByTerm[termId] = sectionsData;
        }
      } else {
        // Fetch sections for all available terms
        console.log(`[searchCourse] Fetching available terms...`);
        const availableTerms = await fetchAvailableTerms();
        console.log(
          `[searchCourse] Fetching sections for ${availableTerms.length} terms`
        );

        for (const term of availableTerms) {
          const sectionsData = await fetchCourseSectionsAPI(
            term.id,
            course.courseGroupId
          );
          if (
            sectionsData &&
            sectionsData.sections &&
            sectionsData.sections.length > 0
          ) {
            apiData.sectionsByTerm[term.id] = {
              ...sectionsData,
              termInfo: {
                displayName: term.displayName,
                semester: term.semester,
                year: term.year,
                startDate: term.startDate,
                endDate: term.endDate,
              },
            };
          }
        }
      }
    } catch (error) {
      console.log(`[searchCourse] Could not fetch sections: ${error}`);
      apiData.sectionsByTerm = { error: "Sections not available" };
    }

    // Return raw JSON data for AI to interpret
    const jsonOutput = JSON.stringify(apiData, null, 2);
    console.log(
      `[searchCourse] Returning ${jsonOutput.length} characters of JSON data`
    );
    return jsonOutput;
  } catch (error) {
    console.error("[searchCourse] Error:", error);
    throw new Error(
      `Failed to search for course ${courseCode}: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

/**
 * Fetch programs directly from the CourseDog API (bypasses Puppeteer)
 * This is much faster and more reliable than scraping
 */
export async function fetchProgramsFromAPI(): Promise<string> {
  try {
    console.log(
      "[fetchProgramsFromAPI] Fetching programs from CourseDog API..."
    );

    const apiUrl =
      "https://app.coursedog.com/api/v1/cm/nyt01/programs/search/$filters";
    const params = new URLSearchParams({
      catalogId: "a7DZfBYWfH0NMkwvlxmu",
      skip: "0",
      limit: "200", // Fetch all programs in one go
      sortBy: "catalogDisplayName,transcriptDescription,longName,name",
      effectiveDatesRange: "2026-01-26,2026-01-26",
      columns:
        "name,cipCode,type,degreeDesignation,fieldOfStudy,hegisCode,contacts,transcriptDescription,longName,catalogDisplayName,code",
    });

    const response = await fetch(`${apiUrl}?${params.toString()}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Origin: "https://citytech.catalog.cuny.edu",
        Referer: "https://citytech.catalog.cuny.edu/programs",
      },
      body: JSON.stringify({
        // Empty body or add filters if needed
      }),
    });

    if (!response.ok) {
      throw new Error(
        `API returned ${response.status}: ${response.statusText}`
      );
    }

    const data = await response.json();
    console.log(
      `[fetchProgramsFromAPI] Received ${data.data?.length || 0} programs`
    );

    // Convert API response to HTML-like format for compatibility with existing AI parsing
    if (!data.data || !Array.isArray(data.data)) {
      throw new Error("Unexpected API response format");
    }

    const programsHtml = data.data
      .map((program: any) => {
        const code = program.code || "unknown";
        const name =
          program.catalogDisplayName ||
          program.longName ||
          program.name ||
          "Unknown";
        const degree = program.degreeDesignation || "-";
        const type = program.type || "Major";
        const cipCode = program.cipCode || "-";
        const hegisCode = program.hegisCode || "-";

        // Generate the program URL (format: /programs/CODE)
        const url = `/programs/${code}`;

        return `<tr>
        <td><a href="${url}">${name}</a></td>
        <td>${degree}</td>
        <td>${type}</td>
        <td>${cipCode}</td>
        <td>${hegisCode}</td>
      </tr>`;
      })
      .join("\n");

    const htmlOutput = `<section class="programs">
      <h1>Programs</h1>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Degree</th>
            <th>Type</th>
            <th>CIP Code</th>
            <th>HEGIS Code</th>
          </tr>
        </thead>
        <tbody>
          ${programsHtml}
        </tbody>
      </table>
    </section>`;

    console.log(
      `[fetchProgramsFromAPI] Generated ${htmlOutput.length} characters of HTML`
    );
    return htmlOutput;
  } catch (error) {
    console.error("[fetchProgramsFromAPI] Error:", error);
    throw new Error(
      `Failed to fetch programs from API: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

/**
 * Get browser configuration for current environment
 */
async function getBrowserConfig() {
  const isDev = process.env.NODE_ENV === "development";

  try {
    if (isDev) {
      // Local development: use puppeteer's bundled chromium
      console.log("[Scraper] Using local development Puppeteer");
      const puppeteerDefault = await import("puppeteer");
      const execPath = puppeteerDefault.default.executablePath();
      console.log("[Scraper] Executable path:", execPath);
      return {
        executablePath: execPath,
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox"],
      };
    }

    // Production (Vercel): use chromium for serverless
    console.log("[Scraper] Using serverless chromium");
    const execPath = await chromium.executablePath();
    console.log("[Scraper] Chromium executable path:", execPath);
    return {
      executablePath: execPath,
      headless: chromium.headless,
      args: [
        ...chromium.args,
        "--disable-web-security",
        "--disable-features=IsolateOrigins,site-per-process",
        "--disable-blink-features=AutomationControlled",
        // Performance optimizations for serverless
        "--single-process",
        "--no-zygote",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--disable-software-rasterizer",
        "--disable-extensions",
      ],
    };
  } catch (error) {
    console.error("[Scraper] Error getting browser config:", error);
    throw new Error(
      `Failed to configure browser: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}
// Shared browser instance for multiple requests (reduces cold start overhead)
let sharedBrowser: Browser | null = null;
let browserLaunchPromise: Promise<Browser> | null = null;

/**
 * Get or create a shared browser instance
 */
async function getSharedBrowser(): Promise<Browser> {
  // If browser exists and is still connected, return it
  if (sharedBrowser && sharedBrowser.isConnected()) {
    console.log("[getSharedBrowser] Reusing existing browser instance");
    return sharedBrowser;
  }

  // If a launch is already in progress, wait for it
  if (browserLaunchPromise) {
    console.log("[getSharedBrowser] Waiting for in-progress browser launch");
    return browserLaunchPromise;
  }

  // Launch a new browser
  console.log("[getSharedBrowser] Launching new browser instance");
  browserLaunchPromise = (async () => {
    const config = await getBrowserConfig();
    const browser = await puppeteer.launch(config);
    sharedBrowser = browser;
    browserLaunchPromise = null;
    console.log("[getSharedBrowser] Browser launched successfully");
    return browser;
  })();

  return browserLaunchPromise;
}

/**
 * Fetches program details using CourseDog API (replaces Puppeteer scraping)
 * Returns structured JSON data for AI to parse
 *
 * @param programUrl - URL like "https://citytech.catalog.cuny.edu/programs/AC-AAS"
 *                     or just the program code like "AC-AAS"
 */
export async function scrapeProgramDetails(
  programUrl: string
): Promise<string> {
  try {
    // Extract program code from URL if needed
    const programCode = programUrl.includes("/")
      ? programUrl.split("/").pop()
      : programUrl;

    console.log(
      `[scrapeProgramDetails] Fetching program details for: ${programCode}`
    );

    // Step 1: Search for the program to get its full ID
    const programsSearchUrl =
      "https://app.coursedog.com/api/v1/cm/nyt01/programs/search/$filters";
    const params = new URLSearchParams({
      catalogId: CATALOG_ID,
      skip: "0",
      limit: "200",
      sortBy: "catalogDisplayName,transcriptDescription,longName,name",
      effectiveDatesRange: EFFECTIVE_DATE_RANGE,
      columns:
        "name,code,catalogDisplayName,degreeDesignation,type,longName,transcriptDescription",
    });

    const programsResponse = await fetch(
      `${programsSearchUrl}?${params.toString()}`,
      {
        method: "POST",
        headers: {
          ...COURSEDOG_HEADERS,
          "Content-Type": "application/json",
          Referer: `https://citytech.catalog.cuny.edu/programs/${programCode}`,
        },
        body: JSON.stringify({}),
      }
    );

    if (!programsResponse.ok) {
      throw new Error(
        `Programs search API returned ${programsResponse.status}: ${programsResponse.statusText}`
      );
    }

    const programsData = await programsResponse.json();
    const program = programsData.data?.find((p: any) => p.code === programCode);

    if (!program) {
      return JSON.stringify(
        {
          error: `Program ${programCode} not found`,
          availablePrograms: programsData.data?.slice(0, 10).map((p: any) => ({
            code: p.code,
            name: p.catalogDisplayName,
          })),
        },
        null,
        2
      );
    }

    console.log(
      `[scrapeProgramDetails] Found program: ${program.catalogDisplayName} (${program._id})`
    );

    // Step 2: Fetch full program details
    const programDetailUrl = `https://app.coursedog.com/api/v1/cm/nyt01/programs/${program._id}`;
    const programDetailResponse = await fetch(programDetailUrl, {
      method: "GET",
      headers: {
        ...COURSEDOG_HEADERS,
        Referer: `https://citytech.catalog.cuny.edu/programs/${programCode}`,
      },
    });

    if (!programDetailResponse.ok) {
      throw new Error(
        `Program details API returned ${programDetailResponse.status}: ${programDetailResponse.statusText}`
      );
    }

    const programDetail = await programDetailResponse.json();
    console.log(
      `[scrapeProgramDetails] Fetched program details for ${programDetail.catalogDisplayName}`
    );

    // Step 3: Extract course group IDs and course set group IDs from degreeMaps
    const courseGroupIds = new Set<string>();
    const courseSetGroupIds = new Set<string>();

    if (programDetail.degreeMaps) {
      programDetail.degreeMaps.forEach((degreeMap: any) => {
        degreeMap.semesters?.forEach((semester: any) => {
          semester.requirements?.forEach((requirement: any) => {
            requirement.requirementSelect?.forEach((select: any) => {
              if (select.type === "courses" && select.value) {
                courseGroupIds.add(select.value);
              } else if (select.type === "courseSets" && select.value) {
                courseSetGroupIds.add(select.value);
              }
            });
          });
        });
      });
    }

    console.log(
      `[scrapeProgramDetails] Found ${courseGroupIds.size} course IDs and ${courseSetGroupIds.size} course set IDs`
    );

    // Step 4: Fetch course set metadata (names/descriptions only, not all courses)
    let courseSetsLookup: Record<string, any> = {};
    if (courseSetGroupIds.size > 0) {
      const courseSetsUrl =
        "https://app.coursedog.com/api/v1/cm/nyt01/courseSets";
      const courseSetsParams = new URLSearchParams({
        courseSetGroupIds: Array.from(courseSetGroupIds).join(","),
        effectiveDatesRange: "2021-05-01",
        includeAggregatedCoursesData: "false", // Changed to false - don't fetch courses yet
      });

      const courseSetsResponse = await fetch(
        `${courseSetsUrl}?${courseSetsParams.toString()}`,
        {
          method: "GET",
          headers: {
            ...COURSEDOG_HEADERS,
            Referer: `https://citytech.catalog.cuny.edu/programs/${programCode}`,
          },
        }
      );

      if (courseSetsResponse.ok) {
        const courseSetsData = await courseSetsResponse.json();

        // Build course sets lookup with metadata only
        // When includeAggregatedCoursesData=false, the response is the courseSets object directly
        // (not wrapped in a courseSets property)
        for (const [key, courseSet] of Object.entries(courseSetsData)) {
          const cs = courseSet as any;
          courseSetsLookup[key] = {
            id: cs.courseSetGroupId || key,
            description: cs.description,
            name: cs.name,
          };
        }

        console.log(
          `[scrapeProgramDetails] Fetched ${
            Object.keys(courseSetsLookup).length
          } course set metadata entries`
        );
      }
    }

    // Step 5: Fetch all courses by their group IDs
    const coursesLookup: Record<string, any> = {};
    if (courseGroupIds.size > 0) {
      const coursesUrl = "https://app.coursedog.com/api/v1/cm/nyt01/courses";
      const coursesParams = new URLSearchParams({
        courseGroupIds: Array.from(courseGroupIds).join(","),
        effectiveDatesRange: "2021-05-01",
        useFetchingDegreeMapsCoursesLatestRevisionSettings: "true",
      });

      const coursesResponse = await fetch(
        `${coursesUrl}?${coursesParams.toString()}`,
        {
          method: "GET",
          headers: {
            ...COURSEDOG_HEADERS,
            Referer: `https://citytech.catalog.cuny.edu/programs/${programCode}`,
          },
        }
      );

      if (coursesResponse.ok) {
        const fullCoursesData = await coursesResponse.json();
        console.log(
          `[scrapeProgramDetails] Fetched ${
            Object.keys(fullCoursesData).length
          } courses`
        );

        // Build lookup by courseGroupId for easy access
        for (const course of Object.values(fullCoursesData)) {
          const c = course as any;
          coursesLookup[c.courseGroupId] = c;
        }
      }
    }

    // Step 6: Course sets lookup is already built above

    // Step 7: Format as human-readable text (like the catalog website)
    let output = "";

    // Program header
    output += `${programDetail.catalogDisplayName}\n`;
    output += `Degree: ${programDetail.degreeDesignation}\n`;
    output += `Program Length: ${programDetail.programLengthValue} ${programDetail.programLengthType}\n`;
    if (programDetail.catalogDescription) {
      output += `\nDescription: ${programDetail.catalogDescription}\n`;
    }
    output += `\n${"=".repeat(80)}\n\n`;

    // Format degree maps as requirements
    if (programDetail.degreeMaps && programDetail.degreeMaps.length > 0) {
      const degreeMap = programDetail.degreeMaps[0];

      output += `PROGRAM REQUIREMENTS\n\n`;

      if (degreeMap.semesters && degreeMap.semesters.length > 0) {
        output += `Degree Map: ${
          degreeMap.degreeMapName || "Recommended Course Sequence"
        }\n\n`;

        for (const semester of degreeMap.semesters) {
          output += `${semester.year} - ${semester.semester}\n`;
          output += `${"-".repeat(40)}\n`;

          for (const requirement of semester.requirements || []) {
            const selects = requirement.requirementSelect || [];

            if (selects.length === 1) {
              const select = selects[0];
              if (select.type === "courses" && coursesLookup[select.value]) {
                const course = coursesLookup[select.value];
                const credits =
                  course.credits?.creditHours?.min ||
                  course.credits?.numberOfCredits ||
                  "?";
                output += `  ${course.code} - ${course.name} (${credits} cr)\n`;
                if (requirement.courseRequirementGroupFreeText) {
                  output += `    Note: ${requirement.courseRequirementGroupFreeText}\n`;
                }
              } else if (
                select.type === "courseSets" &&
                courseSetsLookup[select.value]
              ) {
                const courseSet = courseSetsLookup[select.value];
                let credits = "";
                if (requirement.actualCredits) {
                  const min = requirement.actualCredits.min;
                  const max = requirement.actualCredits.max;
                  if (max && max !== min) {
                    credits = `${min}-${max} cr`;
                  } else if (min) {
                    credits = `${min} cr`;
                  }
                }
                output += `  ${courseSet.description} (Course Set) ${credits}\n`;
                output += `    [ID: ${courseSet.id}] - Use getCourseSetDetails to see available courses\n`;
              }
            } else if (selects.length > 1) {
              // Multiple options (courses or course sets)
              const firstSelect = selects[0];
              if (firstSelect.type === "courses") {
                output += `  Choose one:\n`;
                for (const select of selects) {
                  if (
                    select.type === "courses" &&
                    coursesLookup[select.value]
                  ) {
                    const course = coursesLookup[select.value];
                    const credits =
                      course.credits?.creditHours?.min ||
                      course.credits?.numberOfCredits ||
                      "?";
                    output += `    ${course.code} - ${course.name} (${credits} cr)\n`;
                  }
                }
              } else if (firstSelect.type === "courseSets") {
                // Multiple course set options
                let credits = "";
                if (requirement.actualCredits) {
                  const min = requirement.actualCredits.min;
                  const max = requirement.actualCredits.max;
                  if (max && max !== min) {
                    credits = `${min}-${max} cr`;
                  } else if (min) {
                    credits = `${min} cr`;
                  }
                }
                for (let i = 0; i < selects.length; i++) {
                  const select = selects[i];
                  if (
                    select.type === "courseSets" &&
                    courseSetsLookup[select.value]
                  ) {
                    const courseSet = courseSetsLookup[select.value];
                    const prefix = i === 0 ? "  " : "  OR ";
                    output += `${prefix}${courseSet.description} (Course Set) ${credits}\n`;
                    output += `    [ID: ${courseSet.id}] - Use getCourseSetDetails to see available courses\n`;
                  }
                }
              }
            }
          }
          output += `\n`;
        }
      }
    }

    // Add note about course sets
    if (Object.keys(courseSetsLookup).length > 0) {
      output += `${"=".repeat(80)}\n\n`;
      output += `COURSE SET INFORMATION\n\n`;
      output += `This program includes ${
        Object.keys(courseSetsLookup).length
      } course set(s). Course sets are groups of courses\n`;
      output += `that you can choose from. To see the available courses in a course set, use the\n`;
      output += `getCourseSetDetails tool with the course set ID shown above.\n\n`;

      output += `Available course sets:\n`;
      for (const courseSet of Object.values(courseSetsLookup)) {
        const cs = courseSet as any;
        output += `  - ${cs.description} [ID: ${cs.id}]\n`;
      }
    }

    console.log(
      `[scrapeProgramDetails] Returning ${output.length} characters of formatted text`
    );
    return output;
  } catch (error) {
    console.error("[scrapeProgramDetails] Error:", error);
    throw new Error(
      `Failed to fetch program details: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

/**
 * Fetch details for a specific course set, including all available courses
 * @param courseSetId - The course set ID (e.g., "u4N54nvQNOppDMTpoFgr")
 * @returns Formatted text showing the course set details and all available courses
 */
export async function fetchCourseSetDetails(
  courseSetId: string
): Promise<string> {
  try {
    console.log(`[fetchCourseSetDetails] Fetching course set: ${courseSetId}`);

    // Fetch course set with related course data
    const courseSetUrl = `https://app.coursedog.com/api/v1/cm/nyt01/courseSets/${courseSetId}`;
    const params = new URLSearchParams({
      includeRelatedData: "true",
      effectiveDatesRange: "undefined",
    });

    // Add multiple courseColumns parameters
    const courseColumns = [
      "id",
      "code",
      "subjectCode",
      "courseNumber",
      "longName",
      "name",
      "credits",
    ];
    courseColumns.forEach((col) => params.append("courseColumns[]", col));

    const response = await fetch(`${courseSetUrl}?${params.toString()}`, {
      method: "GET",
      headers: {
        ...COURSEDOG_HEADERS,
        Referer: "https://citytech.catalog.cuny.edu/programs",
      },
    });

    if (!response.ok) {
      throw new Error(
        `Course set API returned ${response.status}: ${response.statusText}`
      );
    }

    const data = await response.json();

    if (!data.courseSet) {
      return `Error: Course set ${courseSetId} not found`;
    }

    const courseSet = data.courseSet;
    const courses = data.courses || {};

    // Format output
    let output = "";
    output += `${courseSet.description || courseSet.name}\n`;
    output += `${"=".repeat(80)}\n\n`;

    if (
      courseSet.description &&
      courseSet.name &&
      courseSet.description !== courseSet.name
    ) {
      output += `Name: ${courseSet.name}\n`;
    }

    output += `Course Set ID: ${courseSet.courseSetGroupId || courseSetId}\n`;
    output += `Type: ${courseSet.type || "Dynamic"}\n\n`;

    // List all available courses
    const courseList = courseSet.dynamicCourseList || [];
    output += `AVAILABLE COURSES (${courseList.length} courses)\n\n`;

    if (courseList.length === 0) {
      output += `No courses available in this course set.\n`;
    } else {
      // Sort courses by code for better readability
      const sortedCourses = courseList
        .map((courseGroupId: string) => {
          // Find course by courseGroupId
          const course = Object.values(courses).find(
            (c: any) => c.courseGroupId === courseGroupId
          );
          return course;
        })
        .filter((c: any) => c !== undefined)
        .sort((a: any, b: any) => a.code.localeCompare(b.code));

      for (const course of sortedCourses) {
        const c = course as any;
        const credits =
          c.credits?.creditHours?.min || c.credits?.numberOfCredits || "?";
        output += `  ${c.code} - ${c.name} (${credits} cr)\n`;
      }

      // Show count of courses not found
      const missingCount = courseList.length - sortedCourses.length;
      if (missingCount > 0) {
        output += `\n  Note: ${missingCount} course(s) could not be loaded.\n`;
      }
    }

    console.log(
      `[fetchCourseSetDetails] Returning ${output.length} characters of formatted text`
    );
    return output;
  } catch (error) {
    console.error("[fetchCourseSetDetails] Error:", error);
    throw new Error(
      `Failed to fetch course set details: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}
