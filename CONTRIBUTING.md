# Contributing

Thanks for helping. You need Node 20 or newer; there is nothing to install.

```bash
npm test                            # build and test, offline
node scripts/sync.mjs deepl         # re-read one provider
npm run site                        # build the demo site into _site/
```

## A code or language is wrong

Do not edit `data/services/*.json` by hand: the next sync overwrites it. Fix the provider's `load()` in `scripts/services/`, run the sync for that provider and commit both files. If the provider's own docs are wrong, open an issue with a link.

## Add a service

Add one object to a file in `scripts/services/`:

```js
{
  id: "my-service",
  name: "My Service",
  provider: "My Company",
  category: "translation", // or stt, tts, ocr, llm
  docs: "https://...",     // the official list
  async load() {
    return [{ code: "en", name: "English" }]; // exactly the codes the API expects
  },
}
```

Then run `node scripts/sync.mjs my-service`, `node scripts/build-data.mjs`, `node scripts/readme.mjs` and `npm test`.
