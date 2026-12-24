# Locale

Outgoing language and text formatting for Unbound.

Install: https://raw.githubusercontent.com/k6a2/locale/main/dist/manifest.json

Enable Locale in Unbound, then use its settings to choose a language and formatting options. The country-code button beside the composer toggles conversion, and reflects the same setting as the settings panel.

Formatting runs locally. Translation uses Google with MyMemory fallback by default, or a user-selected provider. Custom LibreTranslate remains available. Outgoing text goes to the chosen service only when translation is enabled. The anonymous provider endpoints follow the public API behavior documented by Unbound Translate; no upstream GPL source was copied. Failed translation blocks sending. Avoid translation mode for sensitive messages, mentions or code.

Build: `bun install && bun run build`. The build tests load the actual generated JS expression with a mocked Unbound runtime and exercise the lifecycle, panel, iOS and Android composer hooks, output formatting, translation, and failure handling. Use Check runtime status in settings to see patch/render counts. A real device run is still required for UI placement and Discord's async sending behavior.
