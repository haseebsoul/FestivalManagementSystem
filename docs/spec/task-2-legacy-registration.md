# Task 2 Legacy Registration Compatibility

- Existing Task 1 Registration documents are immutable, read-only records. They are counted toward occupied places, duplicate-entry prevention and the five-confirmed-entry allowance.
- The legacy POST /participant/events/:code/register endpoint returns HTTP 409 with code TASK2_REGISTRATION_REQUIRED.
- New registration writes must use POST /participant/task2/events/:code/entries. Workshop requests submit the authenticated participant; Competition requests submit a teamId and the server loads the complete accepted roster.
- This guard prevents direct API callers and older clients from bypassing Task 2 capacity, team, queue, withdrawal and allowance rules.
- The Task 1 auth, role middleware and Registration model are not replaced.
