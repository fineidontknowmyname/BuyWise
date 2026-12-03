# Netlify website deployment

Netlify hosts the SvelteKit website and mobile gateway. Deploy the Go API and PostgreSQL separately first.

Import this GitHub repository into Netlify and select the branch containing this configuration. The root `netlify.toml` sets the base directory to `frontend`, the build command to `pnpm run build`, and the publish directory to `build`. Netlify may display the resolved publish path as `frontend/build`.

The Netlify environment selects the Netlify adapter. Local builds and Docker keep the Node adapter. The separate Capacitor build is unchanged.

PDF extraction loads only when processing a PDF. Its worker initializes the Node canvas implementation before the parser loads, and uses the embedded worker source. The function bundle preserves `pdf-parse` and includes pnpm's native canvas packages. Keep optional dependencies enabled during installation. Verify a real PDF upload on the deployed Linux function; Windows extraction checks alone do not verify Linux native packaging.

Set `API_URL` in Netlify to the public HTTPS Go service URL, without a trailing API path. Supply it to both builds and functions. Optional AI features use the server-side `GROQ_API_KEY`. Keep database credentials and `SERPAPI_API_KEY` on the Go host, not Netlify. Never prefix private keys with `PUBLIC_`.

Remove a manually configured Functions directory if it points at a nonexistent source folder. The SvelteKit adapter generates its own functions. Do not add a catch-all redirect to `index.html`: authenticated pages and form actions require server execution.

After pushing the changes, trigger a fresh deploy. Check the deploy log for `@sveltejs/adapter-netlify` and a generated SvelteKit function. Visit `/sign-in`, then confirm `/` redirects unsigned users to sign-in. Verify sign-up, sign-in, signed-in page reloads, form submissions, mobile gateway requests and document uploads against the deployed API. A successful build alone does not verify authentication or provider access.

For a local packaging check, install with the committed pnpm lockfile and run `pnpm build` from `frontend` with `NETLIFY=true` and a non-secret `API_URL` fixture. The build must produce static assets in `build`, framework routing configuration in `.netlify/v1/config.json`, and a server function under `.netlify/v1/functions`. The release workflow builds both adapters.

The free Go host can sleep. Expect cold-start delays, and verify retries on real requests before inviting pilot users. Netlify request-size and function-duration limits also apply to document processing.
