// Reset lab's question (spec 8.7): an in-page dialog, loaded with a dynamic import on the first
// Reset (boot.ts), that offers to Export first. The safe answer, Cancel, has the keyboard; Escape
// cancels too. Resolves with the student's answer, null for Cancel.
import { MSG } from "./messages.ts";
import { LATER } from "./messages-later.ts";

export type ResetChoice = "export" | "reset" | null;

export function askReset(doc: Document, canExport: boolean): Promise<ResetChoice> {
  const dialog = doc.createElement("dialog");
  dialog.className = "ask";
  const text = doc.createElement("p");
  text.id = "ask-text";
  text.textContent = MSG.reset.ask;
  dialog.setAttribute("aria-labelledby", text.id);
  const button = (label: string, value: string, cls = "") => {
    const b = doc.createElement("button");
    b.type = "button";
    b.textContent = label;
    if (cls) b.className = cls;
    b.addEventListener("click", () => dialog.close(value));
    return b;
  };
  const cancel = button(LATER.reset.cancel, "");
  const row = doc.createElement("div");
  row.append(...(canExport ? [button(LATER.reset.exportFirst, "export", "primary")] : []), button(LATER.reset.only, "reset"), cancel);
  dialog.append(text, row);
  doc.body.append(dialog);
  return new Promise((done) => {
    dialog.addEventListener(
      "close",
      () => {
        dialog.remove();
        done((dialog.returnValue || null) as ResetChoice);
      },
      { once: true },
    );
    dialog.showModal();
    cancel.focus();
  });
}
