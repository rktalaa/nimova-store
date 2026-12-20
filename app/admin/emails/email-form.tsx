"use client";
import { useActionState, useState } from "react";
import { emailTemplateAction, replyToAction } from "../email-actions";

export type FormTemplate = {
  key: string; label: string; when: string; adds: string; vars: string[];
  subject: string; heading: string; body: string; edited: boolean; editedNote: string; testTo: string;
};

export function EmailForm({ t }: { t: FormTemplate }) {
  const [res, act, pending] = useActionState(emailTemplateAction, null);
  const [action, setAction] = useState("save");
  const btn = (a: string, label: string, cls = "btn sm") => (
    <button className={cls} disabled={pending} onClick={() => setAction(a)} formNoValidate={a === "reset"}>{pending && action === a ? "Working…" : label}</button>
  );
  return (
    <form action={act} className="panel" id={t.key}>
      <input type="hidden" name="key" value={t.key} />
      <input type="hidden" name="action" value={action} />
      <div className="row" style={{ marginBottom: 6, alignItems: "center" }}>
        <h3 style={{ margin: 0 }}>{t.label} {t.edited ? <span className="st">Edited</span> : <span className="date">Default wording</span>}</h3>
        {t.editedNote && <span className="date">{t.editedNote}</span>}
      </div>
      <p className="date" style={{ margin: "0 0 4px" }}>Sent: {t.when}</p>
      <p className="date" style={{ margin: "0 0 10px" }}>{t.adds}</p>
      <label className="sm">Subject<input name="subject" defaultValue={t.subject} required maxLength={200} /></label>
      <label className="sm" style={{ display: "block", marginTop: 8 }}>Heading<input name="heading" defaultValue={t.heading} required maxLength={200} /></label>
      <label className="sm" style={{ display: "block", marginTop: 8 }}>Text (a blank line starts a new paragraph)
        <textarea name="body" defaultValue={t.body} required rows={5} style={{ width: "100%", font: "inherit", padding: 8 }} />
      </label>
      <p className="date" style={{ margin: "6px 0 0" }}>Words you can use: {t.vars.map((v) => `{${v}}`).join(", ") || "none"}</p>
      <div className="row" style={{ marginTop: 12, marginBottom: 0, alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <input name="to" type="email" defaultValue={t.testTo} placeholder="Test address" style={{ width: 220 }} />
          {btn("test", "Send me a test", "btn sm alt")}
          {t.edited && btn("reset", "Reset to default", "btn sm alt")}
        </span>
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {res ? <span className={res.ok ? "" : "err"} style={res.ok ? { color: "var(--green)" } : undefined}>{res.msg}</span> : null}
          {btn("save", "Save")}
        </span>
      </div>
    </form>
  );
}

/** The reply-to address for every store email. */
export function ReplyToForm({ value, from }: { value: string; from: string }) {
  const [res, act, pending] = useActionState(replyToAction, null);
  return (
    <form action={act} className="panel">
      <h3 style={{ marginTop: 0 }}>Replies</h3>
      <p className="date" style={{ marginTop: 0 }}>When a customer presses reply on a store email, it goes to this address. Leave it empty to send replies to {from}.</p>
      <div className="row" style={{ gap: 10, alignItems: "center", marginBottom: 0 }}>
        <input name="replyTo" type="email" defaultValue={value} placeholder="e.g. care@nimovababy.com" maxLength={200} style={{ maxWidth: 360 }} aria-label="Reply-to address" />
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {res && <span className={res.ok ? "ok" : "err"}>{res.msg}</span>}
          <button className="btn sm" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        </span>
      </div>
    </form>
  );
}
