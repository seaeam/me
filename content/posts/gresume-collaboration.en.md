---
title: Two Collaboration Engines for One Résumé
date: '2026-11-29T20:56:00+08:00'
duration: 7 min
---

I invite you to edit my résumé. The first project is called `UI Kit`. I add `Web ` at the beginning just as you add ` v2` at the end. Once our copies exchange edits, we both see **Web UI Kit v2**. Then you select the word Button in the project description and make it bold. I see that too. Both edits started in the same form, but they took different paths to reach the other editor.

<figure data-blog-figure="concurrent-names"></figure>

The diagram gives you an Exchange edits button so you can see what each person has before either receives a message. GResume handles that step automatically. We’ll follow the four characters in `Web ` from my input field to your copy of the résumé.

## Four Characters in a Project Name

React Hook Form knows this input as `items.0.projectName`. When I type, the field gives me its entire new value, `Web UI Kit`. If I sent you my whole projects section as a replacement, it would include the project description as I last saw it. Changing the name could overwrite the description you just edited.

On each change, `useResumeFormSync` reads the previous section value from the store and compares it with the current form. Only one leaf has changed here. The write plan adds the section key to the path and converts the array index to a number. This is the operation my edit produces.

```ts
const edit = {
  kind: 'updateText',
  path: ['project_experience', 'items', 0, 'projectName'],
  value: 'Web UI Kit',
}
```

The `value` is still the whole new name. Inside an Automerge document transaction, the executor calls `updateText`, which records the edits needed to turn the old string into the new one. Your copy started with the same `UI Kit` and you appended ` v2`. Since these insertions land at opposite ends of the original string, both survive the merge. We can check the result without a server.

```ts
import { next as A } from '@automerge/automerge'

// Both edits branch from the same document.
const base = A.from({ projectName: 'UI Kit' })
const host = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], 'Web UI Kit'),
)
const guest = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], 'UI Kit v2'),
)
A.merge(host, guest).projectName // 'Web UI Kit v2'
```

Here `A` stands for the Automerge `next` API that GResume uses. I’ve kept just the project name. Merging a project date character by character could produce a date neither person picked. GResume opts specific free-text fields, including project and company names, into text merging. It assigns dates, enum values and unregistered fields as whole values. Even for an opted-in field, it first assigns the new value if the old one isn’t a string. [Field classification and write plans](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab)

### From My Input to Your Caret

Those edits have a common starting point. The first time I host a session, GResume saves my current résumé. When you join, your editor imports the shared document from an authorized snapshot. Our copies now share an editing history. Creating two new documents with identical text would give us the same words but separate histories.

Automerge Repo produces the document sync messages. GResume’s network adapter requests a private Supabase inbox for the connection, encodes the binary payload and queues it for delivery. It can send a message individually or group up to 32 in one batch. On receiving `automerge-sync`, your adapter checks the session and target, decodes the message and passes it to your local Repo. The inbox has done its job. Your Automerge document applies the incoming change, adding my prefix to the name you’ve already edited. [Network adapter and send queue](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/collaboration/supabase-network-adapter)

Your local document now says `Web UI Kit v2`, while your input still shows the `UI Kit v2` you just typed. The editor calls `setValue` only for fields that changed. While it writes them, it sets `isResettingRef` to `true`. The form subscription sees that flag and skips its usual write back. Otherwise your editor would treat the value it just received from me as fresh local input.

The text can agree while the caret is still in the wrong place. Suppose yours sits at the bar in `UI| Kit v2`, at offset 2. After my prefix arrives, the equivalent position is `Web UI| Kit v2`, at offset 6. When a remote edit affects the focused free-text field, the editor captures both ends of the selection before setting the value. It maps them through the common prefix and suffix of the old and new strings and restores the selection on the next animation frame. If you’ve already focused another field, it skips the restore. Your next keystroke goes where you put the caret. [Mapping the caret offset](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab/text-caret-diff.ts)

## A Bold Mark in the Description

Now you select Button in the same project’s description and turn on bold. This field is `project_experience.items.0.projectInfo`. The form stores HTML, but inside the editor Button is text with formatting. If we merged the two HTML strings as plain text, character edits could land inside tags. Replacing the entire string instead could discard a concurrent edit.

GResume keeps the form in its Automerge document and uses Yjs inside the rich-text editor. Each client creates a `Y.Doc` for the session. Within it, each rich-text field has a named `Y.XmlFragment`. The project description takes its fragment name from the field path above. Tiptap’s collaboration extension binds to that fragment, so applying bold records a mark on the existing text. The `0` in the path is the list index. Both editors use it to find the first project.

<figure data-blog-figure="rich-text-mirror"></figure>

The diagram shows one possible sequence in which the peer receives an update before the HTML mirror catches up. The Yjs provider listens for `update` on the local document. It encodes the binary update as Base64 and sends a `yjs-update` event on the channel for this résumé and session. My browser decodes and applies it. Tiptap reads the mark from the same named fragment, and Button turns bold. The third argument here records where the update came from.

```ts
applyUpdate(this.doc, decodeBase64ToBytes(b64), this)
```

Calling `applyUpdate` triggers the local document’s update listener too. Passing the provider itself as the origin lets that listener return early when `origin === this`. My next keystroke will still send an update. The bold mark I just received stops here. [Yjs messages and update origins](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/supabase-yjs-provider.ts)

### The HTML the Preview Reads

The résumé preview, PDF export and history snapshots already know how to read HTML from `projectInfo`. The editor schedules a write after each update so those readers can see the formatting too. Further input restarts the timer. After a 300 ms pause it writes the latest `editor.getHTML()` back to the form. Here `<p>Button</p>` becomes `<p><strong>Button</strong></p>`. If a write is pending when the editor unmounts, it flushes that last change immediately.

That’s why you can see a collaborator’s formatting before it appears in the preview. The 300 ms delay applies to the HTML write. Live Yjs updates travel on their own channel. During collaboration the rich-text editor also ignores HTML coming back from the form, since an older mirror could otherwise overwrite a mark it just received. The preview can read the mirror before the document reaches cloud storage. In a shared cloud session, the owner has permission to persist the document. A guest’s changes reach the owner through sync. [Writing the HTML mirror](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/tiptap-templates/simple/simple-editor.tsx)

## Rejoining the Same Résumé

Suppose I reload the page while you still have the project description open. My new `Y.Doc` starts empty. Once its subscription succeeds, the provider broadcasts `yjs-sync-request`. Peers still in the session use `encodeStateAsUpdate` to send their current document state back through the same update handler. Even if two peers reply, Yjs recognizes edits it has already applied. Two responses won’t give me two copies of Button.

<figure data-blog-figure="rejoin-session"></figure>

If you’ve left too, nobody can send me the live rich-text document. When a host resumes a session, the client waits briefly and checks who else is present. With a peer online, it waits for that peer to sync. With no peer present, it can seed any still-empty fragments from the HTML available in the résumé. The host also handles seeding when a session first starts. Guests don’t import the HTML a second time. Seeding uses the editor’s extensions to parse the HTML into ProseMirror nodes before writing them into the fragment, so bold text already in the mirror stays bold. How much can be restored depends on what the available HTML actually contains. [Seeding and restoring rich text](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/store.ts)

### A Caret for This Session

After I rejoin, I put my caret after Button and you see my name and position. Yjs carries them in `Awareness` updates, separately from document edits. When I leave the channel, your browser uses the departing client’s ID to remove my caret. Open the saved résumé again and the project is still called Web UI Kit v2. The bold mark is there too if it was mirrored and saved. My caret was useful while we were editing together. The résumé snapshot has no reason to keep it.
