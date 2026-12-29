# HomeMode

HomeMode is a local smart-home display that uses Home Assistant's live devices and scenes. Open it via **Open Web UI** or the HA sidebar. All app traffic uses the local HA ingress gateway.

## Everyday use

- Swipe left or right on a face to change it.
- Swipe up from the bottom edge to open Apps, then select Settings. There are no permanent face-overlay buttons.
- Swipe down from the upper-right edge to open Control Center.
- Hold a clock or empty face area to open the face gallery. Hold an accessory for its detailed controls. Tap it for the normal quick action.
- In the Home app, tap an accessory icon to toggle or tap the card body to open controls.
- Choose a face and Customize; colour/style choices scroll vertically on the right.
- Settings has a bottom search field. Swipe down on the heading or up from the bottom edge to dismiss; the Return to apps action also works.
- Mouse: drag from edges. Keyboard: Shift+A (Apps), Shift+S (Settings), Shift+F (face gallery), Escape (close), left/right arrows (faces).

## Your profile and photos

Settings → display profile: edit the name or choose/remove a photo. The app stores the shared profile in persistent HA app data. Settings and the Apps drawer display the same avatar. Other displays refresh when opened, on resume, and every 20 seconds while the drawer or Settings is visible. It is not a replacement for the HA user account or face recognition.

Settings → Photos: upload pictures locally; saved photos live in HA Media or the app's persistent fallback. Face layouts, theme and selection preferences are still per browser/display. No bundled demo photos are included.

## Notes
The app panel is administrator-only. Live accessory capabilities depend on existing HA integrations. Some specialized vendor-backend services are not available through this gateway. See CHANGELOG.md.
