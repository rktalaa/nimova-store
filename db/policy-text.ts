// New text for the store policies that came over from Shopify still holding Shopify's template wording
// ("powered by Shopify", {{ shop_name }} and so on). Written for this store as it works: our own site,
// delivery to the UAE and Saudi Arabia, cash on delivery, order emails from care@nimovababy.com.
// The company named on the pages, as Raman gave it (13 Dec 2026), is in BUSINESS below.

export const BUSINESS = {
  legalName: "Zalu Talaa Trading LLC",
  law: "the United Arab Emirates, as applied in the Emirate of Dubai",
  courts: "the courts of Dubai",
};

const B = BUSINESS;
const EMAIL = `<a href="mailto:care@nimovababy.com">care@nimovababy.com</a>`;

export const PRIVACY = `
<p>This policy explains what personal information Nimova collects when you visit nimovababy.com or buy from us, how we use it, and the choices you have. Nimova is a brand of ${B.legalName} ("Nimova", "we", "us").</p>

<h2>What we collect</h2>
<ul>
<li><strong>When you order:</strong> your name, email address, phone number and delivery address, the products you bought, the amount you paid and how you paid (cash on delivery).</li>
<li><strong>When you sign in to My account:</strong> your email address and the one-time sign-in code we email you. We don't use passwords for customer accounts.</li>
<li><strong>When you join our newsletter:</strong> your email address.</li>
<li><strong>When you write to us:</strong> what you tell us and your contact details.</li>
<li><strong>When you browse:</strong> the country you pick for prices and delivery, and the items in your cart.</li>
</ul>
<p>We don't collect card details on this site.</p>

<h2>How we use it</h2>
<ul>
<li>To take, deliver and support your order, including cash collection, returns and refunds.</li>
<li>To email you about your order: confirmation, shipping and tracking updates, and delivery.</li>
<li>To let you sign in and see your orders.</li>
<li>To send our newsletter, if you signed up. You can unsubscribe at any time by emailing us.</li>
<li>To answer your questions, prevent fraud, and keep the records the law asks us to keep, such as invoices.</li>
</ul>

<h2>Cookies and storage in your browser</h2>
<p>We use only what the site needs to work: a cookie that remembers the country you picked, a cookie that keeps you signed in to My account, and storage in your browser that holds your cart. We don't use advertising cookies or tracking pixels. Some journal posts include YouTube videos, which load from YouTube's privacy-enhanced domain (youtube-nocookie.com) and follow YouTube's own privacy policy when you play them.</p>

<h2>Who we share it with</h2>
<p>We don't sell your personal information. We share it only with the companies that help us run the store, and only what they need:</p>
<ul>
<li><strong>Delivery partners:</strong> your name, phone number and address, to deliver your order and collect cash on delivery.</li>
<li><strong>Hosting and database:</strong> Vercel hosts the website and Neon stores our database.</li>
<li><strong>Email:</strong> Resend sends our order and sign-in emails, and Google Workspace hosts our customer care mailbox.</li>
</ul>
<p>We may also share information when the law requires it, or to protect our customers, our business or others.</p>

<h2>Where your information is stored</h2>
<p>Our service providers may store and process your information outside the UAE and Saudi Arabia. When they do, we use providers that protect it with appropriate security measures.</p>

<h2>How long we keep it</h2>
<p>We keep order records for as long as we need them to deliver and support your order, and for as long as tax, accounting and other laws require. We keep newsletter details until you unsubscribe.</p>

<h2>Keeping it safe</h2>
<p>The site uses encrypted connections (HTTPS), and only our team can open order details, each with their own sign-in. No system is completely secure, so please tell us at once if you think something is wrong.</p>

<h2>Children</h2>
<p>We sell products for babies, but our site is for adults. We don't knowingly collect personal information from children.</p>

<h2>Your choices and rights</h2>
<p>You can ask us to show you the personal information we hold about you, to correct it, or to delete it where we don't need to keep it by law. You can also unsubscribe from our newsletter at any time. Email ${EMAIL} and we'll reply within a reasonable time. If you're not happy with our answer, you can contact the data protection authority where you live.</p>

<h2>Changes to this policy</h2>
<p>We may update this policy when our store or the law changes. The date at the top shows when it last changed.</p>

<h2>Contact</h2>
<p>${B.legalName}<br>Email: ${EMAIL}</p>
`.trim();

