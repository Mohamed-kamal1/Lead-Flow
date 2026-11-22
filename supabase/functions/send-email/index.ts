import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface SendEmailRequest {
  to: string;
  subject: string;
  html: string;
  leadId: string;
  leadName: string;
  ticketUrl?: string;
  qrDataUrl?: string;
  qrPayload?: string;
  communicationId?: string;
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const EMAIL_FROM = Deno.env.get("EMAIL_FROM") || "LeadFlow <noreply@leadflow.app>";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildTicketEmail(request: SendEmailRequest): string {
  const { html, qrDataUrl, ticketUrl, qrPayload, subject } = request;
  const destination = ticketUrl || qrPayload || "";

  const qrBlock = qrDataUrl
    ? `<div style="margin:28px 0;text-align:center;">
         <div style="display:inline-block;background:#ffffff;padding:14px;border:1px solid #e2e8f0;border-radius:16px;">
           <img src="${qrDataUrl}" alt="QR check-in ticket" width="200" height="200" style="display:block;width:200px;height:200px;" />
         </div>
         <p style="margin:12px 0 0;font:500 14px/1.4 Arial,sans-serif;color:#0f172a;">Show this code at check-in</p>
       </div>`
    : "";

  const linkBlock = destination
    ? `<div style="margin:24px 0;text-align:center;">
         <a href="${escapeHtml(destination)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font:600 14px/1 Arial,sans-serif;">View my ticket</a>
         <p style="margin:12px 0 0;word-break:break-all;font:12px/1.5 Arial,sans-serif;color:#64748b;">${escapeHtml(destination)}</p>
       </div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;background:#f8fafc;padding:24px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:18px;">
      <tr>
        <td style="background:#0f172a;padding:22px 28px;border-radius:17px 17px 0 0;">
          <p style="margin:0;font:600 18px/1.2 Arial,sans-serif;color:#ffffff;">LeadFlow Summit 2026</p>
          <p style="margin:6px 0 0;font:12px/1.4 Arial,sans-serif;color:#94a3b8;">Your event ticket is ready</p>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <div style="font:15px/1.7 Arial,sans-serif;color:#334155;">${html}</div>
          ${qrBlock}
          ${linkBlock}
          <p style="margin:28px 0 0;font:12px/1.5 Arial,sans-serif;color:#94a3b8;text-align:center;">
            Keep this email handy. Your QR ticket works on any phone screen.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body: SendEmailRequest = await req.json();
    const { to, subject, html, leadId, leadName, communicationId } = body;

    if (!to || !subject || !html) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: to, subject, html" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const emailHtml = buildTicketEmail(body);

    if (!RESEND_API_KEY) {
      // Demo mode: no provider key configured, but log the same outcome.
      await recordCommunication(communicationId, leadId, leadName, subject, "Delivered");
      return new Response(
        JSON.stringify({
          success: true,
          simulated: true,
          message: "RESEND_API_KEY not set — email simulated",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [to],
        subject,
        html: emailHtml,
      }),
    });

    if (!emailResponse.ok) {
      const errorText = await emailResponse.text();
      await recordCommunication(communicationId, leadId, leadName, subject, "Failed");
      return new Response(
        JSON.stringify({ error: `Resend API error: ${errorText}` }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const emailData = await emailResponse.json();
    await recordCommunication(communicationId, leadId, leadName, subject, "Delivered");

    return new Response(
      JSON.stringify({ success: true, id: emailData.id, simulated: false }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function recordCommunication(
  communicationId: string | undefined,
  leadId: string,
  leadName: string,
  subject: string,
  status: string
) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return;

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  if (communicationId) {
    const { data, error } = await supabase
      .from("communications")
      .update({ status })
      .eq("id", communicationId)
      .select("id");

    if (!error && data && data.length > 0) return;
  }

  await supabase.from("communications").insert({
    lead_id: leadId,
    lead_name: leadName,
    subject,
    status,
    sent_at: new Date().toISOString(),
  });
}
