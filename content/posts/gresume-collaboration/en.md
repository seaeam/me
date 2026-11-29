---
title: Collaborative Form Fields and Rich Text
date: '2026-11-29T20:56:00+08:00'
duration: 7 min
---

Two people open a résumé with a project called `排班系统` (shift scheduling). One adds `门店` (store) at the start. At the same time, the other appends `试点版` (pilot). Their edits meet in the middle: both inputs now read `门店排班系统试点版`. Editing the description of that same project reveals a delay. When one person makes `换班审批` (“shift swap approvals”) bold, the other can already see the bold type in the editor while the adjacent résumé preview still shows plain text.

The preview explains the difference. It reads the résumé from Automerge, which is also where the form writes the project name. The description takes a longer route. Tiptap represents the formatting in Yjs and sends it to the other editor. For the preview and PDF to pick up the same change, Tiptap has to write an HTML copy back to the résumé. Both kinds of edits travel over Supabase Realtime. Following the project name first shows where the two paths diverge.

<figure data-blog-figure="collaboration-architecture"></figure>

## Merging a project name in Automerge

For two people to edit opposite ends of a name, their browsers need to agree on which characters they started with. The owner saves the résumé when starting the first session. The joining browser then imports an authorized snapshot of the Automerge document, so both copies of `排班系统` have the same editing history down to the individual character. [Importing the shared document](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

### From a form value to a field operation

Type `门店` at the start of the name and React Hook Form gets the entire string `门店排班系统`. Saving the whole project entry at this point would also write the last description this browser saw, potentially overwriting the other person’s work. Instead, `useResumeFormSync` compares the form with the projects section in the store, field by field. Only `items.0.projectName` differs. The write plan prepends the section key and converts the index `0` to a number, producing the operation shown here.

```ts
const edit = {
  kind: 'updateText',
  path: ['project_experience', 'items', 0, 'projectName'],
  value: '门店排班系统',
}
```

The plan carries the whole name, but `updateText` compares it with the existing `排班系统` and finds just two characters to insert at the start. On the other browser the difference is the three characters `试点版` at the end. Before the edits travel, the two inputs read `门店排班系统` and `排班系统试点版`.

<figure data-blog-figure="concurrent-names"></figure>

Running `decodeChange` on the two edits shows how the suffix finds its place. The first character of the prefix, `门`, points to the start of the text (`_head`). The first character of the suffix, `试`, points to the element ID of `统`, the last character in the original name. Adding `门店` shifts `统` from fourth to sixth without changing that ID. The suffix still lands after the same character. The project name alone is enough to run the example locally.

```ts
import { next as A } from '@automerge/automerge'

// Both edits branch from the same document.
const base = A.from({ projectName: '排班系统' })
const host = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], '门店排班系统'),
)
const guest = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], '排班系统试点版'),
)
A.merge(host, guest).projectName // '门店排班系统试点版'
```

That character-level merge would be a poor fit for the dates on the same project. Two different date selections could combine into one that neither person picked. GResume enables `updateText` for specific free-text fields such as project and company names. Dates, enums and unregistered fields are assigned whole. Even a project name needs an existing string for `updateText` to compare against. Its first write supplies that string. [Field classification and write plans](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab)

### The private inbox and the receiving editor’s caret

The snippet gives both copies directly to `merge`. Across two browsers, Automerge Repo has to send the edits first. Its network adapter opens a private Supabase inbox for the connection, encodes the binary sync messages as Base64 and queues them. It can send one message at a time or batch up to 32. On arrival, the adapter checks the session and target of `automerge-sync`, then hands the decoded message to the local Repo. The receiving document now has the prefix `门店`. The input still shows the local edit, `排班系统试点版`. [Network adapter and send queue](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/collaboration/supabase-network-adapter)

<figure data-blog-figure="inbox-handoff"></figure>

To bring that prefix into the input, the editor calls `setValue` for the changed field. This also wakes the form subscription. Setting `isResettingRef` to `true` during the refill tells the subscription that the edit came from the other browser, so it can skip the write back. [Applying remote changes to the form](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/use-form-remote-sync.ts)

The text is now right, but replacing an input value can send the caret to the end. Suppose it started here: `排班|系统试点版`. Before replacing the text, the editor records offset 2 and compares the common prefix and suffix of the old and new names. The entire old name is a suffix. The two extra characters `门店` move the offset to 4. On the next animation frame, if the input still has focus, the caret returns to the same character it followed before: `门店排班|系统试点版`. [Mapping the caret offset](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab/text-caret-diff.ts)

## Syncing a bold mark with Yjs

Now consider the description, which the form stores as `<p>换班审批</p>`. Making those four characters bold changes none of the text. A character-level merge of the HTML would treat the tags themselves as editable text, while replacing the entire string could erase a concurrent edit to the paragraph. Tiptap’s Yjs extension can record the bold mark directly on the existing text and leave the HTML conversion until the preview needs it.

### From a mark to the other editor

All rich-text fields in the session share a `Y.Doc` in each browser. To tell the fields apart, Tiptap binds each one to a named `Y.XmlFragment`. The first project’s description gets the name `project_experience.items.0.projectInfo`. Applying bold to `换班审批` in this fragment produces a Yjs `update`. The provider encodes its binary payload as Base64 and broadcasts `yjs-update` on the channel for this résumé and session.

The receiving browser applies that payload to its own `Y.Doc`. Its Tiptap editor reads from the matching fragment and now shows **换班审批**. Notice the last argument in the receiving code.

```ts
applyUpdate(this.doc, decodeBase64ToBytes(b64), this)
```

Applying an incoming update also fires the local `update` listener. Passing the current provider as the third argument lets that listener recognize `origin === this` and skip broadcasting the same bold mark back. [Yjs messages and update origins](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/supabase-yjs-provider.ts)

### From a Yjs fragment to HTML for the preview

At this point the host editor can read the bold mark from Yjs, but the preview beside it still reads the form’s `projectInfo`. The sequence follows one edit from the guest until the host’s preview catches up. The guest also has a local write timer. Whether that timer fires before network delivery depends on the connection and whether the guest keeps typing.

<figure data-blog-figure="rich-text-mirror"></figure>

Each Tiptap update schedules an HTML write. Further edits restart the timer. After a 300 ms pause the form reads the latest `editor.getHTML()` and writes `<p><strong>换班审批</strong></p>` to the Automerge field `projectInfo` as a single value. The preview, PDF export and history snapshots read the formatting from this field. When the editor unmounts, it flushes any pending write. [Writing the HTML mirror](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/tiptap-templates/simple/simple-editor.tsx)

During collaboration Tiptap ignores HTML coming back from the form. Otherwise an older copy could overwrite the bold mark it just received. As soon as the mirror updates, the preview can read the new value. Keeping that value for the next time the résumé opens also requires the owner to save the Automerge document to the cloud. A guest’s edits reach the owner through sync. [How the owner’s document is saved](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

## Restoring the description after a reload

Reload the page during that gap and the new `Y.Doc` starts empty. Once subscribed, the provider broadcasts `yjs-sync-request`. Peers still online package their documents with `encodeStateAsUpdate` and reply over `yjs-update`. Even if two peers reply, Yjs applies each edit only once. In the diagram, assume the last save still has `换班审批` in plain text and a peer’s live copy already has the bold mark.

<figure data-blog-figure="rejoin-session"></figure>

If everyone has closed the page, there’s no one to answer. On rejoin the host waits briefly and checks for other members. With a peer present, it waits for sync. Alone, it takes the HTML available in the résumé, parses it into ProseMirror nodes using the editor’s extensions and fills only the fragments that are still empty. Under the conditions in the diagram, this recovers the four characters but loses the bold mark added after the last save. The host also seeds new sessions. Guests skip the import. [Seeding and restoring rich text](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/store.ts)

### What survives the session

While a peer is online, a named caret can appear just after `换班审批`. Yjs sends the name and caret separately through `Awareness`. When the peer leaves the channel, the receiving editor removes that caret by client ID. Its position never enters the saved résumé.

Close both browsers and reopen the owner’s saved résumé. The project name reads `门店排班系统试点版`. For the description, the saved `projectInfo` tells the story: `<p><strong>换班审批</strong></p>` restores the bold text, while `<p>换班审批</p>` restores plain type. Seeing a live edit in the other browser is only part of the journey. Reopening it later depends on the HTML write and the document save.
