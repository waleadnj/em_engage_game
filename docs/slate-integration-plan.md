# College Quest: Slate integration plan

Status: **future phase (Phase 5). Nothing here is built.** The MVP uses a mock adapter only.

Checked against the Technolutions documentation on 2026-12-30. Not tested against a Slate instance.

## What the documentation confirms

| Topic | Reading from Slate (query web service) | Writing to Slate (source format) |
|---|---|---|
| Set up by | Administrator (All Access) | Security Administrator creates a Service Account user |
| Sign-in | Username and password, or user token in the `h` parameter. Username is required for sensitive data | Basic authentication, or a client certificate |
| Network limit | Allowed IP addresses or subnets can be set | Not described on the page |
| Format | JSON, XML, Excel, or CSV | JSON body: `{"row": {"fieldKey": "fieldData"}}` |
| Rate limit | 300 requests **and** 300 seconds of processing per 5 minutes, for the whole database | 50 posts per 5 minutes |
| Speed | Immediate | Most uploads processed within 15 minutes |

Sources:
- https://knowledge.technolutions.net/docs/exporting-data-with-web-services
- https://knowledge.technolutions.net/docs/importing-data-with-web-services

## What this means for the design

1. **Never call Slate while a student is waiting.** Engagement goes to an outbox table; a background job sends it.
2. **Send batches or summaries**, not one post per completed mission. The documentation recommends batching.
3. **Cache what is read.** The query limit is shared with the institution's other integrations.
4. **Use username authentication**, not a token in the URL, because this is student data and URLs end up in logs.
5. **Restrict the query to the game server's IP address.**
6. **A successful post is not a completed import.** Reconciliation needs a later check.

## Planned configuration

Only `CRM_ADAPTER=mock` is accepted today. Real values are entered on the server by its owner and never committed or shared in chat.

```text
CRM_ADAPTER=mock
SLATE_QUERY_URL=
SLATE_QUERY_USERNAME=
SLATE_QUERY_PASSWORD=
SLATE_IMPORT_URL=
SLATE_IMPORT_USERNAME=
SLATE_IMPORT_PASSWORD=
```

Full URLs are copied from Slate rather than assembled by the game.

## Open questions for the Slate administrator

- Is a test environment available?
- How will a game account be matched to a Slate record without creating duplicates? Email alone may be unreliable.
- Which fields may be read and written, and which system is authoritative for each?
- JSON shape for several rows in one post, and the response format. The page shows only a single row.
- Is a client certificate required?
- What happens in Slate when a student deletes their game account?

Approvals from IT, information security, privacy, and enrollment leadership are required first (§10 of the spec).
