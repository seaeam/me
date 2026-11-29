---
title: Anchoring and syncing inline comments on a résumé
date: '2026-11-29T22:20:00+08:00'
duration: 7 min
---

Take a résumé entry for a checkout redesign. A reviewer highlights 首屏耗时, “time to first screen,” and asks whether the timer stops when content appears or when the page becomes interactive. The author changes 监测首屏耗时 (“measure time to first screen”) to 监测结算页首屏耗时 (“measure time to first screen on checkout”). After a save, the highlight moves three characters to the right. Change the line again to 首页首屏耗时；结算页首屏耗时, listing the metric for both home and checkout, and the highlight disappears. The discussion is still there.

Each discussion belongs to a résumé version. Its thread holds the opening comment, the replies and an anchor identifying a passage in a particular field. When the text changes, the anchor helps locate that passage again. When someone replies, the review client fetches updates by event sequence number. A different template can move the highlight on the page. A dropped connection can delay a reply. Each has its own recovery path.

<figure data-blog-figure="comment-architecture"></figure>

## A discussion for each version

The editor reviews the active version. A share link looks up the `versionId` in its release record and opens that version’s discussion. If two links publish the same version, a comment about 首屏耗时 posted through one is visible through the other. Each link still controls whether its visitors can write. In a collaboration session, a viewer can read threads and an editor can start one.

Adding 结算页 (“checkout”) to the description and saving edits the current version, so its existing comments need to be located again. **Creating a new version** freezes the old one. The database copies the résumé and its anchor document into the new version and gives it an empty discussion. Existing share links keep pointing to the old version, where the reviewer’s question is still visible. [Creating a version and its comment scope](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/migrations/20260814000001_add_version_centric_resume_comments.sql)

## From a browser selection to a field anchor

In this example the project entry has the ID `p1`. Its `projectInfo` field holds two paragraphs of HTML. The first puts the metric in bold. The second specifies the measurement condition, “cold starts only.”

```html
<p>📱 监测<strong>首屏耗时</strong></p>
<p>仅计冷启动</p>
```

The browser’s `Range` starts at offset 0 in the bold text node and ends at offset 4 in that same node. Another template might wrap the bold text in an extra element. Pagination can also put a copy of the field in the DOM for more than one page. Those two DOM endpoints have little meaning outside the current preview.

### Field keys and grapheme ranges

The anchor document projects `projectInfo` into a commentable field called `content`. The section key, entry ID and field key together give it the name `project_experience/p1/content`. Moving the entry to the bottom of the project list preserves its ID, `p1`. Within the field, the projection joins nonempty text blocks with newlines, producing `📱 监测首屏耗时\n仅计冷启动`. [Field projection and node keys](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/shared/resume-comment-core)

The preview must arrive at the same text positions. Starting at each end of the selection, it finds the elements carrying the field key and block ordinal. It trims boundaries that include no selected text and excludes hidden pages and measurement copies. A selection can span paragraphs in the same field. Dragging from the project title into its description crosses a field boundary, so the preview cannot make a single anchor for it. [Resolving a selection](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/selection.ts)

In the joined string, 📱 occupies two UTF-16 code units. The space and 监测 take three more, putting 首 at string index 5. Counting grapheme clusters gives the phone a length of one and puts 首 at offset 4. The quote spans four graphemes, so its half-open range is `[4, 8)`. The newline takes the next position. The first character of the second paragraph, 仅, starts at 9. These are the relevant fields of the resulting anchor.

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

The anchor keeps up to 32 graphemes on either side, a SHA-256 hash of the field text and the document hash at creation. Drawing the highlight runs the conversion in reverse. The preview finds the element by field key on the current page and maps both grapheme offsets back to DOM endpoints. The browser supplies rectangles for the selected text on each line. The drawing layer clips them to the visible page and converts them to page coordinates. If 首屏耗时 wraps onto another line, the highlight follows the new layout. [Mapping DOM positions to graphemes](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/dom-projection.ts) · [Clipping highlights to the page](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/geometry.ts)

## The first comment and its replies

When the reviewer submits the question about 首屏耗时, the panel first shows a local thread marked as sending. The client assigns the creation a `requestId`. If the owner’s working copy has unsaved edits, the editor saves the résumé and syncs its anchor document before posting the comment. A failed résumé save stops the write and surfaces an error. If the save succeeds but comment sync fails, the saved résumé survives. [Preparing a comment write](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/resume/editor/hooks/use-comment-review-mode/prepare-write.ts)

The server handles the request under the current permissions and version. To open a thread, the client submits the anchor, the document hash and the comment body. The response carries the stored thread, which replaces the local one. If the database commits the write but the response is lost, retrying the same request ID can retrieve the earlier result. The panel ends up with one copy of the question. [Sending and confirming a comment](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/hooks/use-comment-actions/use-comment-creation.ts) · [Comment writes and retries](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/mutations.ts)

The author replies, “When the first screen’s content appears.” The reply points to the same `threadId` and identifies the comment it answers with `parentCommentId`. Changes to an existing thread also carry `expectedRevision` so the server can check which revision the client saw. Resolving a discussion records that the question has been dealt with. A separate field, `anchorStatus`, records whether the passage can still be found. A question can lose its place in the text while it is still waiting for an answer.

## Finding the quote after an edit

When the owner saves an edit, the client projects the text again. It syncs a new anchor document only if the hash has changed. The server takes this scope’s unresolved threads that are still anchored and have not been deleted, then looks up each field by `nodeKey`. If the author deletes project `p1`, the question loses its anchor even if another project mentions 首屏耗时. When the field survives, the wording determines what happens next. [Syncing a document and relocating anchors](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/document-sync.ts)

<figure data-blog-figure="comment-relocation"></figure>

The lookup starts at the old range. If `[4, 8)` still reads 首屏耗时, it keeps that position and refreshes the surrounding context. Inserting 结算页 makes the old range read 结算页首. A search for the whole quote within this field finds a single match at `[7, 11)`. Even though the prefix has changed, the passage is identifiable.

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

Another reviewer may have missed the author’s answer about when the timer stops. After a successful write, Supabase Realtime broadcasts `invalidate` with the change type and an `eventSeq`. That tells the client that the discussion has changed. The events endpoint supplies the updated threads.

<figure data-blog-figure="comment-recovery"></figure>

In the diagram the browser had processed event 42 before it disconnected. On reconnect it receives a notification for 47. Moving the local cursor straight to 47 would skip replies in between. The client calls `listEvents(42)` instead. The server scans this scope’s events after 42 in ascending order and fetches the current threads they affected. The client applies both the events and the threads, then advances the cursor. A second notification for 47, or a late one for 45, can now be ignored.

The server fixes the upper bound when a scan starts. Each page returns at most 500 events and reads one extra row to check for another page. That gives the scan a stopping point even if people keep replying. If the client cannot recognize the notification protocol, it reloads the discussion snapshot. [Paging through the event log](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/events.ts) · [Recovery in the review client](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/hooks/use-comment-realtime/use-comment-realtime.ts)

Reopening the résumé selects a discussion by version. If the author only added 结算页, the original question highlights 首屏耗时 at `[7, 11)`. If the edit left two indistinguishable matches, the highlight waits for someone to relink it. Any replies missed during the disconnect can still be fetched and read under the question they answered.
