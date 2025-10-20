/**
 * Test the new API-based searchCourse function
 */

import { searchCourse } from "./src/lib/scraper";

async function testSearchCourse() {
  console.log("Testing new API-based searchCourse function...\n");

  try {
    const result = await searchCourse("ENG 1101");
    console.log("Result:");
    console.log(result);

    // Parse and display key info
    const data = JSON.parse(result);
    console.log("\n=== Parsed Data Summary ===");
    console.log(`Course Code: ${data.courseCode}`);
    console.log(`Found: ${data.searchResults?.listLength || 0} courses`);
    console.log(`Course Name: ${data.courseDetails?.name}`);
    console.log(`Credits: ${data.courseDetails?.credits?.creditHours?.min}-${data.courseDetails?.credits?.creditHours?.max}`);
    console.log(`Description: ${data.courseDetails?.description?.substring(0, 100)}...`);
    console.log(`Prerequisite Group: ${data.courseDetails?.requirementGroup || "None"}`);
    if (data.prerequisites?.data) {
      const prereqKey = Object.keys(data.prerequisites.data)[0];
      console.log(`Prerequisites: ${data.prerequisites.data[prereqKey]?.catalogDisplayName || "None"}`);
    }
    console.log(`Sections Available: ${data.sections?.sections?.length || 0}`);
  } catch (error) {
    console.error("Error:", error);
  }
}

testSearchCourse();
