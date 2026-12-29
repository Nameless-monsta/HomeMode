## 1.0.0 — private iPad test build

- Consolidated the 0.9.1 runtime for private pre-release testing; no new face or app implementation is claimed.
- Synchronized version metadata, cache keys and About / What’s new.
- Added official project link to the Home Assistant app metadata and in-app update and release pages. The repository is not public yet.
- Preserved the installed app slug, storage paths, browser preferences, original dependencies and licence notices for upgrade compatibility.
- Includes the previously implemented News, default TV/Soundscapes/Find My launcher entries, Italian and the 0.8.x interface improvements below.

## 0.9.1

News appears in new and existing drawers, can be added without a feed and opens from Settings search.

## 0.9.0

TV, Soundscapes and Find My appear by default. Older layouts gain only missing icons at the end. Later removals are remembered.

## 0.8.9
 
Soundscapes volume opens under the speaker button and accepts forwarded volume keys.

Italian language support and translation fixes for setup, Settings, faces and apps.

## 0.8.8

* Hello uses a common centre line for the wordmark, chevron and prompt.
* Drag the shared wheel or scroll with a trackpad or mouse. Release to snap the nearest choice inside the fixed marker. Tapping and keyboard controls remain available.
* Soundscapes has a glass volume panel inspired by the macOS 26 HUD screenshot at https://github.com/alberti42/Volume-Control. Tap the speaker in the toolbar to show or hide it. Tap the left speaker to mute or restore, drag the meter for fine adjustments or tap the right speaker to raise the level. The setting affects the selected ambience on this display.

## 0.8.7

* Setup stacks languages and week preferences. Short pages have more breathing room. Surface finish changes the material preview and the floating panel. Accent changes apply to Continue and Settings.
* The launcher uses the full Soundscapes name and a light and dark SVG. TV uses centred lettering.
* Soundscapes shows a back chevron during playback, an exit on its list, and a home gesture in both views. TV has one main close control even after scrolling.
* Update the sidebar module to v=3. The fallback matches the actual HA panel row and watches for replacements.
* Keep existing data, integration identifiers and saved preferences.

## 0.8.6

* Setup uses a wider panel, compact artwork and aligned form columns on larger screens.
* TV, Safari and Soundscapes have a close button and a home bar supporting tap and swipe up.
* Soundscapes displays seven larger names over moving colour. The chevron returns to the list and keeps listening. Choosing a different recording stops the first. Closing the app stops playback and clears its timer. The slider controls each sound independently.
* Safari removes the sample soup page, including restored sample tabs. Recipe import remains.
* Refresh the sidebar module to v=2 as described in START_HERE.md. The app also attempts same-origin icon registration on launch.

# 0.8.5

- HomeMode branding and custom sidebar icon. Install the accompanying HA frontend module before updating.
- Integrated the R2 setup assistant, tutorial, Soundscapes, Safari, TV and editor updates.
- Kept the existing app slug, profile, photo paths and admin requirement.

# 0.8.4

- Face catalog: Featured plus eleven face families, real per-preset previews, private photo sources and bundled artwork fallback; 49 selectable cards.
- Face editor: centered scroll-to-select wheel for exclusive options, stationary focus ring on colours and styles, text-only category navigation with directional face outline, keyboard and reduced-motion support.
- Digital: classic, stacked and editorial forms with optional complications. Calendar: retained month grid plus date-only display, header and font controls.
- Weather: one coherent blue family with current conditions, hourly, daily and temperature-only layouts; detailed forecast retained.
- Flow: sculpted, linear and rounded font treatments. Fade: 32 palettes, two dial styles, four sweep styles and a synchronized vector cast shadow from the seconds hand.
- Separate camera-grid layout, rows, and other exclusive option groups; photo/album management and widget placement remain intact. Existing face IDs and preference indices retained.

# 0.8.3

- Tile grid: stable snapping with bounded collision planning; existing visible widget footprints preserved.
- Edit geometry keeps logical row and column counts, with cancelled drag/resize rollback.
- Destination feedback, contextual tap-to-move and directional controls, reduced-motion and compact compatibility.
- Previous TV and Find My updates included.

# 0.8.2

