# Feature Deep Dive: Device Management & Provisioning

## Overview
The Device Management system is the core registry of the ChromaCore platform. It handles the lifecycle of physical microcontrollers (ESP32, ESP8266) from initial registration to decommissioning.

## 1. Device Registration
When an Admin adds a new device via the dashboard:
1.  **ID Generation:** The system generates a unique, collision-resistant `Device ID`.
2.  **Secret Key Generation:** A cryptographically secure `Secret Key` is generated. This key is embedded into the firmware and is used by the device to authenticate with the MQTT broker.
3.  **Network Config:** The Admin inputs the target WiFi SSID and Password, which are also embedded into the compiled firmware.

## 2. The Device Dashboard
The Admin Dashboard provides a high-level overview of all registered hardware:
*   **Glassmorphism Cards:** Displays the device name, IP address, and a pulsing "Online/Offline" indicator.
*   **Quick Actions:** Buttons to open Device Settings, trigger the Firmware Compiler, or Delete the device.
*   **Metadata:** Shows the Secret Key (masked by default in production) and the total number of attached hardware modules.

## 3. Device Details View (The Deep Dive)
Clicking on a device opens a comprehensive management interface with three main tabs:
*   **Hardware Modules:** For configuring physical pins and sensors (See `03-HARDWARE_MODULES.md`).
*   **Live Telemetry & Health:** For monitoring device stability (See `05-TELEMETRY_OTA.md`).
*   **OTA Updates:** For wireless flashing.

## 4. Security & Isolation
Each device operates in an isolated context. The MQTT broker uses ACLs (Access Control Lists) to ensure that `Device A` can only publish/subscribe to topics starting with `chromacore/deviceA/`. It cannot intercept messages intended for `Device B`.
