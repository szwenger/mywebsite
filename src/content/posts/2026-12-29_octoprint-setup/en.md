---
title: "OctoPrint on my Ender-3 V3 SE, and everything I added around it"
date: 2026-12-29T18:56:00Z
cover: /posts/octoprint-setup-cover.webp
tags: [3d-printing, octoprint, raspberry-pi, ender-3]
---
If you have a Creality Ender-3 V3 SE and want remote printing and more to customise, without flashing different firmware onto the printer: **use OctoPrint.** It runs on a Raspberry Pi 4 B (4 GB) mounted on the printer, and I send, schedule and watch prints from my PC or my phone.

![The Ender-3 V3 SE with printed side trays, LED light bar and webcam above the screen](/posts/octoprint-setup-printer.webp)

## Why

I wanted to send prints straight from my PC and configure things there. OctoPrint together with the OctoPod app does that, and it is a very good experience.

## The slow Pi that was not slow

I installed the OctoPi image with the Raspberry Pi Imager. At first I thought the Pi was dead, because OctoPrint was not reachable. After a long wait it was, and I started using it like that.

Everything stayed slow: SSH commands, uploading models, uploading G-code. Much later I had to power the Pi off to take the printer apart, and that is when I suspected the SD card. It was an old 32 GB one from my pile of very old cards. I bought a new 64 GB microSD card at a local store, flashed it, and moved my old settings over with Claude Code. Now it is buttery smooth.

Finding that was the part I enjoyed most. Troubleshooting that goes well is the best feeling.

## What I added

The light and the drybox are bought, and so is the cable sleeve. The other parts I printed.

- **Pi enclosure and screen holder** ([model](https://www.printables.com/model/1270900-raspberry-pi-4-case-for-ender-3-v3-se)): the Pi sits underneath the screen, hidden but close to the printer.
- **Screen cover** ([model](https://makerworld.com/en/models/1374972-ender-3-v3-se-ke-color-display-screen-cover#profileId-1422396), printed at 97 % scale): the printer's screen shows nothing useful while printing with OctoPrint, so I hide it.
- **Cable sleeve**: a basic woven one around the cable clutter coming out of the Pi.
- **LED light bar**: so I can see the print in the dark without keeping the room light on. Its cable runs down through one of the uprights into the base, as the manual shows, and connects directly to the main power. I had to more or less take the printer apart for that. The light now switches on with the printer, which is very handy when I start a print remotely.
- **Webcam holder** ([mount](https://www.printables.com/model/601492-ender-3-v3-se-camera-mount), [screw](https://www.printables.com/model/55771-tripod-screw)): holds a Logitech C615, so I can check on a print without standing in front of it.
- **Side storage** left and right of the bed ([model](https://www.printables.com/model/770857-ender-3-v3-se-ke-storage-box-with-sliding-lid)): for things I rarely use but that belong to the printer, like spare parts and lube.
- **SUNLU S1 Plus drybox**: it was the cheapest when I bought it, it lets me print straight out of it, and I had good experiences with SUNLU filament. For PETG I dry at 55 °C for at least 8 hours, usually overnight, and keep drying the next day while it prints.
- **Filament guides** from the drybox to the print head ([right side](https://makerworld.com/en/models/2411564-ender-3-v3-se-right-hand-filament-guide#profileId-2644129), [top](https://makerworld.com/en/models/2411601-ender-3-v3-se-top-filament-guide-centre#profileId-2644170), [roller](https://www.printables.com/model/876505-creality-ender-3-v3-se-filament-guide-roller)): the normal spool holder still works if I want to use it.

![The printer printing out of the SUNLU drybox next to it, the filament routed over the top of the frame](/posts/octoprint-setup-drybox.webp)

The drybox setup made a huge difference. I can print PETG without stringing now, which was my biggest hurdle when I started with it.

## Plugins

![OctoPrint dashboard during a PETG print: temperatures, progress, webcam and temperature graph](/posts/octoprint-setup-dashboard.webp)

- **Print Scheduler**: a must-have, see below.
- **Dashboard**, **UI Customizer**, **Slicer Thumbnails**, **PrintTimeGenius**: a nicer interface and better time estimates.
- **OctoPod**: for the app.
- **Camera Settings**: my webcam struggled with the strong light from above at first.
- **PSU Control**: powers the printer, see below.
- **Preheat Button**.
- **Calibration Tools**: I have not played with it much yet, but I plan to.

## Turning the printer on and off

The printer is plugged into a Tuya-based smart plug (a Teckin SP22). PSU Control does not talk to it directly: it calls a small Python script on the Pi that switches the plug on and off and reads its state, using the tinytuya library. The annoying part was getting the plug's key for that, which meant going through the Smart Life app and setting up Tuya's web access.

What I get from it:

- I can turn the printer on from anywhere.
- If it is off when a scheduled print is due, it gets switched on first.
- It turns itself off after 30 minutes of idling, once nozzle and bed are both below 50 °C.

PSU Control waits 15 seconds after powering on and then connects to the printer. That only happens when the plug is switched through PSU Control, so the scheduled start goes through it too and not straight to the plug.

## How a print goes now

1. Get a model from MakerWorld, Printables or Thingiverse, or make it in Blender.
2. Open the STL or 3MF in OrcaSlicer. I moved there from Creality Print.
3. Pick the printer profile, check for supports, orient, slice.
4. Print directly, or save the G-code and upload it to OctoPrint to start or schedule it.

I have a second printer profile called Night Mode. It limits X and Y to 500 mm/s² and 100 mm/s. Prints are quieter, and I have not had heavy layer shifting on the y-axis with it. With the faster default profile it still happens sometimes. With Print Scheduler I can start a long print in the morning and let it run all day, so my neighbours are not annoyed.

Away from home I reach OctoPrint through Tailscale, installed on the Pi.

At the beginning, mostly printing upgrades for the printer itself is normal, I think.

*The photos are my own, with the backgrounds cleaned up using AI.*