- Fix map-only Find My state with same-root styling, control verification and an independent exit.
- Integrate tracker management, responsive frosted panel and fallback to HA Map.
- TV: updated media surfaces and glass controls, separate artwork metadata, persisted appearance, compact dock and a dedicated Close button. Existing media integrations preserved.
- Added shadow-root failure path and compact layout regression coverage.

# 0.8.1

- Find My: adapted the user-supplied Gemini frosted-panel styles and tracker glyphs; preserved native HA map, group configuration and actual button actions.
- Removed the need for a global mutation observer. Improved touch targets and reduced-transparency fallback.

# 0.8.0

- TV: full media-led surface, floating navigation, real artwork and playback progress, compact library browsing and search.
- Find My: full-surface native HA map with floating tracker controls, responsive portrait layout, and readable light/dark styles.
- Existing TV providers, private libraries and tracker grouping preserved.

# 0.7.9

- Redesigned TV as browsable shelves with real media artwork, detail views, region-aware services and local Muuri provider reordering.
- Photos now includes chronological grouping, search, album covers, persistent favourites and captions.
- Find My supports explicit HA tracker grouping, search, and actual last-reported location details.
- See APP_UPGRADES_079.md for upstream references and limitations.

# 0.7.8

- Replaced the TV icon with the HomeFrame mark and tv lettering.
- Added regional providers, favouriting, visibility and custom sources.
- Added user-supplied M3U, direct video, and personal server libraries.
- Preserved Home Assistant media browsing and added playback selection.

# 0.7.7

- Night Mode rendering uses CSS filters on the visible surfaces instead of an SVG reference on the body.
- Settings shows activation status and allows an immediate override. Manual switches stay synchronized.

# HomeFrame 0.7.6

Night Mode dims and tints the current face or app. The former standalone clock and its inactivity timer have been removed. Enable Night Mode in Display & Brightness. Existing face rotation and display sleep preferences still apply.

Assist checks the preferred pipeline for speech recognition, wake word and speech output. Voice needs a secure microphone context and configured speech recognition. Typed requests remain available. Test voice and audio on your installation.

The sidebar uses a home outline. Administrator access is required. Language options are English (US), English (Great Britain), French, Spanish and German.

# HomeFrame 0.7.5

## Assistant
In the Home Screen editor choose Add → Apps → Siri AI. Existing layouts stay intact. Tap the icon or swipe down at least 56 screen pixels from the top centre of a face, the Apps sheet or Home. The top-right gesture opens Control Centre. Long-press the upper wallpaper of a face for push-to-talk.

The shortcut opens HomeFrame's existing assistant with a text field and microphone. Voice needs a secure browser context, microphone permission and a Home Assistant speech pipeline. The local gateway accepts conversation requests and manual speech runs, with binary audio limited to active HA speech handlers. Review devices exposed to Assist and configured agent permissions before sharing the display. This update does not enable background wake words.

HomeFrame does not connect to Apple Siri or Apple Intelligence. The Siri icon artwork is from Apple's App Store listing https://apps.apple.com/us/app/siri/id6758482875 and is stored locally in img/siri-store.png. Apple artwork is excluded from the open-source code licences. Redistribution permission has not been verified.

The original Luke Vink Siri Island 0.2.18 bundle is included unchanged with its AGPL-3.0-only licence, source and shader MIT notice in www/siri. Source https://github.com/lukevink/siri-homeview-hass-animation

## Camera
The viewer tries Home Assistant WebRTC, MJPEG, then refreshed snapshots. The microphone appears only with advertised two-way audio, negotiated transmit support and compatible browser APIs. Listen is muted initially. Hold to talk for up to 30 seconds. Optional audio mapping selects another HA camera per browser. No separate go2rtc installation is required by HomeFrame.

## Find My
The map uses Home Assistant's Map card when embedded in compatible same-origin ingress. Locations and map tile availability depend on Home Assistant. If unavailable, use the Map link. No fictional roads or GPS markers are generated.

## Timers
Tap any active row to open that countdown. Hold for Edit, +1 Min and Delete. Swipe left to reveal Delete. Renaming preserves the deadline. Changing time sets a new remaining duration and retains the pause state.

## Installation
Use INSTALL.md and replace the full homeview_os folder. Preserve the existing app data. No separate patches are needed. Device validation on physical cameras, iPad Safari and live Home Assistant remains outstanding.

# HomeFrame 0.7.4

