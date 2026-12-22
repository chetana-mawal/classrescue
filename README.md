# ClassRescue

Type what went wrong today. ClassRescue lists the affected classes, suggests a fix,
checks it for clashes, updates the timetable and writes a student notice.

The AI (Gemini) only turns your message into structured data. Teacher and room
choice, clash checking and notices are done in code (`engine.js`).

## Deploy (free)
1. Get an API key at https://aistudio.google.com (Get API key).
2. On GitHub, create a repository named `classrescue`. Choose "uploading an existing file",
   drag in everything inside this folder (keep the `api` and `tests` folders), and commit.
3. On https://vercel.com, sign in with GitHub, choose Add New > Project and import it.
   Leave the framework as "Other" and the build settings empty.
4. Under Environment Variables add `GEMINI_API_KEY`. `GEMINI_MODEL` is optional
   (default `gemini-3.8-flash`).
5. Click Deploy. Submit the project's main `.vercel.app` address.

If you change a variable later, redeploy. If the app says the AI call failed with
code 404, set `GEMINI_MODEL` to a current model name from AI Studio.

## Tests
- `npm test`: timetable logic, no key needed
- `GEMINI_API_KEY=your-key npm run test:ai`: real AI wording tests

## Rules the app follows
- Teacher: a free teacher of the same subject, otherwise a free teacher of that class
  who takes their own subject (the change of subject is shown).
- A lab session that becomes a theory period moves to a classroom.
- A period counts as affected if any part of it overlaps the unavailable time.
- A delay with no start time is counted from the teacher's first class, and the screen says so.
- Nothing changes until you press Apply changes.
- Changes are kept while the page is open. Refreshing or Reset day restores the sample day.
- All names are made up.
