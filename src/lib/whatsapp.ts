import "server-only";

/** Sends one login code over WhatsApp. Another provider = another object of this shape, picked by WHATSAPP_PROVIDER. */
export interface CodeSender { send(phone: string, code: string): Promise<void> }

const env = process.env;

/** Meta's official WhatsApp Cloud API with an approved "authentication" template (copy-code button). */
const cloud: CodeSender = {
  async send(phone, code) {
    const text = [{ type: "text", text: code }];
    const res = await fetch(`https://graph.facebook.com/${env.WHATSAPP_API_VERSION || "v27.0"}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST", signal: AbortSignal.timeout(12_000), cache: "no-store",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.WHATSAPP_TOKEN}` },
      body: JSON.stringify({
        messaging_product: "whatsapp", recipient_type: "individual", to: phone.replace("+", ""), type: "template",
        template: { name: env.WHATSAPP_TEMPLATE, language: { code: env.WHATSAPP_TEMPLATE_LANG || "en_US" },
          components: [{ type: "body", parameters: text }, { type: "button", sub_type: "url", index: "0", parameters: text }] },
      }),
    });
    if (!res.ok) throw new Error(`WhatsApp refused the message (${res.status})`);
  },
};

/** Development only: the code is printed in the server's log. */
const log: CodeSender = { async send(phone, code) { console.log(`[whatsapp] code for ${phone}: ${code}`); } };

export const codeSender: CodeSender | null =
  env.WHATSAPP_PROVIDER === "console" && env.NODE_ENV !== "production" ? log
    : env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_TEMPLATE ? cloud : null;
/** Without a provider, phone sign-up and verification stay hidden. */
export const phoneSignUp = codeSender !== null;
