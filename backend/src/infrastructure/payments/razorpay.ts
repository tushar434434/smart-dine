import Razorpay from 'razorpay';
import { env } from '../../config/env';
import { verifyHmacSha256 } from '../../common/utils/crypto';

export const razorpayClient = new Razorpay({
  key_id: env.RAZORPAY_KEY_ID,
  key_secret: env.RAZORPAY_KEY_SECRET,
});

export function verifyRazorpayPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  signature: string
): boolean {
  const body = `${razorpayOrderId}|${razorpayPaymentId}`;
  return verifyHmacSha256(body, env.RAZORPAY_KEY_SECRET, signature);
}

export function verifyRazorpayWebhookSignature(rawBody: Buffer, signature: string): boolean {
  return verifyHmacSha256(rawBody, env.RAZORPAY_WEBHOOK_SECRET, signature);
}