export const TERMS = `
<p>These terms apply when you use nimovababy.com or buy from Nimova. Nimova is a brand of ${B.legalName} ("Nimova", "we", "us"). By placing an order you agree to these terms, our <a href="/policies/shipping-policy">shipping policy</a>, our <a href="/policies/refund-policy">returns and refunds policy</a> and our <a href="/policies/privacy-policy">privacy policy</a>.</p>

<h2>1. Who can order</h2>
<p>You need to be at least 18 years old to place an order. We currently deliver to addresses in the United Arab Emirates and Saudi Arabia.</p>

<h2>2. Our products</h2>
<p>We describe and photograph our products as accurately as we can. Colours can look a little different on different screens. Always supervise your child while they eat and while they use our products, and follow the care and use instructions that come with each product.</p>

<h2>3. Orders</h2>
<p>When you place an order, we email you a confirmation. Your order is a request to buy, and we accept it when we confirm and dispatch it. We may decline or cancel an order, for example if a product is out of stock, a price was shown wrongly, or we can't reach you to confirm delivery. If we cancel an order you've already paid for, we refund you in full.</p>
<p>You can cancel an order, or remove items from it, within 1 hour of placing it by emailing ${EMAIL}.</p>

<h2>4. Prices and payment</h2>
<p>Prices are shown in the currency of the country you pick (AED for the UAE, SAR for Saudi Arabia) and include VAT where it applies. The delivery fee, any cash on delivery fee and any discount are shown at checkout before you place your order.</p>
<p>You pay in cash to the courier when your order is delivered. Please have the exact amount shown in your order confirmation ready.</p>

<h2>5. Delivery</h2>
<p>We deliver to the address you give us at checkout, within the estimate shown at checkout. Delivery estimates aren't guaranteed. Our <a href="/policies/shipping-policy">shipping policy</a> has the details.</p>

<h2>6. Returns and refunds</h2>
<p>Returns and refunds follow our <a href="/policies/refund-policy">returns and refunds policy</a>. Nothing in these terms limits your rights under consumer protection law.</p>

<h2>7. Your account</h2>
<p>You sign in to My account with a one-time code sent to your email. Please keep access to your email secure, because anyone who can read it can sign in to your account.</p>

<h2>8. Using our site</h2>
<p>Please don't misuse the site: don't try to break or overload it, get into parts of it you aren't meant to reach, or use it for anything unlawful. The text, photos, logos and designs on the site belong to Nimova or to those who licensed them to us, and you may not copy or reuse them without our written permission.</p>

<h2>9. Links to other sites</h2>
<p>Our site may link to other websites, such as social media or videos. We don't control them and aren't responsible for their content or how they use your information.</p>

<h2>10. Our responsibility to you</h2>
<p>If a product is faulty or not as described, we'll put it right as set out in our returns and refunds policy and as the law requires. To the extent the law allows, we aren't responsible for losses that weren't foreseeable, that come from misuse of a product or from not following its instructions, or that come from events outside our control. Our total responsibility for an order is limited to the amount you paid for it, except where the law doesn't allow us to limit it.</p>

<h2>11. Changes to these terms</h2>
<p>We may update these terms from time to time. The version on the site when you place an order is the one that applies to that order.</p>

<h2>12. Governing law</h2>
<p>These terms are governed by the laws of ${B.law}. Any dispute will be handled by ${B.courts}, unless consumer protection law where you live gives you the right to bring it elsewhere.</p>

<h2>13. Contact</h2>
<p>${B.legalName}<br>Email: ${EMAIL}</p>
`.trim();

export const SHIPPING = `
<h2>Where we deliver</h2>
<p>We deliver to addresses in the United Arab Emirates and Saudi Arabia. Pick your country at the top of the site to see prices, delivery times and fees for it.</p>

<h2>Delivery times</h2>
<p>The delivery estimate for your country is shown at checkout and in your order confirmation, counted in working days. Estimates aren't guaranteed, and public holidays, sale periods and the weather can add time.</p>

<h2>Delivery fees</h2>
<p>The delivery fee for your country, and the order value above which delivery is free, are shown in your cart and at checkout before you place your order.</p>

<h2>Cash on delivery</h2>
<p>You pay the courier in cash when your order arrives. A cash on delivery fee may apply, and it's shown at checkout. The courier may call you on the phone number you give at checkout to arrange delivery, so please make sure it's correct.</p>

<h2>Tracking your order</h2>
<p>We email you when your order is confirmed and when it ships, with the courier's name and a tracking number and link where the courier provides one. You can also follow your order in My account.</p>

<h2>Address and changes</h2>
<p>Please check your address at checkout. If something is wrong, or you want to change or cancel your order, email ${EMAIL} as soon as possible. We can change an order before it ships, but not once it's on its way.</p>

<h2>Lost, damaged or late orders</h2>
<p>If your order is late, arrives damaged, or something is missing, email ${EMAIL} with your order number and, where you can, a photo. We'll sort it out with the courier.</p>

<h2>Questions</h2>
<p>Email us at ${EMAIL}.</p>
`.trim();

export const CONTACT_INFO = `
<p>Nimova is a brand of:</p>
<p><strong>${B.legalName}</strong></p>
<p>Customer care: ${EMAIL}</p>
`.trim();

/** Policy page handle (as stored in the pages table) and its new title and text. */
export const NEW_POLICIES = [
  { handle: "policy-privacy-policy", title: "Privacy policy", body: PRIVACY },
  { handle: "policy-terms-of-service", title: "Terms of service", body: TERMS },
  { handle: "policy-shipping-policy", title: "Shipping policy", body: SHIPPING },
  { handle: "policy-contact-information", title: "Contact information", body: CONTACT_INFO },
];
