# AMORA owner activation and launch checklist

## Why the first owner needs a setup code

The setup route is not normal member registration. It permits the first authorized foundation owner to choose their own ID and private password. The code is single-use, expires, and is checked against a hash stored in a private database table. After activation, the owner must enroll an authenticator to access administrative actions.

No setup code has been issued by ChatGPT. Only the authorized project owner should perform the following steps inside their private Supabase dashboard.

1. Open the existing project's SQL Editor: https://supabase.com/dashboard/project/fitmzulpckjxwkrowccz/sql/new
2. Use the owner activation procedure maintained by the project's database administrator to create a fresh, time-limited code. Do not use public signup, a default password, or share a database key.
3. Open https://amora-foundation.amorafoundation-tz.workers.dev/setup and enter the activation code, choose an ID (for example AMR-OWNER) and choose your own strong password.
4. Visit /admin and sign in. Enroll your authenticator and verify the six-digit code. Then create issued member/guest accounts and assign privileged roles as needed.
5. Have each recipient change their temporary password on first sign-in.

## Live user guide
/guide is a public role-by-role guide. Every portal also has a Help control. No email is requested. Do not share passwords, activation codes, ticket tokens or payment evidence.

## Release gates
The deployed dependency-free build includes native card flip/tilt, event rail and gallery interactions. The original React animation adapters remain in source; the full npm build must pass before deploying those assets. Run tests/live_responsive.py against the deployed build from a browser-enabled environment. Test real separate member, guest, admin, treasurer and staff accounts with MFA, revocation, own-record isolation and actual private storage permissions. Confirm approved payment details and privacy compliance before enabling intake. Do not enter real financial or personal records just to test a system. 
