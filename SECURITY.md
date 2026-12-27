# Security

## How do I report a security problem?

Please don't open a public issue. Use [Report a vulnerability](https://github.com/pagescholar/wysiwriter/security/advisories/new) on GitHub, or email supportdesk@pagescholar.com. Tell us what an attacker could do, and include the smallest text or page that shows it.

We will do our best to answer within 5 business days. We'll tell you when a fix is ready, and mention you in the release if you would like that. Please give us time to release the fix before you publish the details.

## Which versions get fixes?

Only the latest version, until 1.0.

## What counts as a security problem?

WYSIwriter should never run a script that is in a text, and never save a script or an unsafe address as HTML or Markdown. It should never send the text anywhere. If you find a way around any of these, we want to know.

Your server still needs to sanitize what it receives, because someone can submit your form without using the editor. A website that skips this isn't a problem in WYSIwriter.
