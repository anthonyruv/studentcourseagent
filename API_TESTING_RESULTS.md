# CourseDog API Testing Results

## Summary
All three APIs are **working successfully** and provide the required data to answer user questions about courses.

## API Endpoints & Authentication

### Required Headers
```javascript
{
  "Accept": "application/json",
  "Origin": "https://citytech.catalog.cuny.edu",
  "Referer": "https://citytech.catalog.cuny.edu/courses"
}
```

## API 1: Course Search API

### Endpoint
```
GET https://app.coursedog.com/api/v1/cm/nyt01/courses/search/{COURSE_CODE}
```

### Query Parameters
- `catalogId`: a7DZfBYWfH0NMkwvlxmu
- `skip`: 0
- `limit`: 20
- `orderBy`: code
- `formatDependents`: false
- `effectiveDatesRange`: 2026-01-26,2026-01-26
- `ignoreEffectiveDating`: false
- `columns`: (optional - omit to get all fields)

### Key Data Returned
- `code`: Course code (e.g., "ENG 1101")
- `name`: Course name
- `longName`: Full course name
- `courseGroupId`: Unique ID for the course (use this to get detailed info)
- `credits.creditHours`: Credit hours (min/max)
- `career`: Undergraduate/Graduate
- `components`: Lecture, Lab, etc. with contact hours
- `customFields.catalogRequirementDesignation`: Requirement designation
- `description`: Course description (when fetching full data)

### Example Response
```json
{
  "listLength": 7,
  "data": [
    {
      "_id": "0387441-2025-01-25",
      "career": "Undergraduate",
      "code": "ENG 1101",
      "courseGroupId": "0387441",
      "name": "English Composition I",
      "longName": "English Composition I",
      "credits": {
        "creditHours": {
          "min": 3,
          "max": 3
        }
      },
      "customFields": {
        "catalogRequirementDesignation": "Required Core - English Composition"
      }
    }
  ]
}
```

## API 2: Course Details API

### Endpoint
```
GET https://app.coursedog.com/api/v1/cm/nyt01/courses/{COURSE_GROUP_ID}
```

### Key Data Returned (in addition to search API data)
- **`requirementGroup`**: ID for prerequisite/requirement group (e.g., "013081") ⭐ **KEY FIELD**
- `description`: Full course description
- `requisites`: Object containing prerequisite/corequisite data
- `courseTypicallyOffered`: When the course is typically offered
- `programDependents`: Programs that require this course
- `equivalentCourseGroup`: Equivalent courses
- `learningOutcomes`: Learning outcomes

### Example Response
```json
{
  "_id": "0387441-2025-01-25",
  "code": "ENG 1101",
  "name": "English Composition I",
  "longName": "English Composition I",
  "description": "Reading, writing, and conducting research...",
  "credits": {
    "creditHours": { "min": 3, "max": 3 }
  },
  "requirementGroup": "013081",  // ⭐ Use this to fetch prerequisites
  "requisites": {},
  "courseTypicallyOffered": "Fall, Spring",
  "programDependents": [...]
}
```

## API 3: Course Sections API

### Endpoint
```
GET https://app.coursedog.com/api/v1/ca/nyt01/sections/{TERM}/{COURSE_GROUP_ID}
```

Example: `https://app.coursedog.com/api/v1/ca/nyt01/sections/1259/0387441`

### Query Parameters
- `includeRelatedData`: true
- `returnFields`: sectionNumber,professors,days,times,room,enrollment,maxEnrollment,instructionMode,status,startDate,endDate

### Key Data Returned
- `sectionNumber`: Section identifier
- `professors`: Array of professor IDs
- `times`: Array of meeting times with:
  - `start`/`end`: Time in HHMM format (e.g., 800 = 8:00 AM)
  - `day`: Array of day numbers (1=Monday, 2=Tuesday, etc.)
  - `classroom`: Room location
  - `startDate`/`endDate`: Semester dates
- `enrollment`: Current enrollment
- `maxEnrollment`: Maximum enrollment
- `instructionMode`: "In Person", "Online", etc.
- `status`: "Active", "Closed", etc.

