/**
 * Test script to validate CourseDog API endpoints for courses
 * This tests the three APIs mentioned:
 * 1. Course search API
 * 2. Course section information API
 * 3. Prerequisite/requirement groups API
 */

async function testCourseSearchAPI() {
  console.log("\n=== Testing Course Search API ===");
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

  try {
    const response = await fetch(`${apiUrl}?${params.toString()}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Origin: "https://citytech.catalog.cuny.edu",
        Referer: "https://citytech.catalog.cuny.edu/courses",
      },
    });

    console.log(`Status: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Error response:", errorText);
      return null;
    }

    const data = await response.json();
    console.log("Success! Response data:");
    console.log(JSON.stringify(data, null, 2));
    return data;
  } catch (error) {
    console.error("Error:", error);
    return null;
  }
}

async function testCourseSectionAPI() {
  console.log("\n=== Testing Course Section Information API ===");
  const apiUrl =
    "https://app.coursedog.com/api/v1/ca/nyt01/sections/1259/0387441";
  const params = new URLSearchParams({
    includeRelatedData: "true",
    returnFields:
      "sectionNumber,professors,days,times,room,enrollment,maxEnrollment,instructionMode,status,times,times,startDate,endDate",
  });

  try {
    const response = await fetch(`${apiUrl}?${params.toString()}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Origin: "https://citytech.catalog.cuny.edu",
        Referer: "https://citytech.catalog.cuny.edu/courses",
      },
    });

    console.log(`Status: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Error response:", errorText);
      return null;
    }

    const data = await response.json();
    console.log("Success! Response data:");
    console.log(JSON.stringify(data, null, 2));
    return data;
  } catch (error) {
    console.error("Error:", error);
    return null;
  }
}

async function testPrerequisiteAPI() {
  console.log("\n=== Testing Prerequisite/Requirement Groups API ===");
  const requirementGroupId = "013081";
  const apiUrl = `https://app.coursedog.com/api/v1/nyt01/requirementGroups/${requirementGroupId}`;
  const params = new URLSearchParams({
    returnFields: "code,catalogDisplayName,displayName,descriptionLong",
  });

  try {
    const response = await fetch(`${apiUrl}?${params.toString()}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Origin: "https://citytech.catalog.cuny.edu",
        Referer: "https://citytech.catalog.cuny.edu/courses",
      },
    });

    console.log(`Status: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Error response:", errorText);
      return null;
    }

    const data = await response.json();
    console.log("Success! Response data:");
    console.log(JSON.stringify(data, null, 2));
    return data;
  } catch (error) {
    console.error("Error:", error);
    return null;
  }
}

async function main() {
  console.log("Starting API tests...\n");

  const searchResult = await testCourseSearchAPI();
  const sectionResult = await testCourseSectionAPI();
  const prereqResult = await testPrerequisiteAPI();

  console.log("\n=== Test Summary ===");
  console.log(`Course Search API: ${searchResult ? "✓ Success" : "✗ Failed"}`);
  console.log(
    `Course Section API: ${sectionResult ? "✓ Success" : "✗ Failed"}`
  );
  console.log(
    `Prerequisite API: ${prereqResult ? "✓ Success" : "✗ Failed"}`
  );
}

main();
