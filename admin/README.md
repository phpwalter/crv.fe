# CRV Admin

Curator/admin app for the Classic Radio Vault (Vue 3 + Vite).

- Login via `crv.api`
- Curators can edit only the shows assigned to them. Admins can edit everything and assign curators.
- Every save goes through `crv.api` (stored procedures only) and queues the affected pages for `crv.gen` to rebuild.
- Served at `/admin`, marked `noindex`, and blocked in `robots.txt`.

The Vite project scaffold will be added when the admin work begins.
