# Link Trim

<!-- impeccable:product-schema 1 -->

## Platform

Desktop Chrome extension. The options page opens in a browser tab. The toolbar popup is a separate surface.

## Users and goals

Chrome users want to remove tracking parameters before navigating while keeping useful query values. The settings screen should show the options together in a compact overview. The interface is in Japanese.

## Behavior

Users choose all UTM keys, the exact ChatGPT tag, or no UTM removal. Five click IDs are independently selectable. Exclusions cover a domain and its subdomains. Changes save locally and apply to future navigations. The toolbar can temporarily pause filtering. Recognized authentication and signed links are exempt.

## Stack

Manifest V3, HTML, CSS and JavaScript modules. No remote assets or runtime dependencies. Integration tests use Playwright Core and desktop Chrome.
