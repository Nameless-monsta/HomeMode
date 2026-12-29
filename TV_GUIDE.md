# HomeMode TV

Open TV in Apps. Use the TV settings to configure your sources.

## Streaming providers

Choose a TV provider region under TV Settings. International providers remain available, and All regions exposes the entire directory. Disable unwanted cards or star favourites. Provider cards open the official websites in a new browser tab or the associated installed application if supported by the device. Geographic availability, login, subscriptions and DRM remain with the provider. HomeMode does not bypass restrictions, bundle channels or provide streaming subscriptions.

## Personal media

In TV Settings choose Add source.
- Website/custom provider — enter an existing media portal's URL. HomeMode opens that website.
- Jellyfin or Emby — enter the server's base URL (including an existing reverse-proxy path if required). Enter a media server user ID and access token on the Library connection screen. Browse the authenticated user's folders and play compatible videos. If the server uses a specific Emby base path such as /emby, include it.
- Plex — enter the Plex server address, for example https://your-server:32400. Enter your own Plex access token. Browse movie and TV show sections and direct-play an accessible media part. The server's web app remains a fallback.
- M3U playlist — enter the URL of a playlist that you are authorised to use. Alternatively, import a local M3U file under Live TV; file imports remain available until the HomeMode page reloads. Groups and titles come from the playlist.
- Direct video or live stream — enter a compatible MP4, WebM, HLS or other browser-supported media URL, or use Play a link.

Private-server browsing and remote playlist downloads are made directly from the browser. Your server needs to permit the HomeMode origin through CORS and needs a reachable HTTPS URL if HomeMode runs on HTTPS. Tokens entered in connection forms stay only in the current page's JavaScript memory. Saved source addresses are local browser preferences (URLs with embedded playlist/stream query credentials will be stored on that display, so treat them as sensitive). Disconnect clears the session token. The add-on does not forward its Supervisor token or proxy arbitrary user addresses.

The Home Assistant media library also exposes browseable media-player integrations. Select a compatible HA playback output in TV Settings. Media-source playback is delegated to Home Assistant. Direct streams use the browser's own media engine. Safari generally supports native HLS. Browsers without native HLS can offer an HA playback output for manifest URLs ending in .m3u8. Codec, subtitle, and transcoding support depend on the server and browser; native tvOS playback engines, DVR, XMLTV and multiview are outside this release. The private-server website is available if direct playback or browser CORS fails.

This update expands the gateway Content Security Policy's image, media and connection directives to HTTP(S) to permit user-selected browser-direct sources. Scripts and embedded frames remain restricted to the existing same-origin policy. The gateway has no new arbitrary URL-fetch endpoint.

## Reference projects

- [Rivulet](https://github.com/l984-451/Rivulet) — multi-source media and TV client, PolyForm Noncommercial 1.0.0.
- [APL TV](https://github.com/Knikt/APL-TV) — configurable regional and playlist-centric player, PolyForm Strict 1.0.0.
- [Strimr](https://github.com/wunax/strimr) — multi-server Plex and Jellyfin client, GPL-3.0.

The applications are functional design references. HomeMode TV was written in its existing JavaScript/CSS stack without copying their source, UI artwork, or playback engines.

## Validation

The included test fixtures exercise regional provider filtering, source persistence, playlist parsing and validation, Plex/Jellyfin/Emby mock API responses, direct media URL restrictions, and TV navigation and source creation. Test live credentials, CORS, playback formats, and the display's real browser before deployment.

## v0.8.6 development update: the Apple TV screen (review build)

The TV app keeps its data layer (regional provider catalogue, personal servers, in-memory tokens, M3U import, direct streams, Home Assistant libraries and playback outputs) and replaces its screen with the layout of the Apple TV app:

- **Header**: the TV identity at the upper left and the current time at the upper right; once the page scrolls, the identity becomes a floating pill. A small centred pill switches between **Home, Movies, TV Shows, Live TV, Library, Search and Settings**; a **Remote** button appears when Home Assistant has an Apple TV (`remote.*`) device.
- **Home**: *Now Playing* (what a Home Assistant media player is playing, with play/pause), **Continue Watching** as a two-column grid of landscape cards with a play mark, a progress bar, season/episode or year and length, and the remaining time; **Top 10 TV Shows** and **Top 10 Movies** as ranked three-column grids with large numerals; **Recently Added**; the local **Watchlist**; **Your libraries**; **Watch on** (the regional providers). Every row comes from the home's own media: Plex, Jellyfin, Emby and Home Assistant libraries. Apple publishes no viewing-history API, so Continue Watching is built from server resume positions (`viewOffset` / `PlaybackPositionTicks`) and Home Assistant now-playing positions; nothing is shown when none exist.
- **Shows** open an **episodes sheet** (glass rows with a thumbnail, title and length; seasons descend; watched items carry a check). Films and episodes play in-app with the VideoChrome player (10-second skips, play/pause, scrubber with elapsed and remaining time, title, ellipsis menu), or on a Home Assistant media player chosen from the output sheet.
- **Settings** are inset groups: Appearance (dark/light/system and glass finish), Country or Region (automatic, following the display's language and time zone, or a region), Preferred Content Provider, Metadata Provider (library metadata only — HomeMode never contacts a metadata service), Default Playback Device, Private Media Servers (add, edit, connect with a token, test the connection, choose libraries), and Provider Priority (order and visibility).
- **Apple TV remote**: with an Apple TV integrated in Home Assistant, the Remote sheet sends `remote.send_command` (directional pad, select, menu, back, play/pause, home, volume) to the chosen device and shows its power state and active app. This is the only `remote` service HomeMode's gateway forwards.
- Adapters now also read each item's rating (`audienceRating`, `userRating`, `CommunityRating`) and date added (`addedAt`, `DateCreated`) so the rankings and Recently Added are real; nothing is hard-coded.
- Keyboard: Escape goes back, closes a sheet or closes the app. Compact and portrait displays use one or two columns.

## Validation

The tests under `tests/` cover the adapters (regional filtering, source persistence, playlist parsing, Plex/Jellyfin/Emby responses, direct media URL restrictions) and the screen (Now Playing, Continue Watching progress and remaining time, ranked grids from real items, the episodes sheet, search, settings, the private-server flow and the remote). Test live credentials, CORS, playback formats, Apple TV command names and the display's real browser before deployment.
