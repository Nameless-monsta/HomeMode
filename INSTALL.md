# HomeMode 1.0.0 — private iPad test build

**Private pre-release**: this is the previous installable runtime with consolidated version metadata, cache invalidation and release links. The public repository is not yet available. No on-device validation is claimed.



## Sidebar icon

Skip this section if the HomeMode icon already works. The sidebar module is unchanged.

1. Copy sidebar/www/homemode/icons.js to /config/www/homemode/icons.js on your Home Assistant host. Create missing folders. This module registers the vector and refreshes a blank HomeMode sidebar icon.
2. Merge sidebar/configuration-snippet.yaml into /config/configuration.yaml. Replace old homemode icons.js entries with v=3. Keep other frontend settings and list entries. Only one frontend key should exist. The ES5 list supports older clients.
3. Check your Home Assistant configuration and restart Home Assistant. Reload each client. Open /local/homemode/icons.js?v=3 on the HA origin and verify it returns JavaScript. In a temporary dashboard card, enter homemode:logo as the icon. Expect the rounded display and short stand, tinted by the HA theme.


## Updating your existing HAOS app

1. Back up your current HomeMode local app folder before replacing it. Keep the backup outside the local apps directory.
2. Stop HomeMode in Home Assistant.
3. Extract this ZIP. Replace the source folder in your HA Samba local apps share with the extracted `homeview_os` folder. The resulting path must be `/local_apps/homeview_os/config.yaml` (older installations may expose `/addons/homeview_os/config.yaml`). Do not nest a second folder inside it. Prefer replacing the folder rather than merging so removed demo assets disappear.
4. In HA **Settings → Apps → Install app → ⋮ → Check for updates**, open the local HomeMode app and update to **1.0.0** (rebuild if necessary). Keep the existing app/slug; **do not uninstall or delete its stored data**.
5. Start the app and select Open Web UI. Hard-refresh Safari (avoid clearing website data before the first profile migration).

The app uses HA Supervisor ingress and the Core API. No separate server, external port, licence key, copied HA token or additional hardware is required. Building the container may use the usual base image and Alpine packages. The runtime communicates locally with HA.

## Before clearing browser data

Open **Settings → display profile** on the browser where your existing profile is saved, at least once after the update. If the HA profile is unset, the existing browser profile is migrated automatically. If the HA profile already exists, it wins. Change the name/photo again if necessary. After successful migration, the shared profile is stored in `/data/homeview_os/profile.json`. It persists through app updates. Browser-based face layouts, theme and other display-specific preferences are not moved by this release.

The profile is shared among the authorized HomeMode displays, not your HA login profile. Profile files have no public URL. JPEGs are resized to 192 × 192 and normalized by the gateway.

## Language selection

Open **Settings → General → Language & Region**, then choose English (US), English (Great Britain), Français, Español (España), Deutsch or Italiano. The dashboard reloads and remembers this setting on the current display. Use the first-day-of-week preference here and the existing 24-hour time preference to override regional defaults.

## Night Mode

Open **Settings → Display & Brightness → Night Mode**. Select **Manual** for immediate red tint, or choose a schedule, sunset to sunrise, or Home Assistant entity. Automatic modes show the current state and provide **Turn On Now** or **Turn Off Now**. The moon control in Control Centre also toggles it. Preview lasts 15 seconds. The brightness change is visual and does not control physical backlight.

## TV app

Open TV, then its gear button to choose a provider region, manage provider visibility, add personal media servers or playlists, and select a Home Assistant media player. See TV_GUIDE.md for credentials, compatibility and source configuration.

## Quick functional check on your iPad

- [ ] Startup shows the branded splash, then an unobstructed face.
- [ ] While dragging horizontally, the outer edge tiles should progressively round with the face, not appear cut off. At rest the normal tile shape returns.
- [ ] Select Flow and inspect its current time, then change colour and two-tone presets. Tips no longer shows the old slogan.
- [ ] Horizontal swipe changes face; swipe up from the bottom opens Apps; the upper-right downward swipe opens Control Center.
- [ ] Open Settings and search for News. Confirm News also appears in Apps beside the other default apps.
- [ ] Swipe down on the Settings heading or up from the bottom returns to Apps. On desktop, Shift+A opens Apps and Escape closes overlays.
- [ ] Change your name/photo. Check the Apps avatar, reload, then open on another authorized display. It should show the shared profile.
- [ ] Hold a light tile: open brightness, colour, temperature or effect controls where the entity supports them. Hold a clock or blank face: open the face gallery.
- [ ] Customize a face. Select colour, two-tone or style from the right rail. Selected swatch enlarges and the face updates.
- [ ] Open Flow, hold its background, and choose Customize. Check the Color rail (seven kit themes plus previous colours) and Style rail (Glass/Flat, rim, movement and background). Confirm the clock changes at the next minute with movement disabled.
- [ ] Go to About → What’s new, and switch appearance Light/Dark/System.

## Photos, data and limitations

The photo library saves images in HA Media (`/media/homeview_os`) or the app's persistent fallback (`/data/homeview_os/photos`). This package does not include demo family/camera images. The wallpaper collection and legacy display assets remain. Imported photos, profile and app configuration are not deleted by replacing the source folder. Keep a backup of the old installed source and HA app data.

Use an administrator account to open HomeMode from the sidebar. Supervisor credentials remain inside the gateway. The gateway permits supported targeted accessory services and read/subscription endpoints, and uses a nonce for photo/profile writes. Device performance and capabilities depend on the underlying HA integrations. Some specialized upstream server features remain unsupported. The project is not an official Apple product.

See `homeview_os/CHANGELOG.md`, `homeview_os/DOCS.md`. A physical iPad visual check and installation on your HAOS device are still needed.

## Wallpaper and analog changes
Open Settings → Wallpaper, or Home Modular → Customize → Wallpaper. From the launcher, touch and hold the upper-left empty area, then choose Customize Background. Select a design and appearance, choose the target, and Apply wallpaper. The shared choice also updates the launcher. Existing Flow, photo, calendar, weather, and analog-specific face styling is independent.

Tap an occupied widget before removing it; only that widget shows the corner minus. The unused slot shows Add Widget. On an installed analog face, Done returns to live time with a short sweep.

## Appliance controls

Long press a tile or widget. Swipe horizontally or tap a bottom segment. Open the Dyson gear for settings. Washer Load proposes a cycle for review under Adjust. The available actions and statistics depend on the connected entities. Previously saved appliance faces are ignored. Keep the existing homeview_os slug.

## News

Open News in the drawer or search Settings for News. The app can open without a feed. Headlines come from Home Assistant Feedreader events or sensors with an entries list.

## Release candidate checks

The installation uses administrator ingress. Confirm access from each kiosk before deployment. Test touch, scrolling, media permissions, display sleep and orientation on hardware. This archive has not been installed on a physical Echo Show or iPad. Review upstream redistribution permissions before public distribution.