### Example Response
```json
{
  "sections": [
    {
      "sectionNumber": "D112",
      "professors": ["23530807"],
      "times": [{
        "start": 800,
        "end": 940,
        "startDate": "2025-08-26",
        "endDate": "2025-12-22",
        "day": [2, 4],  // Tuesday & Thursday
        "classroom": "N-N-703"
      }],
      "enrollment": 23,
      "maxEnrollment": 24,
      "instructionMode": "In Person",
      "status": "Active"
    }
  ]
}
```

## API 4: Prerequisites/Requirements API

### Endpoint
```
GET https://app.coursedog.com/api/v1/nyt01/requirementGroups/{REQUIREMENT_GROUP_ID}
```

Example: `https://app.coursedog.com/api/v1/nyt01/requirementGroups/013081`

### Query Parameters
- `returnFields`: code,catalogDisplayName,displayName,descriptionLong

### Key Data Returned
- `code`: Requirement code
- `catalogDisplayName`: Display name for catalog
- `displayName`: Full display name
- `descriptionLong`: Detailed description

### Example Response
```json
{
  "data": {
    "013081": {
      "_id": "013081",
      "catalogDisplayName": "CUNY proficiency in English",
      "code": "013081",
      "descriptionLong": "CUNY proficiency in English",
      "displayName": "013081 - CUNY proficiency in English"
    }
  }
}
```

## Complete Workflow

To get all course information including prerequisites:

1. **Search for course**:
   ```
   GET /api/v1/cm/nyt01/courses/search/ENG%201101
   ```
   - Get the `courseGroupId` from the first result

2. **Get course details**:
   ```
   GET /api/v1/cm/nyt01/courses/{courseGroupId}
   ```
   - Get the `requirementGroup` ID and full course info

3. **Get prerequisites** (if `requirementGroup` exists):
   ```
   GET /api/v1/nyt01/requirementGroups/{requirementGroup}
   ```
   - Get prerequisite/corequisite information

4. **Get course sections** (optional, for scheduling):
   ```
   GET /api/v1/ca/nyt01/sections/{term}/{courseGroupId}
   ```
   - Get available sections with times, professors, enrollment

## Data Coverage

### Questions the APIs can answer:

✅ **Course Information**
- Course title, code, description
- Credit hours
- When typically offered
- Career level (Undergraduate/Graduate)
- Components (Lecture, Lab, etc.)
- Contact hours

✅ **Prerequisites & Corequisites**
- Requirement group information
- Prerequisite descriptions
- Corequisite descriptions

✅ **Scheduling Information**
- Available sections
- Meeting times and days
- Room locations
- Professors teaching
- Enrollment status (open/closed)
- Current vs max enrollment

✅ **Program Information**
- Which programs require this course
- Equivalent courses
- Requirement designations

## Comparison with Current Puppeteer Implementation

| Data Needed | Puppeteer | API | Notes |
|-------------|-----------|-----|-------|
| Course title | ✅ | ✅ | API is cleaner |
| Credits | ✅ | ✅ | API provides structured data |
| Description | ✅ | ✅ | Same content |
| Prerequisites | ✅ | ✅ | API requires 2 calls but more reliable |
| Corequisites | ✅ | ✅ | Same as prerequisites |
| Section times | ❌ | ✅ | **API provides MORE data** |
| Professors | ❌ | ✅ | **API provides MORE data** |
| Enrollment | ❌ | ✅ | **API provides MORE data** |

## Recommendation

**Switch to API-based approach**. The APIs provide:
- ✅ Faster responses (no browser needed)
- ✅ More reliable (no rendering issues)
- ✅ More data (sections, enrollment, professors)
- ✅ Structured JSON (easier to parse than HTML)
- ✅ Lower resource usage (no Puppeteer/Chromium)

## Implementation Notes

1. The term ID for sections API (e.g., "1259") may need to be determined dynamically or configured
2. All APIs require the same headers (Origin + Referer)
3. The `requirementGroup` field is the key to linking courses to their prerequisites
4. The `requisites` object may also contain structured prerequisite data (needs further investigation)
