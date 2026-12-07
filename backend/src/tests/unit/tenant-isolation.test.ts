import { describe, expect, it } from 'vitest';
import { verifyHmacSha256 } from '../../common/utils/crypto';
import crypto from 'crypto';

describe('Payment Signature Security', () => {
  it('verifies valid HMAC-SHA256 signatures and rejects tampered payloads', () => {
    const secret = 'test_secret_key';
    const payload = 'order_123|pay_456';
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');

    expect(verifyHmacSha256(payload, secret, sig)).toBe(true);
    expect(verifyHmacSha256('order_123|pay_999', secret, sig)).toBe(false);
  });
});
