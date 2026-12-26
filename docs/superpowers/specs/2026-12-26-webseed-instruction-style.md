# How WebSeed's lab instructions are written

Date: 2026-12-26. Applies to every lab's `tasks/*.md`, and to `intro.md` and `learn.md`. The pilot is
`labs/arp-cache-poisoning/tasks/` (commit 323f62e: `git show 323f62e`); `labs/secret-key-encryption/tasks/`
is the house style.

WebSeed is for self-learners first (PRODUCT.md). A task page teaches: it says what to do, in what order,
and what to think about, so a student working alone can do the task and understand what they saw. The
lab's text is adapted from SEED Labs (CC BY-NC-SA 4.0): a lab marked `faithful` keeps SEED's tasks, not
SEED's wording.

## Voice

- Talk to the student: "you", and the imperative ("Run", "Build", "Look at"). Not "we would like", "the
  student", "students need to", "Please".
- Plain words, one idea a sentence. Split a sentence of more than about 30 words, or one that stacks
  three clauses. Cut filler: "It should be noted that", "In order to", "In this task, we", "Basically".
- No em dashes. Use a colon, a comma, parentheses or two sentences.
- Keep each lab's spelling as it is (SEED's American or WebSeed's British); do not churn spellings.
- No hype, no jokes, no exclamation marks. Neutral and precise is the voice.

## Structure

- Open with one or two sentences: what this task does and why, in the student's terms. Do not repeat
  the goal card (lab.json's `goal`) word for word; it is shown above the text.
- A sequence of actions is a numbered list, one action a step (the page draws numbered lists as a
  stepper). Background a step relies on comes before that step, not after it.
- Give the exact command a step needs, in the tab it runs in, when the lab's own files fix it (an
  address from intro.md, a file the lab ships): "run `arp -d 10.9.0.6` in the `hosta` tab", not "use
  `arp -d a.b.c.d`". Never invent a command, option, address, output or behaviour you cannot verify from
  the lab's files (`intro.md`, `lab.json`, `setup.sh`, `files/`, `checks/`, `help/`).
- "Report your observation", "describe what you see", "include in your report" become a
  `> **Questions:**` callout with one to three specific questions that make the student predict,
  look and explain. Questions must not give the answer away, and must be answerable from the task.
  Write-ups, reports, screenshots "for your report", and "so we know the work is done by you" go: no one
  collects the work. Keep any instruction that is part of the task itself (use your own name, and so on).
- A link to the concept a question relies on helps: `[Why ARP trusts anyone](#concepts-why-arp-trusts-anyone)`.
  The id is `concepts-` plus the learn.md `###` heading, lower case, every run of other characters a `-`.
  Use one only where it helps, and check the heading exists.

## What does not change

- Every fenced code block, character for character: programs, skeletons, sample output, commands
  (tests compile and run some of them, and the skeletons are the files in `~/lab`). Inline code too:
  file names, paths, addresses, ports, field names, options, numbers.
- The `> **Check:**` callouts, word for word: each says exactly what its Check tests.
- The facts in `> **Differs from SEED:**` and `> **Note:**` callouts (wording may tighten; no fact may go).
- Heading labels that other files refer to: "Task 1.A", "Step 3", "Scenario 2", "Task 2.1" and the like
  (hints and answers in `help/`, Check hints in `checks/` and the Check callouts name them).
- The tasks themselves: what is asked, in what order, and every requirement in it.
- `lab.json`, `help/`, `checks/`, `files/`, `setup.sh`: not part of this pass.

## Markdown the page supports

- `> **Questions:**`, `> **Note:**` callouts; numbered lists as steppers; `#### ` headings inside a task.
- A ```` ```console ```` block whose lines start with `$ ` or `# ` is a command block with Copy and
  Paste in terminal; a block with no language whose first line starts with `$ ` is one too. Turn a plain
  block into one only when it holds just commands for one tab, and name the tab in the text. A fenced
  block inside a list item is indented to the item's text (three spaces after `1. `).
- `##` is for the step's own heading; a task's headings start at `###`.

## Size

A web lab's page code is close to its budget (spec section 10: 155 KB with the Browser tab's code, about
1.5 KB of room). For the web labs (`xss`, `csrf`, `sql-injection`, `clickjacking`, `dns-rebinding`) the
task pages, together, must not grow in words; aim to shrink them. Other labs should not grow by more than a
little, and SEED's padding usually makes the rewrite shorter.

## Checking a lab

`node --test test/render.test.ts test/labs-content.test.ts` renders every lab and checks the package
contract. Then read the rendered page (`node site/build.ts`, served by `node site/serve.ts out/site PORT`).
