import { AwsClient } from "aws4fetch";

/**
 * Email and SMS providers. Both talk plain HTTPS (fetch), so they work on a
 * Node server and on Cloudflare Workers.
 *
 * EMAIL_PROVIDER: "log" (default; nothing leaves the server, the message is kept
 *   for viewing in Admin → Notifications) or "ses" (Amazon SES, covered by the
 *   AWS Business Associate Addendum when you accept it in AWS Artifact).
 * SMS_PROVIDER: "off" (default), "log", or "twilio" (Twilio needs its Security or
 *   Enterprise Edition before it will sign a BAA).
 */
export type MessagingEnv = Partial<
  Record<
    | "EMAIL_PROVIDER"
    | "EMAIL_FROM"
    | "AWS_SES_REGION"
    | "AWS_SES_ACCESS_KEY_ID"
    | "AWS_SES_SECRET_ACCESS_KEY"
    | "AWS_SES_CONFIGURATION_SET"
    | "SMS_PROVIDER"
    | "TWILIO_ACCOUNT_SID"
    | "TWILIO_AUTH_TOKEN"
    | "TWILIO_MESSAGING_SERVICE_SID",
    string
  >
>;

export type SendResult = { ok: true; provider: string; id?: string } | { ok: false; provider: string; error: string; retry: boolean };
type FetchLike = (req: Request) => Promise<Response>;

export const emailProvider = (env: MessagingEnv) => (env.EMAIL_PROVIDER ?? "log").toLowerCase();
export const smsProvider = (env: MessagingEnv) => (env.SMS_PROVIDER ?? "off").toLowerCase();

export async function sendEmail(
  env: MessagingEnv,
  msg: { to: string; subject: string; text: string; html: string },
  doFetch: FetchLike = (r) => fetch(r),
): Promise<SendResult> {
  const provider = emailProvider(env);
  if (provider === "log") return { ok: true, provider: "log" };
  if (provider !== "ses") return { ok: false, provider, error: `Unknown EMAIL_PROVIDER "${provider}"`, retry: false };
  if (!env.AWS_SES_ACCESS_KEY_ID || !env.AWS_SES_SECRET_ACCESS_KEY || !env.AWS_SES_REGION || !env.EMAIL_FROM) {
    return { ok: false, provider, error: "Amazon SES settings are missing (see docs/NOTIFICATIONS.md).", retry: false };
  }
  const aws = new AwsClient({ accessKeyId: env.AWS_SES_ACCESS_KEY_ID, secretAccessKey: env.AWS_SES_SECRET_ACCESS_KEY, service: "ses", region: env.AWS_SES_REGION });
  const body = {
    FromEmailAddress: env.EMAIL_FROM,
    Destination: { ToAddresses: [msg.to] },
    Content: {
      Simple: {
        Subject: { Data: msg.subject, Charset: "UTF-8" },
        Body: { Text: { Data: msg.text, Charset: "UTF-8" }, Html: { Data: msg.html, Charset: "UTF-8" } },
      },
    },
    ...(env.AWS_SES_CONFIGURATION_SET ? { ConfigurationSetName: env.AWS_SES_CONFIGURATION_SET } : {}),
  };
  const req = await aws.sign(`https://email.${env.AWS_SES_REGION}.amazonaws.com/v2/email/outbound-emails`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return finish(provider, await safeFetch(doFetch, req), (j) => j?.MessageId);
}

export async function sendSms(env: MessagingEnv, msg: { to: string; body: string }, doFetch: FetchLike = (r) => fetch(r)): Promise<SendResult> {
  const provider = smsProvider(env);
  if (provider === "log") return { ok: true, provider: "log" };
  if (provider === "off") return { ok: false, provider, error: "Text messages are turned off (SMS_PROVIDER=off).", retry: false };
  if (provider !== "twilio") return { ok: false, provider, error: `Unknown SMS_PROVIDER "${provider}"`, retry: false };
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_MESSAGING_SERVICE_SID) {
    return { ok: false, provider, error: "Twilio settings are missing (see docs/NOTIFICATIONS.md).", retry: false };
  }
  const to = msg.to.replace(/\D/g, "");
  const form = new URLSearchParams({ To: `+1${to.slice(-10)}`, MessagingServiceSid: env.TWILIO_MESSAGING_SERVICE_SID, Body: msg.body });
  const req = new Request(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
    method: "POST",
    headers: { authorization: `Basic ${btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`)}`, "content-type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  return finish(provider, await safeFetch(doFetch, req), (j) => j?.sid);
}

async function safeFetch(doFetch: FetchLike, req: Request) {
  try {
    return await doFetch(req);
  } catch (e) {
    return e instanceof Error ? e : new Error(String(e));
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function finish(provider: string, res: Response | Error, idOf: (json: any) => string | undefined): Promise<SendResult> {
  if (res instanceof Error) return { ok: false, provider, error: `Network error: ${res.message}`, retry: true };
  const json = await res.json().catch(() => null);
  if (res.ok) return { ok: true, provider, id: idOf(json) };
  // 429 and 5xx are temporary; 4xx (bad address, unsubscribed number) are not.
  const retry = res.status === 429 || res.status >= 500;
  const detail = json?.message ?? json?.Message ?? res.statusText;
  return { ok: false, provider, error: `${res.status}: ${String(detail).slice(0, 300)}`, retry };
}
