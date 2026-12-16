"use client";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { submitReviewAction, type ReviewResult } from "@/app/review/actions";
import { optimized } from "@/lib/img";

type Item = { productId: number; title: string; image: string | null; done: "live" | "waiting" | "closed" | null };
type Props = {
  orderId: number; token: string; number: string; firstName: string; defaultName: string;
  products: Item[]; feedbackDone: boolean; preview?: boolean;
};

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/** Five tappable stars, built on radio buttons so they work with a keyboard and a screen reader. */
export function StarInput({ name, label, value, onChange, big }: { name: string; label: string; value: number; onChange: (n: number) => void; big?: boolean }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset className={big ? "rv-in big" : "rv-in"}>
      <legend>{label}</legend>
      <div onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={n <= shown ? "on" : undefined} onMouseEnter={() => setHover(n)}>
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} />
            <span aria-hidden>★</span><span className="sr">{n} {n === 1 ? "star" : "stars"}</span>
          </label>
        ))}
        <span className="rv-word">{WORDS[shown]}</span>
      </div>
    </fieldset>
  );
}

/** Shrinks a photo in the browser (longest side 1600px, JPEG) so several fit in one upload. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.82));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

function ProductBlock({ p, files, setFiles }: { p: Item; files: File[]; setFiles: (f: File[]) => void }) {
  const [rating, setRating] = useState(0);
  const [quality, setQuality] = useState(0);
  const [value, setValue] = useState(0);
  const [body, setBody] = useState("");
  if (p.done) {
    return (
      <div className="rv-item done">
        {p.image ? <img {...optimized(p.image, "96px")} alt="" /> : <span />}
        <div><h3>{p.title}</h3><p className="date">{p.done === "waiting" ? "Thanks, your review is with our team and goes live once it's checked." : p.done === "live" ? "Thanks, your review is live." : "You've already reviewed this product."}</p></div>
      </div>
    );
  }
  return (
    <div className="rv-item">
      {p.image ? <img {...optimized(p.image, "96px")} alt="" /> : <span />}
      <div className="rv-fields">
        <h3>{p.title}</h3>
        <StarInput big name={`rating_${p.productId}`} label="Overall rating" value={rating} onChange={setRating} />
        {rating > 0 && (<>
          <div className="rv-two">
            <StarInput name={`quality_${p.productId}`} label="Product quality" value={quality} onChange={setQuality} />
            <StarInput name={`value_${p.productId}`} label="Value for money" value={value} onChange={setValue} />
          </div>
          <fieldset className="rv-in">
            <legend>Would you recommend it to a friend?</legend>
            <div className="rv-yn">
              <label><input type="radio" name={`recommend_${p.productId}`} value="yes" /> Yes</label>
              <label><input type="radio" name={`recommend_${p.productId}`} value="no" /> No</label>
            </div>
          </fieldset>
          <label className="sm">Headline <span>(optional)</span>
            <input name={`title_${p.productId}`} maxLength={120} placeholder="What matters most to you?" />
          </label>
          <label className="sm">Your review <span>(optional)</span>
            <textarea name={`body_${p.productId}`} rows={5} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)}
              placeholder="What did you like or dislike? How does your little one use it? Is it easy to clean?" />
            <small className="date">{body.length ? `${body.length} / 4000` : "Keep it about the product. Questions about your delivery go in the section below."}</small>
          </label>
          <div className="sm rv-file">
            <span>Photos <span>(optional, up to 4)</span></span>
            <label className="btn alt sm">
              Add photos
              <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple hidden
                onChange={async (e) => {
                  const picked = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  const small = await Promise.all(picked.map(shrink));
                  setFiles([...files, ...small].slice(0, 4));
                }} />
            </label>
            {files.length > 0 && (
              <div className="rv-thumbs">
                {files.map((f, i) => (
                  <span key={i}><img src={URL.createObjectURL(f)} alt="" /><button type="button" aria-label="Remove photo" onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</button></span>
                ))}
              </div>
            )}
          </div>
        </>)}
      </div>
    </div>
  );
}

export function ReviewForm({ orderId, token, number, firstName, defaultName, products, feedbackDone, preview }: Props) {
  const [res, act, pending] = useActionState<ReviewResult, FormData>(submitReviewAction, null);
  const [files, setFiles] = useState<Record<number, File[]>>({});
  const [delivery, setDelivery] = useState(0);
  const [shopping, setShopping] = useState(0);
  const open = products.filter((p) => !p.done);

  if (res?.ok) {
    return (
      <div className="rv-thanks">
        <h1>Thank you, {firstName}</h1>
        {res.waiting > 0 && <p>Your {res.waiting === 1 ? "review goes" : "reviews go"} live on our site once our team has checked {res.waiting === 1 ? "it" : "them"}, usually within a day or two.</p>}
        {res.live > 0 && res.waiting === 0 && <p>Your {res.live === 1 ? "rating is" : "ratings are"} live and {res.live === 1 ? "helps" : "help"} other parents choose.</p>}
        {res.feedback && <p>We&apos;ve passed your delivery and shopping feedback to the team.</p>}
        <Link className="btn" href="/collections/all">Back to the shop</Link>
      </div>
    );
  }

  return (
    <form
      className="rv-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (preview) return;
        const fd = new FormData(e.currentTarget);
        for (const [pid, list] of Object.entries(files)) for (const f of list) fd.append(`photos_${pid}`, f);
        startTransition(() => act(fd));
      }}
    >
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="t" value={token} />
      <p className="date">Order {number}</p>
      <h1>How was your order, {firstName}?</h1>
      <p>Your review helps other parents choose, and helps us make Nimova better. It takes about a minute.</p>

      {products.length > 0 && <h2 className="rv-h">Rate {products.length === 1 ? "your product" : "your products"}</h2>}
      {products.map((p) => <ProductBlock key={p.productId} p={p} files={files[p.productId] ?? []} setFiles={(f) => setFiles((x) => ({ ...x, [p.productId]: f }))} />)}

      <h2 className="rv-h">Your order experience</h2>
      {feedbackDone ? <p className="date">Thanks, you&apos;ve already told us how your order went.</p> : (
        <div className="rv-exp">
          <p className="date">Only our team sees this part. It isn&apos;t shown on the site.</p>
          <div className="rv-two">
            <StarInput name="delivery" label="Delivery: on time, courier, packaging" value={delivery} onChange={setDelivery} />
            <StarInput name="shopping" label="Shopping: website, ordering, payment" value={shopping} onChange={setShopping} />
          </div>
          <label className="sm">Anything else you want us to know? <span>(optional)</span>
            <textarea name="note" rows={3} maxLength={2000} placeholder="A problem with the delivery, a missing item, or an idea for us" />
          </label>
        </div>
      )}

      {open.length > 0 && (
        <label className="sm rv-name">Name shown with your review
          <input name="name" defaultValue={defaultName} maxLength={40} />
          <small className="date">We show your first name and the first letter of your surname. Your email and address stay private.</small>
        </label>
      )}
      {res && !res.ok && <p className="err" role="alert">{res.error}</p>}
      <div className="rv-submit">
        <button className="btn" disabled={pending || preview}>{pending ? "Sending…" : "Send"}</button>
        <small className="date">Reviews with words or photos are checked by our team before they go live. By sending, you agree we can show your review and photos on nimovababy.com.</small>
      </div>
    </form>
  );
}
