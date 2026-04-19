# Feature Deep Dive: Hardware Modules & Signal Processing

## Overview
ChromaCore abstracts the complexity of wiring and coding electronic components. The Hardware Modules feature allows users to visually attach sensors, relays, and displays to their microcontroller.

## 1. Visual Pin Assignment
*   Instead of typing pin numbers and hoping they don't conflict, the UI provides a visual grid of available GPIO pins for the specific microcontroller (e.g., ESP32).
*   **Conflict Prevention:** Pins already assigned to other modules are greyed out and disabled, making it impossible to accidentally assign two sensors to the same pin.

## 2. Quick Templates
To speed up configuration, the system includes presets for common IoT hardware:
*   **DHT22:** Auto-configures as a Temperature/Humidity sensor, sets units to `°C`, and applies a Moving Average filter.
*   **HC-SR04:** Auto-configures as an Ultrasonic distance sensor, applies the speed-of-sound multiplier (`0.0343`), and adds a Kalman filter.
*   **Standard Relay:** Auto-configures as a digital output.

## 3. Advanced Sensor Calibration
Raw analog/digital data from cheap sensors is often noisy or uncalibrated. ChromaCore provides professional DSP (Digital Signal Processing) tools directly in the UI:
*   **Multiplier & Offset:** Applies linear calibration `(Raw Value * Multiplier) + Offset`. Perfect for converting analog voltage readings into real-world units (e.g., converting 0-4095 ADC values to 0-100% moisture).
*   **Hysteresis:** Prevents "bouncing" or rapid toggling when a sensor value hovers exactly on a threshold.

## 4. Digital Signal Filters
Users can select C++ filters to be compiled into the firmware:
*   **Moving Average:** Smooths out random noise by averaging the last `N` readings (Window size configurable).
*   **Low-Pass Filter:** Ignores sudden, high-frequency spikes (e.g., a shadow briefly passing over a light sensor).
*   **Kalman Filter:** Advanced predictive filtering, excellent for distance sensors (HC-SR04) or IMUs.
