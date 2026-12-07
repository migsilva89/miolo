# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Report it privately with GitHub's ["Report a vulnerability"](../../security/advisories/new) button.

Expect an acknowledgement within 7 days. Once the problem is confirmed and fixed, the release notes credit
the reporter, unless they prefer to stay anonymous.

## What counts

Miolo runs on your own computer: a service bound to `127.0.0.1`, a window, bots that can run commands and
use a browser, and modules that run in their own process. Reports are especially welcome about:

- reaching the service or its data without its token, from the network or from a web page;
- a bot or a module doing something the owner did not allow, or getting past an approval;
- a secret (a key, a sign-in) leaving the place where Miolo keeps it;
- the update path installing something that is not a Miolo release.

A model being talked into a bad answer is not by itself a vulnerability; getting past a permission or an
approval because of it is.

## Supported versions

Only the latest release receives security fixes.
