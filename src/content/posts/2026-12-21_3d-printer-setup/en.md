---
title: "My first 3D printer: a locked SD card and a runaway Benchy"
date: 2026-12-21T21:01:00Z
cover: /posts/3d-printer-setup-cover.webp
tags: [3d-printing, hardware, ender-3]
---
My Creality Ender-3 V3 SE prints nicely now. Getting there took one and a half hours of believing I had bricked it, and a first print that left the bed. The two fixes are small: unlock the SD card, and check the bed temperature.

## The best kind of problem

The printer was a birthday present from my wife (best wife). I wanted to print small gadgets, things for around the house, and parts for my NAS and PC setup.

I expected a quick setup, because large parts come pre-assembled. What I did not expect: no filament in the box. Since the printer was a surprise, I had not ordered any. So I had a brand new printer and nothing to print with.

## Assembly

![The assembled Creality Ender-3 V3 SE: black frame, spool holder on top, screen on the right](/posts/3d-printer-setup-printer.webp)

Assembly was easy. The one odd moment was the wide ribbon cable to the print head. Fiddling it into place felt so wrong that I watched a YouTube video to confirm that this is how it goes. It is.

Bed leveling was one run of the built-in calibration, and it worked. Loading filament was fine too, once I knew how far to push it into the print head.

## The firmware

With no filament and time to kill, I read forum threads. Many problems in them seemed to end with "a firmware update fixed it". So I updated to Creality's current firmware, 1.1.0, before printing a single thing. Just to be safe.

The screen came first: unpack the official download onto a microSD card, insert, done. No real problems.

Then the mainboard, with the full-size SD card. The printer showed a blue splash screen covered in dots and stayed there. 15 minutes. 20 minutes. I tried several times, with different names for the firmware file. Nothing.

Then I found a post: the SD card that comes with the printer is locked, and the update needs to write to it. The card has no label that tells you which switch position means locked, so I had no idea.

What worked:

1. Slide the lock switch on the SD card to the other position.
2. Rename the firmware file (I think I used `firmware.bin`) and make it the only file on the card.
3. Insert the card and switch the printer on.

The update then took about 15 seconds. The worrying before it took about an hour and a half.

## The first Benchy

The filament arrived. I started a Benchy, the little boat everyone prints first, in Creality Print, and walked away for five minutes.

![Failed first Benchy: the hull is printed, the cabin is a tangle of loose blue filament](/posts/3d-printer-setup-benchy-failed.webp)

When I came back, the boat had come off the bed and ended up underneath it. Getting it out from under there was the scariest moment of the whole setup.

The cause: the profile had set the bed to 30 °C. That is far too cold for PLA to stick. I found it by going through the settings and comparing them with what people recommend online.

## The second Benchy

I switched to OrcaSlicer. It has ready-made profiles for many filament brands, it is much easier to customise, and it feels far friendlier to use. My settings for SUNLU PLA+ are now 60 °C for the bed and 210 to 205 °C for the nozzle.

![Successful second Benchy in blue PLA, with cabin, roof and chimney intact](/posts/3d-printer-setup-benchy-good.webp)

The very next print came out like this. I was very happy with it.

## Since then

I have had some layer shifting on the y-axis. From what I read online it used to be much worse on this printer, and running the built-in calibration and leveling again from time to time has fixed it for me so far. If I learn more, I will write an update.

If you just got the same printer: **use the settings made for your filament, and check the bed temperature before you press print.** And flip that SD card switch.

There is also a Raspberry Pi 4 sitting next to the printer now, running OctoPrint. I really like how that setup turned out, so it gets its own article.

*The photos are my own, with the backgrounds cleaned up using Gemini.*
