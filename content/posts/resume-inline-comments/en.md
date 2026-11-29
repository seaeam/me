---
title: Anchoring and syncing inline comments on a résumé
date: '2026-11-29T22:20:00+08:00'
duration: 7 min
---

“Does the timer stop when the first screen’s content appears, or when the page becomes interactive?” A reviewer leaves that question on the words `首屏耗时` (“time to first screen”) in a résumé entry about a checkout redesign. The author inserts `结算页` (“checkout”) just before the metric and saves. The highlight moves three characters to the right, keeping the question on the same four characters. A second edit mentions the metric twice, once for the home page and once for checkout: `首页首屏耗时；结算页首屏耗时`. The question is still in the sidebar. Its highlight has disappeared.

The sidebar can keep the question because the whole discussion belongs to this version of the résumé. To paint the highlight, the preview needs another record: an anchor that remembers the field, the selected words and some of the surrounding text. Following the reviewer’s selection from the moment they release the mouse explains what survives a template switch and what it takes to find the words after an edit. Getting a missed reply back into the sidebar involves a different part of that same thread.

<figure data-blog-figure="comment-architecture"></figure>

## A discussion for each version

Where will the reviewer see the question next time? In the editor, the discussion belongs to the active version. A share link takes its `versionId` from the release record. Two links to the same version therefore show the same comment on `首屏耗时`, even if only one link lets visitors post. Collaboration sessions have their own write permissions too: viewers can read a thread, while editors can start one.

That distinction matters when the author changes the draft. Adding `结算页` and saving edits the current version, so the existing comment should follow the text. **Creating a new version** freezes the old one. The database copies the résumé and its anchor document to the new version but opens a fresh discussion there. Previously published links still point to the old version, where the reviewer can return to the original question. [Creating a version and its comment scope](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/migrations/20260814000001_add_version_centric_resume_comments.sql)

## From a browser selection to a field anchor

Go back to the instant the reviewer selects `首屏耗时`. On screen it’s part of a single line. In the form it belongs to `projectInfo` on project entry `p1`, with the metric in bold and the measurement condition (“cold starts only”) in a separate paragraph.

```html
<p>📱 监测<strong>首屏耗时</strong></p>
<p>仅计冷启动</p>
```

In this HTML the browser can describe the selection precisely. Its `Range` starts at offset 0 of the bold text node and stops at offset 4 of that same node. Those endpoints only make sense in this DOM tree, though. Another template might wrap the bold text in an extra element, and pagination can render a copy of the field on a second page. To carry the comment across layouts, the editor first needs a name it can still recognize when the original nodes are gone.

### Field keys and grapheme ranges

The project already has such a name: its entry ID, `p1`, survives even a move to the bottom of the list. The anchor document maps `projectInfo` to a commentable field named `content` and combines the section, entry and field into `project_experience/p1/content`. With the field identified, both ends still need the same text to count from. The projection joins its nonempty blocks with a newline, giving `📱 监测首屏耗时\n仅计冷启动` for these two paragraphs. [Field projection and node keys](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/shared/resume-comment-core)

The preview now has to place the browser selection in that string. From each endpoint it walks up to the elements carrying the field key and block ordinal, excludes hidden pages and measurement copies, and trims edges with no selected text. A selection can cross the paragraph break because both paragraphs belong to the same field. Drag from the project title into its description, though, and the two endpoints no longer fit in one anchor. [Resolving a selection](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/selection.ts)

Even within one field there are two ways to count. At the start of the JavaScript string, 📱 takes two UTF-16 code units. The space and `监测` take three more, putting `首` at index 5. The anchor counts grapheme clusters. The phone takes one place on that scale, so `首` starts at 4 and the four-character quote spans `[4, 8)`. That leaves 8 for the newline and 9 for `仅` at the beginning of the next paragraph. Here is the part of the anchor that describes the selection.

```json
{
  "nodeKey": "project_experience/p1/content",
  "blockOrdinal": 0,
  "startGraphemeOffset": 4,
  "endGraphemeOffset": 8,
  "exactQuote": "首屏耗时",
  "prefix": "📱 监测",
  "suffix": "\n仅计冷启动"
}
```

Along with the quote, the anchor keeps up to 32 graphemes on either side, a SHA-256 hash of the field text and the document hash at creation. Drawing the highlight on a freshly opened page runs the conversion in reverse. The preview locates the current element by field key, converts the grapheme range back to a DOM selection, and asks the browser for the rectangles the text occupies on each line. The drawing layer clips those rectangles to the visible page before painting them in page coordinates. If the metric wraps onto two lines, the highlight can now follow both. [Mapping DOM positions to graphemes](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/dom-projection.ts) · [Clipping highlights to the page](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/geometry.ts)

