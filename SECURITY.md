# Security

To report a vulnerability, please [open a private security advisory](https://github.com/PascalNehlsen/bibelvers-ziehen/security/advisories/new). Do not use a public issue.

## Scope

The site is static. It has no backend, no accounts and no forms, and it sets no cookies. What a visitor draws or keeps is stored in the browser's local storage and never leaves the device. The site counts how often it is used, but it does not report what somebody picked or read.

| Risk | How it is handled |
|---|---|
| Tampered deployment | Only `main` can deploy. Pages receives the checked artifact through OIDC, no deploy key or token is stored |
| Compromised action | Actions are pinned to a full commit SHA. Dependabot proposes updates after a cooldown of seven days. zizmor audits the workflows on every push |
| Third-party code in the page | No page loads scripts, styles, fonts or pictures from another host. `scripts/verify.mjs` fails the release if one does |
| Leaked build details | Source maps and unexpected file types fail the release |
| Dangling subdomain | The DNS record points to GitHub Pages and has to be removed before the custom domain is released here |
