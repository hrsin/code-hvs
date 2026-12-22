---
title: Custom 6-Layer Mixed-Signal ECU
slug: six-layer-ecu
summary: Consolidated 5+ 2-layer PCBs into one 6-layer board, migrating Arduino Mega to STM32H753 for 20x faster processing and 8x faster inter-node transfer.
role: Lead, Embedded Systems & Driverless Team
category: [embedded, hardware, pcb]
stack: [STM32H753, CAN FD, USB FS, 2.4 GHz, LoRa, 6-layer mixed-signal PCB]
metrics:
  - { value: 20x, label: ECU processing, headline: 1 }
  - { value: 8x, label: faster inter-node data transfer }
  - { value: 5+ → 1, label: 2-layer PCBs consolidated into one 6-layer board }
featured: true
order: 1
visibility: public
card:
  name: 6-Layer ECU
  kind: Embedded · Hardware
  tagline: 5+ 2-layer PCBs consolidated into one 6-layer board, built around an STM32H753.
  tags: [STM32H753, CAN FD, USB FS, 2.4 GHz]
  visual: board
  demo: 5+ separate boards, brought together into one with six layers.
  accent: '#7fb2ff'
---

## Problem

The team's electronics were spread across 5+ separate 2-layer PCBs built around an Arduino Mega.

TODO(owner): What was failing or limiting with the old setup (wiring, noise, speed, weight, reliability)?

## Approach

Consolidated 5+ 2-layer PCBs into a single 6-layer mixed-signal PCB, migrating from Arduino Mega to STM32H753 and integrating CAN FD, USB FS, 2.4 GHz, and LoRa.

Standardized ECU hardware–firmware interfaces and integration reviews across the custom ECU and embedded software stack.

TODO(owner): What was the layer stack-up? How did you separate analog and digital grounds? Which EDA tool (Altium?) did you use? Did the firmware use an RTOS, and which one?

## Architecture

TODO(owner): Add a block diagram: MCU, power, CAN FD transceivers, USB FS, 2.4 GHz and LoRa radios. What was the CAN FD bitrate (nominal / data)? What is each radio used for?

## Results

- 20x faster processing.
- 8x faster inter-node data transfer.
- Reduced cross-team integration issues across the custom ECU and embedded software stack.

TODO(owner): How was the 20x / 8x measured (benchmark, baseline)? Board photos or renders for the gallery?

## What I learned

TODO(owner): One or two lessons from the board bring-up (e.g., what you would change in rev 2).
