# Security policy

Security review focuses on the current v0.1.0 production candidate and the latest public release once available. Earlier development-signed previews are private test builds.

## Report privately

Use **Security → Report a vulnerability** on the app repository when available. If private reporting is unavailable, use the maintainer’s GitHub profile to request a private channel without disclosing the vulnerability or personal information. Wait for a private route before sending details. Do not post an exploit in an issue, a catalog report or a pull request.

Include the affected version and build type, Android and WebView versions, expected and observed results, impact, and minimal steps using disposable data. Omit signing material, credentials, cookies, private addresses, databases and full logs. Revoke exposed credentials promptly. Avoid testing against third-party services or other users. Coordinate disclosure with maintainers while they reproduce the issue and prepare a fix.

## Installation and trust

Use the production APK from the project's GitHub Releases page. Compare the APK hash and, where possible, the signing certificate with [v0.1.0 release details](docs/releases/v0.1.0.md). A checksum obtained alongside a compromised file cannot establish publisher identity.

Keep Android and WebView updated. Treat catalogs and game pages as untrusted. HTTPS protects transport, while a catalog author controls the supplied destinations. Review hostnames before entering data. Production blocks cleartext traffic and disables WebView file access, geolocation and third-party cookies. Filtering has incomplete coverage. See [privacy](PRIVACY.md) and the [source review](docs/security-audit.md).
