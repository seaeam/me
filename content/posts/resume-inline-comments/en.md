---
title: 'Anchoring and Relocating Comments on Selected Text'
date: '2026-11-29'
duration: 7 min
---

A resume describes a checkout redesign and lists <mark data-ink="edit">load time</mark> as a metric for the first screen. A reviewer selects “load time” and asks:

> Does the timer stop when the first-screen content appears, or when the page becomes interactive?

The author adds “checkout” and a space before the metric. The highlight moves nine places to the right. In a different edit, the author puts the home and checkout metrics on the same line and calls both “load time”. After saving, the question is still in the sidebar, but neither occurrence is highlighted.

The comment area retrieves the whole thread by version, so the question itself doesn't get lost. But the highlight on the resume has to be accurate to the character. If “load time” appears in several places in the resume and the system just guesses, the reply could end up attached to a different metric.

To understand how the highlight manages to land on the right sentence, we have to go back to the moment the reviewer lets go of the mouse button.

<figure data-blog-figure="comment-architecture"></figure>

## The Moment the Text Is Selected

### Starting with Two Paragraphs of HTML

The commented sentence was originally written in the `projectInfo` of the first project entry, `p1`. The editor saved two paragraphs of HTML: the first has a bold metric name in it, and the second states the measurement conditions.

```html
<p>📱 Log <strong>load time</strong></p>
<p>Cold starts only</p>
```

### Why Not Just Store the Range the Browser Gives Us?

When the reviewer selects “load time”, the browser returns a `Range`. Within the text node inside `<strong>`, the selection starts at offset 0 and ends at 9.

But those two endpoints are only valid in the DOM tree in front of you. Switch templates and an extra element may wrap the bold text. The same field may also have a copy of its DOM on different pages or in different copies. So the anchor can't depend on the DOM; it needs <strong data-ink="anchor">a coordinate system that is independent of layout</strong>.

### Give the Field a Stable Key

Project entries have IDs, so they can still be recognized after a template switch. Even if you move one to the end of the list, `p1` is still the same entry.

Comments use `content` to denote the reviewable project description, so this field gets a stable key: `project_experience/p1/content`. Join all the non-empty text blocks under it with newlines, in order, and the two HTML paragraphs above project into:

```text
📱 Log load time
Cold starts only
```

Source: [Field projection and node keys](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/shared/resume-comment-core)

### How the Selection Lands Back on the Text

With this projected text in hand, we can put the selection back. The preview walks up from both ends of the selection to find the field key and block ordinal, skipping hidden pages and measurement copies. Parts at either end that don't actually cover selected text are trimmed away.

If the drag goes from the first paragraph to the second, both endpoints still belong to the same field, so there's no problem. But if it goes from the project name all the way into the description, the selection crosses a field boundary. Under the [rules](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/selection.ts), such a selection can't be saved as a single quote.

### Where Does the “l” in “load” Start?

Paste the first line of the description into the browser console and count, and you get two answers:

```js
const line = '📱 Log load time'
const chars = new Intl.Segmenter('en', { granularity: 'grapheme' })

line.indexOf('l') // 7
Array.from(chars.segment(line), (part) => part.segment).indexOf('l') // 6
```

1. The string index of “l” is 7. The phone emoji takes two UTF-16 code units, and the two spaces and the letters in “Log” take five more.
2. <span data-ink="measure">The grapheme index</span> of “l” is 6. The phone emoji counts as one grapheme.

Comments use grapheme offsets. “load time” occupies `[6, 15)`, the newline is at 15, and the “C” in the second paragraph starts at 16.

### What the Anchor Stores

The stored anchor uses grapheme-cluster coordinates:

```json
{
  "nodeKey": "project_experience/p1/content",
  "blockOrdinal": 0,
  "startGraphemeOffset": 6,
  "endGraphemeOffset": 15,
  "exactQuote": "load time",
  "prefix": "📱 Log ",
  "suffix": "\nCold starts only"
}
```

### After Line Wrapping, How Is the Highlight Drawn?

Switching templates leaves the field text intact, so the offsets still identify “load time”. A narrower column might leave “load” on one line and wrap “time” to the next. How does the preview draw that selection?

The preview uses the field key to find the `p1` description on the current page, then converts `[6, 15)` back into a browser `Range`. The browser supplies a rectangle for “load” on the first line and another for “time” on the next. The preview clips each rectangle to the visible part of the page, drawing <span data-ink="edit">two highlights for one comment</span>.

Source: [DOM and grapheme offsets](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/dom-projection.ts) · [Highlights and per-page clipping](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/geometry.ts)

### Why Also Store the Original Text and Its Context

After a template switch, reading the original range still returns “load time”. Once the author edits the sentence, the same offsets may select different text.

