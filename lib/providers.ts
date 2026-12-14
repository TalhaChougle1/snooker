import { PaymentProvider } from "./payment/interface";
import { TableDevice } from "./device/interface";

// Payment provider
let _paymentProvider: PaymentProvider | null = null;
export function getPaymentProvider(): PaymentProvider {
  if (_paymentProvider) return _paymentProvider;
  const provider = process.env.PAYMENT_PROVIDER ?? "mock";
  if (provider === "mock") {
    const { mockPaymentProvider } = require("./payment/mock");
    _paymentProvider = mockPaymentProvider;
  } else {
    throw new Error(`Unknown payment provider: ${provider}`);
  }
  return _paymentProvider!;
}

// Table device
let _tableDevice: TableDevice | null = null;
export function getTableDevice(): TableDevice {
  if (_tableDevice) return _tableDevice;
  const device = process.env.TABLE_DEVICE ?? "simulator";
  if (device === "simulator") {
    const { simulatorDevice } = require("./device/simulator");
    _tableDevice = simulatorDevice;
  } else {
    throw new Error(`Unknown table device: ${device}`);
  }
  return _tableDevice!;
}