## The first comment and its replies

With an address for the quote, the reviewer can post the question. The sidebar immediately shows a local thread marked as sending, and the client assigns this creation a `requestId`. If the owner has unsaved edits, the editor first saves the résumé and syncs its anchor document, so the server can see the same text the reviewer just selected. A failed save stops the write and surfaces an error. If only comment sync fails, the saved draft survives. [Preparing a comment write](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/resume/editor/hooks/use-comment-review-mode/prepare-write.ts)

The server receives the anchor, document hash and comment body. It checks the current permissions and version and returns the stored thread, which takes the place of the pending one. This is where `requestId` earns its keep. If the database wrote the thread but the response never arrived, retrying with the same ID retrieves the original result. There is still just one question in the sidebar. [Sending and confirming a comment](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/hooks/use-comment-actions/use-comment-creation.ts) · [Comment writes and retries](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/mutations.ts)

The author answers, “When the first screen’s content appears.” The reply uses `threadId` to rejoin this discussion and `parentCommentId` to identify the comment it answers. For a change to an existing thread, `expectedRevision` also lets the server check which revision the client saw. The author might mark the question resolved after answering it, or first rewrite the ambiguous sentence. In the latter case the question still needs an answer even if its words have moved. A separate field, `anchorStatus`, tracks whether the passage can still be found.

## Finding the quote after an edit

When the author saves the revised description, the client projects the text again and syncs a new anchor document if the hash changed. The server takes the unresolved, anchored threads in this discussion that haven’t been deleted and looks up each field by `nodeKey`. If the author removed project `p1` altogether, another project mentioning `首屏耗时` doesn’t inherit its comment. Only if the original field survives does the search move on to the four characters inside it. [Syncing a document and relocating anchors](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/document-sync.ts)

<figure data-blog-figure="comment-relocation"></figure>

An edit after the quote may need no search at all. If `[4, 8)` still reads `首屏耗时`, the lookup keeps the range and refreshes its context. The opening edit lands _before_ the quote instead, leaving `结算页首` at those old offsets. A search across the field still finds the complete quote just once, at `[7, 11)`. The prefix has changed, but there’s no doubt about which four characters to highlight.

Starting again from the original, change the first paragraph to `首页首屏耗时；📱 监测首屏耗时`. There are two matches. A semicolon follows the first. Only the second has 📱 监测 immediately before it and a newline followed by 仅计冷启动 immediately after it. The anchor moves to `[11, 15)`. In the code below, `matchingOffsets` contains the matches with the original context on both sides. The full list of quote matches is `offsets`.

```ts
const selectedOffset =
  matchingOffsets.length === 1
    ? matchingOffsets[0]
    : offsets.length === 1
      ? offsets[0]
      : null
```

That leaves the missing highlight from the opening example. In `首页首屏耗时；结算页首屏耗时`, neither match has the full original context. The lookup returns `ambiguous`. Removing 首屏耗时 altogether returns `quote_missing`. In both cases the panel keeps the question and its replies. From the original discussion the owner can select the metric after 结算页 and relink the same thread to `[10, 14)`. [Quote matching in priority order](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/shared/resume-comment-core/relocation.ts)

## Catching up after a disconnect

The highlight is back on the author’s screen, but another reviewer’s sidebar may still show only the question. Suppose that reviewer went offline just before the answer arrived. After the write, Supabase Realtime broadcasts `invalidate` with the change type and `eventSeq`. That notification can tell the browser there’s something new. To find out what the author said, it needs the events endpoint.

<figure data-blog-figure="comment-recovery"></figure>

In the diagram the browser had processed event 42 before it disconnected. The next notification it sees is 47. Moving the cursor straight to 47 would skip the reply it came back for, so the client calls `listEvents(42)`, starting from the last event it actually handled. The server scans this discussion’s events after 42 in ascending order and fetches the current threads they affected. Only after applying the events and threads locally does the client advance its cursor. A duplicate 47 or a late 45 can now be ignored.

The server fixes the upper bound when a scan starts. Each page returns at most 500 events and reads one extra row to check for another page. That gives the scan a stopping point even if people keep replying. If the client cannot recognize the notification protocol, it reloads the discussion snapshot. [Paging through the event log](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/events.ts) · [Recovery in the review client](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/hooks/use-comment-realtime/use-comment-realtime.ts)

The two edits at the beginning now come down to whether the question still identifies one occurrence of `首屏耗时`. Inserting `结算页` leaves a single match at `[7, 11)`, so the highlight follows. If home and checkout both use the phrase and the context no longer distinguishes them, the thread stays available until the author selects the intended passage again. A reviewer who went offline can still return to the same question in the same version and read the answer underneath.