The assistant uses Luke Vink’s original Siri AI Home View Animation for Voice Satellite 0.2.18, distributed unchanged under AGPL-3.0-only. Original shader credit goes to Neel Dedkawala (MIT). See homeview_os/www/siri for the source, build script and notices. Upstream https://github.com/lukevink/siri-homeview-hass-animation
Git blob bcb8d53d667229842e406ddf72c5b140a7ac5448.

HomeFrame supplies the activity bar through js/siri-bridge.js. Listening uses local microphone levels. Browser speech uses playback events. External speakers without playback callbacks cannot provide speaking timing. The ready state uses the companion’s connecting state. Dismissal triggers its native retraction. WebGL availability and reduced motion affect rendering.

Update the complete homeview_os folder as described in INSTALL.md. No HACS download, Voice Satellite installation, CDN or manual resource registration is required. The standalone preview from 0.7.3 has been retired.

# HomeFrame 0.7.3

Open Photos and tap + to upload multiple pictures. Open a folder first to upload directly into it. Add from Phone opens the separate phone transfer flow for the main Library.

Tap to view, swipe to browse, or hold a picture for actions. Select supports moving and permanently deleting multiple HomeFrame uploads. Deleting a folder keeps all pictures. Each upload can belong to one folder and always remains in Library. Folder membership lives in the app data directory, alongside the thumbnail directory. JPEG files stay in their original location.

Home Assistant media sources, image entities, cameras and samples are view only. Back up app data and media before updating. See INSTALL.md.
# Changelog

## 0.7.2

Local assistant orb and five app updates.

## 0.7.1

Simplified appliance controls and removed dedicated appliance faces. See RELEASE.md in the archive.

## 0.7.0

HomeFrame branding, plain clock dates, moving selection frame, revised Settings, full-field fan controls, vacuum photos and washer tabs.

## 0.6.5

- Fan and purifier detail now share the light/climate accessory frame, with capability-gated settings and live readings.
- Device controls Settings route, manual washer mapping, red destructive reset entry and confirmation, neutral Settings/appliance surfaces, and Phosphor navigation glyphs.
- Semantic accessory state icon colours; Inter-first typography.
- Vacuum room board only; legacy scanned-map preference is ignored. No fixed washer product name or capacity.
- Removed disconnected demo backend, sample fixture registrations and missing Sandbot asset entry; older Sandbot selections resolve to Clock.
- Synchronized add-on, client and asset cache version.

## 0.6.4

- Symbol layer rebuilt on Phosphor Icons v2 (MIT, (c) 2020-2024 Phosphor Icons; notice in www/LICENSES). The 0.6.3 rough in-house drawings are replaced by converted Phosphor glyph data: filled names use Phosphor's fill weight, outline and micro-UI names the bold weight, which reads as SF Regular next to the app's 500/600 labels. Every converted glyph was raster-verified against the official Phosphor SVG (min IoU 0.971).
- The 0.6.3 coverage gaps now draw real glyphs instead of the house.fill fallback: battery levels, door/garage/lock variants, appliance fills, media controls, device icons, weather set and more. Names with no Phosphor equivalent (dryer, dishwasher, refrigerator, windows, blinds, video doorbell, airpods, watch-complication art) keep the project's own hand-drawn paths; refrigerator.fill gains a new matching drawing.
- Per-app icon registrations deduplicated into the single symbol layer; rw.* complication glyphs, de.restart and dsp.send now use converted Phosphor data. RW.icon / RW.weatherIcon / RW.weatherSymbol / RW.hasSymbol APIs unchanged.

## 0.6.3

- HIG audit fixes (P2/P3): dark-mode accent unified to systemBlue #0A84FF; settings typography moved to the iOS scale (Body 17, Footnote 13, Title 700); intermediate font weights snapped to 400/500/600/700; font stacks standardized; sub-11px text raised to the 11pt Caption 2 floor; touch targets lifted to 44px (app chips, panel heads, search clear, wallpaper chips); corner radii tokenized; Settings > Accessibility > Text Size Dynamic-Type scaling added; accessory accent and climate backgrounds aligned to system colors.
- Bundled Inter (SIL Open Font License 1.1, see www/fonts/OFL.txt) as the open-use SF Pro companion: the stack lists -apple-system first, so Apple devices keep the real system font while HAOS/Android/Windows/Linux kiosks render the same neutral UI type instead of falling through to Roboto or Segoe. Weights 300-800 upright.

