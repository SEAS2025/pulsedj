/** Phone-friendly heart-rate sharing: BLE chest strap / band, manual BPM, watch-app paste. */

const HR_SERVICE = 0x180d;
const HR_MEASUREMENT = 0x2a37;

export function parseHeartRateMeasurement(value) {
  const flags = value.getUint8(0);
  const rate16 = (flags & 0x1) === 0x1;
  return rate16 ? value.getUint16(1, true) : value.getUint8(1);
}

export async function connectBluetoothHeartRate(onBpm) {
  if (!navigator.bluetooth) {
    throw new Error("Web Bluetooth is not available in this browser. Use Chrome on Android, or enter BPM manually.");
  }
  const device = await navigator.bluetooth.requestDevice({
    filters: [{ services: [HR_SERVICE] }],
    optionalServices: [HR_SERVICE],
  });
  const server = await device.gatt.connect();
  const service = await server.getPrimaryService(HR_SERVICE);
  const characteristic = await service.getCharacteristic(HR_MEASUREMENT);
  await characteristic.startNotifications();
  characteristic.addEventListener("characteristicvaluechanged", (event) => {
    const bpm = parseHeartRateMeasurement(event.target.value);
    if (Number.isFinite(bpm) && bpm >= 30 && bpm <= 220) onBpm(bpm, "ble");
  });
  device.addEventListener("gattserverdisconnected", () => {
    onBpm(null, "ble-disconnected");
  });
  return device;
}

export function startManualStream(getBpm, onSend, intervalMs = 5000) {
  return setInterval(() => {
    const bpm = Number(getBpm());
    if (!Number.isFinite(bpm) || bpm < 30 || bpm > 220) return;
    onSend(bpm, "manual");
  }, intervalMs);
}

export function parsePastedBpm(text) {
  const m = String(text || "").match(/\b(\d{2,3})\b/);
  if (!m) return null;
  const bpm = Number(m[1]);
  if (bpm < 30 || bpm > 220) return null;
  return bpm;
}
