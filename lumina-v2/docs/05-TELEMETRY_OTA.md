# Feature Deep Dive: Telemetry, Health & OTA Updates

## Overview
Managing a fleet of IoT devices requires constant monitoring. ChromaCore provides real-time visibility into the physical health of the microcontrollers and allows for seamless wireless updates.

## 1. Live Telemetry & Health Dashboard
The Device Details view features a "Live Telemetry" tab that displays critical metrics updated every few seconds via WebSockets/MQTT:
*   **Uptime:** Tracks how long the device has been running without a crash, watchdog reset, or power failure.
*   **RAM Usage:** Crucial for ESP32/ESP8266 devices. Memory leaks can cause heap exhaustion and crashes. Monitoring RAM allows developers to catch bad code before it causes a failure.
*   **WiFi RSSI:** Received Signal Strength Indicator (in dBm). Helps diagnose devices that are dropping offline due to poor router placement.
*   **Core Temperature:** Monitors the internal CPU temperature of the microcontroller to prevent thermal throttling or hardware damage.

## 2. Live Serial Monitor
*   Traditionally, debugging an Arduino requires plugging it into a PC via USB to view the Serial Monitor.
*   ChromaCore simulates a remote Serial Monitor. The device publishes its `Serial.print()` logs to a dedicated MQTT topic (`chromacore/logs/{device_id}`).
*   The UI subscribes to this topic and displays a scrolling, terminal-like interface showing boot sequences, sensor reads, and network connection attempts in real-time.

## 3. Over-The-Air (OTA) Firmware Updates
*   **The Problem:** Updating firmware usually requires physical access to the device to plug in a USB cable. This is impossible if the device is installed in a ceiling or deployed in another city.
*   **The Solution:** The "OTA Updates" tab allows users to drag-and-drop a compiled `.bin` file into the browser.
*   **The Process:** 
    1. The UI uploads the `.bin` to the backend.
    2. The backend sends an MQTT command to the device: `UPDATE_AVAILABLE: <url>`.
    3. The ESP32 downloads the binary directly from the URL, writes it to its secondary OTA partition, swaps the boot partition, and restarts.
    4. The UI displays a progress bar during this process.