## 0.6.2

- New capability-driven fan/purifier control panel with swipe speed, real device capabilities, related entity mapping and optional air quality history when HA provides it.
- Vacuum face supports configurable real map or editable schematic room board, snap-grid rooms and illustrative cleaning activity.
- Washer face has Status, Load and Adjust, without a 3D model. Generic washers can select a status sensor and map additional appliance entities.
- Refined HomeFrame settings navigation, profile, appearance, sound, notifications and nested reset confirmation; retained Spanish language settings.
- Removed installation-specific favourite priorities from public defaults. Retained existing persisted face configurations. 

## 0.6.1

- Added Spanish (Spain) local language selection, translated UI catalogue, Monday-first calendar and 24-hour defaults with user overrides.
- Refined Settings with grouped navigation, live clock, consistent touch targets, real display timeout, nested Home notification policy and honest version/connectivity information.
- Preserved existing HA entity labels, commands, saved configurations and local runtime. 

## 0.6.0

- Independent, configurable Vacuum and Washer faces; recovered Samsung Laundry V4.1 3D photo/side model and fabric workflow embedded directly in the Washer face.
- Weather face is now a vertically scrollable live forecast with current conditions, hourly/day forecasts and available metrics, sharing the Weather app data renderer.
- Control Center opens editing by touch-and-hold, with live arrangement, add/remove and save/cancel, including system controls. Apps now reflows surrounding icons during drag, with a visible landing slot.
- More compact contextual appearance previews, refined single-pane settings, native system typography and adjusted mobile viewport handling.
- No new external service or cloud dependency; support varies by exposed HA entity capabilities.

## 0.5.9

- Size the dashboard using the actual viewport and react to visual viewport resize.
- Standardize Customize button geometry and refine Fade relief and numeral orientation.
- Arrange Control Center shortcuts directly with drag, selection, add/remove, and Save/Cancel.
- Adjust supported lights, fans and covers by swiping their controls; unsupported controls remain discrete.
- Add original vacuum and washer dashboards, live status, mapped HA camera/image maps, and exposed commands.
- Add weather source selection, responsive day forecast, and live pressure/visibility when available.
- Add profile device/person associations and accessibility controls. No biometric identification or hardware-only settings.
- Existing configurations and app data are preserved. Physical-device/HA integration verification remains required.

## 0.5.8

- Fade Dial and Style now use palette-aware miniature face previews, with an accessible selection state and a stable right-hand rail.
- Recessed numeral and marker relief: bevel edges constrained inside each glyph; eliminates the displaced duplicate appearance.
- Narrow sweep added alongside half, wide and full; existing choices retained.
- Colour tab simplified to twelve coordinated preset swatches. No independent surface, hands, seconds or relief sliders. Selecting a preset resets old custom overrides; untouched faces preserve them.

## 0.5.7

- Standalone Fade face: rotating relief visibility tied to the second hand; numerals/markers, half/wide/full styles, palette, custom colors and illumination.
- Face-local appearance popover, cancel action, Add New carousel card, and top-layer second-hand pivot.
- Control Center quick shortcuts and home controls are separately configurable and persist; pinned Now Playing and sliders remain.
- Flow compositing reduced from two moving textures to one with translucent stationary glass geometry. Continuous rotation, original supplied numerals.
- Settings: app brightness, notification policy and independent sound/timer volume; HA-configurable sound detection sensor and intercom script; connectivity and installed version information.
- Hardware Wi-Fi, Bluetooth, backlight and updates remain managed by HA or device OS; no fake hardware values.

# Changelog

## 0.7.2

Local assistant orb and five app updates.

## 0.7.1

Simplified appliance controls and removed dedicated appliance faces. See RELEASE.md in the archive.

## 0.7.0

HomeFrame branding, plain clock dates, moving selection frame, revised Settings, full-field fan controls, vacuum photos and washer tabs.

## 0.5.6 — 2026-12-27

