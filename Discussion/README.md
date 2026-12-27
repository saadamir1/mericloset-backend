# Discussion

Notes stay here. Do not delete earlier thoughts.

## 25 Dec 2026

- Atlas cluster host is gone after long inactivity. Local MongoDB 7 is running on 27017.
- Recs sidecar and API restarted for local demo.
- Recsys audit: industry wants CF + content + trained rank. ALS/BPR lost on this 24-item catalog. Kept GBDT, retrained on 30 demo shoppers.
- README rewrite: lead with search + For You sidecar. Add train/seed steps. Keep honest demo limits.
- README pass 2: add API purpose, catalog theme, store jobs, and intelligence jobs.
- Closet notes PATCH, duplicate-safe add, brand website seed. Purchase stays on the brand store.
- README pass 3: closet-item routes, brand website links, drop checkout from the shop route list.
- README pass 4: AI-assisted closet. Name Ask, For You, similar pieces, outfits, and Milo.
- README pass 5: name the recommendation module. Two-stage For You ranker, style quiz, similar, look, dupes, hybrid fallback.
- README pass 6: Complete the look wording in plain language. Note old Heroku host 404.
- Shop Complete the look now calls the look route first. Old hybrid route stays as backup.

## 26 Dec 2026

- Retriever trial: FashionCLIP, CLIP, BGE, SPLADE vs MiniLM + BM25 on 24 products. No candidate beat the live hybrid. Keep MiniLM + BM25.
- Live catalog is 24. Resume “500+ scraped” is not in this repo. Old dump not found. Do not scrape more just for that number.
- Retest: keyword queries hid the gap. On meaning queries, live MiniLM + BM25 is weak. No live swap yet. Atlas DNS name does not exist.
- H&M 2,000-item text test: old MiniLM + BM25 beat FashionCLIP + SPLADE. Keep live search. Do not put this H&M count on the resume.
- H&M 50k text test: old pair still won keyword search. Meaning queries missed for both. No live swap.
- Overnight combo search on the same 50k: BGE-base + SPLADE beat MiniLM + BM25 on keyword. Meaning still almost empty. Live search not swapped.
- Live 24 retest: old pair still best on keyword rank. BGE-base + SPLADE wins meaning queries. No live swap.

## 27 Dec 2026

- Live Ask search swapped to BGE-base + SPLADE. Meaning queries got much better. Keyword first-place is a bit weaker. For You and similar stay MiniLM.
- GitHub repo description updated from MiniLM search to BGE-base + SPLADE.
- Saad asked if Roman Urdu swap can be dynamic. Live code still maps shaadi/shadi to wedding. A bigger list is still a list. A multilingual model is the open path, and it is not tested here yet.
- Closed the Roman Urdu chapter with a translator, not a longer word list. Marian rewrite and a noisy open dictionary were rejected. Live path: detect Roman Urdu, translate with hasyarshad/roman-urdu-translator, search original + English. Roman hit@5 0.83 → 1.00. English gold stayed the same.
- Brand billing added: Stripe Checkout for Featured listing. Shopper checkout stays unused. Test payment featured one Khaadi piece.
- Checkout sessions now send MeriCloset branding: cream background, teal button, Inter.
- API README now says the webhook is Stripe calling our API after pay. Stripe is named in the stack.
- Webhook teaching line dropped from the Store bullet. Path stays in the billing table. Stripe stays in the stack.
- API README now names BeautifulSoup for the separate product scrape. No product-count claim.
