# Changelog

## 1.4.1 - Pending approval

### Added

- Daily calorie tracking with meal groups, editable goals, dated history, and entry editing
- Offline camera barcode scanning with Turkish-first product lookup and editable serving calories
- Food-photo calorie estimates through the configured vision-capable AI provider
- Live rear-camera barcode scanning with automatic detection and product search
- Today's calorie balance in AI Copilot context

## 1.2.2 - 2026-07-19

### Compliance

- Licensed LifeSuite under GPLv3 to match its free PyQt6 runtime dependency
- Added Qt WebChannel, PyQt6, Gradle Wrapper, and Google Fonts attribution
- Bundled license and third-party notice files in the Android application

## 1.2.1 - 2026-07-19

### Changed

- Simplified the public build to local and optional remote-device storage
- Reduced bundled dependencies and removed unused account integration surfaces
- Kept task failures, recurring resets, outcome history, and AI memory controls unchanged

## 1.2.0 - 2026-07-19

### Added

- Explicit failed state for tasks and Daily Program routines
- Automatic end-of-day failure history and next-day reset for daily recurring items
- Separate controls for clearing Copilot chat and AI outcome memory
- Two-step full-data deletion with typed confirmation

### Improved

- Rebuilt desktop sidebar navigation with clearer icon surfaces and active states
- Added daily recurrence controls and failed-task filtering
- Added recent outcome history to Copilot context
- Prevented AI API keys from being returned by the LAN sync endpoint

## 1.1.0 - 2026-07-19

### Added

- Beach theme with coastal wallpaper, sea-mist particles, and adaptive launcher icon
- Graphite theme with a compact squared workbench design
- Android routine alert overlay with permission setup and a test control
- Android 13+ notification permission handling
- Adaptive launcher icons for default, Nature, and Beach themes

### Improved

- Rebuilt Copilot composer with stable multiline input, connection status, and mobile-safe controls
- Replaced the original intro with a restrained workspace preview animation
- Reworked rain into a subtle depth-layered system that covers the complete live viewport
- Reduced expensive mobile motion and corrected theme icon scale

### Privacy

- Personal data, AI keys, APKs, and local build state remain excluded from Git
