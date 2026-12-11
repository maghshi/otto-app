// SMS notifications. Sign-in codes (OTP) are sent by Firebase Authentication, not from here.
// In the test environment the provider is "log": messages are written to the function logs, nothing is sent.
//
// TO GO LIVE: OTTO needs a registered sender name in Saudi Arabia (through the SMS provider, it takes
// a couple of weeks) and message templates approved by the provider. Then implement the provider's
// HTTP call in sendVia() from THEIR current API documentation and set SMS_PROVIDER in functions/.env.
// It is deliberately not implemented here: no provider has been chosen and their APIs were not verified.
import { logger } from 'firebase-functions';

export async function sendSms(to, text) {
  const provider = process.env.SMS_PROVIDER || 'log';
  if (provider === 'log') { logger.info('SMS (not sent — test mode)', { to, text }); return { sent: false }; }
  return sendVia(provider, to, text);
}
async function sendVia(provider, to, text) {
  logger.error('SMS provider not implemented', { provider, to, length: text.length });
  return { sent: false };
}
