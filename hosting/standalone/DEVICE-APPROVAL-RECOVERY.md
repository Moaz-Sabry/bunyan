# Approved browser access and recovery

A browser approval identifies the browser profile holding its HttpOnly device cookie. It does not identify physical phone hardware. Clearing cookies, another browser profile, or a synced passkey used on a new browser requires another approval. A copied session cookie alone does not authorize a different browser.

Only already approved browser records authorize access. The original one-time legacy-session transition has been removed: an old session can never approve an unknown browser or bypass the manager's decision. The strict-policy migration revokes unbound sessions and sessions without a matching approved browser/account while preserving approved browser records, audit history and financial data. It refuses to run without an active, approved administrator session.

## Normal approval

An approved, authenticated administrator reviews a correct-credentials device request in Administration and Security → Devices and Sign-in. Approve or reject the exact pending request. Approval does not create a session: the requester retries their password or device passkey. Approved devices cannot be rejected through the pending-request endpoint, preventing accidental removal of the manager's current approved browser.

## If every approved administrator browser is lost

1. Keep the approval gate enabled. Do not change client code, trust a device name/IP address, or add a password-only exception.
2. Verify the account owner's identity through an existing trusted channel outside the locked browser.
3. Ask that owner to attempt a normal login on the replacement browser. Correct credentials create a pending request; no financial access or login session is granted.
4. An authorized database operator reviews that exact `account_devices` row, ensuring its `user_id` is `project-admin`, `approval_status` is `pending`, and `requested_at` is present. Compare the request with the verified owner; device labels alone are not identity proof.
5. In a database transaction, update only that row with a compare-and-swap against its current `approval_version`: set `approval_status` to `approved`, increment the version, and record operator recovery in `decided_by`/`decided_at` and the audit trail. Do not approve all devices or create sessions manually.
6. The owner retries the normal credential flow. Check that this browser alone receives a device-bound session and can review the approved-device list.

There is no public recovery URL, browser-supplied bypass, first-password-wins bootstrap, or automatic approval for a synced passkey. Financial data and account passwords are not modified by device approval.
