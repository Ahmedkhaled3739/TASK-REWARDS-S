TASK REWARDS — Login screen update

Changes in this step:
- Kept the navy and gold visual identity.
- Preserved existing Supabase email/password sign-in and sign-up flows.
- Preserved Google OAuth through the already configured Supabase provider.
- Preserved email confirmation, resend confirmation, password reset, and recovery password update flows.
- Added required-field semantics to the email/password inputs.
- Added accessible live-region announcements for feedback messages.
- Added user-friendly network-failure feedback around Supabase auth requests.
- Did not change Supabase project settings, database schema, user data, or OAuth credentials.

Validation:
- TypeScript/TSX syntax transpilation check passed for src/components/AuthScreen.tsx.
- Full Vite build and browser/OAuth integration test were not run because project dependencies are not installed in this workspace.
- Do not deploy until dependencies are installed and a full build plus live sign-in tests pass.