So besides the SHA-256 of the field text and the document digest at creation time, the anchor keeps <code data-ink="edit">exactQuote</code>, the text the reviewer selected, along with up to 32 grapheme clusters of context on each side. In this example, even the newline and the next paragraph's “Cold starts only” end up in `suffix`.

## After the Edit: Finding “load time” Again

### Read by Position First

Insert `checkout ` just before “load time”. The “l” moves from offset 6 to 15. Reading the old range, `[6, 15)`, now returns “checkout” and its trailing space.

Fortunately, the edit touched only a few characters in the description, and `p1` is still the same project entry. Following the <code data-ink="anchor">nodeKey</code> in the anchor leads back to its description, which tells us where to look for “load time”.

### The Server Gets the New Content First

But first, the server has to receive the edited description. When the author saves the resume, the client re-projects the content using the rules above. Only if the resulting document digest differs from last time does it send over the new anchor document.

The server uses it to check every thread in the current comment area that still has a quote attached, skipping any that are deleted or resolved. When it gets to the question from earlier, if it can't find `p1`'s description by <code data-ink="anchor">nodeKey</code> at all (say the author deleted the whole entry), the anchor is detached and the reason is recorded as <code data-ink="limit">node_missing</code>. Even if another project also mentions “load time”, that is a different entry, and it won't be used to fill the gap.

Source: [Content sync and relocation](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/document-sync.ts)

### Does the Old Range Still Match?

<figure data-blog-figure="comment-relocation"></figure>

All the edits in the figure touch `p1`'s description. The second paragraph, “Cold starts only”, always stays, and the starting point is always the same sentence, “📱 Log load time”.

The server first compares the text in the old range with <code data-ink="edit">exactQuote</code>. If they match, the highlight stays there. Otherwise the server searches the field. Here is what happens when “checkout” goes after the metric name or before it.

| Edited first paragraph        | Text at `[6, 15)`      | Highlight position                                     |
| ----------------------------- | ---------------------- | ------------------------------------------------------ |
| `📱 Log load time (checkout)` | `load time`            | Stays at `[6, 15)` and updates the surrounding context |
| `📱 Log checkout load time`   | “checkout” and a space | Moves to the only match at `[15, 24)`                  |

### Two Places Are Both Called “load time”

The author adds the home page metric to the same line, giving `Home load time; 📱 Log load time`. Searching the field for “load time” now returns two positions in `offsets`.

Either occurrence matches the selected words. <strong data-ink="anchor">The stored prefix and suffix</strong> distinguish them.

- A semicolon follows the first “load time”. Only the second occurrence is followed by a newline and “Cold starts only”.
- Only the second occurrence also has the original prefix, `📱 Log `, including its trailing space.

Filtering this way leaves only the second occurrence in `matchingOffsets`, where both sides of the context match, and the highlight lands at `[22, 31)`.

```ts
const selectedOffset =
  matchingOffsets.length === 1
    ? matchingOffsets[0]
    : offsets.length === 1
      ? offsets[0]
      : null
```

Now take the edit from the opening, `Home load time; checkout load time`. The second occurrence still ends at the newline, but the word before it is now “checkout”. Neither occurrence has both the original prefix and the original suffix.

Both places are called “load time”, and neither can reproduce the original context, so <span data-ink="limit">the server isn't sure, and it doesn't guess</span>. `selectedOffset` becomes `null`, the anchor's `anchorStatus` is recorded as `detached`, and the reason is <code data-ink="limit">ambiguous</code>.

### Not Found, or Can't Tell Which

Suppose the author replaces “load time” with “API latency”. The preview again shows no highlight. This time the server finds no occurrence of the quote in the field and records <code data-ink="limit">quote_missing</code>.

For the ambiguous draft, the owner can reopen the original thread and select “load time” after “checkout”. The question is now attached to `[25, 34)`.

Source: [Quote lookup priority](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/shared/resume-comment-core/relocation.ts)

## Which Version a Comment Belongs To

### A Share Link Points to One Version

To re-attach the comment, we first have to find the original question in the sidebar. When a reviewer opens the resume from a share link, the sidebar reads that version's comment area using the <code data-ink="persist">versionId</code> in the publication record. Whether the original sentence can still be found has no bearing on retrieving the thread.

So even if two people hold different links, as long as both point to the same version, they see the same question. Whether they can reply under it depends on the permissions each link grants.

### Saving Doesn't Create a New Version

Adding a few characters and saving, as in the opening, doesn't change the version, and <span data-ink="persist">the author and the reviewer are still using the same comment area</span>.

Only when the author manually creates a new version does the database freeze the old one, copy the content and the anchor document to the new one, and open a fresh, empty comment area. So the project descriptions in the two versions start out identical, character for character, while the question from before can only be seen in the old version. The reviewer's original share link still points to the old version, and opening it will find that question.

