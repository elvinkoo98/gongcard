# Legacy backend

This folder is not the production deployment target for Work Proof Manager.

The complete app API lives in `../frontend/server.js`, next to the UI it serves. Deploy the root project or the `frontend` folder as one Node app, with PostgreSQL configured through `DATABASE_URL`.

This folder is kept only as an old reference and should not be selected by web hosting providers.
