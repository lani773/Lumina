# Feature Deep Dive: Edge Automation Engine

## Overview
Most smart home platforms (like Alexa or SmartThings) rely on "Cloud Automations." If a motion sensor detects movement, it sends a signal to the cloud, the cloud processes the rule, and sends a signal back to turn on the light. This causes latency and fails if the internet goes down.

ChromaCore utilizes an **Edge Automation Engine**. Rules defined in the UI are compiled directly into the C++ firmware, running locally on the microcontroller with zero latency.

## 1. Visual Rule Builder
Inside the Device Details view, users can add "Local Automations" to any sensor.
*   **Primary Condition:** e.g., `If value GREATER_THAN 50`
*   **Logic Operators:** Users can chain conditions using `AND` / `OR`.
*   **Secondary Condition:** e.g., `AND value LESS_THAN 80`
*   **Action:** Select a target module on the *same* microcontroller (e.g., `Relay 1`) and set its state (`1` for ON, `0` for OFF).

## 2. C++ Translation (Under the Hood)
When the user clicks "Generate Firmware", the `codeGenerator.ts` service translates these visual rules into highly optimized, non-blocking C++ code inside the `loop()` function.

**UI Rule:**
`If Motion > 0 AND Light < 30 -> Turn on Relay (Pin 4)`

**Generated C++:**
```cpp
if ((val_motion > 0) && (val_light < 30)) {
  digitalWrite(PIN_RELAY, HIGH);
}
```

## 3. Benefits of Edge Execution
*   **Zero Latency:** Lights turn on the exact millisecond motion is detected.
*   **100% Offline Reliability:** If the WiFi router crashes or the ISP goes down, the local automations continue to function perfectly.
*   **Reduced Cloud Load:** The server doesn't have to process millions of micro-events; it only receives state updates *after* the edge device has taken action.
