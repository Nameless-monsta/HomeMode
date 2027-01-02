window.RW.translations = {
  "Solid colors": "Solid colours",
  "Opens its full page, with brightness and color.": "Opens its full page, with brightness and colour.",
  "A short list for color next spring.": "A short list for colour next spring.",
  "Control Center": "Control Centre",
  "Customize": "Customise",
  "Customize Faces": "Customise Faces",
  "Add, remove and reorder faces, and change their colors and widgets.": "Add, remove and reorder faces, and change their colours and widgets.",
  "Colors": "Colours",
  "Color": "Colour"
};

// Face catalogue copy uses regional spelling.
window.RW.translations["Explore moving fields of color and sculpted glass numerals. Choose a palette and finish."] = "Explore moving fields of colour and sculpted glass numerals. Choose a palette and finish.";
window.RW.translations["Place your favorite home controls and scenes on a personal wallpaper."] = "Place your favourite home controls and scenes on a personal wallpaper.";
window.RW.translations["A softly carved dial reveals marks through a traveling light. Choose the dial, sweep and colors."] = "A softly carved dial reveals marks through a travelling light. Choose the dial, sweep and colours.";
window.RW.translations["See the month at a glance, or make the current date the center of the display."] = "See the month at a glance, or make the current date the centre of the display.";
window.RW.translations["Customize the dial, numerals, hands and accent colors independently."] = "Customise the dial, numerals, hands and accent colours independently.";
// Soundscapes (procedural ambience app)
window.RW.translations["Ocean waves"] = "Ocean waves";
window.RW.translations["Night wind"] = "Night wind";
window.RW.translations["White noise"] = "White noise";
window.RW.translations["Pink noise"] = "Pink noise";
window.RW.translations["Brown noise"] = "Brown noise";
window.RW.translations["Soundscapes"] = "Soundscapes";
window.RW.translations["Stop all"] = "Stop all";
window.RW.translations["Sleep timer"] = "Sleep timer";
window.RW.translations["15 min"] = "15 min";
window.RW.translations["30 min"] = "30 min";
window.RW.translations["45 min"] = "45 min";
window.RW.translations["60 min"] = "60 min";
window.RW.translations["This browser cannot play sound."] = "This browser cannot play sound.";
window.RW.translations["Steady rainfall"] = "Steady rainfall";
window.RW.translations["Rain with distant thunder"] = "Rain with distant thunder";
window.RW.translations["Rolling surf"] = "Rolling surf";
window.RW.translations["Leaves and birds"] = "Leaves and birds";
window.RW.translations["A crackling fire"] = "A crackling fire";
window.RW.translations["Wind over open ground"] = "Wind over open ground";
window.RW.translations["Even, full spectrum"] = "Even, full spectrum";
window.RW.translations["Soft, balanced"] = "Soft, balanced";
window.RW.translations["Deep and warm"] = "Deep and warm";
window.RW.translations["Add to"] = "Add to";
window.RW.translations["Remove from"] = "Remove from";
/* HomeMode initial setup, Tutorial, Soundscapes, Safari and TV */
window.RW.translations["Favourites"] = "Favourites";
// HomeMode 089
;(function(t,a){Object.keys(a).forEach(function(k){t[k]=a[k];});})(window.RW.translations,{
  "Color": "Colour",
  "Colors": "Colours",
  "Customize": "Customise",
  "Customize face": "Customise face",
  "Customize Faces": "Customise Faces",
  "Control Center": "Control Centre",
  "Open Control Center": "Open Control Centre",
  "Favourites": "Favourites"
});

/* HomeMode 1.1.0: Display Protection (Pixel Shift) */
;(function(t,a){Object.keys(a).forEach(function(k){t[k]=a[k];});})(window.RW.translations,{
  "Display Protection": "Display Protection",
  "Pixel Shift": "Pixel Shift",
  "Amount": "Amount",
  "Interval": "Interval",
  "Automatic": "Automatic",
  "Subtle": "Subtle",
  "Standard": "Standard",
  "Enhanced": "Enhanced",
  "Recommended for displays that stay on for hours.": "Recommended for displays that stay on for hours.",
  "Pixel Shift gently moves the display by a few pixels every few minutes. This may help reduce image retention when the same screen stays on for long periods.": "Pixel Shift gently moves the display by a few pixels every few minutes. This may help reduce image retention when the same screen stays on for long periods.",
  "Moves the whole picture by the chosen amount, in screen points (a pair of device pixels on a Retina display), at a random 2 to 5 minute interval. It waits while a finger is down, something is edited or typed, then carries on.": "Moves the whole picture by the chosen amount, in screen points (a pair of device pixels on a Retina display), at a random 2 to 5 minute interval. It waits while a finger is down, something is edited or typed, then carries on.",
  "This may help reduce image retention when the same screen stays on for long periods. It cannot prevent burn-in.": "This may help reduce image retention when the same screen stays on for long periods. It cannot prevent burn-in.",
  "Reduce Motion is on, so each move is a single step.": "Reduce Motion is on, so each move is a single step."});

