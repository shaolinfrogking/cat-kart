# CAT KART: Birthday Edition (build notes)
- Play locally: /workspace/cat-kart/cat-kart.html (single self-contained file)
- Deploy-ready: /workspace/cat-kart/site/ (index.html + og-cover.jpg), also zipped as /workspace/cat-kart/cat-kart-site.zip for Netlify Drop
- Source: src/shell.html + src/g1_core.js … g5_app.js; rebuild with `python3 src/build.py`
- Cover: cover/cat-kart-cover.jpg (make_cover.py; subtitle BIRTHDAY EDITION)
- QA: qa-tools/qa-full.mjs (desktop|phones|items), qa-tools/balance.mjs (fast difficulty sim); report in qa-report.txt; shots in shots/qa/
