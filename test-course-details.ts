/**
 * Deep test to find prerequisite IDs in course data
 * We need to find where the prerequisite requirement group ID (like "013081") is stored
 */

async function fetchCourseDetails(courseGroupId: string) {
  console.log(`\n=== Fetching detailed course info for courseGroupId: ${courseGroupId} ===`);

  // Try different possible endpoints to get course details
  const endpoints = [
    `https://app.coursedog.com/api/v1/cm/nyt01/courses/${courseGroupId}`,
    `https://app.coursedog.com/api/v1/cm/nyt01/courses/${courseGroupId}?includeRelatedData=true`,
    `https://app.coursedog.com/api/v1/nyt01/courses/${courseGroupId}`,
  ];

  for (const endpoint of endpoints) {
    console.log(`\nTrying: ${endpoint}`);
    try {
      const response = await fetch(endpoint, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Origin: "https://citytech.catalog.cuny.edu",
          Referer: "https://citytech.catalog.cuny.edu/courses",
        },
      });

      console.log(`Status: ${response.status} ${response.statusText}`);

      if (response.ok) {
        const data = await response.json();
        console.log("Success! Response:");
        console.log(JSON.stringify(data, null, 2));

        // Look for prerequisite-related fields
        const jsonStr = JSON.stringify(data);
        if (jsonStr.includes("requisite") || jsonStr.includes("requirement") || jsonStr.includes("013081")) {
          console.log("\n🔍 FOUND PREREQUISITE-RELATED DATA!");
        }

        return data;
      }
    } catch (error) {
      console.log(`Error: ${error}`);
    }
  }

  return null;
}

async function searchCourseAndFindPrereqs() {
  console.log("\n=== Step 1: Search for ENG 1101 ===");
  const searchQuery = "ENG 1101";
  const apiUrl = `https://app.coursedog.com/api/v1/cm/nyt01/courses/search/${encodeURIComponent(
    searchQuery
  )}`;
  const params = new URLSearchParams({
    catalogId: "a7DZfBYWfH0NMkwvlxmu",
    skip: "0",
    limit: "20",
    orderBy: "code",
    formatDependents: "false",
    effectiveDatesRange: "2026-01-26,2026-01-26",
    ignoreEffectiveDating: "false",
    columns:
      "displayName,department,name,courseNumber,subjectCode,code,courseGroupId,credits.creditHours,longName,career,components,customFields.catalogRequirementDesignation,customFields.catalogAttributes",
  });

  const response = await fetch(`${apiUrl}?${params.toString()}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Origin: "https://citytech.catalog.cuny.edu",
      Referer: "https://citytech.catalog.cuny.edu/courses",
    },
  });

  if (!response.ok) {
    console.error("Search failed");
    return;
  }

  const searchData = await response.json();
  console.log(`Found ${searchData.data.length} courses`);

  // Get the main ENG 1101 course
  const mainCourse = searchData.data[0];
  console.log(`\nMain course: ${mainCourse.code} - ${mainCourse.name}`);
  console.log(`Course Group ID: ${mainCourse.courseGroupId}`);
  console.log(`Course ID: ${mainCourse._id}`);

  // Try to fetch detailed info
  console.log("\n=== Step 2: Fetching detailed course information ===");
  await fetchCourseDetails(mainCourse.courseGroupId);

  // Also try with the full ID
  await fetchCourseDetails(mainCourse._id);

  // Try to search with more columns that might include prerequisites
  console.log("\n=== Step 3: Search with ALL possible columns ===");
  const allColumnsParams = new URLSearchParams({
    catalogId: "a7DZfBYWfH0NMkwvlxmu",
    skip: "0",
    limit: "1",
    orderBy: "code",
    formatDependents: "true",
    effectiveDatesRange: "2026-01-26,2026-01-26",
    ignoreEffectiveDating: "false",
    // Request ALL fields - no columns parameter
  });

  const fullResponse = await fetch(
    `https://app.coursedog.com/api/v1/cm/nyt01/courses/search/${encodeURIComponent(
      searchQuery
    )}?${allColumnsParams.toString()}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Origin: "https://citytech.catalog.cuny.edu",
        Referer: "https://citytech.catalog.cuny.edu/courses",
      },
    }
  );

  if (fullResponse.ok) {
    const fullData = await fullResponse.json();
    console.log("Full course data with all fields:");
    console.log(JSON.stringify(fullData.data[0], null, 2));

    // Search for prerequisite-related fields
    const jsonStr = JSON.stringify(fullData.data[0]);
    if (jsonStr.includes("requisite") || jsonStr.includes("requirement")) {
      console.log("\n🎯 FOUND PREREQUISITE DATA IN FULL RESPONSE!");

      // Extract and display prerequisite-related fields
      const course = fullData.data[0];
      if (course.prerequisites) console.log("Prerequisites:", course.prerequisites);
      if (course.corequisites) console.log("Corequisites:", course.corequisites);
      if (course.requirements) console.log("Requirements:", course.requirements);
      if (course.requirementGroups) console.log("Requirement Groups:", course.requirementGroups);
    }
  }
}

searchCourseAndFindPrereqs();
