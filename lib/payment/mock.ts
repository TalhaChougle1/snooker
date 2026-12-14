import { PaymentProvider } from "./interface";

let counter = 1;

export const mockPaymentProvider: PaymentProvider = {
  async createOrder(params) {
    const id = `MOCK_ORD_${counter++}`;
    return { orderId: id, providerRef: `MOCK_REF_${id}` };
  },

  async verifyPayment(params) {
    // Mock always succeeds; extract amount from providerRef metadata if needed
    // In real use, this would call the gateway's server-side verify API
    return { verified: true, amountPaise: 0 }; // 0 means "use whatever the server calculated"
  },

  async refund(params) {
    return { refundRef: `MOCK_REFUND_${counter++}` };
  },
};
