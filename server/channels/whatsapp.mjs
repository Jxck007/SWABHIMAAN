const parameter = text => ({ type: 'text', text });

export async function sendWhatsApp(phone, code, env = process.env, post = fetch) {
  const sample = env.WHATSAPP_TEMPLATE_MODE === 'sample';
  const components = [{
    type: 'body',
    parameters: (sample ? ['SWABHIMAAN', code, '10 minutes'] : [code]).map(parameter),
  }];
  const button = sample ? env.WHATSAPP_SAMPLE_BUTTON_PARAM : code;
  if (button) {
    components.push({ type: 'button', sub_type: 'url', index: '0', parameters: [parameter(button)] });
  }
  const template = {
    name: sample ? 'jaspers_market_order_confirmation_v1' : env.WHATSAPP_TEMPLATE,
    language: { code: sample ? 'en_US' : env.WHATSAPP_TEMPLATE_LANG || 'en' },
    components,
  };
  const version = env.WHATSAPP_GRAPH_VERSION || 'v25.0';
  const url = `https://graph.facebook.com/${version}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  let status = 0;
  try {
    const response = await post(url, {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: phone.slice(1), type: 'template', template }),
    });
    status = response.status;
    return response.ok;
  } catch {
    return false;
  } finally {
    console.info(status, phone.slice(-4));
  }
}
