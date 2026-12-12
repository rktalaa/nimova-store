/** Who the invoice is from. Set these in Vercel; until then the documents show placeholders. */
export function seller() {
  return {
    name: process.env.SELLER_NAME || "Nimova",
    address: process.env.SELLER_ADDRESS || "Seller address not set (SELLER_ADDRESS)",
    trn: process.env.SELLER_TRN || "",
    vatRate: Number(process.env.VAT_RATE || 0), // percent, prices include it, e.g. 5
    returnAddress: process.env.RETURN_ADDRESS || process.env.SELLER_ADDRESS || "",
  };
}
