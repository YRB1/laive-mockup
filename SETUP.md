# Laivestyle shop: how it runs

The site has three pages: home, shop and product. Products come from one Google Sheet, and the Buy now button opens a Stripe checkout page for that product and size. Hosting is on Vercel.

## Adding or changing a product (Alex)

1. Open the **Laivestyle Products** Google Sheet (shared with info@laivestyle.com):
   https://docs.google.com/spreadsheets/d/1cZDg2p4Hm02Aa639goIsXAzF5qbknx7v18L24oW_Pb0/edit
2. Add a new row, or edit an existing one. Each column is described below.
3. The site picks up the change within about 5 minutes.

To hide a product without deleting it, set `active` to `no`.

| Column | What to put | Example |
| --- | --- | --- |
| id | A short name with dashes, or leave blank and one is made from the name and colour | logo-hat-black |
| name | Product name. Colours of the same product must use exactly the same name. | Logo Hat |
| colour | Colour name | Black |
| colour_hex | Colour code for the small dot | #111111 |
| price | Price in pounds, numbers only | 30 |
| category | T-shirts, Bottoms, Hats and so on. New categories appear on the site by themselves. | Hats |
| badge | Optional: Drop 01, New, Limited or Sold out | Drop 02 |
| sizes | Sizes separated by commas | S, M, L, XL |
| low_stock | Optional: sizes that are running out | XL |
| images | Photo links separated by commas. The first one is the main photo. Google Drive links work if the file is shared as "Anyone with the link". | |
| description | One or two sentences | |
| details | Bullet points separated by a vertical bar \| | 100% cotton \| Embroidered logo |
| stripe_link | Leave blank. Checkout is automatic. | |
| active | yes or no | yes |

## Payments (Stripe)

The Buy now button asks the site's server (`api/checkout.js`) for a Stripe Checkout page with the right product, size and price. Prices are read from the sheet on the server, so customers can't change them.

Stripe collects the UK delivery address and phone number, adds £3.95 delivery (free from £75), takes card, Apple Pay and Google Pay, and accepts promotion codes made in Stripe. Each order shows the product and size, for example "Men's Back Print Tee — White (Size M)".

To switch it on (one time):
1. Alex's Stripe account is verified (name, date of birth, address, bank account for payouts).
2. In Stripe (live mode), go to Developers → API keys → **Create restricted key**. Name it "Laivestyle site" and set **Checkout Sessions** to *Write*.
3. In Vercel, open the project → Settings → Environment Variables. Add `STRIPE_SECRET_KEY` with that key, then redeploy.
4. In Stripe, check Settings → Branding (logo, black and pink) and Settings → Customer emails (receipts on) in live mode.

Until the key is added, Buy now says "Checkout opens soon".

## Settings

Delivery and returns text, the email address, the Instagram link, the announcement bar and the drop countdown date are all in `js/config.js`.

Sign-ups from the home page are emailed to info@laivestyle.com by FormSubmit (free). The first sign-up sends a confirmation email to that inbox, which needs one click to activate.