/* HomeMode 1.1.0: tile names */
;(function(t,a){Object.keys(a).forEach(function(k){t[k]=a[k];});})(window.RW.translations,{
  "Rename ": "Rename ",
  "Tile name": "Tile name",
  "Clear": "Clear",
  "Use original name": "Use original name",
  "Rename": "Rename"});

/* HomeMode 1.1.0: Depth Effect (the Photos face) */
;(function(t,a){Object.keys(a).forEach(function(k){t[k]=a[k];});})(window.RW.translations,{
  "Original": "Original",
  "Depth Effect": "Depth Effect"});


/* 1.2.0 WIP2 (iPadOS 15 connection investigation): the recovery panel and its reasons */
Object.assign(window.RW.translations, {
  "Can't reach Home Assistant": "Can't reach Home Assistant",
  "This display could not reach the HomeMode add-on.": "This display could not reach the HomeMode add-on.",
  "This browser could not open the connection to the add-on.": "This browser could not open the connection to the add-on.",
  "The connection opened, but Home Assistant did not sign in.": "The connection opened, but Home Assistant did not sign in.",
  "Home Assistant connected, but the first data did not arrive.": "Home Assistant connected, but the first data did not arrive.",
  "The connection is still being retried in the background.": "The connection is still being retried in the background.",
  "HomeMode keeps retrying in the background.": "HomeMode keeps retrying in the background.",
  "Copy Diagnostics": "Copy Diagnostics",
  "Diagnostics": "Diagnostics",
  "Diagnostics copied": "Diagnostics copied",
  "This browser could not open the connection": "This browser could not open the connection"
});

/* 1.2.0 WIP2: shared with every locale so the recovery panel is fully translated */
Object.assign(window.RW.translations, {
  "Retry": "Retry",
  "Reload": "Reload"
});

/* 1.2.0 WIP2.1: the recovery panel after a sustained outage following earlier success */
Object.assign(window.RW.translations, {"Connection lost": "Connection lost"});


/* 1.2.0 WIP2.1: Guest Mode UI — Control Centre entry, PIN pad, exits */
Object.assign(window.RW.translations, {
  "Guest Mode": "Guest Mode",
  "Put this display into Guest Mode?": "Put this display into Guest Mode?",
  "Exit Guest Mode": "Exit Guest Mode",
  "OK": "OK",
  "Current owner PIN": "Current owner PIN",
  "Choose a PIN": "Choose a PIN",
  "Wrong PIN. Try again.": "Wrong PIN. Try again.",
  "Checking…": "Checking…",
  "Display profile": "Display profile"
});

