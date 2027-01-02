# HomeMode – What's new

## 1.2.2

HomeMode brings playback, timers and Home Assistant alerts together at the top of your display. This update includes the changes since the public 1.0.0 release.

### Live activities and alerts

- Tap the compact Island to open playback controls with artwork and a straight seek bar. Artwork depends on what the player supplies.
- A separate circle shows a timer or notification. Tap the bell to read one alert at a time. Swipe or use the arrows to move between cards.
- View supported notification images, including HomeKit pairing QR codes, available updates and explicit restart requests. Closing a card leaves the original notification in Home Assistant. Restart requests are informational.
- Switch off the Island in **Settings → Display & Brightness** without interrupting music or timers.

### Shared displays and personalisation

- Choose the apps, rooms and controls guests can use in **Settings → Guest Mode**. Set an owner PIN to enforce restrictions. Without a PIN, this only limits the display.
- Resize widgets, group them into stacks and rearrange Control Centre.
- Tap a tile’s name in its controls or in Edit mode to rename it on this display. The Home Assistant entity keeps its original name.
- Try the green Analog face, coordinated colour palettes, softer hand shadows and dark app icons.
- Use **Display Protection** to shift the picture slightly every 2–5 minutes. Pixel Shift starts enabled and pauses during interaction.
- Enable **Depth Effect** on a compatible display to place the clock behind a subject in a photo. Processing runs locally. If the subject cannot be separated or obscures the time, the standard face remains available.

### Apps and setup

- Choose from 38 News feeds, filter by publisher and save stories. Tap **Done** to keep selections in this browser. Online feeds and images depend on publisher availability.
- Explore refreshed Music, Photos, Books and Reminders screens. Setup now opens with the HomeMode icon.
- Connection attempts time out and retry to help displays recover from interrupted sessions.

### Updating

Back up Home Assistant first. Update the existing repository installation in **Settings → Apps → HomeMode**, then reopen the panel and check **Settings → About** for 1.2.2. Keep your existing app and browser data. Local test installations follow a separate update path.

[HomeMode on GitHub](https://github.com/Nameless-monsta/HomeMode) · [Buy me a coffee](https://ko-fi.com/muller_a)

## 1.0.0

The first public release of HomeMode.

### Faces and customisation
- A collection of customisable analog, digital, Flow, Fade, photo, calendar, weather, modular and camera faces.
- Live previews, scroll-and-snap style and colour selectors, shape-aware selection outlines, and configurable widgets.
- Personal wallpapers, display appearance, Night Mode and touch navigation.

### Smart-home control
- Modular dashboards with live Home Assistant entities and scenes.
- Detailed controls for supported lights, climate, covers, fans, vacuums, cameras and other accessories.
- Flexible widget placement and capability-based controls.

### Apps
- TV, Soundscapes, Find My and News available in the app drawer by default.
- TV supports regional provider shortcuts, authorised personal media sources, and compatible Home Assistant media players.
- Soundscapes includes seven ambient recordings, animated backgrounds, playback controls, a sleep timer and a volume panel anchored to the speaker control.
- Browser recipe import, photo management, weather, timers, reminders and Home Assistant Assist.

### First-run experience
- Animated welcome screen with a centred swipe-up gesture.
- Guided setup for language, region, display profile, room and appearance.
- Introductory tips accessible from Settings.
- English (US/UK), French, German, Spanish and Italian language choices.

### Installation and compatibility
- HomeMode branding, custom sidebar icon and repository-based installation.
- Administrator access required through Home Assistant ingress.
- Local-first operation; internet-dependent integrations and services remain optional.
- Legacy iPad and Echo Show kiosk compatibility is a priority. Physical-device verification remains necessary.

Existing development installations: back up your app data and browser preferences before transitioning to the repository version.
