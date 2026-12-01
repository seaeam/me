---
title: 'One Resume, Two CRDTs: Collaborative Editing in GResume'
date: '2026-11-29'
duration: 7 min
---

Two people are editing the same resume in GResume. The collaborator selects “shift-swap approval” in a project description and clicks Bold. The host sees <b data-ink="edit">shift-swap approval</b> in bold right away. In the resume preview beside the editor, the same words may still appear in regular weight.

The bold data has already reached this browser. What is the preview waiting for?

To answer that, we first need to see how a resume is split up and managed during collaboration. (Below, the person who starts the collaboration, i.e. the resume's owner, is the host; the person who joins is the collaborator.)

## The Big Picture: Rich Text and Plain Text Are Handled Separately

GResume's collaboration uses two CRDTs, each with its own job:

- Rich-text fields (such as a project description): Tiptap with <code data-ink="edit">Yjs</code>. Formatting such as bold is synced by Yjs.
- Other fields (such as project name and company name): <code data-ink="measure">Automerge</code>. The resume itself lives in an Automerge document, and edits from ordinary inputs are merged right there.
- An <span data-ink="anchor">HTML mirror</span> connects the two: rich text in Yjs is periodically converted to HTML and written back to the matching field in Automerge. The preview, the PDF export and history snapshots all read that field.

<figure data-blog-figure="collaboration-architecture"></figure>

We'll follow three concrete events through this pipeline: a bold, a concurrent rename, and a page refresh.

## Following One Bold

### Why Rich Text Goes to Yjs

The form stores a piece of HTML: `<p>shift-swap approval</p>`.

If one person bolds while another types, overwriting the whole string loses one of the two edits; merging character by character might tear an HTML tag apart. In Tiptap's document model, though, “insert text” and “apply a format mark to a selection” are two different operations, and they can be recorded and merged separately. That's why rich text is synced through Yjs instead of syncing HTML strings directly.

### The Round Trip of One update

Every browser holds a <code data-ink="edit">Y.Doc</code>. The first project description corresponds to a `Y.XmlFragment` inside it, named `project_experience.items.0.projectInfo`.

The collaborator presses bold, and Yjs generates an `update` for that edit. The provider converts the binary update to Base64 and broadcasts it as a <code data-ink="edit">yjs-update</code> over Supabase Realtime, on this resume's session channel. The host receives it and applies it to the local document, and the Tiptap instance bound to that fragment renders the bold.

### Don't Let Updates Echo Back

Receiving someone else's update also fires the local `update` listener. If the listener broadcast it as usual, the bold would travel straight back where it came from, a wasted round trip.

So when applying an update, the code marks where the message came from using the last argument:

```ts
applyUpdate(this.doc, decodeBase64ToBytes(b64), this)
```

Here `this` is the provider that received the message. When the listener sees `origin === this`, it returns without forwarding. At this point both editors show the same formatting.

Source: [Sending and receiving Yjs updates, and origin tagging](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/supabase-yjs-provider.ts)

## Why the Preview Lags a Beat

### The Preview Reads HTML from Automerge

The preview reads `projectInfo` from the Automerge resume document. Read it right now and you will most likely still get `<p>shift-swap approval</p>`, because the bold exists only in Yjs so far and hasn't been synced into this field.

The demo below reproduces that state: deliver the update, then stop the timer before the write-back. Both editors show bold text, while the same line on the resume looks unchanged.

<figure data-blog-figure="rich-text-mirror"></figure>

### The 300 ms Debounced Write-Back

Each time Tiptap receives an edit, it postpones the write-back until <span data-ink="measure">300 ms after that update</span>. If more input arrives in the meantime, the timer restarts.

Once typing pauses, the form calls <code data-ink="anchor">editor.getHTML()</code> to get `<p><strong>shift-swap approval</strong></p>` and <mark data-ink="anchor">writes the whole HTML string into Automerge</mark>. Only then does the preview see `<strong>` and render bold. The PDF export and history snapshots take their formatting from this field as well. If the editor unmounts early, any pending write-back runs immediately.

The demo shows the host's side; the collaborator has a timer of their own. Which finishes first, a network message or either side's write-back, depends on latency and on any further typing.

Source: [Writing back the HTML mirror](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/tiptap-templates/simple/simple-editor.tsx)

### No HTML Backfill During Collaboration

This HTML also flows back into Tiptap along with the form data. During collaboration, the editor ignores the backfilled HTML and trusts only the Yjs fragment.

Otherwise you could get this: the next bold has already arrived, and the stale HTML written a moment earlier gets backfilled and flips the bold back.

## Concurrent Renames: How Automerge Merges

Suppose a project is named “Roster”. The host adds “Store” and a space at the start. At the same time, the collaborator adds a space and “Pilot” at the end.

These fields have no formatting to preserve, so Automerge can merge the two edits directly.

### Prerequisite: Both Sides Start from the Same Document

Both edits need <strong data-ink="anchor">a common history</strong>. The owner saves the resume when starting a collaboration. The collaborator imports an authorized snapshot that includes the edit history of all six letters in “Roster”.

Source: [Importing the shared document](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

### Write Only the Fields That Changed

After the host types, React Hook Form returns the whole new name, `Store Roster`.

If the entire project entry were written back to Automerge, the browser would also bring along the project description it last read, and the bold we just applied could be overwritten by that stale value. So `useResumeFormSync` compares the form and the store field by field, and this time only `items.0.projectName` differs.

The write plan adds the section name and turns the index in the path into a number, producing an operation like this (illustrative):

```ts
const edit = {
  kind: 'updateText',
  path: ['project_experience', 'items', 0, 'projectName'],
  value: 'Store Roster',
}
```

When <code data-ink="measure">updateText</code> compares the two names, the only insertion is `Store `, including the trailing space. On the other side, the only insertion is ` Pilot`, including the leading space. Neither side has received the other edit yet.

<figure data-blog-figure="concurrent-names"></figure>

### Where the Prefix and Suffix Attach

Automerge records the element ID at each insertion point.

Inspect the changes with `decodeChange`. The suffix attaches to the element ID of the final “r” in “Roster”. The prefix attaches to `_head`, the start of the text. If the prefix arrives first, that “r” moves from the sixth character to the twelfth. <span data-ink="anchor">Its ID stays the same</span>, so the suffix still follows it.

You can try this yourself with a one-field version of the example:

```ts
import { next as A } from '@automerge/automerge'

// Both edits branch from the same document.
const base = A.from({ projectName: 'Roster' })
const host = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], 'Store Roster'),
)
const guest = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], 'Roster Pilot'),
)
A.merge(host, guest).projectName // 'Store Roster Pilot'
```

### Not Every String Should Merge by Character

Dates may also be stored as strings, but if two people each pick a different date, merging by character can produce <span data-ink="limit">a third date that neither of them chose</span>.

So GResume enables <code data-ink="measure">updateText</code> only for registered free-text fields, such as project name and company name, and only when the existing value is a string. Dates, enums and unregistered fields are always written as a whole value.

Source: [Field classification and the write plan](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab)

## Getting Remote Changes Back onto the Screen

### Delivering Sync Messages

The example above called `merge` directly. In real editing, Automerge Repo has to carry sync messages between browsers.

The network adapter opens a private Supabase inbox for each connection. Binary messages are Base64-encoded and queued, and they go out either one at a time or up to 32 merged into a single send. The receiving side checks the session and target in each `automerge-sync` message and, once they check out, hands the decoded message to the local Repo.

<figure data-blog-figure="inbox-handoff"></figure>

Source: [Network adapter and send queue](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/collaboration/supabase-network-adapter)

### Writing Back into the Input

Suppose the collaborator’s caret sits at `Ros|ter Pilot`. When the host’s prefix arrives, the document contains the full name, but the input still shows the old one. The form calls `setValue` to update it.

The backfill writes only the changed fields, and it sets `isResettingRef` while it runs so that the form subscription skips this write. That keeps the remote change from being treated as local input and sent back out.

Source: [How remote fields are written back to the form](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/use-form-remote-sync.ts)

### Keeping the Caret in Place

Replacing an input’s value can send the caret to the end. Before writing the new value, the form records the caret offset (3 here) and compares the common prefix and suffix of the two strings.

The entire old name is a suffix of the new one. The six characters in `Store ` <span data-ink="measure">move the caret from offset 3 to offset 9</span>. If the input still has focus on the next frame, the collaborator can keep typing after the “s” in `Store Ros|ter Pilot`.

Source: [Converting the caret offset](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab/text-caret-diff.ts)

## After a Refresh, Is the Bold Still There?

Suppose “shift-swap approval” was still in regular weight at the last save. The collaborator applied bold after that save.

The host refreshes now, and the newly created <code data-ink="edit">Y.Doc</code> is empty. After subscribing to the channel, the provider broadcasts `yjs-sync-request`, and one of two things happens.

### A Collaborator Is Still Online

The other side packs up the current document with `encodeStateAsUpdate` and sends it back as a <code data-ink="edit">yjs-update</code>. The restored fragment carries the bold that was just added. If several members reply at once, Yjs still applies the same edit only once.

### Only the Host Is Left

After a short wait, the host finds that no other members are present. It then uses an editor extension to parse the HTML currently stored in the resume into ProseMirror nodes, and <span data-ink="limit">fills in only the fragments that are still empty</span>. With this example's save point, what gets restored is the regular weight.

<figure data-blog-figure="rejoin-session"></figure>

### First-Time Session Creation and Collaborator Carets

When a session is first created, the host likewise fills the empty fragments from the existing HTML. Guests simply receive the sync, so the project description doesn't get inserted a second time.

The named collaborator carets you see on screen take a different path: `Awareness`. When a member leaves the channel, their caret is removed by client ID.

Source: [Initializing and restoring rich text](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/store.ts)

### After Everyone Goes Offline

If both people close their browsers and later open the resume again, there is no live copy left to ask. All that remains is the `projectInfo` saved by the owner.

If it contains `<strong>shift-swap approval</strong>`, the preview can render the bold again. If what was saved is still `<p>shift-swap approval</p>`, then even though both people saw the bold before closing their windows, the next time the resume opens it goes back to regular weight.

Source: [The owner's document-saving logic](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

## Wrap-Up

Looking back, the answer to the opening question is this: <strong data-ink="anchor">the preview reads the HTML in Automerge</strong>, while the bold shows up in Yjs first, and it only gets synced across after the 300 ms debounced write-back.

That also points to a few principles behind the whole design:

- Rich text with formatting is synced with Yjs; plain-text fields are merged character by character with Automerge.
- Only registered free-text fields merge character by character; dates, enums and the like are written as whole values.
- The HTML mirror is the bridge between the two systems, and the preview, PDF, history snapshots and offline recovery all depend on it.
- Every “write remote changes back to local” step has to prevent echoes and take care of the caret.
