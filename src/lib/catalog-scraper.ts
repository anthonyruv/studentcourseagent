/**
 * Dynamic catalog content scraper
 * Scrapes City Tech catalog pages on-demand based on student queries
 */

const CATALOG_BASE_URL = "https://citytech.catalog.cuny.edu";
const FETCH_TIMEOUT = 10000; // 10 seconds
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 second

interface NavItem {
  title: string;
  url: string;
  children?: NavItem[];
}

/**
 * Fetch with timeout and retry logic
 * Exported for use in other modules
 *
 * Only retries on transient errors:
 * - Network failures (timeout, connection errors)
 * - 5xx server errors
 * - 429 rate limiting
 *
 * Does NOT retry on permanent client errors (4xx except 429)
 */
export async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  retries = MAX_RETRIES
): Promise<Response> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`[fetchWithRetry] Attempt ${attempt}/${retries} for ${url}`);

      // Create abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const status = response.status;
        const statusText = response.statusText;

        // Don't retry on client errors (4xx) except 429 (rate limiting)
        if (status >= 400 && status < 500 && status !== 429) {
          console.error(`[fetchWithRetry] Client error ${status}, not retrying`);
          throw new Error(`HTTP ${status}: ${statusText}`);
        }

        // For 5xx and 429, throw to trigger retry
        throw new Error(`HTTP ${status}: ${statusText}`);
      }

      console.log(`[fetchWithRetry] Success on attempt ${attempt}`);
      return response;
    } catch (error) {
      const isLastAttempt = attempt === retries;
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      console.error(
        `[fetchWithRetry] Attempt ${attempt}/${retries} failed: ${errorMessage}`
      );

      // Check if this is a non-retryable error
      const isClientError = errorMessage.match(/HTTP (4[0-9]{2})/);
      const is429 = errorMessage.includes("HTTP 429");

      if (isClientError && !is429) {
        // Don't retry on client errors (except 429)
        throw error;
      }

      if (isLastAttempt) {
        throw new Error(
          `Failed after ${retries} attempts: ${errorMessage}`
        );
      }

      // Exponential backoff: wait longer between each retry
      const delay = RETRY_DELAY * Math.pow(2, attempt - 1);
      console.log(`[fetchWithRetry] Retrying in ${delay}ms...`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  // This should never be reached due to the throw in the loop
  throw new Error("Unexpected error in fetchWithRetry");
}

/**
 * Scrape the catalog homepage to get navigation structure and homepage content
 */
export async function scrapeCatalogHomepage(): Promise<{
  homepageContent: string;
  navigationStructure: NavItem[];
}> {
  try {
    console.log("[scrapeCatalogHomepage] Fetching homepage...");

    const response = await fetchWithRetry(CATALOG_BASE_URL, {
      headers: {
        Accept: "text/html",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });

    const html = await response.text();

    // Extract homepage content (main area)
    let homepageContent = "";
    const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
    if (mainMatch) {
      homepageContent = mainMatch[1]
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    // Extract navigation structure
    const navigationStructure = extractNavigationFromHTML(html);

    console.log(
      `[scrapeCatalogHomepage] Found ${navigationStructure.length} nav items, homepage content: ${homepageContent.length} chars`
    );

    return {
      homepageContent,
      navigationStructure,
    };
  } catch (error) {
    console.error("[scrapeCatalogHomepage] Error:", error);
    throw new Error(
      `Failed to scrape catalog homepage: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

/**
 * Extract navigation structure from HTML
 */
function extractNavigationFromHTML(html: string): NavItem[] {
  const navItems: NavItem[] = [];

  try {
    // Extract the secondary navigation section
    const navMatch = html.match(
      /<nav[^>]*aria-label="Secondary navigation"[^>]*>([\s\S]*?)<\/nav>/i
    );
    if (!navMatch) {
      console.warn("[extractNavigationFromHTML] Secondary nav not found");
      return navItems;
    }

    const navHTML = navMatch[1];

    // Extract all navigation links - simple approach using regex
    // Match pattern: <a href="/path">Title</a>
    const linkPattern = /<a\s+href="([^"]+)"[^>]*>([^<]+)<\/a>/gi;
    let match;

    while ((match = linkPattern.exec(navHTML)) !== null) {
      const url = match[1];
      const title = match[2].trim();

      // Skip home link
      if (url === "/" || !title) continue;

      navItems.push({
        title,
        url: url.startsWith("http") ? url : CATALOG_BASE_URL + url,
      });
    }

    // Also try to extract accordion sections
    const accordionPattern =
      /<button[^>]*>([\s\S]*?)<\/button>[\s\S]*?<div[^>]*role="menu"[^>]*>([\s\S]*?)<\/div>/gi;
    let accordionMatch;

    while ((accordionMatch = accordionPattern.exec(navHTML)) !== null) {
      const buttonText = accordionMatch[1]
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      const menuHTML = accordionMatch[2];

      // Extract children from this accordion
      const children: NavItem[] = [];
      let childMatch;
      const childLinkPattern = /<a\s+href="([^"]+)"[^>]*>([^<]+)<\/a>/gi;

      while ((childMatch = childLinkPattern.exec(menuHTML)) !== null) {
        const childUrl = childMatch[1];
        const childTitle = childMatch[2].trim();

        if (childUrl && childTitle) {
          children.push({
            title: childTitle,
            url: childUrl.startsWith("http")
              ? childUrl
              : CATALOG_BASE_URL + childUrl,
          });
        }
      }

      if (buttonText && children.length > 0) {
        navItems.push({
          title: buttonText,
          url: "", // Accordion parent has no URL
          children,
        });
      }
    }

    return navItems;
  } catch (error) {
    console.error("[extractNavigationFromHTML] Error:", error);
    return navItems;
  }
}

/**
 * Search for relevant pages based on a query
 */
export function searchNavigation(
  query: string,
  navStructure: NavItem[]
): { title: string; url: string; score: number }[] {
  const normalizedQuery = query.toLowerCase().trim();
  const queryWords = normalizedQuery.split(/\s+/);
  const results: { title: string; url: string; score: number }[] = [];

  function scoreMatch(text: string): number {
    const normalizedText = text.toLowerCase();
    let score = 0;

    // Exact match gets highest score
    if (normalizedText === normalizedQuery) {
      score += 100;
    }

    // Contains full query
    if (normalizedText.includes(normalizedQuery)) {
      score += 50;
    }

    // Contains individual words
    for (const word of queryWords) {
      if (normalizedText.includes(word)) {
        score += 10;
      }
    }

    return score;
  }

  function searchItems(items: NavItem[]) {
    for (const item of items) {
      // Search in children
      if (item.children) {
        for (const child of item.children) {
          const titleScore = scoreMatch(child.title);
          const urlScore = scoreMatch(child.url) / 2; // URL match is worth less

          if (titleScore + urlScore > 0) {
            results.push({
              title: child.title,
              url: child.url,
              score: titleScore + urlScore,
            });
          }
        }
      }

      // Search in top-level items that have URLs
      if (item.url) {
        const titleScore = scoreMatch(item.title);
        const urlScore = scoreMatch(item.url) / 2;

        if (titleScore + urlScore > 0) {
          results.push({
            title: item.title,
            url: item.url,
            score: titleScore + urlScore,
          });
        }
      }
    }
  }

  searchItems(navStructure);

  // Sort by score (highest first) and return top results
  return results.sort((a, b) => b.score - a.score);
}

/**
 * Fetch content from a specific catalog page
 */
export async function fetchCatalogPage(pageUrl: string): Promise<string> {
  try {
    console.log(`[fetchCatalogPage] Fetching: ${pageUrl}`);

    const response = await fetchWithRetry(pageUrl, {
      headers: {
        Accept: "text/html",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });

    const html = await response.text();

    // Extract main content
    let content = "";

    // Try main tag first
    const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
    if (mainMatch) {
      content = mainMatch[1];
    } else {
      // Fallback to body
      const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
      if (bodyMatch) {
        content = bodyMatch[1];
      }
    }

    // Clean up HTML
    content = content
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, "")
      .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, "")
      .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    console.log(`[fetchCatalogPage] Fetched ${content.length} characters`);
    return content;
  } catch (error) {
    console.error("[fetchCatalogPage] Error:", error);
    throw new Error(
      `Failed to fetch catalog page: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

/**
 * Main function: Search catalog content and fetch relevant pages
 * This is what the AI tool will call
 */
export async function searchAndFetchCatalogContent(
  query: string,
  maxPages: number = 2
): Promise<string> {
  try {
    console.log(`[searchAndFetchCatalogContent] Query: "${query}"`);

    // Step 1: Scrape homepage to get navigation structure
    const { homepageContent, navigationStructure } =
      await scrapeCatalogHomepage();

    // Step 2: Search for relevant pages
    const matchingPages = searchNavigation(query, navigationStructure);

    console.log(
      `[searchAndFetchCatalogContent] Found ${matchingPages.length} matching pages`
    );

    if (matchingPages.length === 0) {
      // No specific pages found, return homepage content
      return `No specific catalog pages found for "${query}". Here's general information from the City Tech catalog:\n\n${homepageContent}`;
    }

    // Step 3: Fetch top matching pages
    const pagesToFetch = matchingPages.slice(0, maxPages);
    let output = "";

    for (let i = 0; i < pagesToFetch.length; i++) {
      const page = pagesToFetch[i];
      output += `${"=".repeat(80)}\n`;
      output += `${page.title}\n`;
      output += `URL: ${page.url}\n`;
      output += `${"=".repeat(80)}\n\n`;

      try {
        const content = await fetchCatalogPage(page.url);
        output += content + "\n\n";
      } catch (error) {
        output += `Error fetching page: ${error}\n\n`;
      }

      // Small delay between requests
      if (i < pagesToFetch.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    // Add note about additional pages if there are more matches
    if (matchingPages.length > maxPages) {
      output += `\n${"=".repeat(80)}\n`;
      output += `NOTE: Found ${matchingPages.length - maxPages} additional related pages:\n`;
      for (let i = maxPages; i < Math.min(matchingPages.length, maxPages + 3); i++) {
        output += `  - ${matchingPages[i].title} (${matchingPages[i].url})\n`;
      }
    }

    return output;
  } catch (error) {
    console.error("[searchAndFetchCatalogContent] Error:", error);
    throw new Error(
      `Failed to search catalog content: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}
