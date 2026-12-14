export interface PaymentProvider {
  createOrder(params: {
    amountPaise: number;
    currency: "INR";
    reference: string;
    metadata?: Record<string, string>;
  }): Promise<{ orderId: string; providerRef: string }>;

  verifyPayment(params: {
    orderId: string;
    providerRef: string;
    signature?: string;
  }): Promise<{ verified: boolean; amountPaise: number }>;

  refund(params: {
    providerRef: string;
    amountPaise: number;
    reason: string;
  }): Promise<{ refundRef: string }>;
}
