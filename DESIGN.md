# Daybook — v7 design contract

Retain the approved v5 interface and rounded productivity-oriented layout. It uses compact workspace navigation, a daily dashboard, structured tables, issue boards, a notes editor and contextual detail panels. Light, dark and system appearance are supported with theme variables. Controls must remain usable on mobile. Avoid gratuitous gradients, excessive decorative cards, animation on every element, generic marketing slogans and fabricated metrics. The existing stylesheet is the current source of truth for visual tokens. Maintain the preview-first iteration process; the Next.js migration should not change layout or existing functionality.

## Interaction system
Use the shared theme-aware select enhancement for workspace, appearance, status, filter and form menus. Keep native selects as the submitted form values. Menus support pointer, keyboard, selected checkmarks, viewport clamping and dismissal. Sidebar sections are neutral collapsible headings, distinct from active navigation rows. Use shared control tokens, focus rings and mobile touch targets. Browser-native date pickers and confirmation dialogs are retained.


V7 extends the existing shared modal, text fields, dropdowns and theme tokens to account sign-in and reminder creation. The reminder bell opens a workspace-specific list. OS notifications intentionally use a generic title and body to avoid exposing private notes on the lock screen.

### V7.3 installation
Use existing rounded controls and theme tokens for the sidebar install action and dialog. Neutral online/cache status, Daybook book monogram, no automatic install prompts.
