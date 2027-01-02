<p align="center">
  <img src="docs/images/icon.png" width="96" alt="HomeMode icon">
</p>
<h1 align="center">HomeMode</h1>
<p align="center"><strong>Your home, at a glance.</strong></p>
<p align="center">A locally hosted, touch-first smart-home display for Home Assistant.</p>
<p align="center">
  <a href="https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FNameless-monsta%2FHomeMode"><img src="https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg" alt="Add to Home Assistant"></a>
  <a href="https://ko-fi.com/muller_a"><img src="https://img.shields.io/badge/Buy%20me%20a%20coffee-Ko--fi-FF5E5B?style=for-the-badge&amp;logo=ko-fi&amp;logoColor=white" alt="Buy me a coffee on Ko-fi"></a>
</p>
<p align="center"><strong>Version 1.2.2</strong> · Home Assistant OS · Local-first</p>

<p align="center"><img src="docs/images/flow.png" alt="HomeMode Flow clock on a tablet mock-up" width="100%"></p>

HomeMode gives a spare tablet, wall-mounted touchscreen or kiosk a dedicated purpose: a glanceable clock, a personal display and a central place to control your home. It uses the devices, scenes and services already available in Home Assistant, without requiring a separate HomeMode server or a cloud account.

## Make it yours

Choose a face, make it your own and swipe between your favourite views. Customise colours, typography, hands, backgrounds and available widgets directly from the display.

| Analog | Flow |
| --- | --- |
| ![Oversized analog clock](docs/images/analog.png) | ![Flow clock in indigo](docs/images/flow.png) |
| **Fade · slate** | **Fade · plum** |
| ![Embossed clock in slate](docs/images/fade-slate.png) | ![Embossed clock in plum](docs/images/fade-plum.png) |

The face collection also includes digital time displays, photo faces, weather, calendar, modular dashboards and camera views. Available controls vary by face.

### Customisation

Touch and hold a face to open the face gallery. Choose a design, then personalise it with the live preview and scroll-to-select controls.

| Choose a face | Edit a face |
| --- | --- |
| ![Face catalogue](docs/images/face-gallery.png) | ![Analog face customisation](docs/images/analog-customisation.png) |

### Your home at a glance

Home Modular brings everyday devices, scenes and information into a flexible widget grid. Tap for quick actions or touch and hold a supported accessory for its detailed controls.

![Home Modular display with thermostat, clock, blinds, scenes and lights](docs/images/home-modular.png)

![Lighting brightness at 50 percent](docs/images/lighting.png)

Depending on your Home Assistant integrations, HomeMode can control lights, switches, climate devices, covers, fans, vacuums, cameras and other supported accessories. Advanced controls are capability-based and may require entity mapping.

## Built-in apps

| App | What it does |
| --- | --- |
| Home | Browse and control Home Assistant rooms, devices and scenes. |
| Music | Browse and control media through compatible Home Assistant media players. |
| TV | Browse media, choose regional provider shortcuts and connect your own supported media libraries, including Plex, Jellyfin and Emby. |
| Soundscapes | Relax with seven locally stored ambient recordings, animated colour, play/pause, a timer and volume control. |
| Browser & recipes | Open web content where supported and import compatible recipes into a reading view. |
| Photos | Browse, upload and organise your photos and use them on display faces. |
| Weather | Current conditions and forecasts using available HA weather data. |
| Timers | Create, edit and manage countdown timers. |
| Reminders | Manage reminders using supported Home Assistant to-do entities. |
| News | Choose from 38 publisher feeds, follow sources and save stories. |
| Find My | View locations reported by configured Home Assistant trackers. |
| Calendar | View events from configured calendar entities. |
| Books and Podcasts | Browse compatible media sources where available. |
| Assist | Use a configured Home Assistant conversation and speech pipeline. |

Some functions require additional HA integrations, authorised media sources, internet access, browser permissions or compatible playback devices. The TV app does not provide subscriptions or bundled channels. Location tracking uses your HA entities, not a built-in commercial tracking network.

## A welcoming first start

![HomeMode first-run welcome screen](docs/images/hello.png)

Set up the display's language, appearance, profile and room. Follow the introductory tips to learn the gestures, then revisit Tips in Settings whenever you need them.

## Installation

### Requirements

- Home Assistant OS or a compatible Supervisor-managed installation with the Apps store.
- A Home Assistant **administrator** account, including on the display where HomeMode is opened. Standard non-administrator ingress access is not enabled in this release.
- A supported Home Assistant host architecture: aarch64 or amd64.
- A browser-equipped display that can reach your Home Assistant instance.
- Any Home Assistant integrations needed for the devices and optional apps you intend to use.

### Add HomeMode to Home Assistant

1. Back up your Home Assistant installation.
2. Use the **Add to Home Assistant** button at the top of this page. Alternatively, open **Settings → Apps → Install app → Repositories** and add the repository URL below.

   ```text
   https://github.com/Nameless-monsta/HomeMode
   ```

