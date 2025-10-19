import puppeteer, { Browser } from "puppeteer-core";
import chromium from "@sparticuz/chromium";

/**
 * Fetch programs directly from the CourseDog API (bypasses Puppeteer)
 * This is much faster and more reliable than scraping
 */
export async function fetchProgramsFromAPI(): Promise<string> {
  try {
    console.log("[fetchProgramsFromAPI] Fetching programs from CourseDog API...");

    const apiUrl = "https://app.coursedog.com/api/v1/cm/nyt01/programs/search/$filters";
    const params = new URLSearchParams({
      catalogId: "a7DZfBYWfH0NMkwvlxmu",
      skip: "0",
      limit: "200", // Fetch all programs in one go
      sortBy: "catalogDisplayName,transcriptDescription,longName,name",
      effectiveDatesRange: "2026-01-26,2026-01-26",
      columns: "name,cipCode,type,degreeDesignation,fieldOfStudy,hegisCode,contacts,transcriptDescription,longName,catalogDisplayName,code",
    });

    const response = await fetch(`${apiUrl}?${params.toString()}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Origin": "https://citytech.catalog.cuny.edu",
        "Referer": "https://citytech.catalog.cuny.edu/programs",
      },
      body: JSON.stringify({
        // Empty body or add filters if needed
      }),
    });

    if (!response.ok) {
      throw new Error(`API returned ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    console.log(`[fetchProgramsFromAPI] Received ${data.data?.length || 0} programs`);

    // Convert API response to HTML-like format for compatibility with existing AI parsing
    if (!data.data || !Array.isArray(data.data)) {
      throw new Error("Unexpected API response format");
    }

    const programsHtml = data.data.map((program: any) => {
      const code = program.code || 'unknown';
      const name = program.catalogDisplayName || program.longName || program.name || 'Unknown';
      const degree = program.degreeDesignation || '-';
      const type = program.type || 'Major';
      const cipCode = program.cipCode || '-';
      const hegisCode = program.hegisCode || '-';

      // Generate the program URL (format: /programs/CODE)
      const url = `/programs/${code}`;

      return `<tr>
        <td><a href="${url}">${name}</a></td>
        <td>${degree}</td>
        <td>${type}</td>
        <td>${cipCode}</td>
        <td>${hegisCode}</td>
      </tr>`;
    }).join('\n');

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

    console.log(`[fetchProgramsFromAPI] Generated ${htmlOutput.length} characters of HTML`);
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
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
        '--disable-blink-features=AutomationControlled',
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

/**
 * Scrapes a single page of programs from CUNY City Tech catalog
 * Returns the page content along with pagination information for AI to analyze
 */
export async function scrapeProgramsPage(pageNumber: number = 1): Promise<{
  content: string;
  currentPage: number;
  paginationInfo: string;
}> {
  let browser: Browser | null = null;

  try {
    console.log(
      `[scrapeProgramsPage] Starting to scrape page ${pageNumber}...`
    );
    const config = await getBrowserConfig();
    console.log("[scrapeProgramsPage] Launching browser...");
    browser = await puppeteer.launch(config);
    console.log("[scrapeProgramsPage] Browser launched successfully");

    const page = await browser.newPage();

    // Aggressive anti-detection measures
    await page.evaluateOnNewDocument(() => {
      // Remove webdriver flag
      Object.defineProperty(navigator, 'webdriver', {
        get: () => false,
      });

      // Mock chrome object
      (window as any).chrome = {
        runtime: {},
      };

      // Mock permissions
      const originalQuery = window.navigator.permissions.query;
      window.navigator.permissions.query = (parameters: any) =>
        parameters.name === 'notifications'
          ? Promise.resolve({ state: Notification.permission } as PermissionStatus)
          : originalQuery(parameters);
    });

    // Set viewport - critical for proper rendering
    await page.setViewport({ width: 1920, height: 1080 });

    // Set user agent to avoid headless detection
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'
    );

    // Set longer timeout for serverless environments
    page.setDefaultNavigationTimeout(60000);

    // Intercept network requests to log API calls
    const apiCalls: string[] = [];
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const url = request.url();
      if (url.includes('api') || url.includes('json') || url.includes('programs')) {
        apiCalls.push(`${request.method()} ${url}`);
      }
      request.continue();
    });

    const url = `https://citytech.catalog.cuny.edu/programs?page=${pageNumber}`;
    console.log(`[scrapeProgramsPage] Navigating to ${url}`);

    // Wait for networkidle0 to ensure all JS has executed
    await page.goto(url, {
      waitUntil: "networkidle0",
      timeout: 60000,
    });
    console.log(`[scrapeProgramsPage] Page ${pageNumber} network idle`);
    console.log(`[scrapeProgramsPage] API calls detected:`, JSON.stringify(apiCalls));

    // Debug: Check what selectors are available
    const availableSelectors = await page.evaluate(() => {
      return {
        hasTable: !!document.querySelector('table'),
        hasTbody: !!document.querySelector('table tbody'),
        hasTr: !!document.querySelector('table tbody tr'),
        hasRoleRow: !!document.querySelectorAll('[role="row"]').length,
        tableCount: document.querySelectorAll('table').length,
        noResults: document.querySelector('[role="status"]')?.textContent?.trim(),
      };
    });
    console.log(`[scrapeProgramsPage] Debug - Page structure:`, JSON.stringify(availableSelectors));

    // Wait for the programs table/list to appear - this ensures JS has executed
    try {
      await page.waitForSelector('table tbody tr, [role="row"]', {
        timeout: 15000,
      });
      console.log(`[scrapeProgramsPage] Program data loaded`);
    } catch (error) {
      console.log(`[scrapeProgramsPage] No program table found, waiting extra time for JS...`);
      // Give extra time for JS to execute
      await new Promise((resolve) => setTimeout(resolve, 3000));

      // Check again after waiting
      const secondCheck = await page.evaluate(() => {
        return {
          hasTable: !!document.querySelector('table'),
          hasTr: !!document.querySelector('table tbody tr'),
          noResults: document.querySelector('[role="status"]')?.textContent?.trim(),
        };
      });
      console.log(`[scrapeProgramsPage] Debug - After wait:`, JSON.stringify(secondCheck));
    }

    console.log(`[scrapeProgramsPage] Page ${pageNumber} fully loaded`);

    // Get the main content (HTML) and pagination information
    const pageData = await page.evaluate(() => {
      const main =
        document.querySelector("main") ||
        document.querySelector("#main") ||
        document.body;
      const content = main.innerHTML; // Return HTML instead of innerText so AI can see links

      // Extract pagination information that the AI can analyze
      const paginationDiv =
        document.querySelector(".pagination") ||
        document.querySelector(
          '[role="navigation"][aria-label*="pagination" i]'
        ) ||
        document.querySelector(".pager");

      let paginationText = "";
      if (paginationDiv) {
        paginationText = (paginationDiv as HTMLElement).innerText;
      }

      // Also look for page number indicators in the content
      const pageNumbers = document.querySelectorAll(
        '.page-link, .page-item, [class*="page"]'
      );
      const pageNumbersText = Array.from(pageNumbers)
        .map((el) => el.textContent?.trim())
        .filter(Boolean)
        .join(" ");

      return {
        content,
        paginationInfo:
          paginationText ||
          pageNumbersText ||
          "No pagination information found",
      };
    });

    await page.close();

    console.log(
      `[scrapeProgramsPage] Page ${pageNumber}: Extracted ${pageData.content.length} characters`
    );
    console.log(
      `[scrapeProgramsPage] Pagination info: ${pageData.paginationInfo}`
    );

    return {
      content: pageData.content,
      currentPage: pageNumber,
      paginationInfo: pageData.paginationInfo,
    };
  } catch (error) {
    console.error("[scrapeProgramsPage] Fatal error:", error);
    throw new Error(
      `Failed to scrape programs page ${pageNumber}: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  } finally {
    if (browser) {
      console.log("[scrapeProgramsPage] Closing browser...");
      await browser.close();
      console.log("[scrapeProgramsPage] Browser closed");
    }
  }
}

/**
 * Scrapes all programs from CUNY City Tech catalog
 * Automatically handles pagination and returns all content combined
 */
export async function scrapePrograms(): Promise<string> {
  let browser: Browser | null = null;

  try {
    console.log("[scrapePrograms] Starting to scrape programs...");
    const config = await getBrowserConfig();
    console.log("[scrapePrograms] Launching browser...");
    browser = await puppeteer.launch(config);
    console.log("[scrapePrograms] Browser launched successfully");

    const page = await browser.newPage();

    // Aggressive anti-detection measures
    await page.evaluateOnNewDocument(() => {
      // Remove webdriver flag
      Object.defineProperty(navigator, 'webdriver', {
        get: () => false,
      });

      // Mock chrome object
      (window as any).chrome = {
        runtime: {},
      };

      // Mock permissions
      const originalQuery = window.navigator.permissions.query;
      window.navigator.permissions.query = (parameters: any) =>
        parameters.name === 'notifications'
          ? Promise.resolve({ state: Notification.permission } as PermissionStatus)
          : originalQuery(parameters);
    });

    // Set viewport and user agent for proper rendering
    await page.setViewport({ width: 1920, height: 1080 });
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'
    );

    // Intercept network requests to find API endpoints
    const apiCalls: string[] = [];
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const url = request.url();
      if (url.includes('api') || url.includes('json') || url.includes('programs')) {
        apiCalls.push(`${request.method()} ${url}`);
      }
      request.continue();
    });

    let allContent: string[] = [];
    let currentPage = 1;
    let hasMorePages = true;

    while (hasMorePages) {
      const url = `https://citytech.catalog.cuny.edu/programs?page=${currentPage}`;
      console.log(`[scrapePrograms] Navigating to page ${currentPage}: ${url}`);

      await page.goto(url, {
        waitUntil: "networkidle0",
        timeout: 60000,
      });
      console.log(`[scrapePrograms] Page ${currentPage} network idle`);

      // Debug: Check what's on the page
      const pageStructure = await page.evaluate(() => {
        return {
          hasTable: !!document.querySelector('table'),
          hasTr: !!document.querySelector('table tbody tr'),
          noResults: document.querySelector('[role="status"]')?.textContent?.trim(),
          bodyLength: document.body.innerHTML.length,
          title: document.title,
        };
      });
      console.log(`[scrapePrograms] Page ${currentPage} structure:`, JSON.stringify(pageStructure));

      // Take screenshot for debugging (only on first page, only in production)
      if (currentPage === 1 && process.env.NODE_ENV !== "development") {
        try {
          const screenshotBuffer = await page.screenshot({
            path: '/tmp/puppeteer-debug.png',
            fullPage: true
          });
          console.log(`[scrapePrograms] Screenshot saved to /tmp/puppeteer-debug.png (${screenshotBuffer.length} bytes)`);
        } catch (err) {
          console.log(`[scrapePrograms] Could not save screenshot:`, err);
        }
      }

      // Wait for table to load
      try {
        await page.waitForSelector('table tbody tr', { timeout: 15000 });
        console.log(`[scrapePrograms] Page ${currentPage} table loaded`);
      } catch (error) {
        console.log(`[scrapePrograms] Page ${currentPage} - No table found, waiting extra time...`);
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }

      // Get the main content and check for pagination
      const pageData = await page.evaluate(() => {
        const main =
          document.querySelector("main") ||
          document.querySelector("#main") ||
          document.body;
        // USE innerHTML NOT innerText - we need the HTML tags!
        const content = main.innerHTML;

        // Check if there's a next page button/link
        const nextButton =
          document.querySelector('a[rel="next"]') ||
          document.querySelector(".next") ||
          document.querySelector('[aria-label*="next" i]');

        return {
          content,
          hasNext: !!nextButton && !nextButton.classList.contains("disabled"),
        };
      });

      console.log(
        `[scrapePrograms] Page ${currentPage}: Extracted ${pageData.content.length} characters`
      );
      allContent.push(pageData.content);

      if (!pageData.hasNext) {
        console.log(
          `[scrapePrograms] No more pages found after page ${currentPage}`
        );
        hasMorePages = false;
      } else {
        currentPage++;
        console.log(`[scrapePrograms] Moving to page ${currentPage}...`);
      }

      // Safety limit
      if (currentPage > 5) {
        console.log("[scrapePrograms] Safety limit reached (5 pages max)");
        hasMorePages = false;
      }
    }

    await page.close();
    const combinedContent = allContent.join("\n\n=== NEXT PAGE ===\n\n");
    console.log(`[scrapePrograms] Total pages scraped: ${currentPage}`);
    console.log(
      `[scrapePrograms] Total content length: ${combinedContent.length} characters`
    );
    console.log(`[scrapePrograms] API calls detected:`, JSON.stringify(apiCalls));
    return combinedContent;
  } catch (error) {
    console.error("[scrapePrograms] Fatal error:", error);
    throw new Error(
      `Failed to scrape programs: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  } finally {
    if (browser) {
      console.log("[scrapePrograms] Closing browser...");
      await browser.close();
      console.log("[scrapePrograms] Browser closed");
    }
  }
}

/**
 * Scrapes course details for a specific program
 * Returns raw page content for AI to parse
 */
export async function scrapeProgramDetails(
  programUrl: string
): Promise<string> {
  let browser: Browser | null = null;
  let page = null;

  try {
    console.log(`[scrapeProgramDetails] Starting to scrape ${programUrl}`);
    const config = await getBrowserConfig();
    console.log("[scrapeProgramDetails] Launching browser...");
    browser = await puppeteer.launch(config);
    console.log("[scrapeProgramDetails] Browser launched successfully");

    page = await browser.newPage();

    // Set viewport and user agent for proper rendering
    await page.setViewport({ width: 1920, height: 1080 });
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'
    );

    console.log(`[scrapeProgramDetails] Navigating to ${programUrl}`);
    await page.goto(programUrl, {
      waitUntil: "networkidle2",
      timeout: 30000,
    });
    console.log("[scrapeProgramDetails] Page loaded successfully");

    const content = await page.evaluate(() => {
      const main =
        document.querySelector("main") ||
        document.querySelector("#main") ||
        document.body;
      return main.innerText;
    });

    console.log(
      `[scrapeProgramDetails] Extracted ${content.length} characters of content`
    );
    return content;
  } catch (error) {
    console.error("[scrapeProgramDetails] Fatal error:", error);
    throw new Error(
      `Failed to scrape program details: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  } finally {
    if (page) {
      await page.close();
      console.log("[scrapeProgramDetails] Page closed");
    }
    if (browser) {
      console.log("[scrapeProgramDetails] Closing browser...");
      await browser.close();
      console.log("[scrapeProgramDetails] Browser closed");
    }
  }
}

/**
 * Searches for a specific course by code
 * Returns raw page content for AI to parse
 */
export async function searchCourse(courseCode: string): Promise<string> {
  let browser: Browser | null = null;
  let page = null;

  try {
    console.log(`[searchCourse] Searching for course: ${courseCode}`);

    // Format course code with space (e.g., "ENG1101" -> "ENG 1101")
    let formattedCode = courseCode.trim();
    if (!/\s/.test(formattedCode)) {
      // No space found, add one between letters and numbers
      formattedCode = formattedCode.replace(/([A-Z]+)(\d+)/, "$1 $2");
    }
    console.log(`[searchCourse] Formatted course code: ${formattedCode}`);

    const config = await getBrowserConfig();
    console.log("[searchCourse] Launching browser...");
    browser = await puppeteer.launch(config);
    console.log("[searchCourse] Browser launched successfully");

    page = await browser.newPage();

    // Set viewport and user agent for proper rendering
    await page.setViewport({ width: 1920, height: 1080 });
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'
    );

    // Set a longer default timeout
    page.setDefaultNavigationTimeout(60000);

    // Use the courses search URL with proper encoding
    const searchUrl = `https://citytech.catalog.cuny.edu/courses?sortBy=code&cq=${encodeURIComponent(
      formattedCode
    )}&page=1`;
    console.log(`[searchCourse] Navigating to search: ${searchUrl}`);

    // Use domcontentloaded instead of networkidle2 - faster and more reliable
    await page.goto(searchUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    console.log("[searchCourse] Search page loaded successfully");

    // Give the page extra time for any JavaScript to execute
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Wait for search results to load (they may be dynamically rendered)
    console.log("[searchCourse] Waiting for search results to appear...");
    try {
      await page.waitForSelector('a[href*="/courses/"]', {
        timeout: 10000,
      });
      console.log("[searchCourse] Search results found");
    } catch (error) {
      console.log(
        "[searchCourse] No course links found, adding extra delay..."
      );
      // Add extra delay to allow dynamic content to load
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }

    // Extract the course page link from search results
    const coursePageUrl = await page.evaluate(() => {
      // Look for a link to the specific course page in the search results
      const courseLink = document.querySelector('a[href*="/courses/"]');
      if (courseLink) {
        return (courseLink as HTMLAnchorElement).href;
      }
      return null;
    });

    if (!coursePageUrl) {
      console.error(
        "[searchCourse] No course page link found in search results"
      );
      throw new Error(`Course ${formattedCode} not found in search results`);
    }

    console.log(`[searchCourse] Found course page URL: ${coursePageUrl}`);
    console.log(`[searchCourse] Navigating to course page...`);

    // Navigate to the actual course page
    await page.goto(coursePageUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    console.log("[searchCourse] Course page loaded successfully");

    // Give the page time to fully render
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Get the course page content as HTML so AI can parse everything
    const content = await page.evaluate(() => {
      const main =
        document.querySelector("main") ||
        document.querySelector("#main") ||
        document.body;
      return main.innerHTML;
    });

    console.log(
      `[searchCourse] Extracted ${content.length} characters of content`
    );
    return content;
  } catch (error) {
    console.error("[searchCourse] Fatal error:", error);
    throw new Error(
      `Failed to search for course ${courseCode}: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  } finally {
    if (page) {
      await page.close();
      console.log("[searchCourse] Page closed");
    }
    if (browser) {
      console.log("[searchCourse] Closing browser...");
      await browser.close();
      console.log("[searchCourse] Browser closed");
    }
  }
}
