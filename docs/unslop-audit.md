# Unslop Visual Quality Checklist (Task 2)
- [ ] Warm Oat background (#EFEDE6 / #F8F7F3), Deep Emerald (#0B3B30 / #1F5F4F), restrained Coral (#E8734E) — saturation kept clean, no generic gray/teal SaaS templates.
- [ ] Self-hosted typography: Anton (display headlines), Manrope (body/UI), JetBrains Mono (dates, KPIs, IDs, counts).
- [ ] Zero hardcoded hex colors outside design-system.css and legacy pages.css.
- [ ] Interactive states: spring hover lifts via ramer-motion, focus rings (2px emerald), prefers-reduced-motion respected.
- [ ] Duotone icons via @phosphor-icons/react (weight="duotone").
- [ ] Ephemeral feedback via sonner toasts; persistent notices via MongoDB API.
- [ ] Every data view supports loading, empty, and offline/error states.
- [ ] Zero horizontal overflow at 375px, 768px, 1280px, and 1440px.
