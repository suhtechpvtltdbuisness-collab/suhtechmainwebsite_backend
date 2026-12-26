/**
 * Meta Conversions API: sends the Lead event for a website contact form submission.
 * Only the request metadata goes to Meta, never the name, email, phone or message.
 */
const GRAPH_URL = 'https://graph.facebook.com/v25.0';
const TIMEOUT_MS = 5000;

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Sends one event, without retries. Never throws: tracking must not affect the form. */
exports.sendLeadEvent = async (meta) => {
  const eventId = text(meta?.eventId, 64);
  if (!eventId) return; // not sent by the website

  const datasetId = process.env.META_DATASET_ID?.trim();
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN?.trim();
  const testEventCode = process.env.META_TEST_EVENT_CODE?.trim();
  if (!datasetId || !accessToken) {
    console.warn('[meta-capi] Lead not sent: META_DATASET_ID or META_CAPI_ACCESS_TOKEN is not set');
    return;
  }

  const userData = {
    client_ip_address: text(meta.clientIp, 45),
    client_user_agent: text(meta.userAgent, 512),
    fbp: text(meta.fbp, 128),
    fbc: text(meta.fbc, 512),
  };
  const event = {
    event_name: 'Lead',
    event_time: Math.floor(Date.now() / 1000),
    event_id: eventId,
    event_source_url: text(meta.sourceUrl, 512),
    action_source: 'website',
    user_data: Object.fromEntries(Object.entries(userData).filter(([, value]) => value)),
  };

  try {
    const response = await fetch(`${GRAPH_URL}/${datasetId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // The token goes in the body so it never appears in a logged URL.
      body: JSON.stringify({
        data: [event],
        access_token: accessToken,
        ...(testEventCode && { test_event_code: testEventCode }),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      const { error } = await response.json().catch(() => ({}));
      console.error(
        `[meta-capi] Lead ${eventId} rejected: HTTP ${response.status}, code ${error?.code ?? '?'}, subcode ${error?.error_subcode ?? '-'}, trace ${error?.fbtrace_id ?? '-'}`
      );
    }
  } catch (error) {
    console.error(`[meta-capi] Lead ${eventId} failed: ${error.name}`);
  }
};