- Local wallpaper library: 20 supplied designs with 40 original JPEG variants (Light/Dark), plus small local thumbnails. No downloading at runtime. Automatic follows the OS appearance.
- Cool blue Glacier is the new default; legacy orange default migrates automatically. Other explicitly chosen legacy wallpapers and existing photo choices are preserved.
- Wallpaper settings support preview, categories, horizontal browsing/Show All, local photos, shared or individual Home Modular / Home Modular Plus choices. The app launcher edit bubble includes Customize Background. Dedicated wallpaper JS and CSS.
- Original HomeFrame display symbol and warm gradient replaces the previous Apple mark in all wordmarks, launch, app icons, favicon and HA add-on artwork. 
- Widget editor shows a single centered glass minus on the selected widget only. No removal button until selection, and removal leaves an Add Widget slot.
- Analog confirmation for an installed face returns to the live face with a 420 ms forward sweep from preview time; adding a new face retains the gallery workflow. All analog hands are layered above numerals. Reduced-motion mode updates without the sweep.

## 0.5.5 — 2026-12-27

- Control Center isolated into its own controller and stylesheet, retaining the current controls and edge gesture.
- Month face layers an oversized current day behind a complete 42-cell grid. Select a date or month heading to open the real Home Assistant calendar agenda.
- Analog background, numerals, hour/minute hands and seconds have independent palettes and custom colours, stored per face. The ninth, Sector, dial has automatic or manually selected 12–4, 4–8 and 8–12 groups. The 10:09:30 sweep stays intact.
- Widget editors have direct, accessible corner minus buttons and clickable empty plus slots. The alternate side add/remove actions remain.
- Flow uses a static full-coverage hue field and a translucent convecting lobe field with identical glass sampling, two animated compositor surfaces total. No moving SVG paths, full-screen blur, frame timers or exposed blank borders. Device frame rate remains to be tested.

## 0.5.4 — 2026-12-27

- Single-page Settings at every orientation; search above the list, shared display profile, nested General and People pages, and back navigation. People shows actual Home Assistant person presence, not simulated users or access settings.
- Pull down from the top right of the face, app launcher or Home app for a finger-following quick-controls panel, shared profile and up to four real accessory controls.
- Home app status filters, Favorites before Scenes and Cameras, and live updates across any duplicated favorite/room tiles.
- Square face catalogue frames with real, aspect-preserving previews. Long-press launcher editing, Add Widget and Customize menu, removable widgets, Default/Dark/Clear/Tinted appearance, hue and intensity and light/dark/automatic tint tone. Preferences are display-local.
- Flow lighting uses one shared 320 × 240 colour-field texture, sampled through the user-supplied glyph mask and animated via two CSS transforms. Removed the frame timer, moving SVG paths and Gaussian blur. Only minute changes rebuild geometry; hidden previews pause and smaller clock widgets use static lighting.
- Analog customization sweeps each hand forward from the current time to 10:09:30 over about 650 ms and freezes. Reduced-motion displays skip the sweep.
- Existing face IDs, saved layouts, local HA integration and dedicated climate/light controls remain. Browser/iPad frame rate still needs on-device confirmation.

## 0.5.3 — 2026-12-27

- Replaced Flow’s circular spotlight with a continuous, softly curved shared hue field. The glyphs refract a displaced sample of the same field with a gradient rim; the supplied vector kit is unchanged. Motion can be disabled.
- Analog hour and minute hands use one continuous tapered path each, including the clock widgets. Gallery, add-face and customization clock previews use 10:09:30; regular faces return to live time.
- Dimmable lights open a dedicated control surface: vertical dragging changes brightness and the colour fill’s height, with a corner colour control when supported. A zero value turns the light off. Commands are issued to the HA entity on release.
- Climate entities open a dedicated setpoint view with measured temperature, bounds and steps from HA, mode, and supported fan/preset/swing settings. Two targets are provided for heat/cool range mode when exposed.
- Calendar face shows all dates of the current month, highlighted today, real HA events and per-face colour/date-weight settings.
- Gallery and pager outer-edge tile rounding follow the animated face boundary. No change to your configured layouts, entity IDs, or HA-hosted profile/photos.

## 0.5.2 — 2026-12-27

- Integrated Modar's supplied Gemini-generated SVG numeral kit, keeping its ten numeral definitions and colon geometry unchanged. The former Fluid Ribbon paths are no longer used.
- Shared, animated lighting with a static reduced-motion fallback, adaptive two-row composition, and per-instance customization.
- Seven supplied Flow themes, existing solid and two-tone colours, glass/flat finish, three rim widths, light movement on/off, and ambient/dark backgrounds in the right-side editor.
- The standalone kit's watch mockup, export UI and test-time controls are not installed. No new remote dependencies or storage migrations.
- Existing face swipes, devices, widgets, profile, photos and settings are retained; updated release information and cache version.