3. Locate **HomeMode** in the Apps store and install it.
4. Start HomeMode, select **Show in sidebar**, if offered, and choose **Open Web UI**.
5. Complete the first-run setup and choose your favourite face.

The repository route is a Home Assistant App repository, not a HACS dashboard card. No copied HA access token or public port is required. Container installation and updates can require internet access.

### Home Assistant sidebar icon

HomeMode uses a custom display-shaped icon. Follow the included sidebar instructions to register the icon module in Home Assistant's frontend configuration, then restart Home Assistant and reload the display. If the visual icon is missing, use Open Web UI while completing registration.

### Updating an existing local installation

If you previously installed a development ZIP, keep a backup of the existing app and its data before moving to the GitHub repository. Do not uninstall the local copy or clear browser storage until the repository installation and migration have been verified on your own Home Assistant instance. A local app and repository app may have separate persistent storage and settings.

## Display compatibility

| Display / platform | Status |
| --- | --- |
| Desktop Safari, Chrome and other modern browsers | Intended browser targets; individual capabilities depend on browser and HA version. |
| iPad, including 5th generation | Priority touch and legacy browser target. Physical devices and individual OS versions still need verification for 1.2.2. |
| Echo Show 5 / Echo Show 15 | Experimental kiosk targets, dependent on compatible kiosk/browser software. Administrator ingress, gestures and media should be verified on the actual device. |
| Other Android and touchscreen kiosks | Browser dependent; verify rendering, gesture support, audio and memory usage. |

The gallery uses tablet mock-ups populated with development screenshots. They illustrate the interface, not a claim of native iPadOS, Echo Show or device certification.

## Everyday gestures

| Gesture | Action |
| --- | --- |
| Swipe left or right | Move between faces. |
| Swipe up from the bottom | Open Apps or return from supported full-screen apps. |
| Swipe down from the upper-right | Open Control Center. |
| Touch and hold a face | Open face selection and customisation. |
| Touch and hold an accessory | Open detailed controls when available. |

Use Settings to change language, appearance, accent, wallpaper, Night Mode and display preferences. Language choices include English (US), English (UK), French, German, Spanish (Spain) and Italian.

## Privacy and connectivity

HomeMode accesses Home Assistant through its authenticated local ingress gateway. Core home controls and bundled clock faces are designed to work on your local network. External streaming, online news, websites and certain integration features depend on their own providers and connectivity. Display profiles and uploaded photos are stored through the local app or Home Assistant media storage. Some layout and appearance preferences are display-specific.

Use a trusted display and protect its Home Assistant administrator session. Never expose a shared administrative kiosk directly to the public internet.

## What's new in 1.2.2

Tap the Island to control playback or the separate bell to read Home Assistant alerts. Choose which controls guests can access, build widget stacks and give tiles local names. Photos can place the time behind the subject, and Pixel Shift gently moves the display while it sits idle.

[Full changelog](CHANGELOG.md) · [Update instructions](INSTALL.md)

## Credits

Special thanks to [Luke Vink](https://github.com/lukevink), [Neel Dedkawala](https://github.com/neeldedkawala), [Ricardo Fuentes](https://github.com/ricardofuentes-dev), [Muuri](https://github.com/haltu/muuri), [Phosphor Icons](https://phosphoricons.com/), [Inter](https://github.com/rsms/inter) and the Freesound contributors. Research references and individual recording credits are linked in the credits file.

HomeMode benefits from the work of independent developers, designers and sound recordists. Thank you to everyone whose freely shared work helped shape this project. See [Credits and third-party notices](CREDITS.md) for authors, upstream projects and licence information.

HomeMode is an independent project. It is not affiliated with or endorsed by Apple, Amazon or Home Assistant. Third-party product and service names identify the relevant platforms or integrations.

## Licence and community contributions

HomeMode is intended to be **source-available, free for noncommercial use**, under the [PolyForm Strict License 1.0.0](https://polyformproject.org/licenses/strict/1.0.0) with [additional permissions](ADDITIONAL_PERMISSIONS.md) for private modifications and contributions to the official project. The final grant is subject to clearance of the rights in the release.

You may customise your own installation locally and submit improvements to the official repository. Development branches and forks for pull requests are welcome. Independent distributions, rebranded releases and commercial reuse of protected HomeMode code, in whole or in part, are not authorised. Third-party licence rights, applicable law and GitHub platform rights remain unaffected.

- [Contribution guidelines](CONTRIBUTING.md)
- [Report a bug or suggest a feature](https://github.com/Nameless-monsta/HomeMode/issues)
- [Official releases](https://github.com/Nameless-monsta/HomeMode/releases)
- [Brand usage](TRADEMARKS.md)

## Support HomeMode

If HomeMode has helped you give a tablet or touchscreen a new purpose, you can support further development and testing.

[![Buy me a coffee on Ko-fi](https://img.shields.io/badge/Buy%20me%20a%20coffee-Ko--fi-FF5E5B?style=for-the-badge&logo=ko-fi&logoColor=white)](https://ko-fi.com/muller_a)

You can also help by sharing feedback, reporting reproducible bugs and suggesting improvements.