Source: [Creating versions and comment areas](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/migrations/20260814000001_add_version_centric_resume_comments.sql)

## Posting Comments and Replies

### Who Can Speak in Which Version

When the resume is opened from the editor, the sidebar follows the currently active version. Read-only collaborators can see the threads in that version, and members with edit permission can also select a passage and start a question of their own.

When Send is pressed, the client assigns this question a `requestId`, and a pending thread immediately appears in the sidebar.

### Save the Content First, Then Submit the Comment

The sidebar can show the question right away, but saving it together with its quote depends on whether the selected characters have been saved along with the content.

Suppose the owner types “checkout” in the editor, selects the new word and posts a comment before saving. <strong data-ink="anchor">A quote must point to stored content</strong>, so the editor saves the resume, syncs the anchor document and then submits the comment.

If the content save fails, the comment cannot be posted. If the save succeeds but the subsequent sync fails, the new word is already in the resume.

Source: [Content sync before writing](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/resume/editor/hooks/use-comment-review-mode/prepare-write.ts)

### A Retry Shows Up Only Once

After the server has checked permissions and version and stored the quote anchor and the question, the sidebar replaces the pending thread with the one that comes back.

But the database write can finish while the response gets lost on the way back. When you hit retry, the `requestId` from before comes in handy: the server recognizes it as the same send and returns the record it already stored, so the reviewer's question appears only once.

Source: [Local send and confirmation](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/hooks/use-comment-actions/use-comment-creation.ts) · [Comment writes and retries](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/mutations.ts)

### Replies Hang Under the Question

Once the server confirms the thread, the author can answer the reviewer’s question: “When the first-screen content appears.”

The reply reuses the thread's `threadId`, and `parentCommentId` points to the specific comment it replies to, the question. Because this modifies an existing thread, the request also carries `expectedRevision`, which the server uses to check which revision the author was looking at.

After replying, the author can mark the question resolved, or leave it open for the reviewer to look at again. The `anchorStatus` mentioned earlier only covers whether the selected words can still be found on the resume; it has nothing to do with whether the discussion is resolved.

## What If You Miss a Reply?

### A Notification Only Says “Something Changed”

The author has sent the reply, “When the first-screen content appears.” The reviewer may still be looking at a sidebar that predates it.

Suppose the reviewer's browser drops offline after reading event number 42, and the author replies after that. When the reviewer reconnects, the `invalidate` notification from Supabase Realtime has reached `eventSeq = 47`. The notification carries only the change type and the sequence number; what the author actually replied has to be fetched from the comment area.

<figure data-blog-figure="comment-recovery"></figure>

### The Cursor Can't Jump Straight to 47

So from which sequence number should we fetch? 47 is what the notification just received says, but the reviewer's browser had only read up to 42 last time.

The cursor records <span data-ink="measure">the position the browser has finished processing</span>. If we set it to 47 now and read onward, we would skip exactly the replies from the time it was offline. So what gets sent here is `listEvents(42)`: the server reads onward from 42 in order, returning the five events 43 through 47, and fetches the threads they touch as they currently stand.

Only after the browser has processed this batch of events and the author's reply has appeared in the sidebar does the cursor move to 47. From then on, even if 47 arrives again, or the notification for event 45 turns up late, the browser can look at the cursor and know it can skip them.

### Catching Up Has an End

Those five events fit in a single page. But if the reviewer has been away for a long time, the backlog may span several pages, and people may keep replying while the pages are being read. Catching up needs a stopping point; otherwise, with new replies arriving as it reads, a round would never finish.

So when the server starts a catch-up read, it first records the latest sequence number at that moment and only queries up to it. Each page returns at most 500 entries; the extra 501st entry that is fetched is used to tell whether another page exists. New events beyond this round's upper bound are left for the next round.

And if the browser can't even recognize the protocol version used by the notification, it can reload a snapshot of the current comment area.

Source: [Paging the event log](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/events.ts) · [Receiver-side recovery logic](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/hooks/use-comment-realtime/use-comment-realtime.ts)

## The Highlight Can Break, but the Discussion Stays

Back to the comment from the opening that had no highlight. The highlight on the resume is found through the anchor: first identify the field, then check the text in the range, and if it doesn't match, relocate by quote and context. If it can be found, it's drawn; if it's ambiguous, there's no guessing; if it can't be found, the anchor is detached.

The discussion itself, though, <strong data-ink="persist">lives in the version's comment area</strong> and doesn't depend on the highlight.

Suppose the author later deletes “load time” from the project description. When the reviewer reopens the original share link, the highlight is gone. The sidebar still shows the question and the author’s reply beneath it: “When the first-screen content appears.”
