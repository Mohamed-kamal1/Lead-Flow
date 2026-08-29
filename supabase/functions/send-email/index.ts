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
  qrPayload?: string;
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body: SendEmailRequest = await req.json();
    const { to, subject, html, leadId, leadName, qrPayload } = body;

    if (!to || !subject || !html) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: to, subject, html" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

    if (!RESEND_API_KEY) {
      // No API key configured — simulate successful send for demo purposes
      // Still log the communication in the database
      await logCommunication(leadId, leadName, subject, "Delivered");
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
        from: "LeadFlow <noreply@leadflow.app>",
        to: [to],
        subject,
        html: qrPayload
          ? `${html}<br/><br/><p style="font-family:monospace;background:#f4f4f4;padding:12px;border-radius:8px;font-size:12px;word-break:break-all;">${qrPayload}</p>`
          : html,
      }),
    });

    if (!emailResponse.ok) {
      const errorText = await emailResponse.text();
      await logCommunication(leadId, leadName, subject, "Failed");
      return new Response(
        JSON.stringify({ error: `Resend API error: ${errorText}` }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const emailData = await emailResponse.json();
    await logCommunication(leadId, leadName, subject, "Delivered");

    return new Response(
      JSON.stringify({ success: true, id: emailData.id, simulated: false }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function logCommunication(
  leadId: string,
  leadName: string,
  subject: string,
  status: string
) {
  const supabaseUrl = SUPABASE_URL;
  const serviceKey = SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return;

  const supabase = createClient(supabaseUrl, serviceKey);
  await supabase.from("communications").insert({
    lead_id: leadId,
    lead_name: leadName,
    subject,
    status,
    sent_at: new Date().toISOString(),
  });
}
