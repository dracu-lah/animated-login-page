# Deploy (Cloudflare Pages)

Live: https://bak-av4.pages.dev/ (project `bak`; the plain name `bak.pages.dev` belongs to another account).

Stage and publish by hand (a person runs this, not an agent):

```
rm -rf dist && mkdir dist && cp -r index.html css js assets _headers dist/
npx wrangler pages deploy dist --project-name bak --branch main
```

First time only: `npx wrangler pages project create bak --production-branch main --force`.

Do not add a `wrangler.jsonc` with `pages_build_output_dir`: wrangler 4.170 then delegates to the Workers deploy and fails.