/* 1.2.0 WIP2.1: the News app — picker, tabs, states, times */
Object.assign(window.RW.translations, {
  "Choose Publishers": "Choose Publishers",
  "Search publishers": "Search publishers",
  "No publishers match": "No publishers match",
  "selected": "selected",
  "Done": "Done",
  "Manage Sources": "Manage Sources",
  "Today": "Today",
  "Following": "Following",
  "Saved": "Saved",
  "Save story": "Save story",
  "Just now": "Just now",
  "min ago": "min ago",
  "h ago": "h ago",
  "d ago": "d ago",
  "Updated": "Updated",
  "Showing the last headlines fetched — a publisher or the connection is unavailable.": "Showing the last headlines fetched — a publisher or the connection is unavailable.",
  "Nothing saved yet. Tap the star on a story to keep it here.": "Nothing saved yet. Tap the star on a story to keep it here.",
  "Choose publishers in Manage Sources.": "Choose publishers in Manage Sources.",
  "No headlines yet. Choose publishers in Manage Sources.": "No headlines yet. Choose publishers in Manage Sources.",
  "Choose publishers in the News app.": "Choose publishers in the News app.",
  "All": "All",
  "Languages": "Languages",
  "Regions": "Regions",
  "World": "World",
  "UAE & Middle East": "UAE & Middle East",
  "Business": "Business",
  "Technology": "Technology",
  "Sport": "Sport",
  "Science": "Science",
  "International": "International",
  "UAE": "UAE",
  "Middle East": "Middle East"
});
Object.assign(window.RW.translations, {"Tesla": "Tesla", "Tesla Studio": "Tesla Studio", "Tesla Fleet entities": "Tesla Fleet entities", "Tap Vehicles to switch or manage.": "Tap Vehicles to switch or manage.", "No Tesla vehicle found": "No Tesla vehicle found", "Discover vehicles from the Tesla Fleet integration in Home Assistant, or map one by its entity prefix in Vehicles.": "Discover vehicles from the Tesla Fleet integration in Home Assistant, or map one by its entity prefix in Vehicles.", "Found in Home Assistant": "Found in Home Assistant", "found in Home Assistant": "found in Home Assistant", "Manual mapping": "Manual mapping", "Entity prefix, e.g. model_3": "Entity prefix, e.g. model_3", "Vehicles": "Vehicles", "Active": "Active", "Make active": "Make active", "Remove": "Remove", "Status": "Status", "Controls": "Controls", "Charging": "Charging", "Asleep or offline": "Asleep or offline", "Stale data": "Stale data", "Plugged in": "Plugged in", "Plugged in, not charging": "Plugged in, not charging", "Not charging": "Not charging", "Locked": "Locked", "Unlocked": "Unlocked", "Open": "Open", "Closed": "Closed", "Battery": "Battery", "Charge limit": "Charge limit", "Inside": "Inside", "Outside": "Outside", "Climate": "Climate", "Off": "Off", "on": "on", "Doors": "Doors", "Windows": "Windows", "Charge port": "Charge port", "Last updated": "Last updated", "updated": "updated", "Studio face": "Studio face", "Paint": "Paint", "Viewing angle": "Viewing angle", "Scene": "Scene", "Day": "Day", "Night": "Night", "Automatic": "Automatic", "Front": "Front", "Front right": "Front right", "Rear": "Rear", "Guest Mode keeps the vehicle hidden.": "Guest Mode keeps the vehicle hidden.", "Read-only": "Read-only", "Owner controls are on": "Owner controls are on", "Owner controls are off by default. Turn them on to act on the car from this display.": "Owner controls are off by default. Turn them on to act on the car from this display.", "Each command asks for confirmation and is sent once — never retried.": "Each command asks for confirmation and is sent once — never retried.", "Enable owner controls": "Enable owner controls", "Disable owner controls": "Disable owner controls", "Yes": "Yes", "No": "No", "Trunk": "Trunk", "Frunk": "Frunk", "Tire pressure": "Tire pressure", "Start charging": "Start charging", "Stop charging": "Stop charging", "Lock": "Lock", "Unlock": "Unlock", "Open charge port": "Open charge port", "Close charge port": "Close charge port", "Seat heater": "Seat heater", "Low": "Low", "Flash lights": "Flash lights", "Honk horn": "Honk horn", "Power": "Power", "Energy added": "Energy added", "Charge rate": "Charge rate", "Target": "Target", "Finishes": "Finishes", "finishes": "finishes", "Move to the Tesla face when charging starts, and back when it finishes": "Move to the Tesla face when charging starts, and back when it finishes", "Map a vehicle in the Tesla app.": "Map a vehicle in the Tesla app.", "Parked": "Parked", "Start charging?": "Start charging?", "Stop charging?": "Stop charging?", "Raise the charge limit to 90%?": "Raise the charge limit to 90%?", "Lock the vehicle?": "Lock the vehicle?", "Unlock the vehicle?": "Unlock the vehicle?", "Open the charge port?": "Open the charge port?", "Close the charge port?": "Close the charge port?", "Turn on the seat heater?": "Turn on the seat heater?", "Flash lights?": "Flash lights?", "Honk horn?": "Honk horn?", "Never woken or polled by this display: updates arrive with Home Assistant's own state changes.": "Never woken or polled by this display: updates arrive with Home Assistant's own state changes."});
Object.assign(window.RW.translations, {"Batteries": "Batteries", "No battery devices": "No battery devices", "devices": "devices", "more": "more", "Small": "Small", "Large": "Large", "Widget stack": "Widget stack", "Stack": "Stack", "Unstack": "Unstack", "Rotate pages automatically": "Rotate pages automatically", "Move up": "Move up", "Move down": "Move down", "Previous": "Previous", "Next": "Next", "Play or pause": "Play or pause", "No hourly forecast": "No hourly forecast"});

Object.assign(window.RW.translations,{"Island": "Island", "Show playback, charging and timers above the clock.": "Show playback, charging and timers above the clock.", "Could not save changes": "Could not save changes", "Unable to load publishers": "Unable to load publishers", "Read full story": "Read full story", "Category": "Category", "No saved stories": "No saved stories", "Show More": "Show More", "Regions": "Regions"});
