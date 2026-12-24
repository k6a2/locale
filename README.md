# Locale

Outgoing language and text formatting for Unbound.

Install: https://raw.githubusercontent.com/k6a2/locale/main/dist/manifest.json

Enable Locale in Unbound, then use its settings to choose a language and formatting options. The country-code button beside the composer toggles conversion, and reflects the same setting as the settings panel.

Formatting runs locally. Translation requires a user-configured LibreTranslate endpoint; outgoing text is sent to that server only when translation is enabled. Failed translation blocks sending. Avoid translation mode for sensitive messages, mentions or code.

Build: `bun install && bun run build`. The build tests load the actual generated JS expression with a mocked Unbound runtime and exercise the lifecycle, panel, iOS and Android composer hooks, output formatting, translation, and failure handling. A real device run is still required for UI placement and Discord's async sending behavior.