## 0.5.1 — 2026-12-27

- Synchronised live swipe-page and outer tile radii. The short edge determines the same maximum curvature used in gallery previews; each edge tile adjusts its four corners independently, including the glass, rim and wash layers. Interior tiles and the fully expanded face retain their normal geometry.
- Replaced the disconnected Flow glyph parts with ten original Fluid Ribbon numerals. The time uses open counters, distinct one/four/nine forms, a responsive two-row composition, custom colour palettes, and moving light inside the numeral outlines. No bundled watch artwork or network dependencies.
- All 40 existing solid/two-tone palette selections remain usable; the previously special-cased blush selection now renders its chosen colour. The animation updates only gradient coordinates between minute changes.
- Removed the outdated “Old iPad. New purpose.” tagline from Tips and the welcome screen. Corrected the tile-hold instruction to distinguish device controls and face editing.
- Preserved Home Assistant ingress, existing face IDs, layouts, display preferences, uploaded photos, profile storage, and accessory actions.
- Verified all 1,440 time combinations programmatically; raster-rendered representative times, colours, and checked the frontend and host regression suites. Live device/iPad swipe verification is still required.

## 0.5.0 — 2026-12-27

### Navigation and layout
- Removed the persistent settings gear, face-edit shortcut, home-indicator bar and temporary swipe hint from every live face.
- Swipe up from the bottom edge to open Apps; swipe down from the upper-right edge for Control Center. Keep horizontal face paging and long holds on the clock or empty space for the face gallery. Existing accessory quick taps and detail holds remain separate.
- Settings now enters as a full-page sliding workspace, with no redundant home button, history arrows or clock. Swipe down on its heading or up from its bottom edge to return to Apps; a text return action and keyboard shortcuts remain available.
- Rebuilt Settings as a responsive split workspace with independent scrolling, a bottom search dock, logical navigation sections, fixed-size text and icons, consistent spacing, and a compact drill-in view.
- Preserved live Home Assistant, inventory, photos, display, faces, apps, music, speaker, assistant, alerts, language and performance controls.
- Moved face colour, two-tone, style and layout selectors to right-hand vertical rails. Selected swatches expand within a highlighted ring; current styles/layouts remain highlighted. Preview and controls have separately calculated bounds. Refined confirmation and Automatic surfaces.

### Data
- Shared display profile is now stored atomically in the HA application's persistent `/data/homeview_os/profile.json`, not in browser storage. Authorized displays fetch it locally and share the same name and photo in Settings and Apps.
- Existing browser profiles migrate once if the HA profile is unset. A subsequently opened browser cannot overwrite an already initialized shared profile. Profile edits require the gateway nonce; image input is validated, normalized and stripped of metadata.
- Removed bundled fictional family/demo camera photos. Stock face wallpapers, live face artwork and user-imported photos are retained.

### Documentation and verification
- Added release notes in About, this app changelog and a dedicated design reference.
- Automated gateway and frontend checks cover profile storage/update/rejection, gestures, compact Settings, drawer, palettes and live accessory details.
- Physical iPad/HAOS deployment and final visual comparison remain to be verified on the target device.

## 0.4.2 — 2026-12-27
- Gesture routing: accessory holds open detail; clock/blank holds open the face gallery.
- Split accessory interaction, improved face preview geometry and independently persisted analog styles.
- Compact controls, appearance previews, display-profile editor and bottom search; the old profile was browser-local.

## 0.4.1 — 2026-12-27
- Expanded face palette including two-tone colours and analog/modular style options; improved modular preview corners, theme and face editing.

## 0.4.0 — 2026-12-27 (development baseline)
- Capability-driven Home Assistant accessory controls, detailed cards, and interaction improvements.

## 0.3.2 — 2026-12-27
- Face customization, face selection and widget configuration improvements.

## 0.3.1 — 2026-12-26
- Refined Apps layout, first-launch splash, settings and face interaction.

## 0.3.0 — 2026-12-26
- Local photo upload/library, dark appearance, readable menus and clock, centered drawer and branding.

## 0.2.0 — 2026-12-26
- HomeFrame local HA ingress gateway and supplied frontend baseline with live entity discovery and branding.
