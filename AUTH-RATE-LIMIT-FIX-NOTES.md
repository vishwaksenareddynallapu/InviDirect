# InviDirect authentication rate-limit fix

## Changes
- Login now allows up to 10 failed login attempts per IP in a 15-minute window.
- Successful login responses are excluded from the failed-login count.
- Registration has its own limit of 5 requests per 15 minutes.
- Owner bootstrap has its own limit of 5 requests per 15 minutes.
- The limiter is no longer mounted across every route in the auth router, so logout and other auth-router requests do not consume login attempts.
- Password verification and session cookie logic are unchanged.

## Apply and test
1. Extract this ZIP to a new folder.
2. Open PowerShell in the folder containing `pnpm-workspace.yaml`.
3. Run `pnpm install`.
4. Run `pnpm --filter api-server run build`.
5. Run `pnpm --filter smart-factory-iot run build`.
6. Start the local app using the included startup script.
7. Test one correct login, several incorrect logins, registration, logout, and a correct login after the limit window resets.

The rate limiter uses the process's default in-memory store, so its counters reset when the backend process restarts. For a multi-instance production deployment, configure a shared store and appropriate proxy/IP settings before deployment.

This is a source-code change only. It has not been deployed to the live site. Builds could not be run in the file-editing environment because pnpm was unavailable there; run the build commands above locally.
